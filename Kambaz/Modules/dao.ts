import { v4 as uuidv4 } from "uuid";
import type { InferSchemaType } from "mongoose";
import model from "./model";
import type schema from "./schema";

type Module = InferSchemaType<typeof schema>;

export default function ModulesDao() {
  function findModulesForCourse(courseId: string) {
    return model.find({ course: courseId });
  }

  function createModule(module: Omit<Module, "_id">) {
    const newModule = { ...module, _id: uuidv4() };
    return model.create(newModule);
  }

  function deleteModule(moduleId: string) {
    return model.deleteOne({ _id: moduleId });
  }

  function updateModule(moduleId: string, updates: Pick<Module, "name" | "description">) {
    return model.findByIdAndUpdate(moduleId, { $set: updates }, {
      returnDocument: "after",
      runValidators: true,
    });
  }

  return { findModulesForCourse, createModule, deleteModule, updateModule };
}
