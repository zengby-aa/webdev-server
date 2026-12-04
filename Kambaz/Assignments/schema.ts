import mongoose from "mongoose";

export default new mongoose.Schema({
  _id: String,
  course: { type: String, ref: "CourseModel", index: true },
  title: String,
  description: String,
  points: Number,
  due: String,
  available: String,
}, { collection: "assignments" });
