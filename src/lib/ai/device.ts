import type { Feedback } from "../model";
import { basicReview } from "./basic";
type Check = {
  task: number;
  topic: string;
  text: string;
  stage: "brainstorming" | "revising" | "editing";
};
type Result = Feedback | { questions: string[] };
let worker: Worker | undefined;
let sequence = 0;
let idle: ReturnType<typeof setTimeout> | undefined;
function stop() {
  worker?.terminate();
  worker = undefined;
  clearTimeout(idle);
}
export function closeReview() {
  sequence++;
  stop();
}
export async function deviceCheck(input: Check): Promise<Result> {
  const { task, stage, text } = input;
  if (![1, 2, 3].includes(task) || (stage === "brainstorming" && task === 3))
    throw Error("Independent writing");
  if (stage !== "brainstorming" && !text.trim())
    throw Error("Write your paragraph before requesting feedback.");
  const id = ++sequence;
  clearTimeout(idle);
  try {
    return await new Promise<Result>((resolve, reject) => {
      worker ??= new Worker("/writing-model-v1.js");
      const active = worker;
      const timer = setTimeout(() => reject(Error("Model timeout")), 12000);
      active.onerror = (e) => {
        e.preventDefault();
        clearTimeout(timer);
        reject(Error("Unavailable"));
      };
      active.onmessage = ({ data }) => {
        if (data.id !== id) return;
        clearTimeout(timer);
        active.onmessage = null;
        active.onerror = null;
        if (!data.result) reject(Error("Model unavailable"));
        else {
          idle = setTimeout(stop, 90000);
          resolve(data.result);
        }
      };
      active.postMessage({ ...input, id });
    });
  } catch {
    if (id === sequence) stop();
    if (stage === "brainstorming")
      return {
        questions: [
          "What do you want your reader to understand?",
          "Which details support your idea?",
        ],
      };
    return basicReview(task, text, stage);
  }
}
