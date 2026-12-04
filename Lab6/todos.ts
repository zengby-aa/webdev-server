import type { Express, Request, Response } from "express";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

const schema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  title: { type: String, trim: true, required: true },
  completed: { type: Boolean, default: false },
  description: String,
}, { collection: "todos", versionKey: false });
const Todo = mongoose.model("Lab6Todo", schema);

export default function Lab6Todos(app: Express) {
  app.get(["/lab6/status", "/api/lab6/status"], (_req, res) => {
    const mongo = mongoose.connection.readyState === 1;
    res.json({
      mongo,
      ...(process.env.DATABASE_CONNECTION_STRING ? {} : { note: "DATABASE_CONNECTION_STRING not set" }),
    });
  });
  const path = ["/lab6/todos", "/api/lab6/todos"];
  const byId = path.map((route) => route + "/:id");
  app.get(path, async (req, res) => {
    const completed = req.query.completed;
    if (completed !== undefined && completed !== "true" && completed !== "false") {
      res.sendStatus(400);
      return;
    }
    res.json(await Todo.find(completed === undefined ? {} : { completed: completed === "true" }));
  });
  app.post(path, async (req, res) => {
    const title = req.body?.title;
    if (typeof title !== "string" || !title.trim()) {
      res.sendStatus(400);
      return;
    }
    const { completed, description } = req.body;
    if ((completed !== undefined && typeof completed !== "boolean") ||
        (description !== undefined && typeof description !== "string")) {
      res.sendStatus(400);
      return;
    }
    res.status(201).json(await Todo.create({ title, completed, description }));
  });
  app.get(byId, async (req, res) => {
    const todo = await Todo.findById(req.params.id);
    if (todo) res.json(todo);
    else res.sendStatus(404);
  });
  const updateTodo = async (req: Request<{ id: string }>, res: Response) => {
    const { title, completed, description } = req.body ?? {};
    if ((title === undefined && completed === undefined && description === undefined) ||
        (title !== undefined && (typeof title !== "string" || !title.trim())) ||
        (completed !== undefined && typeof completed !== "boolean") ||
        (description !== undefined && typeof description !== "string")) {
      res.sendStatus(400);
      return;
    }
    const updates = {
      ...(title !== undefined ? { title } : {}),
      ...(completed !== undefined ? { completed } : {}),
      ...(description !== undefined ? { description } : {}),
    };
    const todo = await Todo.findByIdAndUpdate(req.params.id, { $set: updates }, {
      returnDocument: "after",
      runValidators: true,
    });
    if (todo) res.json(todo);
    else res.sendStatus(404);
  };
  app.patch(byId, updateTodo);
  app.put(byId, updateTodo);
  app.delete(byId, async (req, res) => {
    const result = await Todo.deleteOne({ _id: req.params.id });
    res.sendStatus(result.deletedCount ? 204 : 404);
  });
}
