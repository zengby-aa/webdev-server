import type { Express } from "express";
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
  const path = "/api/lab6/todos";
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
    res.status(201).json(await Todo.create({ title }));
  });
  app.get(path + "/:id", async (req, res) => {
    const todo = await Todo.findById(req.params.id);
    if (todo) res.json(todo);
    else res.sendStatus(404);
  });
  app.patch(path + "/:id", async (req, res) => {
    const completed = req.body?.completed;
    if (typeof completed !== "boolean") {
      res.sendStatus(400);
      return;
    }
    const todo = await Todo.findByIdAndUpdate(req.params.id, { completed }, { new: true });
    if (todo) res.json(todo);
    else res.sendStatus(404);
  });
  app.delete(path + "/:id", async (req, res) => {
    const result = await Todo.deleteOne({ _id: req.params.id });
    res.sendStatus(result.deletedCount ? 204 : 404);
  });
}
