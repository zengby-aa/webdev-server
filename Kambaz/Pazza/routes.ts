import { randomUUID } from "node:crypto";
import { Router } from "express";
import mongoose from "mongoose";
import Course from "../Courses/model";
import User from "../Users/model";
import enrollmentsDao from "../Enrollments/dao";

type Reply = { id: string; parent: string; kind: string; author: string; name: string; instructor: boolean; body: string; date: string; resolved?: boolean };
type Post = { id: string; author: string; name: string; instructor: boolean; title: string; body: string; type: string; folders: string[]; audience: string[]; date: string; readers: string[]; pinned?: boolean; updatedAt?: string; followers?: string[]; replies: Reply[] };
type Board = { _id: string; version: number; folders: { id: string; name: string }[]; posts: Post[] };
const defaults = [...Array.from({ length: 10 }, (_, i) => 'hw' + (i + 1)), 'project', 'exam', 'logistics', 'other', 'office_hours'];
const isInstructor = (role?: string) => role === "FACULTY" || role === "ADMIN" || role === "TA";
const nameOf = (u: { firstName?: string | null; lastName?: string | null; username: string }) =>
  [u.firstName, u.lastName].filter(Boolean).join(" ") || u.username;
const strings = (value: unknown): string[] =>
  Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === "string"))] : [];
const clean = (value: unknown, max: number) => typeof value === "string" ? value.trim().slice(0, max) : "";
class RequestError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
function requireThat(condition: unknown, status: number, message: string): asserts condition {
  if (!condition) throw new RequestError(status, message);
}

