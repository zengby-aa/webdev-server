import type { Express, Request, Response } from "express";
import ModulesDao from "./dao";
import CoursesDao from "../Courses/dao";

export default function ModuleRoutes(app: Express) {
  const dao = ModulesDao();
  const courses = CoursesDao();
  const findModulesForCourse = async (req: Request<{ courseId: string }>, res: Response) => {
    const { courseId } = req.params;
    res.json(await dao.findModulesForCourse(courseId));
  };

  const createModuleForCourse = async (req: Request<{ courseId: string }>, res: Response) => {
    const { courseId } = req.params;
    if (typeof req.body?.name !== "string" || !req.body.name.trim()) {
      res.status(400).json({ message: "Module name is required" });
      return;
    }

    if (!(await courses.findCourseById(courseId))) {
      res.sendStatus(404);
      return;
    }
    const module = { description: "", lessons: [], ...req.body, course: courseId };
    const newModule = await dao.createModule(module);
    res.json(newModule);
  };

  const deleteModule = async (req: Request<{ moduleId: string }>, res: Response) => {
    const status = await dao.deleteModule(req.params.moduleId);
    res.send(status);
  };

  const updateModule = async (req: Request<{ moduleId: string }>, res: Response) => {
    const { name, description } = req.body ?? {};
    if ((name !== undefined && (typeof name !== "string" || !name.trim())) ||
        (description !== undefined && typeof description !== "string") ||
        (name === undefined && description === undefined)) {
      res.status(400).json({ message: "Invalid module updates" });
      return;
    }
    const saved = await dao.updateModule(req.params.moduleId, {
      ...(name !== undefined ? { name: name.trim() } : {}),
      ...(description !== undefined ? { description } : {}),
    });
    if (!saved) {
      res.sendStatus(404);
      return;
    }
    res.json(saved);
  };

  app.delete("/api/modules/:moduleId", deleteModule);
  app.put("/api/modules/:moduleId", updateModule);
  app.get("/api/courses/:courseId/modules", findModulesForCourse);
  app.post("/api/courses/:courseId/modules", createModuleForCourse);
}
