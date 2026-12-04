import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: String,
  name: String,
  description: String,
  course: { type: String, ref: "CourseModel", index: true },
  lessons: [{ _id: String, name: String, description: String, module: String }],
}, { collection: "modules" });

export default schema;
