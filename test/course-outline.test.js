import test from "node:test";
import assert from "node:assert/strict";
import { requestOutline } from "../server/course-outline.js";
const noWait = async () => {};
const provider = (status) =>
  Object.assign(Error("sensitive upstream details"), {
    providerStatus: status,
  });
for (const error of [
  provider(503),
  new SyntaxError(),
  Object.assign(Error(), { name: "ZodError" }),
  Error("Empty generation"),
  TypeError("fetch failed"),
]) {
  test(
    "Recovers on a second outline request: " +
      (error.providerStatus || error.name + " " + error.message),
    async () => {
      let calls = 0;
      const course = { topic: "photosynthesis", level: "Beginner", size: 0 };
      const result = await requestOutline(async () => {
        if (++calls === 1) throw error;
        return course;
      }, noWait);
      assert.equal(calls, 2);
      assert.equal(result.data, course);
    },
  );
}
for (const [error, status, count] of [
  [provider(429), 429, 1],
  [provider(403), 502, 1],
  [provider(503), 503, 2],
  [new SyntaxError(), 502, 2],
  [new DOMException("timeout", "TimeoutError"), 504, 1],
]) {
  test(
    "Bounds attempts for " + (error.providerStatus || error.name),
    async () => {
      let calls = 0;
      const result = await requestOutline(async () => {
        calls++;
        throw error;
      }, noWait);
      assert.equal(calls, count);
      assert.equal(result.status, status);
      assert.ok(result.error);
      assert.doesNotMatch(result.error, /sensitive/);
    },
  );
}
test("A successful request runs once", async () => {
  let count = 0;
  const r = await requestOutline(async () => ++count, noWait);
  assert.equal(r.data, 1);
  assert.equal(count, 1);
});
