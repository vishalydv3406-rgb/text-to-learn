import test from "node:test";
import assert from "node:assert/strict";
import {
  loadLibrary,
  lessonQueue,
  mergeProgress,
} from "../client/src/library.js";
import { roadmap, grade, retention } from "../shared/adaptive.js";
import { concepts } from "../shared/twin.js";
import { schedule } from "../shared/lab.js";
const noop = () => {};
test("library reconnects after a gateway failure and a timeout", async () => {
  const failures = [{ status: 502 }, { name: "TimeoutError" }],
    delays = [];
  const rows = await loadLibrary(
    async () => {
      if (failures.length) throw failures.shift();
      return ["loaded"];
    },
    new AbortController().signal,
    noop,
    (ms) => delays.push(ms),
  );
  assert.deepEqual(rows, ["loaded"]);
  assert.deepEqual(delays, [1500, 3500]);
});
test("authentication and quota failures do not retry and gateway retries end", async () => {
  for (const status of [401, 429, 503]) {
    let calls = 0;
    await assert.rejects(
      loadLibrary(
        async () => {
          calls++;
          throw Object.assign(Error(), { status });
        },
        new AbortController().signal,
        noop,
        noop,
      ),
    );
    assert.equal(calls, status === 503 ? 5 : 1);
  }
});
test("cancelling library loading prevents further reads", async () => {
  const ctrl = new AbortController();
  let count = 0;
  await assert.rejects(
    loadLibrary(
      async () => {
        count++;
        throw new TypeError();
      },
      ctrl.signal,
      noop,
      () => ctrl.abort(),
    ),
    { name: "AbortError" },
  );
  assert.equal(count, 1);
});
test("rapid answers serialize per course, even after a failed save", async () => {
  const enqueue = lessonQueue(),
    order = [];
  const first = enqueue("one", async () => {
    await Promise.resolve();
    order.push(1);
    throw Error("offline");
  });
  const second = enqueue("one", () => order.push(2));
  await assert.rejects(first);
  await second;
  assert.deepEqual(order, [1, 2]);
});
test("late practice and timing results preserve recent progress", () => {
  const saved = { study: { example: 15, text: 4 }, sequence: 7 };
  const a = mergeProgress(saved, { study: { example: 5, exercise: 10 } });
  assert.deepEqual(mergeProgress(a, { lab0: { score: 83 } }), {
    sequence: 7,
    study: { example: 15, text: 4, exercise: 10 },
    lab0: { score: 83 },
  });
});
const q = { question: "One?", options: ["1", "2"], answer: 0 };
function course() {
  return {
    id: "demo",
    title: "Numbers",
    done: [],
    modules: [{ lessons: [{ title: "One", quiz: [q] }] }],
    learning: { q0_0: { ...grade(q, 0, null, 100), confidence: "low" } },
  };
}
test("roadmap, recall and twin agree when a fresh review resolves doubt", () => {
  const c = course();
  for (const [at, confidence, pending] of [
    [50, "high", true],
    [200, "low", true],
    [300, "high", false],
  ]) {
    c.learning.review0 = { ...grade(q, 0, null, at), confidence };
    assert.equal(roadmap(c, 400)[0].state, pending ? "Verify" : "Strong");
    assert.equal(concepts(c, 400)[0].uncertain, pending);
    assert.equal(retention(c, 0, 400).interval, pending ? 2 : 7);
  }
});
test("unallocated upcoming reviews appear in the 14-day backlog", () => {
  const c = course();
  c.learning.q0_0.confidence = "high";
  const r = schedule([c], Array(7).fill(0), new Date(200));
  assert.equal(r.backlog.length, 1);
  assert.equal(r.backlog[0].state, "Strong");
});
test("a retry preserves the last known legacy attempt", () => {
  const r = grade(
    q,
    0,
    { correct: false, missed: true, at: 1, lastMiss: 1 },
    5,
  );
  assert.equal(r.attempts - r.successes, 1);
});
