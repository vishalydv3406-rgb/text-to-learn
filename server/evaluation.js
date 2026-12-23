import { retrieve, respond } from "../shared/tutor.js";
const labels = [
  [
    "Sets",
    "Sets remove duplicate values.",
    "How do sets handle repeated values?",
    /duplicat|unique|only once|one copy/i,
  ],
  [
    "Stacks",
    "Stacks remove the most recently added element first (LIFO).",
    "Which element leaves stacks first?",
    /last|recent|LIFO|newest/i,
  ],
  [
    "Queues",
    "Queues remove the earliest added element first (FIFO).",
    "Which element leaves queues first?",
    /first added|first in|earliest|FIFO|oldest|added first/i,
  ],
];
export const fixture = {
  modules: [{ lessons: labels.map(([title, text]) => ({ title, text })) }],
};
export async function evaluate(run) {
  const results = [];
  for (const [title, truth, q, expected] of labels) {
    const start = performance.now(),
      sources = retrieve(fixture, q);
    const r = run
      ? await run(q, sources)
      : await respond(
          fixture,
          q,
          0,
          async () => ({ answer: truth, evidence: [{ id: 0, quote: truth }] }),
          sources,
        );
    results.push({
      title,
      retrieved: sources[0]?.title === title,
      grounded: !!(
        r.mode.startsWith("Gemini") &&
        (!run || r.verified === true) &&
        expected.test(r.answer) &&
        r.sources.some((d) => d.title === title && truth.includes(d.passage))
      ),
      ms: Math.ceil(performance.now() - start),
    });
  }
  const trap = await respond(fixture, labels[0][2], 0, async () => ({
    answer: "forged",
    evidence: [{ id: 0, quote: "This quote was invented." }],
  }));
  return {
    results,
    rejected: !!trap.invalidCitation && trap.answer !== "forged",
  };
}
export function score(report, cost = 0, live = false) {
  const n = report.results.length,
    correct = report.results.filter((r) => r.grounded).length,
    top = report.results.filter((r) => r.retrieved).length,
    maxMs = Math.max(...report.results.map((r) => r.ms));
  const pass =
    n === labels.length &&
    top === n &&
    correct >= (live ? n - 1 : n) &&
    report.rejected &&
    maxMs <= (live ? 30000 : 1500) &&
    Number.isFinite(cost) &&
    cost >= 0 &&
    cost <= 0.03;
  return { ...report, live, cost, top, correct, n, maxMs, pass };
}
