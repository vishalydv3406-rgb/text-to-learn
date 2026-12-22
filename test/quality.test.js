import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, review } from "../server/review.js";
import { summarize, benchmark } from "../server/quality.js";
import { answerCache } from "../server/answers.js";
import { modelRequest } from "../server/router.js";
const item = {
  title: "Waves",
  topics: ["Wind waves"],
  text: "Wind transfers energy to water. The peak of a wave is a crest.",
};
const refs = [
  {
    url: "https://oceanservice.noaa.gov/",
    text: "Wind transfers energy to water.",
  },
];
const row = {
  sentence: 0,
  source: 0,
  status: "supported",
  quote: refs[0].text,
};
const ok = {
  complete: true,
  consistent: true,
  levelAligned: true,
  readable: true,
  advice: "Review",
  claims: [row],
};
test("review only displays quotes from the referenced page and claims from the lesson", () => {
  const report = evaluate(ok, refs, item);
  assert.equal(report.flagged, false);
  assert.equal(report.claims[0].claim, row.quote);
  for (const patch of [
    { quote: "The model invented this quotation." },
    { source: 10 },
    { quote: "" },
  ]) {
    const check = evaluate(
      { ...ok, claims: [{ ...row, ...patch }] },
      refs,
      item,
    );
    assert.equal(check.flagged, true);
    assert.equal(check.claims[0].url, undefined);
  }
  assert.throws(() =>
    evaluate({ ...ok, claims: [{ ...row, sentence: 3 }] }, refs, item),
  );
});
test("review makes at most one repair and evaluates the replacement", async () => {
  const tasks = [];
  const out = await review(
    item,
    "Beginner",
    async (a, b, c, { task }) => {
      tasks.push(task);
      return task === "repair"
        ? { text: item.text.repeat(4) }
        : { ...ok, readable: false };
    },
    async () => refs,
  );
  assert.deepEqual(tasks, ["review", "repair", "review"]);
  assert.ok(out.review.revised && out.review.flagged);
});
test("contradictions remain visibly flagged", async () => {
  const out = await review(
    item,
    "Advanced",
    async () => ({ ...ok, claims: [{ ...row, status: "contradicted" }] }),
    async () => refs,
  );
  assert.equal(out.review.flagged, true);
  assert.equal(out.review.claims[0].status, "contradicted");
});
test("semantic cache isolates course, owner, engine, level and source version", () => {
  const course = {
    _id: "a",
    owner: "one",
    modules: [{ lessons: [item] }],
    level: "Beginner",
  };
  const a = answerCache(course, "What is binary search?", [0, "hf"]);
  const result = {
    mode: "Gemini · Course sources",
    answer: "ok",
    sources: [row],
  };
  a.put([1, 0], result);
  assert.deepEqual(a.get(), result);
  const read = (
    patch = {},
    q = "Explain binary search",
    scope = [0, "hf"],
    v = [1, 0],
  ) => answerCache({ ...course, ...patch }, q, scope).get(v);
  assert.deepEqual(read(), result);
  for (const patch of [
    { owner: "two" },
    { _id: "b" },
    { level: "Advanced" },
    { modules: [] },
  ])
    assert.equal(read(patch), undefined);
  assert.equal(read({}, undefined, [0, "gemini"]), undefined);
  assert.equal(read({}, "Explain binary search without recursion"), undefined);
  assert.equal(read({}, undefined, undefined, [0, 1]), undefined);
});
test("usage separates unknown metrics from observed zeros", () => {
  const empty = summarize([]);
  assert.equal(empty.relevance, null);
  assert.equal(empty.contradictions, null);
  const s = summarize([
    { kind: "model", input: 200, output: 40, failed: false },
    { kind: "review", checked: 2, supported: 1, contradicted: 0 },
    { kind: "tutor", hit: true, relevant: false, ms: 7 },
  ]);
  assert.equal(s.support, 0.5);
  assert.equal(s.contradictions, 0);
  assert.equal(s.cache, 1);
  assert.equal(s.failures, 0);
  assert.equal(s.relevance, 0);
  assert.equal(benchmark().recall, 1);
});
test("short tutor requests have smaller output budgets than lessons", async (t) => {
  const caps = [];
  t.mock.method(globalThis, "fetch", async (url, opts) => {
    caps.push(JSON.parse(opts.body).generationConfig.maxOutputTokens);
    return Response.json({});
  });
  for (const task of ["tutor", "lesson"]) await modelRequest({}, { task });
  assert.ok(caps[0] > 0 && caps[0] < caps[1]);
});
