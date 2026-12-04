import model from "./model";
import CourseModel from "../Courses/model";
import UserModel from "../Users/model";

type Course = InstanceType<typeof CourseModel>;
type User = InstanceType<typeof UserModel>;

export default function EnrollmentsDao() {
  const enrollUserInCourse = (userId: string, courseId: string) =>
    model.updateOne(
      { user: userId, course: courseId },
      { $setOnInsert: { _id: `${userId}-${courseId}`, enrollmentDate: new Date() } },
      { upsert: true },
    ).exec();

  const unenrollUserFromCourse = (userId: string, courseId: string) =>
    model.deleteMany({ user: userId, course: courseId }).exec();

  const isEnrolled = (userId: string, courseId: string) =>
    model.exists({ user: userId, course: courseId }).exec();

  async function findCoursesForUser(userId: string) {
    const enrollments = await model.find({ user: userId })
      .select("course")
      .populate<{ course: Course | null }>({ path: "course", model: CourseModel })
      .exec();
    const courses = new Map<string, Course>();
    for (const { course } of enrollments) {
      if (course?._id) courses.set(course._id, course);
    }
    return [...courses.values()];
  }

  async function findUsersForCourse(courseId: string) {
    const enrollments = await model.find({ course: courseId })
      .select("user")
      .populate<{ user: User | null }>({ path: "user", model: UserModel, select: "-password" })
      .exec();
    const users = new Map<string, User>();
    for (const { user } of enrollments) {
      if (user?._id) users.set(user._id, user);
    }
    return [...users.values()];
  }

  const unenrollAllUsersFromCourse = (courseId: string) =>
    model.deleteMany({ course: courseId }).exec();

  const deleteUserEnrollments = (userId: string) =>
    model.deleteMany({ user: userId }).exec();

  return {
    enrollUserInCourse, unenrollUserFromCourse, isEnrolled,
    findCoursesForUser, findUsersForCourse, unenrollAllUsersFromCourse, deleteUserEnrollments,
  };
}
