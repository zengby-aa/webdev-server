import { v4 as uuidv4 } from "uuid";
import model from "./model";

export default function CoursesDao() {
  function findAllCourses() {
    return model.find();
  }

  function findCourseById(courseId: string) {
    return model.findById(courseId);
  }

  function createCourse(course) {
    const newCourse = { ...course, _id: uuidv4() };
    return model.create(newCourse);
  }

  function deleteCourse(courseId: string) {
    return model.deleteOne({ _id: courseId });
  }

  function updateCourse(courseId: string, { _id, ...courseUpdates }) {
    return model.updateOne({ _id: courseId }, { $set: courseUpdates }, {
      runValidators: true,
    });
  }

  return { findAllCourses, findCourseById, createCourse, deleteCourse, updateCourse };
}
