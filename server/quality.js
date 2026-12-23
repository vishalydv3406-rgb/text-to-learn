import { AsyncLocalStorage } from "node:async_hooks";
import mongoose from "mongoose";
import { randomUUID } from "node:crypto";
import { retrieve } from "../shared/tutor.js";
import { createCourse } from "../shared/course.js";
const ctx = new AsyncLocalStorage();
const Event = mongoose.model(
  "QualityEvent",
  new mongoose.Schema({
    at: { type: Date, default: Date.now, expires: 2592000 },
    owner: String,
    course: String,
    kind: String,
    task: String,
    model: String,
    ms: Number,
    input: Number,
    output: Number,
    failed: Boolean,
    hit: Boolean,
    relevant: Boolean,
    helpful: Boolean,
    trace: String,
    engine: String,
    verified: Boolean,
    outcome: String,
    checked: Number,
    supported: Number,
    contradicted: Number,
    quoted: Boolean,
    grounded: Boolean,
  }).index({ owner: 1, at: -1 }),
);
export function audit(req, res, next) {
  ctx.run(
    {
      owner: req.owner,
      course:
        req.method === "POST" && req.path === "/courses"
          ? randomUUID()
          : undefined,
    },
    next,
  );
}
export function scope(id) {
  ctx.getStore().course = id;
}
export function startTrace() {
  const trace = randomUUID();
  ctx.getStore().trace = trace;
  return trace;
}
export function courseId() {
  return ctx.getStore().course;
}
const meter = new AsyncLocalStorage();
export async function measure(fn) {
  const events = [];
  const result = await meter.run(events, fn);
  return { result, usage: summarize(events) };
}
export function record(data) {
  if (meter.getStore()) {
    meter.getStore().push(data);
    return;
  }
  const context = ctx.getStore();
  if (!context) return;
  return Event.create({ ...context, ...data }).catch(() =>
    console.warn("Quality metric unavailable"),
  );
}
export function track(model, task) {
  const start = Date.now();
  return (usage, failed = false) =>
    record({
      kind: "model",
      task,
      model,
      ms: Date.now() - start,
      failed,
      input: usage?.promptTokenCount,
      output: usage
        ? Math.max(0, usage.totalTokenCount - usage.promptTokenCount)
        : undefined,
    });
}
const ratios = (data, field) => {
  const known = data.filter((x) => typeof x[field] === "boolean");
  return known.length
    ? known.filter((x) => x[field]).length / known.length
    : null;
};
export function benchmark() {
  const course = createCourse("Photography");
  const labels = [
    ["What is aperture?", "Aperture"],
    ["How does shutter speed work?", "Shutter speed"],
    ["Explain white balance", "White balance"],
    ["How to change ISO?", "ISO"],
    ["How do I use leading lines?", "Leading lines"],
  ];
  let hits = 0,
    returned = 0;
  for (const [q, title] of labels) {
    const titles = new Set(retrieve(course, q).map((doc) => doc.title));
    returned += titles.size;
    if (titles.has(title)) hits++;
  }
  return {
    precision: hits / (returned || 1),
    recall: hits / labels.length,
    size: labels.length,
  };
}
export function traceReport(events) {
  const tutors = events.filter((e) => e.kind === "tutor" && e.engine);
  const times = tutors.map((e) => e.ms).sort((a, b) => a - b);
  const calls = Map.groupBy(
    events.filter((e) => e.kind === "model" && e.trace),
    (e) => e.trace,
  );
  return {
    p95: times[Math.ceil(0.95 * times.length) - 1] ?? null,
    accepted: ratios(
      tutors.filter((e) => !e.hit),
      "verified",
    ),
    recent: tutors
      .slice(0, 8)
      .map(({ at, trace, engine, verified, ms, hit, outcome }) => {
        const rows = calls.get(trace) || [];
        return {
          at,
          trace,
          engine,
          verified,
          ms,
          hit,
          outcome,
          cost: summarize(rows).cost,
          steps: rows
            .map(({ task, model, ms, failed, input, output }) => ({
              task,
              model,
              ms,
              failed,
              input,
              output,
            }))
            .reverse(),
        };
      }),
  };
}
export function summarize(events) {
  const models = events.filter((e) => e.kind === "model"),
    tutors = events.filter((e) => e.kind === "tutor");
  const sum = (k) => events.reduce((n, e) => n + (e[k] || 0), 0);
  const checked = sum("checked");
  const input = sum("input"),
    output = sum("output");
  const cost = models.length
    ? models.reduce(
        (n, e) =>
          n +
          ((e.input || 0) *
            (e.task === "embedding"
              ? Number(process.env.EST_EMBED_PER_M || 0.15)
              : Number(process.env.EST_INPUT_PER_M || 0.25)) +
            (e.output || 0) * Number(process.env.EST_OUTPUT_PER_M || 1.5)) /
            1e6,
        0,
      )
    : null;
  return {
    calls: models.length,
    input,
    output,
    cost,
    unmetered: models.filter((e) => !e.failed && e.input == null).length,
    failures: ratios(models, "failed"),
    latency: tutors.length
      ? tutors.reduce((n, e) => n + e.ms, 0) / tutors.length
      : null,
    cache: ratios(tutors, "hit"),
    tutors: tutors.length,
    relevance: ratios(tutors, "relevant"),
    feedback: ratios(tutors, "helpful"),
    ratings: tutors.filter((e) => e.helpful != null).length,
    citation: ratios(tutors, "quoted"),
    grounded: ratios(tutors, "grounded"),
    checked,
    support: checked ? sum("supported") / checked : null,
    contradictions: checked ? sum("contradicted") / checked : null,
  };
}
export function dashboard(app) {
  app.get("/api/quality", async (req, res) => {
    const admin =
      !!process.env.QUALITY_ADMIN_SUB &&
      req.owner === process.env.QUALITY_ADMIN_SUB;
    const filter = admin && req.query.all === "1" ? {} : { owner: req.owner };
    const events = await Event.find({
      ...filter,
      at: { $gte: new Date(Date.now() - 2592000000) },
    })
      .sort({ at: -1 })
      .limit(5000)
      .lean();
    const groups = Map.groupBy(events, (e) => e.course);
    res.json({
      admin,
      global: !filter.owner,
      summary: { ...summarize(events), ...traceReport(events) },
      benchmark: benchmark(),
      courses: [...groups].map(([id, rows]) => ({
        id,
        ...summarize(rows),
        ...traceReport(rows),
      })),
    });
  });
  app.post("/api/quality/:trace", async (req, res) => {
    const { helpful, relevant, grounded } = req.body;
    if (
      (grounded !== undefined && typeof grounded !== "boolean") ||
      typeof helpful !== "boolean" ||
      typeof relevant !== "boolean"
    )
      return res.sendStatus(400);
    const r = await Event.updateOne(
      { owner: req.owner, trace: req.params.trace, kind: "tutor" },
      { $set: { helpful, relevant, grounded } },
    );
    if (!r.matchedCount) return res.sendStatus(404);
    res.json({ ok: true });
  });
}
