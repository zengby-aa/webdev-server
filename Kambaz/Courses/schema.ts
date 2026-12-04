import mongoose from "mongoose";

const courseSchema = new mongoose.Schema({
  _id: String,
  name: String,
  number: String,
  credits: Number,
  description: String,
  image: String,
  startDate: Date,
  endDate: Date,
  department: String,
  term: String,
  ownerId: { type: String, immutable: true },
}, { collection: "courses" });

export default courseSchema;
