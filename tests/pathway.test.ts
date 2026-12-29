import { describe, it, expect } from "vitest";
import {
  initialProgress,
  newTask,
  unlocked,
  advance,
  goStage,
  splitParagraph,
  updateComponents,
  saveParagraph,
  startPractice,
  validatedCompleted,
} from "../src/lib/model";
function complete(number: number) {
  let t = newTask(number);
  t.topic = "Reading";
  t = advance(t);
  t.ideas = ["Books help me learn"];
  t = advance(t);
  t = updateComponents(t, {
    topicSentence: "Reading helps me learn.",
    supports: ["Books introduce new ideas."],
    conclusion: "I enjoy reading.",
  });
  t = advance(t);
  t.checks = { "2-0-0": true };
  t = advance(t);
  return advance(t);
}
describe("Four-task pathway", () => {
  it("starts with exactly four tasks and only the first unlocked", () => {
    const p = initialProgress();
    expect(p.tasks).toHaveLength(4);
    expect([1, 2, 3, 4].map((n) => unlocked(p.tasks, n))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });
  it("requires a topic and at least one brainstorming idea", () => {
    const t = newTask(1);
    expect(() => advance(t)).toThrow("topic");
    expect(() => advance({ ...t, topic: "Hi", stage: 0 })).toThrow("idea");
  });
  it("accepts topic phrases and complete sentences", () => {
    for (const topic of ["My favourite hobby", "Reading is important."])
      expect(advance({ ...newTask(1), topic }).stage).toBe(0);
  });
  it("requires writing before revision and completion", () => {
    expect(() => advance({ ...newTask(1), stage: 1 })).toThrow("paragraph");
    expect(() => advance({ ...newTask(1), stage: 3 })).toThrow("paragraph");
  });
  it("preserves work and checks on recursive navigation", () => {
    const t = complete(1);
    const returned = goStage(goStage(t, 0), 3);
    expect(returned).toEqual(t);
  });
  it("rejects an inaccessible stage", () => {
    expect(() => goStage(newTask(1), 3)).toThrow();
  });
  it("unlocks the next task without saving a library entry", () => {
    const p = initialProgress();
    p.tasks[0] = complete(1);
    expect(unlocked(p.tasks, 2)).toBe(true);
    expect(p.library).toEqual([]);
    expect(validatedCompleted(p.tasks)).toBe(1);
  });
  it("validates contiguous completed tasks server-side", () => {
    const p = initialProgress();
    p.tasks[1] = complete(2);
    expect(() => validatedCompleted(p.tasks)).toThrow();
  });
  it("rejects work started in a locked task", () => {
    const p = initialProgress();
    p.tasks[2].topic = "Skipping";
    expect(() => validatedCompleted(p.tasks)).toThrow("locked");
  });
  it("rejects fake task identities and incomplete stages", () => {
    const p = initialProgress();
    p.tasks[0] = complete(1);
    p.tasks[0].done = [0, 1, 2];
    expect(() => validatedCompleted(p.tasks)).toThrow();
    p.tasks[0] = complete(1);
    p.tasks[0].number = 4;
    expect(() => validatedCompleted(p.tasks)).toThrow();
  });
  it("saves the completed paragraph without duplication", () => {
    let p = initialProgress();
    p.tasks[0] = complete(1);
    p = saveParagraph(p, p.tasks[0]);
    p = saveParagraph(p, p.tasks[0]);
    expect(p.library).toHaveLength(1);
    expect(p.library[0].text).toBe(p.tasks[0].paragraph);
  });
  it("keeps practice separate from the four tasks and saved library", () => {
    let p = initialProgress();
    p.tasks = [1, 2, 3, 4].map(complete);
    p = saveParagraph(p, p.tasks[3]);
    const practice = startPractice(p);
    expect(practice.tasks).toEqual(p.tasks);
    expect(practice.library).toEqual(p.library);
    expect(practice.practice?.practice).toBe(true);
    expect(practice.practice?.number).toBe(4);
    expect(startPractice(practice).practice?.id).not.toBe(
      practice.practice?.id,
    );
  });
  it("does not permit practice before pathway completion", () => {
    expect(() => startPractice(initialProgress())).toThrow();
  });
});
describe("Paragraph synchronization", () => {
  for (const text of [
    "I read. Books teach me. I enjoy them.",
    "    My idea.\nMy example. My ending!",
    "A single idea",
    "Really?! Yes… perhaps.",
    "😀 Here is an idea. An example.",
    "...",
    "",
  ])
    it(`preserves exact whole text: ${JSON.stringify(text)}`, () => {
      expect(splitParagraph(text).paragraph).toBe(text);
    });
  it("maps whole-paragraph edits to components", () => {
    const parts = splitParagraph("My topic. My detail. My ending.");
    expect(parts.topicSentence.trim()).toBe("My topic.");
    expect(parts.supports.map((x) => x.trim())).toEqual(["My detail."]);
    expect(parts.conclusion).toBe("My ending.");
  });
  it("updates the canonical paragraph after a component changes", () => {
    let t = updateComponents(newTask(1), {
      topicSentence: "My topic.",
      supports: ["First detail.", "Second detail."],
      conclusion: "My ending.",
    });
    t = updateComponents(t, { supports: ["Changed detail."] });
    expect(t.paragraph).toBe("My topic. Changed detail. My ending.");
  });
});
