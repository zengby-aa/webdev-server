import type { Db } from "mongodb";
import assignments from "./Database/assignments.json";
import courses from "./Database/courses.json";
import enrollments from "./Database/enrollments.json";
import modules from "./Database/modules.json";
import users from "./Database/users.json";

export async function seedCourseworkSandbox(db: Db) {
  const records = {
    // The course fixtures use nick_fury for both a faculty member and an admin.
    users: users.map(({ email, ...user }) => (
      user.username === "nick_fury" && user.role !== "ADMIN"
        ? { ...user, username: "nick_fury_faculty" }
        : user
    )),
    courses,
    modules,
    enrollments,
    assignments,
  };

  for (const [collectionName, documents] of Object.entries(records)) {
    await db.collection<{ _id: string }>(collectionName).bulkWrite(documents.map(({ _id, ...fields }) => ({
      updateOne: { filter: { _id }, update: { $setOnInsert: fields }, upsert: true },
    })));
  }
}
