import type { Express, Request, Response } from "express";
import EnrollmentsDao from "./dao";
import UsersDao from "../Users/dao";
import CoursesDao from "../Courses/dao";

export default function EnrollmentRoutes(app: Express) {
  const enrollments = EnrollmentsDao();
  const users = UsersDao();
  const courses = CoursesDao();

  const findCoursesForEnrolledUser = async (req: Request<{ userId: string }>, res: Response) => {
    let { userId } = req.params;
    if (userId === "current") {
      const currentUser = req.session.currentUser;
      if (!currentUser) {
        res.sendStatus(401);
        return;
      }
      userId = currentUser._id;
    }
    res.json(await enrollments.findCoursesForUser(userId));
  };

  const changeEnrollment = (enroll: boolean) =>
    async (req: Request<{ uid: string; cid: string }>, res: Response) => {
      const currentUser = req.session.currentUser;
      if (!currentUser || !(await users.findUserById(currentUser._id))) {
        res.sendStatus(401);
        return;
      }
      const { uid, cid } = req.params;
      if (uid !== "current" && uid !== currentUser._id) {
        res.sendStatus(403);
        return;
      }
      if (!(await courses.findCourseById(cid))) {
        res.sendStatus(404);
        return;
      }
      if (enroll) await enrollments.enrollUserInCourse(currentUser._id, cid);
      else await enrollments.unenrollUserFromCourse(currentUser._id, cid);
      res.sendStatus(200);
    };

  app.get("/api/users/:userId/courses", findCoursesForEnrolledUser);
  app.post("/api/users/:uid/courses/:cid", changeEnrollment(true));
  app.delete("/api/users/:uid/courses/:cid", changeEnrollment(false));
}
