import { createReview } from "./english";
declare const WORDS: string, PACKED: string;
const bytes = Int8Array.from(atob(PACKED), (char) => char.charCodeAt(0));
const vocabulary = new Map(
  WORDS.split(" ").map((word, i) => [
    word,
    bytes.subarray(i * 50, i * 50 + 50),
  ]),
);
const review = createReview(vocabulary);
self.onmessage = ({ data }) => {
  try {
    self.postMessage({
      id: data.id,
      result: review(data.task, data.text, data.topic, data.stage),
    });
  } catch {
    self.postMessage({ id: data.id, result: null });
  }
};
