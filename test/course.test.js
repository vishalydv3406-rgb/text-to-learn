import test from "node:test";
import assert from "node:assert/strict";
import { samples, createCourse } from "../shared/course.js";
for (const c of [
  ...samples(),
  createCourse("photography"),
  createCourse("Astronomy"),
]) {
  test(c.title, () => {
    assert.ok(c.modules.length >= 3 && c.modules.length <= 6);
    for (const m of c.modules) {
      assert.equal(m.lessons.length, 3);
      for (const l of m.lessons) {
        assert.ok(l.text && l.query && l.exercise && l.objectives.length);
        assert.equal(l.quiz.length, 4);
        for (const q of l.quiz) {
          assert.ok(q.options[q.answer] && q.explanation);
          assert.equal(new Set(q.options).size, q.options.length);
        }
      }
    }
  });
}
test("short Python course", () =>
  assert.equal(createCourse("Python", "Intermediate", 3).modules.length, 3));
