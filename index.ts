import "dotenv/config";
import mongoose from "mongoose";
import session from "express-session";
import express from "express";
import cors from "cors";
import Hello from "./Hello";
import Lab5 from "./Lab5/index";
import Lab6Todos from "./Lab6/todos";
import UserRoutes from "./Kambaz/Users/routes";
import CourseRoutes from "./Kambaz/Courses/routes";
import ModuleRoutes from "./Kambaz/Modules/routes";
import AssignmentRoutes from "./Kambaz/Assignments/routes";
import EnrollmentRoutes from "./Kambaz/Enrollments/routes";
import PeopleRoutes from "./Kambaz/People/routes";
import { courseworkSandbox, verifyCourseworkDatabase } from "./Kambaz/courseworkSandbox";
import { seedCourseworkSandbox } from "./Kambaz/seedCourseworkSandbox";

const CONNECTION_STRING =
  process.env.DATABASE_CONNECTION_STRING || "mongodb://127.0.0.1:27017/kambaz";

verifyCourseworkDatabase(CONNECTION_STRING);
await mongoose.connect(CONNECTION_STRING);
if (courseworkSandbox && mongoose.connection.db) {
  await seedCourseworkSandbox(mongoose.connection.db);
}

const app = express();
const clientOrigin = process.env.CLIENT_URL || "http://localhost:3000";
app.use(cors({
  credentials: true,
  origin: clientOrigin,
}));

const production = (process.env.SERVER_ENV || process.env.NODE_ENV) === "production";
const secret = process.env.SESSION_SECRET;
if (production && !secret) {
  throw new Error("SESSION_SECRET is required in production");
}
const sessionOptions: session.SessionOptions = {
  secret: secret || "kambaz",
  resave: false,
  saveUninitialized: false,
};
if (production) {
  sessionOptions.proxy = true;
  sessionOptions.cookie = { sameSite: "none", secure: true };
}
app.use(session(sessionOptions));
app.use(express.json());
UserRoutes(app);
CourseRoutes(app);
ModuleRoutes(app);
AssignmentRoutes(app);
EnrollmentRoutes(app);
PeopleRoutes(app);
Lab5(app);
Lab6Todos(app);
Hello(app);
app.listen(process.env.PORT || 4000);