export default function PazzaRoutes() {
  const router = Router({ mergeParams: true });
  const enrollments = enrollmentsDao();
  router.all("/", async (req, res) => {
    try {
      requireThat(req.method === "GET" || req.method === "POST", 405, "Method unavailable.");
      const cid = String((req.params as Record<string, string>).cid);
      const uid = req.session.currentUser?._id;
      requireThat(uid, 401, "Sign in to open Pazza.");
      const [user, course, roster] = await Promise.all([
        User.findById(uid).lean(), Course.findById(cid).lean(), enrollments.findUsersForCourse(cid),
      ]);
      requireThat(user, 401, "Sign in again.");
      requireThat(course, 404, "Course not found.");
      requireThat(user.role === "ADMIN" || course.ownerId === uid || roster.some((member) => member._id === uid), 403, "Enroll in this course to open Pazza.");
      const instructor = isInstructor(user.role);
      const name = nameOf(user);
      const owner = course.ownerId && !roster.some((member) => member._id === course.ownerId)
        ? await User.findById(course.ownerId).lean() : null;
      const members = [...roster, ...(owner ? [owner] : [])].map((member) => ({
        id: member._id, name: nameOf(member), instructor: isInstructor(member.role),
      }));
      const visible = (post: Post) => post.author === uid || !post.audience.length ||
        post.audience.includes(uid) || (instructor && post.audience.includes("@instructors"));
      const canEdit = (entry: { author: string }) => instructor || entry.author === uid;
      const boards = mongoose.connection.db!.collection<Board>("pazzaBoards");
      const initial = { version: 0, folders: defaults.map((name) => ({ id: name, name })), posts: [] };
      const command = req.body ?? {};
      for (let attempt = 0; attempt < 5; attempt++) {
        const board = await boards.findOne({ _id: cid }) ?? { _id: cid, ...structuredClone(initial) };
        if (req.method === "POST") {
          const { action } = command;
          requireThat(typeof action === "string", 400, "Missing Pazza action.");
          if (["folder:add", "folder:edit", "folder:delete"].includes(action)) {
            requireThat(instructor, 403, "Only instructors can manage folders.");
            const folderName = clean(command.name, 50);
            if (action === "folder:delete") {
              const ids = strings(command.ids);
              board.folders = board.folders.filter((folder) => !ids.includes(folder.id));
              for (const post of board.posts) {
                post.folders = post.folders.filter((id) => !ids.includes(id));
                if (!post.folders.length) {
                  let fallback = board.folders.find((folder) => folder.id === "other") ?? board.folders[0];
                  if (!fallback) {
                    fallback = { id: randomUUID(), name: "other" };
                    board.folders.push(fallback);
                  }
                  post.folders = [fallback.id];
                }
              }
            } else {
              requireThat(folderName, 400, "Enter a folder name.");
              requireThat(!board.folders.some((folder) => folder.id !== command.id && folder.name.toLowerCase() === folderName.toLowerCase()), 409, "This folder name already exists.");
              if (action === "folder:add") board.folders.push({ id: randomUUID(), name: folderName });
              else {
                const folder = board.folders.find((item) => item.id === command.id);
                requireThat(folder, 404, "Folder not found.");
                folder.name = folderName;
              }
            }
          } else if (action === "post:add" || action === "post:edit") {
            const title = clean(command.title, 100);
            const body = clean(command.body, 24000);
            const folders = strings(command.folders).filter((id) => board.folders.some((folder) => folder.id === id));
            const audience = command.private ? strings(command.audience).filter((id) => id === "@instructors" || members.some((member) => member.id === id)) : [];
            requireThat(title && body && folders.length && (!command.private || audience.length), 400, "Fill in all required post fields.");
            const fields = { title, body, folders, audience, type: command.type === "note" ? "note" : "question" };
            if (action === "post:add") {
              board.posts.unshift({ ...fields, id: randomUUID(), author: uid, name, instructor, date: new Date().toISOString(), readers: [uid], replies: [] });
            } else {
              const post = board.posts.find((item) => item.id === command.id && visible(item));
              requireThat(post && canEdit(post), 403, "You cannot edit this post.");
              Object.assign(post, fields, { updatedAt: new Date().toISOString() });
            }
          } else {
            const post = board.posts.find((item) => item.id === command.id && visible(item));
            requireThat(post, 404, "Post not found.");
            const reply = post.replies.find((item) => item.id === command.replyId);
            if (action === "post:view") {
              if (!post.readers.includes(uid)) post.readers.push(uid);
            } else if (action === "post:follow") {
              requireThat(typeof command.following === "boolean", 400, "Choose whether to follow this post.");
              const followers = new Set(post.followers ?? []);
              if (command.following) followers.add(uid);
              else followers.delete(uid);
              post.followers = [...followers];
            } else if (action === "post:pin") {
              requireThat(instructor, 403, "Only instructors can manage pinned posts.");
              requireThat(typeof command.pinned === "boolean", 400, "Choose whether to pin this post.");
              post.pinned = command.pinned;
            } else if (action === "post:delete") {
              requireThat(canEdit(post), 403, "You cannot delete this post.");
              board.posts = board.posts.filter((item) => item.id !== post.id);
            } else if (action === "reply:add") {
              const body = clean(command.body, 24000);
              const kind = command.kind;
              const parent = post.replies.find((item) => item.id === command.parent);
              requireThat(body, 400, "Enter a response.");
              requireThat(
                (kind === "answer" && post.type === "question" && !post.replies.some((item) => item.kind === "answer" && item.instructor === instructor)) ||
                kind === "discussion" || (kind === "reply" && parent && parent.kind !== "answer"),
                400, "This response cannot be added.",
              );
              post.replies.push({ id: randomUUID(), parent: kind === "reply" ? parent!.id : "", kind, author: uid, name, instructor, body, date: new Date().toISOString(), resolved: false });
            } else {
              requireThat(reply && canEdit(reply), 403, "You cannot change this response.");
              if (action === "reply:edit") {
                const body = clean(command.body, 24000);
                requireThat(body, 400, "Enter a response.");
                reply.body = body;
              } else if (action === "reply:resolve" && reply.kind === "discussion") {
                reply.resolved = !reply.resolved;
              } else if (action === "reply:delete") {
                const deleted = new Set([reply.id]);
                for (const item of post.replies) if (deleted.has(item.parent)) deleted.add(item.id);
                post.replies = post.replies.filter((item) => !deleted.has(item.id));
              } else throw new RequestError(400, "Unknown Pazza action.");
            }
          }
          try {
            const write = await boards.replaceOne({ _id: cid, version: board.version }, { ...board, version: board.version + 1 }, { upsert: board.version === 0 });
            if (!write.matchedCount && !write.upsertedCount) continue;
          } catch (error) {
            if ((error as { code?: number }).code === 11000) continue;
            throw error;
          }
        }
        return res.json({
          user: { id: uid, name, instructor }, course: course.name || course.number,
          folders: board.folders, members,
          posts: board.posts.filter(visible).map(({ readers, followers, ...post }) => ({
            ...post, views: readers.length, unread: !readers.includes(uid), following: followers?.includes(uid) ?? false,
          })),
        });
      }
      throw new RequestError(409, "The board changed. Please retry.");
    } catch (error) {
      if (error instanceof RequestError) return res.status(error.status).json({ message: error.message });
      console.error("Pazza request failed", error);
      return res.status(500).json({ message: "Pazza is temporarily unavailable." });
    }
  });
  return router;
}
