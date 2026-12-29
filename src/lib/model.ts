import { z } from "zod";
export const stages = [
  "Brainstorming",
  "Drafting",
  "Revising",
  "Editing",
] as const;
export const levels = [
  "High scaffolding",
  "Moderate scaffolding",
  "Low scaffolding",
  "Independent writing",
];
export type Feedback = {
  message: string;
  count: number;
  items: {
    category: string;
    count?: number;
    hint: string;
    explanation?: string;
    excerpt?: string;
    start?: number;
    end?: number;
  }[];
};
export const taskSchema = z.object({
  id: z.string().max(80),
  number: z.number().int().min(1).max(4),
  practice: z.boolean(),
  topic: z.string().max(240),
  ideas: z.array(z.string().max(2000)).max(100),
  topicSentence: z.string().max(12000),
  supports: z.array(z.string().max(12000)).max(100),
  conclusion: z.string().max(12000),
  paragraph: z.string().max(12000),
  wholeMode: z.boolean(),
  stage: z.number().int().min(-1).max(3),
  reached: z.number().int().min(-1).max(3),
  done: z.array(z.number().int().min(0).max(3)).max(4),
  checks: z.record(z.string(), z.boolean()),
  complete: z.boolean(),
  completedAt: z.string().optional(),
});
export type Task = z.infer<typeof taskSchema> & {
  feedback?: { stage: number; text: string; result: Feedback };
};
export type SavedParagraph = {
  id: string;
  taskId: string;
  topic: string;
  text: string;
  date: string;
  label: string;
};
export type View =
  | "home"
  | "pathway"
  | "workspace"
  | "complete"
  | "library"
  | "teacher"
  | "history";
