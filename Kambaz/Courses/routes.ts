import CoursesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
import { courseworkSandbox } from "../courseworkSandbox";
export default function CourseRoutes(app) {
  const dao = CoursesDao();
  const enrollmentsDao = EnrollmentsDao();
  const findAllCourses = async (req, res) => {
    const courses = await dao.findAllCourses();
    res.send(courses);
  };
  const findCourseById = async (req, res) => {
    const course = await dao.findCourseById(req.params.courseId);
    res.json(course);
  };
  const createCourse = async (req, res) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser && (!courseworkSandbox || req.path === "/api/users/current/courses")) {
      res.sendStatus(401);
      return;
    }
    if (typeof req.body?.name !== "string" || !req.body.name.trim()) {
      res.status(400).json({ message: "Course name is required" });
      return;
    }
    const newCourse = await dao.createCourse({ ...req.body, ownerId: currentUser?._id });
    try {
      if (currentUser) await enrollmentsDao.enrollUserInCourse(currentUser._id, newCourse._id);
    } catch (error) {
      await dao.deleteCourse(newCourse._id);
      throw error;
    }
    res.json(newCourse);
  };

  const requireCourseAccess = async (req, res, next) => {
    if (courseworkSandbox) {
      next();
      return;
    }
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    const { courseId } = req.params;
    const course = await dao.findCourseById(courseId);
    if (!course) {
      res.sendStatus(404);
      return;
    }
    if (course.ownerId !== currentUser._id && currentUser.role !== "ADMIN" &&
        !(await enrollmentsDao.isEnrolled(currentUser._id, courseId))) {
      res.sendStatus(403);
      return;
    }
    next();
  };

  const deleteCourse = async (req, res) => {
    const { courseId } = req.params;
    await enrollmentsDao.unenrollAllUsersFromCourse(courseId);
    const status = await dao.deleteCourse(courseId);
    if (!status.deletedCount) {
      res.sendStatus(404);
      return;
    }
    res.send(status);
  };

  const updateCourse = async (req, res) => {
    const { courseId } = req.params;
    const updates = req.body;
    if (!updates || typeof updates !== "object" || Array.isArray(updates) ||
        ("name" in updates && (typeof updates.name !== "string" || !updates.name.trim()))) {
      res.status(400).json({ message: "Invalid course updates" });
      return;
    }
    await dao.updateCourse(courseId, updates);
    const course = await dao.findCourseById(courseId);
    if (!course) {
      res.sendStatus(404);
      return;
    }
    res.json(course);
  };

  app.delete("/api/courses/:courseId", requireCourseAccess, deleteCourse);
  app.put("/api/courses/:courseId", requireCourseAccess, updateCourse);
  app.post("/api/users/current/courses", createCourse);
  app.post("/api/courses", createCourse);
  app.get("/api/courses", findAllCourses);
  app.get("/api/courses/:courseId", findCourseById);
}
