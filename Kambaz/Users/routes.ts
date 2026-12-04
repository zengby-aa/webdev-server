import { randomInt } from "node:crypto";
import type { Express, Request, Response, NextFunction } from "express";
import UsersDao, { type UserUpdates } from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import { courseworkSandbox } from "../courseworkSandbox";

type Account = Awaited<ReturnType<ReturnType<typeof UsersDao>["createUser"]>>;

declare module "express-session" {
  interface SessionData {
    currentUser?: Account;
  }
}

export default function UserRoutes(app: Express) {
  const dao = UsersDao();
  const enrollments = EnrollmentsDao();

  const respondWithUser = (req: Request, res: Response, user: Account & { password?: string }) => {
    const { password: _password, ...account } = user;
    req.session.currentUser = account;
    res.json(account);
  };

  const startSession = (req: Request, res: Response, next: NextFunction, user: Account) => {
    req.session.regenerate((error) => {
      if (error) return next(error);
      respondWithUser(req, res, user);
    });
  };

  const signup = async (req: Request, res: Response, next: NextFunction) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== "string" || !username.trim() ||
        typeof password !== "string" || !password) {
      res.status(400).json({ message: "Username and password are required" });
      return;
    }
    if (await dao.findUserByUsername(username)) {
      res.status(400).json({ message: "Username already in use" });
      return;
    }
    startSession(req, res, next, await dao.createUser({ username, password }));
  };

  const signin = async (req: Request, res: Response, next: NextFunction) => {
    const { username, password } = req.body ?? {};
    if (typeof username !== "string" || typeof password !== "string") {
      res.sendStatus(401);
      return;
    }
    const user = await dao.findUserByCredentials(username, password);
    if (!user) {
      res.status(401).json({ message: "Unable to login. Try again later." });
      return;
    }
    startSession(req, res, next, user);
  };

  const signout = async (req: Request, res: Response, next: NextFunction) => {
    req.session.destroy((error) => {
      if (error) return next(error);
      res.clearCookie("connect.sid");
      res.sendStatus(200);
    });
  };

  const profile = async (req: Request, res: Response) => {
    const currentUser = req.session.currentUser;
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    res.json(currentUser);
  };

  const updateUser = async (req: Request<{ userId: string }>, res: Response) => {
    const { userId } = req.params;
    const currentUser = req.session.currentUser;
    const signedInUser = currentUser && await dao.findUserById(currentUser._id);
    const isAdmin = signedInUser?.role === "ADMIN";
    if (signedInUser?._id !== userId && !isAdmin &&
        !(courseworkSandbox && await isSandboxAccount(userId))) {
      res.sendStatus(signedInUser ? 403 : 401);
      return;
    }

    const userUpdates: UserUpdates = {};
    const fields = ["username", "password", "firstName", "lastName", "dob", "email"] as const;
    for (const field of fields) {
      const value = req.body?.[field];
      if (value === undefined) continue;
      if (typeof value !== "string" ||
          ((field === "username" || field === "password") && !value.trim())) {
        res.status(400).json({ message: "Invalid profile information" });
        return;
      }
      userUpdates[field] = value;
    }

    const { role } = req.body ?? {};
    if (role !== undefined) {
      if (!isAdmin && role !== signedInUser?.role) {
        res.sendStatus(403);
        return;
      }
      if (role !== "STUDENT" && role !== "TA" && role !== "FACULTY" && role !== "ADMIN" && role !== "USER") {
        res.status(400).json({ message: "Invalid user role" });
        return;
      }
      userUpdates.role = role;
    }

    const existing = userUpdates.username && await dao.findUserByUsername(userUpdates.username);
    if (existing && existing._id !== userId) {
      res.status(400).json({ message: "Username already in use" });
      return;
    }

    await dao.updateUser(userId, userUpdates);
    const user = await dao.findUserById(userId);
    if (!user) {
      res.sendStatus(404);
      return;
    }
    if (signedInUser?._id === userId) {
      respondWithUser(req, res, user);
      return;
    }
    res.json(user);
  };

  const findAllUsers = async (req, res) => {
    const { role, name } = req.query;
    if (role) {
      const users = await dao.findUsersByRole(role);
      res.json(users);
      return;
    }
    if (name) {
      const users = await dao.findUsersByPartialName(name);
      res.json(users);
      return;
    }
    const users = await dao.findAllUsers();
    res.json(users);
  };

  const requireAdmin = async (req: Request, res: Response, next: NextFunction) => {
    const currentUser = req.session.currentUser;
    const user = currentUser && await dao.findUserById(currentUser._id);
    if (user?.role !== "ADMIN") {
      res.sendStatus(user ? 403 : 401);
      return;
    }
    next();
  };

  async function isSandboxAccount(id: string) {
    // Accounts created through the application have UUIDs. Preserve the seeded accounts.
    const uuid = /^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/i;
    if (!uuid.test(id)) return false;
    const user = await dao.findUserById(id);
    return Boolean(user && user.role !== "ADMIN");
  }

  const allowSandboxAccess = (req: Request, res: Response, next: NextFunction) =>
    courseworkSandbox ? next() : requireAdmin(req, res, next);

  const createUser = async (req: Request, res: Response) => {
    const { username, password, firstName, lastName, section } = req.body ?? {};
    const required = courseworkSandbox ? [username, password] : [username, password, firstName, lastName, section];
    if (required.some(
      (value) => typeof value !== "string" || !value.trim(),
    )) {
      res.sendStatus(400);
      return;
    }
    if (await dao.findUserByUsername(username)) {
      res.status(400).json({ message: "Username already in use" });
      return;
    }
    const loginId = `${Date.now()}${randomInt(10000, 100000)}S`;
    res.json(await dao.createUser({ username, password, firstName, lastName, section, role: "STUDENT", loginId }));
  };

  app.get("/api/users", allowSandboxAccess, findAllUsers);
  app.post("/api/users", allowSandboxAccess, createUser);
  app.delete("/api/users/:userId", async (req, res, next) => {
    if (courseworkSandbox && await isSandboxAccount(req.params.userId)) next();
    else await requireAdmin(req, res, next);
  }, async (req, res) => {
    const status = await dao.deleteUser(req.params.userId);
    if (status) await enrollments.deleteUserEnrollments(req.params.userId);
    res.json(status);
  });
  app.put("/api/users/:userId", updateUser);
  app.post("/api/users/signup", signup);
  app.post("/api/users/signin", signin);
  app.post("/api/users/signout", signout);
  app.get("/api/users/profile", profile);

  const findUserById = async (req, res) => {
    const user = await dao.findUserById(req.params.userId);
    res.json(user);
  };
  app.get("/api/users/:userId", findUserById);
}
