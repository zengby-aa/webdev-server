import { v4 as uuidv4 } from "uuid";
import type { InferSchemaType } from "mongoose";
import model from "./model";
import type schema from "./schema";

export type AssignmentDraft = Required<Omit<InferSchemaType<typeof schema>, "_id" | "course">>;

export default function AssignmentsDao() {
  const findAssignmentsForCourse = (courseId: string) =>
    model.find({ course: courseId }).exec();

  const createAssignment = (courseId: string, draft: AssignmentDraft) => {
    const assignment = { ...draft, _id: uuidv4(), course: courseId };
    return model.create(assignment);
  };

  const updateAssignment = (assignmentId: string, updates: Partial<AssignmentDraft>) => {
    return model.findByIdAndUpdate(assignmentId, { $set: updates }, {
      returnDocument: "after",
      runValidators: true,
    }).exec();
  };

  const deleteAssignment = (assignmentId: string) => {
    return model.deleteOne({ _id: assignmentId }).exec();
  };

  return { findAssignmentsForCourse, createAssignment, updateAssignment, deleteAssignment };
}