export type Progress = {
  version: 1;
  tasks: Task[];
  practice?: Task;
  activeId: string;
  view: View;
  library: SavedParagraph[];
};
export function newTask(number: number, practice = false): Task {
  return {
    id: practice ? `practice-${crypto.randomUUID()}` : `task-${number}`,
    number,
    practice,
    topic: "",
    ideas: [""],
    topicSentence: "",
    supports: [""],
    conclusion: "",
    paragraph: "",
    wholeMode: false,
    stage: -1,
    reached: -1,
    done: [],
    checks: {},
    complete: false,
  };
}
export function initialProgress(): Progress {
  return {
    version: 1,
    tasks: [1, 2, 3, 4].map((n) => newTask(n)),
    activeId: "task-1",
    view: "home",
    library: [],
  };
}
export function unlocked(tasks: Task[], number: number) {
  return number === 1 || tasks.slice(0, number - 1).every((t) => t.complete);
}
export function activeTask(p: Progress) {
  return p.practice?.id === p.activeId
    ? p.practice
    : (p.tasks.find((t) => t.id === p.activeId) ?? p.tasks[0]);
}
export function componentsText(
  t: Pick<Task, "topicSentence" | "supports" | "conclusion">,
) {
  return [t.topicSentence, ...t.supports, t.conclusion]
    .filter((s) => s.trim())
    .reduce(
      (text, part) =>
        text +
        (text && !/\s$/.test(text) && !/^\s/.test(part) ? " " : "") +
        part,
      "",
    );
}
// Canonical text is always preserved exactly; derived components never overwrite it on view changes.
export function splitParagraph(text: string) {
  const segments =
    text.match(/[^.!?]+[.!?]+(?:["')\]]*)\s*|[^.!?]+$|[.!?]+\s*/g) ??
    (text ? [text] : []);
  if (segments.join("") !== text)
    return {
      paragraph: text,
      topicSentence: text,
      supports: [""],
      conclusion: "",
    };
  return {
    paragraph: text,
    topicSentence: segments[0] ?? "",
    supports:
      segments.length > 102
        ? [...segments.slice(1, 100), segments.slice(100, -1).join("")]
        : segments.length > 2
          ? segments.slice(1, -1)
          : [""],
    conclusion: segments.length > 1 ? segments.at(-1)! : "",
  };
}
export function updateComponents(t: Task, patch: Partial<Task>): Task {
  const next = { ...t, ...patch };
  return { ...next, paragraph: componentsText(next) };
}
export function goStage(t: Task, stage: number): Task {
  if (stage < 0 || stage > t.reached)
    throw Error("This stage is not yet available.");
  return { ...t, stage };
}
export function advance(t: Task): Task {
  if (t.stage === -1) {
    if (!t.topic.trim()) throw Error("Enter a topic before continuing.");
    return { ...t, stage: 0, reached: Math.max(t.reached, 0) };
  }
  if (t.stage === 0 && !t.ideas.some((i) => i.trim()))
    throw Error("Add at least one idea before drafting.");
  if (t.stage > 0 && !t.paragraph.trim())
    throw Error("Write your paragraph before continuing.");
  const done = Array.from(new Set([...t.done, t.stage]));
  if (t.stage === 3)
    return {
      ...t,
      done,
      complete: true,
      completedAt: t.completedAt ?? new Date().toISOString(),
    };
  return {
    ...t,
    done,
    stage: t.stage + 1,
    reached: Math.max(t.reached, t.stage + 1),
  };
}
export function startPractice(p: Progress): Progress {
  if (!p.tasks.every((t) => t.complete))
    throw Error("Complete the pathway first.");
  const task = newTask(4, true);
  return { ...p, practice: task, activeId: task.id, view: "workspace" };
}
export function saveParagraph(p: Progress, t: Task): Progress {
  if (!t.complete) throw Error("Complete your paragraph first.");
  const entry: SavedParagraph = {
    id: t.id,
    taskId: t.id,
    topic: t.topic,
    text: t.paragraph,
    date: t.completedAt!,
    label: t.practice ? "Independent practice" : `Task ${t.number}`,
  };
  return {
    ...p,
    library: [entry, ...p.library.filter((x) => x.taskId !== t.id)],
  };
}
export function validatedCompleted(raw: unknown): number {
  const tasks = z.array(taskSchema).length(4).parse(raw);
  let completed = 0;
  for (let i = 0; i < 4; i++) {
    const t = tasks[i];
    if (t.number !== i + 1 || t.practice || t.id !== `task-${i + 1}`)
      throw Error("Invalid pathway.");
    if (t.complete) {
      if (
        completed !== i ||
        !t.topic.trim() ||
        !t.paragraph.trim() ||
        !t.ideas.some((x) => x.trim()) ||
        new Set(t.done).size !== 4 ||
        t.reached !== 3
      )
        throw Error("Finish the earlier stages first.");
      completed++;
    } else if (i > completed && (t.reached !== -1 || t.topic.trim()))
      throw Error("This task is locked.");
  }
  return completed;
}

// Send completion evidence only. Never send old paragraphs, ideas or feedback.
export function progressSummary(tasks: Task[]) {
  return tasks.map((t) => ({
    ...newTask(t.number),
    id: t.id,
    practice: t.practice,
    done: t.done,
    stage: t.stage,
    reached: t.reached,
    complete: t.complete,
    topic: t.topic.trim() ? "1" : "",
    paragraph: t.paragraph.trim() ? "1" : "",
    ideas: [t.ideas.some((i) => i.trim()) ? "1" : ""],
  }));
}

// Merge overlapping ranges so the editor renders runs instead of one DOM node per character.
export function highlightRuns(text: string, items: Feedback["items"]) {
  const ranges = items
    .flatMap(({ start, end }) =>
      start !== undefined &&
      end !== undefined &&
      start >= 0 &&
      end > start &&
      end <= text.length
        ? [{ start, end }]
        : [],
    )
    .sort((a, b) => a.start - b.start);
  const runs: { text: string; marked: boolean }[] = [];
  let pos = 0;
  for (let i = 0; i < ranges.length; i++) {
    let { start, end } = ranges[i];
    while (i + 1 < ranges.length && ranges[i + 1].start <= end)
      end = Math.max(end, ranges[++i].end);
    if (pos < start) runs.push({ text: text.slice(pos, start), marked: false });
    runs.push({ text: text.slice(start, end), marked: true });
    pos = end;
  }
  if (pos < text.length) runs.push({ text: text.slice(pos), marked: false });
  return runs;
}
