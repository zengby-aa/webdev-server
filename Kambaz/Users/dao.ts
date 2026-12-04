import model from "./model";
import { v4 as uuidv4 } from "uuid";

export type User = {
  _id: string;
  username: string;
  password: string;
  role: "STUDENT" | "FACULTY" | "ADMIN" | "USER" | "TA";
  firstName?: string;
  lastName?: string;
  dob?: string;
  email?: string;
  section?: string;
};

export type UserUpdates = Partial<Pick<User, "username" | "password" | "firstName" | "lastName" | "dob" | "email" | "role">>;

export default function UsersDao() {
  const findAllUsers = () => model.find().lean().exec();
  const findUsersByRole = (role) => model.find({ role });
  const findUsersByPartialName = (partialName) => {
    const regex = new RegExp(partialName, "i");
    return model.find({
      $or: [
        { firstName: { $regex: regex } },
        { lastName: { $regex: regex } },
      ],
    });
  };
  const findUserById = (id: string) => model.findById(id).lean().exec();
  const findUserByUsername = (username: string) => model.findOne({ username }).lean().exec();
  const findUserByCredentials = async (identifier: string, password: string) => {
    const user = await model.findOne({ username: identifier, password }).lean().exec();
    return user ?? await model.findOne({ loginId: identifier, password }).lean().exec();
  };
  const createUser = async (user: Pick<User, "username" | "password"> & Partial<User> & { loginId?: string }) => {
    const newUser = { ...user, _id: uuidv4() };
    const document = await model.create(newUser);
    const { password, ...account } = document.toObject();
    return account;
  };
  const updateUser = (id: string, changes: UserUpdates) =>
    model.updateOne({ _id: id }, { $set: changes }, { runValidators: true }).exec();
  const deleteUser = (userId) => model.findByIdAndDelete(userId);

  return { findAllUsers, findUsersByRole, findUsersByPartialName, findUserById, findUserByUsername, findUserByCredentials, createUser, updateUser, deleteUser };
}
