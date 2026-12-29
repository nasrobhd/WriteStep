import { openDB } from "idb";
import { type Progress, taskSchema, validatedCompleted } from "./model";
import { z } from "zod";
const progressSchema = z.object({
  version: z.literal(1),
  tasks: z.array(taskSchema).length(4),
  practice: taskSchema.optional(),
  activeId: z.string(),
  view: z.enum([
    "home",
    "pathway",
    "workspace",
    "complete",
    "library",
    "teacher",
    "history",
  ]),
  library: z.array(
    z.object({
      id: z.string(),
      taskId: z.string(),
      topic: z.string(),
      text: z.string(),
      date: z.string(),
      label: z.string(),
    }),
  ),
});
const db = () =>
  openDB("writestep", 1, {
    upgrade(db) {
      db.createObjectStore("progress");
    },
  });
export async function readProgress(): Promise<Progress | null> {
  const value = await (await db()).get("progress", "current");
  if (!value) return null;
  progressSchema.parse(value);
  validatedCompleted(value.tasks);
  return value as Progress;
}
export async function writeProgress(value: Progress) {
  await (await db()).put("progress", value, "current");
}

// Strip unknown fields, including external feedback. A new review can be requested.
export function parseBackup(raw: unknown): Progress {
  const parsed = progressSchema.parse(raw);
  const completed = validatedCompleted(parsed.tasks);
  const active = [...parsed.tasks, parsed.practice].find(
    (t) => t?.id === parsed.activeId,
  );
  if (
    !active ||
    active.number > completed + 1 ||
    (parsed.practice &&
      (!parsed.practice.practice ||
        parsed.practice.number !== 4 ||
        completed !== 4 ||
        !parsed.practice.id.startsWith("practice-"))) ||
    (parsed.view === "complete" && !active.complete) ||
    parsed.tasks.some(
      (t) => t.stage > t.reached || (t.complete && !t.completedAt),
    ) ||
    parsed.library.some((p) => !Number.isFinite(Date.parse(p.date)))
  )
    throw Error("Invalid backup.");
  return { ...parsed, view: "home" };
}
