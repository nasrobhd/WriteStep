import { expect, it, vi } from "vitest";
import { basicReview } from "../src/lib/ai/basic";
import {
  initialProgress,
  progressSummary,
  splitParagraph,
  validatedCompleted,
} from "../src/lib/model";
import { parseBackup } from "../src/lib/storage";
import { geminiProvider } from "../src/lib/ai/provider";
const sample = "i likes teh book. they is reading";
it("covers repeated issues while reducing hints", () => {
  const a = basicReview(1, sample, "editing");
  expect(a.count).toBeGreaterThanOrEqual(7);
  expect(a.items.filter((i) => i.category.includes("agreement"))).toHaveLength(
    2,
  );
  const b = basicReview(2, sample, "editing"),
    c = basicReview(3, sample, "editing");
  expect(b.count).toBe(a.count);
  expect(c.count).toBe(a.count);
  expect(JSON.stringify(b)).not.toContain("excerpt");
  expect(c.items).toEqual([]);
  expect(() => basicReview(4, sample, "editing")).toThrow();
});
it("keeps revision separate from language checks", () => {
  expect(
    basicReview(1, sample, "revising").items.every(
      (i) => !i.category.includes("agreement"),
    ),
  ).toBe(true);
});
it("redacts writing and notes before syncing", () => {
  const p = initialProgress();
  Object.assign(p.tasks[0], {
    topic: sample,
    ideas: [sample],
    paragraph: sample,
  });
  const s = progressSummary(p.tasks);
  expect(JSON.stringify(s)).not.toContain("likes");
  expect(validatedCompleted(s)).toBe(0);
});
it("preserves long paragraphs across restoration and rejects invalid backups", () => {
  const p = initialProgress();
  const paragraph = "Sentence. ".repeat(160);
  Object.assign(p.tasks[0], splitParagraph(paragraph));
  expect(parseBackup(p).tasks[0].paragraph).toBe(paragraph);
  expect(() => parseBackup({ ...p, activeId: "task-4" })).toThrow();
});
it("routes school mode to loopback only", async () => {
  vi.stubEnv("OLLAMA_MODEL", "test");
  vi.stubEnv("VERCEL", "");
  const call = vi
    .fn()
    .mockResolvedValue(
      Response.json({ done: true, response: '{"questionIds":[0]}' }),
    );
  vi.stubGlobal("fetch", call);
  try {
    expect(await geminiProvider.questions("Books")).toHaveLength(1);
    expect(call.mock.calls[0][0]).toBe("http://127.0.0.1:11434/api/generate");
  } finally {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  }
});

import { highlightRuns } from "../src/lib/model";
it("merges overlapping highlights while preserving the writer's original text", () => {
  const text = "📚 Reading is fun.";
  const runs = highlightRuns(
    text,
    [
      [3, 6],
      [4, 10],
    ].map(([start, end]) => ({ start, end, hint: "", category: "" })),
  );
  expect(runs.map((r) => r.text).join("")).toBe(text);
  expect(runs.filter((r) => r.marked)).toEqual([
    { marked: true, text: "Reading" },
  ]);
});
