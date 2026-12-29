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
