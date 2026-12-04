import CoursesDao from "./dao";
import EnrollmentsDao from "../Enrollments/dao";
export default function CourseRoutes(app, db) {
  const dao = CoursesDao(db);
  const enrollmentsDao = EnrollmentsDao(db);
  const findAllCourses = async (req, res) => {
    res.json(await dao.findAllCourses());
  };
  const findCoursesForEnrolledUser = async (req, res) => {
    let { userId } = req.params;
    if (userId === "current") {
      const currentUser = req.session["currentUser"];
      if (!currentUser) {
        res.sendStatus(401);
        return;
      }
      userId = currentUser._id;
    }
    res.json(await dao.findCoursesForEnrolledUser(userId));
  };
  const createCourse = async (req, res) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    if (typeof req.body?.name !== "string" || !req.body.name.trim()) {
      res.status(400).json({ message: "Course name is required" });
      return;
    }
    const newCourse = await dao.createCourse(req.body);
    await enrollmentsDao.enrollUserInCourse(currentUser._id, newCourse._id);
    res.json(newCourse);
  };

  const requireEnrolledUser = async (req, res, next) => {
    const currentUser = req.session["currentUser"];
    if (!currentUser) {
      res.sendStatus(401);
      return;
    }
    const { courseId } = req.params;
    if (!(await dao.findAllCourses()).some((course) => course._id === courseId)) {
      res.sendStatus(404);
      return;
    }
    if (!(await dao.findCoursesForEnrolledUser(currentUser._id)).some((course) => course._id === courseId)) {
      res.sendStatus(403);
      return;
    }
    next();
  };

  const deleteCourse = async (req, res) => {
    const { courseId } = req.params;
    await dao.deleteCourse(courseId);
    res.sendStatus(200);
  };

  const updateCourse = async (req, res) => {
    const { courseId } = req.params;
    const updates = req.body;
    if (!updates || typeof updates !== "object" || Array.isArray(updates) ||
        ("name" in updates && (typeof updates.name !== "string" || !updates.name.trim()))) {
      res.status(400).json({ message: "Invalid course updates" });
      return;
    }
    const course = await dao.updateCourse(courseId, updates);
    res.json(course);
  };

  app.delete("/api/courses/:courseId", requireEnrolledUser, deleteCourse);
  app.put("/api/courses/:courseId", requireEnrolledUser, updateCourse);
  app.post("/api/users/current/courses", createCourse);
  app.get("/api/courses", findAllCourses);
  app.get("/api/users/:userId/courses", findCoursesForEnrolledUser);
}