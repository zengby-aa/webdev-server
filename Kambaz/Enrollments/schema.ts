import mongoose from "mongoose";

const schema = new mongoose.Schema({
  _id: String,
  course: { type: String, ref: "CourseModel", index: true },
  user: { type: String, ref: "UserModel", index: true },
  grade: Number,
  letterGrade: String,
  enrollmentDate: Date,
  status: {
    type: String,
    enum: ["ENROLLED", "DROPPED", "COMPLETED"],
    default: "ENROLLED",
  },
}, { collection: "enrollments" });

export default schema;
