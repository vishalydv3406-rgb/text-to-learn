import test from "node:test";
import assert from "node:assert/strict";
import { grade, roadmap } from "../shared/adaptive.js";
const q = { answer: 0, question: "Name the concept", options: ["yes", "no"] };
function course() {
  return {
    learning: {},
    done: [],
    modules: [0, 1].map((i) => ({
      lessons: [0, 1, 2].map((j) => ({
        title: "Lesson " + (3 * i + j),
        quiz: [q, q],
      })),
    })),
  };
}
const day = 86400000;
test("Completion alone never declares mastery", () => {
  const c = course();
  c.done = [0];
  delete c.learning;
  assert.equal(roadmap(c).find((x) => x.index === 0).state, "Unchecked");
  assert.equal(roadmap(c)[0].index, 1);
});
test("Diagnostic moves missed prerequisites ahead of familiar material", () => {
  const c = course();
  c.learning.base0 = grade(q, 0);
  c.learning.base1 = grade(q, 1);
  assert.equal(roadmap(c)[0].index, 3);
  assert.equal(roadmap(c).at(-1).state, "Familiar");
  assert.deepEqual(c.done, []);
});
test("Reordering keeps original lesson indices and never rewrites the course", () => {
  const c = course();
  c.learning.q5_1 = grade(q, 1);
  const before = structuredClone(c);
  assert.equal(roadmap(c)[0].index, 5);
  assert.deepEqual(c, before);
});
test("Guessing again cannot immediately earn strong", () => {
  const c = course(),
    a = c.learning;
  a.q0_0 = grade(q, 1, undefined, 10);
  a.q0_1 = grade(q, 0, undefined, 11);
  assert.equal(roadmap(c, 12)[0].state, "Review");
  a.q0_0 = grade(q, 0, a.q0_0, 13);
  assert.equal(roadmap(c, 14)[0].state, "Verify");
  a.review0 = grade(q, 0, undefined, 15);
  assert.equal(roadmap(c, 16).at(-1).state, "Strong");
  assert.equal(roadmap(c, 15 + 7 * day)[0].state, "Due");
  a.q0_1 = grade(q, 1, a.q0_1, 20);
  a.q0_1 = grade(q, 0, a.q0_1, 21);
  assert.equal(roadmap(c, 22)[0].state, "Verify");
});
test("Clean quiz advances, review becomes due in two days", () => {
  const c = course();
  c.learning.q0_0 = grade(q, 0, undefined, 1);
  assert.equal(roadmap(c, 2)[0].state, "In progress");
  c.learning.q0_1 = grade(q, 0, undefined, 3);
  assert.equal(roadmap(c, 4)[0].index, 1);
  assert.equal(roadmap(c, 3 + 2 * day)[0].state, "Due");
});
test("Failed fresh practice takes priority", () => {
  const c = course();
  c.learning.review2 = grade(q, 1);
  assert.equal(roadmap(c)[0].index, 2);
});
test("Invalid option numbers are rejected", () => {
  for (const x of [-1, 2, 0.5, "1"])
    assert.throws(() => grade(q, x), RangeError);
});
