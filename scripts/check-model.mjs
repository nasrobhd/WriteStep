// Exercise the shipped worker rather than a mock of its model.
import assert from "node:assert/strict";
let result;
globalThis.self = {
  postMessage: (message) => {
    result = message.result;
  },
};
await import("../public/writing-model-v1.js");
function check(task, text, stage = "revising") {
  result = undefined;
  self.onmessage({
    data: { id: 1, task, text, topic: "Reading books", stage },
  });
  return result;
}
const paragraph = (detail) =>
  "I love reading books. " + detail + " Reading makes me happy.";
for (const detail of [
  "A quiet room helps me concentrate.",
  "Novels take me to other worlds.",
  "The quiet library offers a peaceful place to study.",
]) {
  assert.equal(check(1, paragraph(detail)).count, 0, detail);
}
for (const detail of [
  "Cars have powerful engines.",
  "My brother plays football.",
  "A football team won the match.",
]) {
  const p = paragraph(detail);
  assert.equal(check(1, p).items[0].excerpt, detail);
  assert.equal(check(2, p).items[0].excerpt, undefined);
  assert.deepEqual(check(3, p).items, []);
  assert.equal(check(4, p), null);
}
const sample =
  "I likes reading books. Reading help me learn new thing. my brother play football. books is very useful";
const full = check(1, sample, "editing");
assert.deepEqual(
  full.items
    .filter((i) => i.category.includes("agreement"))
    .map((i) => i.excerpt),
  ["likes", "help", "play", "is"],
);
assert.equal(check(2, sample, "editing").count, full.count);
assert.equal(check(3, sample, "editing").count, full.count);
assert.equal(check(4, sample, "editing"), null);
assert.equal(
  check(
    1,
    "  She reads books. My friends play football. I enjoy reading.",
    "editing",
  ).count,
  0,
);
assert.equal(check(1, "", "brainstorming").questions.length, 4);
assert.equal(check(2, "", "brainstorming").questions.length, 2);
assert.equal(check(3, "", "brainstorming"), null);
console.log("Device model checks passed");
