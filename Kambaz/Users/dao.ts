import { v4 as uuidv4 } from "uuid";

export type User = {
  _id: string;
  username: string;
  password: string;
  role: string;
  firstName?: string;
  lastName?: string;
  dob?: string;
  email?: string;
};

export type UserUpdates = Partial<Pick<User, "username" | "password" | "firstName" | "lastName" | "dob" | "email">>;

export default function UsersDao(db: { users: User[] }) {
  const findUserByCredentials = (username: string, password: string) =>
    db.users.find((user) => user.username === username && user.password === password);
  const findUserByUsername = (username: string) =>
    db.users.find((user) => user.username === username);
  const createUser = (credentials: Pick<User, "username" | "password">) => {
    const user = { ...credentials, _id: uuidv4(), role: "USER" };
    db.users.push(user);
    return user;
  };

  const findUserById = (userId: string) =>
    db.users.find((user) => user._id === userId);

  const updateUser = (userId: string, user: UserUpdates) => {
    db.users = db.users.map((u) => (u._id === userId ? { ...u, ...user } : u));
  };

  return { findUserByCredentials, findUserByUsername, createUser, findUserById, updateUser };
}
