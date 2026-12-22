import test from "node:test";
import assert from "node:assert/strict";
import { grade, roadmap } from "../shared/adaptive.js";
import {
  profile,
  readiness,
  concepts,
  day,
  calibration,
  snapshot,
  tutorPlan,
} from "../shared/twin.js";
const q = { options: ["One", "Two"], answer: 0, question: "Choose one" };
const course = () => ({
  modules: [
    {
      lessons: [
        { title: "A", quiz: [q] },
        { title: "B", quiz: [q] },
      ],
    },
  ],
  learning: {},
  done: [],
});
const rated = (pick, confidence, prev, at = 1) => ({
  ...grade(q, pick, prev, at),
  confidence,
});
test("No assessment means no readiness estimate or fabricated attempts", () => {
  const c = course();
  c.done = [0, 1];
  assert.equal(readiness(concepts(c), 1), null);
  assert.equal(profile([c]).attempts.length, 0);
  assert.equal(tutorPlan(c), "");
});
test("Confident errors outrank gaps and all confidence combinations get distinct feedback", () => {
  const c = course();
  c.learning.q0_0 = rated(1, "low");
  c.learning.q1_0 = rated(1, "high");
  assert.equal(roadmap(c, 2)[0].index, 1);
  assert.equal(profile([c]).pace, "Guided");
  assert.equal(
    new Set(
      [0, 1].flatMap((i) =>
        ["high", "low"].map((v) => calibration(rated(i, v))),
      ),
    ).size,
    4,
  );
});
test("Low confidence triggers a fresh verification check", () => {
  const c = course();
  c.learning.q0_0 = rated(0, "low");
  assert.equal(roadmap(c, 2)[0].state, "Verify");
  c.learning.review0 = rated(0, "high", null, 3);
  assert.equal(roadmap(c, 4).find((r) => r.index === 0).state, "Strong");
});
test("Readiness reflects coverage, retention and the exam horizon", () => {
  const c = course();
  c.learning.q0_0 = rated(0, "high");
  const rows = concepts(c, 1);
  assert.equal(readiness(rows, 1), 0.5);
  assert.equal(readiness(rows, 1 + 2 * day), 0.4);
  assert.ok(readiness(rows, 1 + 7 * day) < 0.4);
});
test("Snapshots preserve earlier levels across mistakes, recovery and decay", () => {
  const c = course(),
    a = c.learning;
  a.q0_0 = rated(1, "high");
  const first = snapshot(c, [], 1);
  a.q0_0 = rated(1, "low", a.q0_0, 2);
  a.q0_0 = rated(0, "high", a.q0_0, 3);
  assert.equal(concepts(c, 3)[0].misses, 2);
  assert.equal(snapshot(c, [], 3).levels[0], 60);
  a.review0 = rated(0, "high", null, 4);
  assert.equal(snapshot(c, [], 4).levels[0], 100);
  assert.equal(first.levels[0], 0);
  assert.ok(snapshot(c, [], 4 + 7 * day).levels[0] < 100);
});
test("Format selection uses first attempts and adapts future explanations", () => {
  const c = course();
  const event = (format, correct, first = true) => ({ format, correct, first });
  c.learning.study = { exercise: 50, diagram: 10 };
  c.learning.timeline = [
    {
      answers: [
        event("exercise", false),
        event("exercise", false),
        event("exercise", true, false),
        event("diagram", true),
        event("diagram", true),
      ],
    },
  ];
  const p = profile([c]);
  assert.equal(p.format, "diagram");
  assert.equal(p.speed, 15);
  assert.equal(p.styles.find((s) => s.key === "exercise").rate, 0);
  assert.match(tutorPlan(c), /visual sequence/);
});
test("Library aggregates course results without merging lesson indexes", () => {
  const c = course(),
    b = course();
  c.learning.q0_0 = rated(0, "high");
  const p = profile([c, b], 1);
  assert.equal(p.coverage, 1);
  assert.equal(readiness(p.rows, 1), 0.25);
  assert.equal(profile([b]).coverage, 0);
});
