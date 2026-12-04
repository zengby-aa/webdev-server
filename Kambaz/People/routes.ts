import type { Express, Request, Response } from "express";
import type database from "../Database";
import EnrollmentsDao from "../Enrollments/dao";
import UsersDao from "../Users/dao";

export default function PeopleRoutes(app: Express, db: typeof database) {
  const enrollments = EnrollmentsDao(db);
  const users = UsersDao();
  const isEnrolled = (userId: string, courseId: string) =>
    db.enrollments.some((item) => item.user === userId && item.course === courseId);

  async function canManage(req: Request<{ courseId: string }>, res: Response) {
    const currentUser = req.session.currentUser;
    const user = currentUser && await users.findUserById(currentUser._id);
    if (!user || user.role !== "FACULTY" || !isEnrolled(user._id, req.params.courseId)) {
      res.sendStatus(user ? 403 : 401);
      return false;
    }
    return true;
  }

  async function findStudent(req: Request<{ courseId: string; userId: string }>, res: Response) {
    const { userId, courseId } = req.params;
    const user = isEnrolled(userId, courseId) && await users.findUserById(userId);
    if (!user) res.sendStatus(404);
    else if (user.role !== "STUDENT" && user.role !== "USER") res.sendStatus(403);
    else return user;
  }

  const list = async (req: Request<{ courseId: string }>, res: Response) => {
    const currentUser = req.session.currentUser;
    if (!currentUser || !(await users.findUserById(currentUser._id))) {
      res.sendStatus(401);
      return;
    }
    if (!isEnrolled(currentUser._id, req.params.courseId)) {
      res.sendStatus(403);
      return;
    }
    res.json((await users.findAllUsers()).filter((user) => isEnrolled(user._id, req.params.courseId)));
  };

  const create = async (req: Request<{ courseId: string }>, res: Response) => {
    if (!(await canManage(req, res))) return;
    const { username, password, firstName, lastName } = req.body ?? {};
    if ([username, password, firstName, lastName].some((value) => typeof value !== "string" || !value.trim())) {
      res.status(400).json({ message: "Username, password and names are required" });
      return;
    }
    if (await users.findUserByUsername(username.trim())) {
      res.status(400).json({ message: "Username already in use" });
      return;
    }
    const user = await users.createUser({
      username: username.trim(), password, firstName: firstName.trim(),
      lastName: lastName.trim(), role: "STUDENT", email: "", loginId: username.trim(),
    });
    enrollments.enrollUserInCourse(user._id, req.params.courseId);
    res.json(user);
  };

  const update = async (req: Request<{ courseId: string; userId: string }>, res: Response) => {
    if (!(await canManage(req, res))) return;
    const user = await findStudent(req, res);
    if (!user) return;
    const { firstName, lastName } = req.body ?? {};
    if (typeof firstName !== "string" || !firstName.trim() || typeof lastName !== "string" || !lastName.trim()) {
      res.status(400).json({ message: "First and last names are required" });
      return;
    }
    const changes = { firstName: firstName.trim(), lastName: lastName.trim() };
    await users.updateUser(user._id, changes);
    res.json({ ...user, ...changes });
  };

  const remove = async (req: Request<{ courseId: string; userId: string }>, res: Response) => {
    if (!(await canManage(req, res))) return;
    const user = await findStudent(req, res);
    if (!user) return;
    await users.deleteUser(user._id);
    db.enrollments = db.enrollments.filter((item) => item.user !== user._id);
    res.sendStatus(200);
  };

  app.get("/api/courses/:courseId/users", list);
  app.post("/api/courses/:courseId/users", create);
  app.put("/api/courses/:courseId/users/:userId", update);
  app.delete("/api/courses/:courseId/users/:userId", remove);
}
