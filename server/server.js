import { installCoding } from "./coding.js";
import { expandGraph } from "./graph.js";
import { teach } from "./team.js";
import { startTrace } from "./quality.js";
import { protect, checkBody, finishStream } from "./http.js";
import { atlasStatus, initAtlas, clearVectors } from "./atlas.js";
import { publicProof, extensions, revokeCourse } from "./extensions.js";
import { installLab } from "./lab.js";
import { formats, snapshot } from "../shared/twin.js";
import { miniLM, hfState } from "./huggingface.js";
import { dashboard, audit, scope, courseId, record } from "./quality.js";
import { answerCache } from "./answers.js";
import {
  studio,
  streamHeaders,
  materials,
  videoNotes,
  generateOnce,
} from "./studio.js";
import { hybrid } from "./retrieval.js";
import { grade } from "../shared/adaptive.js";
import { requestOutline } from "./course-outline.js";
import "dotenv/config";
import express from "express";
import cors from "cors";
import mongoose from "mongoose";
import { connectDatabase } from "./database.js";
import { auth } from "express-oauth2-jwt-bearer";
import { rateLimit } from "express-rate-limit";
import { z } from "zod";
import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { createCourse, samples } from "../shared/course.js";
import {
  makeCheck,
  visualGuide,
  outline,
  enrich,
  speech,
  video,
  tutorAnswer,
} from "./services.js";
import { respond, restricted, retrieve } from "../shared/tutor.js";
const env = process.env,
  app = express();
const secured = !!env.AUTH0_ISSUER;
if (secured && !env.AUTH0_AUDIENCE?.trim())
  throw Error("Set AUTH0_AUDIENCE when enabling Auth0.");
if (
  !secured &&
  (env.NODE_ENV === "production" ||
    env.GEMINI_API_KEY ||
    env.YOUTUBE_API_KEY) &&
  env.LOCAL_ONLY !== "true"
)
  throw Error(
    "Configure Auth0 or explicitly set LOCAL_ONLY=true for loopback mode",
  );
await connectDatabase(
  env.MONGO_URI || "mongodb://127.0.0.1:27017/text_to_learn",
);
const schema = new mongoose.Schema(
  {
    owner: { type: String, required: true },
    id: String,
    topic: String,
    title: String,
    description: String,
    level: String,
    mode: String,
    sources: [mongoose.Schema.Types.Mixed],
    tags: [String],
    modules: [mongoose.Schema.Types.Mixed],
    done: [Number],
    saved: Boolean,
    learning: mongoose.Schema.Types.Mixed,
    lab: mongoose.Schema.Types.Mixed,
  },
  { timestamps: true },
);
schema.index({ owner: 1, id: 1 }, { unique: true });
const Course = mongoose.model("Course", schema);
const User = mongoose.model("User", {
  minutes: { type: [Number], default: undefined },
  sub: { type: String, unique: true },
});

protect(app, secured);
if (env.CLIENT_ORIGIN) app.use(cors({ origin: env.CLIENT_ORIGIN }));
publicProof(app);
app.get("/api/health", (_, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({
    ready,
    generation: env.GEMINI_API_KEY ? "gemini" : "template",
    miniLM: hfState,
    atlasSearch: atlasStatus,
    graph: env.NEO4J_URI && env.NEO4J_PASSWORD ? "neo4j-configured" : "in-app",
    revision: env.RENDER_GIT_COMMIT?.slice(0, 8) || "unknown",
  });
});
if (secured)
  app.use(
    "/api",
    auth({
      issuerBaseURL: env.AUTH0_ISSUER,
      audience: env.AUTH0_AUDIENCE,
      tokenSigningAlg: "RS256",
    }),
  );
app.use(
  "/api",
  rateLimit({
    windowMs: 60000,
    limit: 60,
    keyGenerator: (req) => req.auth?.payload?.sub || "local",
  }),
  async (req, res, next) => {
    req.owner = secured ? req.auth.payload.sub : "local";
    if (!req.owner) return res.sendStatus(401);
    next();
  },
);
app.use("/api/transcribe", express.json({ limit: "3mb" }));
app.use("/api", express.json({ limit: "360kb" }));
app.use("/api", checkBody, audit);
dashboard(app);
app.post(
  "/api/benchmark",
  rateLimit({ windowMs: 60000, limit: 1, keyGenerator: (req) => req.owner }),
  async (req, res) => {
    if (!env.GEMINI_API_KEY)
      return res
        .status(503)
        .json({ error: "AI benchmark needs a configured provider." });
    const { liveEval } = await import("./live-eval.js");
    res.json(await liveEval());
  },
);
app.get("/api/courses", async (req, res) => {
  const owner = req.owner;
  const user = await User.updateOne(
    { sub: owner },
    { $setOnInsert: { sub: owner } },
    { upsert: true },
  );
  if (user.upsertedCount)
    await Course.insertMany(samples().map((c) => ({ ...c, owner })));
  const courses = await Course.find({ owner }, "-owner -_id -__v")
    .sort({ createdAt: -1, id: 1 })
    .lean();
  // One retention checkpoint per active UTC day, including learners with pre-existing grades.
  const now = Date.now(),
    day = new Date(now).toISOString().slice(0, 10);
  const writes = [];
  for (const c of courses) {
    const a = c.learning;
    if (
      !a ||
      a.checkpoint === day ||
      !Object.keys(a).some((k) => /^q\d+_/.test(k))
    )
      continue;
    const event = snapshot(c, [], now);
    writes.push({
      updateOne: {
        filter: { owner, id: c.id, "learning.checkpoint": { $ne: day } },
        update: {
          $set: { "learning.checkpoint": day },
          $push: { "learning.days": { $each: [event], $slice: -120 } },
        },
      },
    });
    a.days = [...(a.days || []), event].slice(-120);
  }
  if (writes.length) await Course.bulkWrite(writes);
  res.json(courses);
});
app.post("/api/courses", async (req, res) => {
  const input = z
    .object({
      sources: materials.default([]),
      video: z.string().max(500).optional(),
      topic: z
        .string()
        .trim()
        .min(2)
        .max(200)
        .refine((s) => !restricted(s)),
      level: z.enum(["Beginner", "Intermediate", "Advanced"]),
      size: z.union([z.literal(0), z.literal(3)]),
    })
    .parse(req.body);
  if (input.video) {
    if (input.sources.length >= 4)
      return res
        .status(400)
        .json({ error: "Use up to three files with a video." });
    try {
      input.sources.push(await videoNotes(input.video));
    } catch {
      return res.status(422).json({
        error:
          "Could not read this public YouTube video. Upload its transcript as a text file instead.",
      });
    }
  }
  if (input.sources.length && !env.GEMINI_API_KEY)
    return res.status(409).json({ error: "Source courses require Gemini." });
  let data;
  if (env.GEMINI_API_KEY) {
    const result = await requestOutline(() => outline(input));
    if (result.error)
      return res.status(result.status).json({ error: result.error });
    data = result.data;
  } else data = createCourse(input.topic, input.level, input.size);
  const course = { ...data, sources: input.sources, id: courseId() };
  await Course.create({ ...course, owner: req.owner });
  res.status(201).json(course);
});
app.get("/api/youtube", async (req, res) =>
  res.json({
    id: await video(z.string().min(1).max(500).parse(req.query.query)),
  }),
);
app.use("/api/courses/:id", async (req, res, next) => {
  req.course = await Course.findOne({ id: req.params.id, owner: req.owner });
  if (!req.course) return res.sendStatus(404);
  scope(req.course.id);
  next();
});
installCoding(app);
extensions(app, Course);
studio(app);
installLab(app, Course, User);
app.post("/api/courses/:id/learning", async (req, res) => {
  const c = req.course,
    a = c.learning || {},
    flat = c.modules.flatMap((m) => m.lessons);
  const index = z.number().int().min(0).lt(flat.length),
    choice = z.number().int().min(0).max(3);
  const confidence = z.enum(["high", "low"]),
    format = z.enum(Object.keys(formats));
  const input = z
    .discriminatedUnion("type", [
      z.object({ type: z.literal("unclear"), index, trace: z.string().uuid() }),
      z.object({ type: z.literal("resolve"), index }),
      z.object({ type: z.literal("exam"), date: z.iso.date().nullable() }),
      z.object({
        type: z.literal("study"),
        index,
        format,
        seconds: z.number().int().min(1).max(60),
      }),
      z.object({
        type: z.literal("quiz"),
        confidence,
        format,
        index,
        n: z.number().int().min(0).max(9),
        pick: choice,
      }),
      z.object({ type: z.literal("prepare"), index: index.optional() }),
      z.object({
        type: z.literal("submit"),
        index: index.optional(),
        token: z.string().uuid(),
        confidence: z.array(confidence).min(1).max(10),
        picks: z.array(choice).min(1).max(10),
      }),
    ])
    .parse(req.body);
  const i = input.index,
    item = flat[i],
    base = i === undefined;
  const key = base ? "placement" : "practice" + i;
  const patch = {},
    filter = { _id: c._id, owner: req.owner };
  if (input.type === "unclear" || input.type === "resolve") {
    const mark = input.type === "unclear",
      key = (mark ? "unclear" : "resolved") + i,
      path = "learning." + key;
    if (!item?.text)
      return res.status(400).json({ error: "Open a lesson first." });
    const now = Date.now();
    if (mark) filter[path + ".trace"] = { $ne: input.trace };
    const updated = await Course.findOneAndUpdate(
      filter,
      mark
        ? {
            $push: {
              [path]: { $each: [{ trace: input.trace, at: now }], $slice: -12 },
            },
          }
        : { $set: { [path]: now } },
      { returnDocument: "after", projection: { [path]: 1 } },
    ).lean();
    return res.json({ [key]: updated?.learning?.[key] ?? a[key] ?? [] });
  }
  if (input.type === "exam") {
    await Course.updateOne(filter, { $set: { "learning.exam": input.date } });
    return res.json({ exam: input.date });
  }
  if (input.type === "study") {
    if (!item.text) return res.sendStatus(409);
    const saved = await Course.findOneAndUpdate(
      filter,
      { $inc: { ["learning.study." + input.format]: input.seconds } },
      { returnDocument: "after", projection: { "learning.study": 1 } },
    ).lean();
    if (!saved) return res.sendStatus(404);
    return res.json({ study: saved.learning.study });
  }
  const answers = [];
  function assess(q, index, id, pick, confidence, format) {
    const result = { ...grade(q, pick, a[id]), confidence, format };
    answers.push({
      index,
      confidence,
      format,
      correct: result.correct,
      first: !a[id] || id.startsWith("review"),
      question: q.question.slice(0, 500),
      chosen: q.options[pick].slice(0, 400),
      solution: q.options[q.answer].slice(0, 400),
      explanation: q.explanation?.slice(0, 800),
    });
    return result;
  }
  if (input.type === "quiz") {
    const q = item.quiz?.[input.n];
    if (!q || input.pick >= q.options.length)
      return res.status(400).json({ error: "Invalid quiz option." });
    const id = "q" + i + "_" + input.n;
    if (a[id]?.pick === input.pick)
      return res
        .status(409)
        .json({ error: "Choose a different option to retry." });
    patch[id] = assess(q, i, id, input.pick, input.confidence, input.format);
  } else if (input.type === "prepare") {
    if (a[key]) return res.json({ [key]: a[key] });
    if (!base && !item.text)
      return res.status(409).json({ error: "Open the lesson first." });
    let questions;
    try {
      if (env.GEMINI_API_KEY) questions = await makeCheck(c, i);
    } catch (e) {
      console.warn("Learning check unavailable", e.name, e.providerStatus);
    }
    if (!questions) {
      if (!base || !c.modules.every((m) => m.lessons[0].quiz?.length))
        return res.status(503).json({
          error:
            "AI practice is busy. Try again shortly. Regular quizzes still update your path.",
        });
      questions = c.modules.map((m) => ({
        ...m.lessons[0].quiz[0],
        topic: m.lessons[0].title,
      }));
    }
    patch[key] = { token: randomUUID(), questions };
    filter["learning." + key] = { $exists: false };
  } else {
    const session = a[key];
    if (!session || session.token !== input.token)
      return res
        .status(409)
        .json({ error: "This check has changed. Reopen the course." });
    if (
      input.confidence.length !== input.picks.length ||
      input.picks.length !== session.questions.length ||
      session.questions.some((q, n) => input.picks[n] >= q.options.length)
    )
      return res.status(400).json({ error: "Answer every question." });
    filter["learning." + key + ".token"] = session.token;
    session.questions.forEach((q, n) => {
      const id = base ? "base" + n : "review" + i;
      patch[id] = {
        ...assess(q, base ? n * 3 : i, id, input.picks[n], input.confidence[n]),
        question: q.question,
        explanation: q.explanation,
      };
    });
  }
  const update = {
    $set: Object.fromEntries(
      Object.entries(patch).map(([k, v]) => ["learning." + k, v]),
    ),
  };
  if (input.type === "submit") update.$unset = { ["learning." + key]: 1 };
  if (answers.length) {
    const event = snapshot(
      { modules: c.modules, learning: { ...a, ...patch } },
      answers,
    );
    filter["learning.sequence"] = a.sequence ?? { $exists: false };
    update.$inc = { "learning.sequence": 1 };
    update.$push = { "learning.timeline": { $each: [event], $slice: -240 } };
    patch.timeline = [...(a.timeline || []), event].slice(-240);
    patch.sequence = (a.sequence || 0) + 1;
    const first = answers[0];
    if (first.format && first.first) {
      const previous = a.formatScores?.[first.format] || {
        count: 0,
        correct: 0,
      };
      patch.formatScores = {
        ...a.formatScores,
        [first.format]: {
          count: previous.count + 1,
          correct: previous.correct + Number(first.correct),
        },
      };
      update.$set["learning.formatScores"] = patch.formatScores;
    }
  }
  const result = await Course.updateOne(filter, update);
  if (!result.matchedCount)
    return res.status(409).json({
      error: "Learning progress changed in another tab. Refresh to continue.",
    });
  if (input.type === "submit") patch[key] = null;
  res.json(patch);
});
app.post(
  "/api/courses/:id/tutor",
  rateLimit({ windowMs: 60000, limit: 12, keyGenerator: (req) => req.owner }),
  async (req, res) => {
    const { question, current, engine } = z
      .object({
        question: z.string().trim().min(1).max(500),
        engine: z
          .enum([
            "gemini",
            "hf",
            "local",
            "graph",
            "team",
            "agentic",
            "reteach",
          ])
          .default("gemini"),
        current: z.number().int().min(0).max(29).optional(),
      })
      .strict()
      .parse(req.body);
    const trace = startTrace();
    const team = ["team", "agentic", "reteach"].includes(engine);
    const graph = engine === "graph" || team;
    const start = Date.now(),
      cache = answerCache(req.course, question, [
        current,
        engine,
        team ? req.course.learning?.sequence : null,
        engine === "reteach"
          ? req.course.learning?.["unclear" + current]?.at(-1)?.trace
          : null,
      ]);
    const exact = cache.get();
    const streaming = req.headers.accept === "application/x-ndjson";
    let search;
    if (!exact && !graph && engine !== "gemini") {
      search = await hybrid(req.course, question, current, miniLM);
      if (search.vector) search.method = "BM25 + Hugging Face MiniLM";
      else if (engine === "hf" && env.GEMINI_API_KEY) search = null;
    }
    if (!exact && !search && env.GEMINI_API_KEY)
      search = await hybrid(req.course, question, current);

    if (streaming) streamHeaders(res);
    const draft = streaming
      ? (text) => {
          if (!res.destroyed && !restricted(text) && !/https?:\/\//i.test(text))
            res.write(JSON.stringify({ draft: text }) + "\n");
        }
      : undefined;
    if (graph && !exact && !search)
      search = {
        sources: retrieve(req.course, question, current),
        method: "Keyword",
      };
    if (graph && search?.sources.length) {
      const expanded = await expandGraph(req.course, search.sources);
      search.sources = expanded.sources;
      search.method +=
        " · " +
        expanded.backend +
        " · " +
        expanded.sources.filter((d) => d.via).length +
        " linked";
    }
    const cached = exact || (!graph && cache.get(search?.vector));
    const result = cached
      ? { ...cached, method: "Cached answer" }
      : team && search && env.GEMINI_API_KEY
        ? await teach(
            req.course,
            question,
            current,
            search.sources,
            undefined,
            undefined,
            {
              deep: engine === "agentic",
              reteach: engine === "reteach",
              lookup: async (q) =>
                (await hybrid(req.course, q, current)).sources,
            },
          )
        : await respond(
            req.course,
            question,
            current,
            engine !== "local" && env.GEMINI_API_KEY
              ? (q, s) => tutorAnswer(q, s, graph ? undefined : draft)
              : null,
            search?.sources,
          );
    if (!cached && search) {
      result.method = search.method;
      if (graph)
        result.links = search.sources
          .filter((s) => s.via)
          .map((s) => ({ ...s.via, target: s.title }));
      cache.put(search.vector, result);
    }
    const evaluated = result.mode.startsWith("Gemini");
    await record({
      kind: "tutor",
      engine,
      verified: result.verified,
      outcome: result.mode,
      ms: Date.now() - start,
      hit: !!cached,
      trace,
      quoted: evaluated ? true : result.invalidCitation ? false : undefined,
      grounded: result.grounded,
    });
    result.trace = trace;
    if (streaming) return res.end(JSON.stringify({ result }) + "\n");
    res.json(result);
  },
);
app.delete("/api/courses/:id", async (req, res) => {
  await req.course.deleteOne();
  await clearVectors(req.course._id);
  await revokeCourse(req.course._id);
  res.json({ ok: true });
});
app.patch("/api/courses/:id", async (req, res) => {
  const count = req.course.modules.flatMap((m) => m.lessons).length;
  const patch = z
    .object({
      saved: z.boolean().optional(),
      done: z.array(z.number().int().min(0).lt(count)).max(count).optional(),
    })
    .strict()
    .parse(req.body);
  if (patch.done) patch.done = [...new Set(patch.done)];
  await req.course.updateOne({ $set: patch });
  res.json(patch);
});
const pendingGuides = new Map();
app.post("/api/courses/:id/:m/:l/:action", async (req, res) => {
  const { m, l, action } = req.params,
    c = req.course;
  if (!/^[0-5]$/.test(m) || !/^[0-4]$/.test(l)) return res.sendStatus(404);
  const item = c.modules[m]?.lessons[l];
  if (!item) return res.sendStatus(404);
  if (action === "audio" && item.hinglish)
    return res.type("audio/wav").send(await speech(item.hinglish));
  if (action === "guide") {
    if (item.guide) return res.json(item.guide);
    if (!item.text || !env.GEMINI_API_KEY)
      return res
        .status(409)
        .json({ error: "Open a generated lesson with AI enabled first." });
    const field = "modules." + m + ".lessons." + l + ".guide";
    const key = JSON.stringify([String(c._id), m, l]);
    if (!pendingGuides.has(key)) {
      const task = visualGuide(item, c.level)
        .then(async (guide) => {
          await c.updateOne({ $set: { [field]: guide } });
          return guide;
        })
        .finally(() => pendingGuides.delete(key));
      pendingGuides.set(key, task);
    }
    try {
      return res.json(await pendingGuides.get(key));
    } catch (err) {
      console.warn("Guide generation failed", err.providerStatus, err.name);
      const limited = err.providerStatus === 429;
      return res.status(limited ? 429 : 502).json({
        error: limited
          ? "AI usage limit reached. Try again later."
          : err.providerStatus
            ? "AI service returned HTTP " +
              err.providerStatus +
              ". Please retry."
            : err.name === "ZodError"
              ? "Incomplete guide at " +
                err.issues[0].path.join(".") +
                ". Please retry."
              : err.name === "SyntaxError"
                ? "The guide response was cut short. Please retry."
                : err.name === "TimeoutError"
                  ? "The illustration timed out. Please retry."
                  : "The visual guide could not be prepared. Please try again.",
      });
    }
  }
  if (action !== "generate") return res.sendStatus(404);
  if (item.text) return res.json(item);
  let content;
  const started = Date.now();
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      content = await generateOnce(c, m, l);
      break;
    } catch (err) {
      const status = err.providerStatus;
      const invalid =
        err instanceof z.ZodError ||
        err instanceof SyntaxError ||
        err.message === "Empty generation";
      const transient =
        invalid ||
        [500, 502, 503, 504].includes(status) ||
        (err instanceof TypeError && err.message === "fetch failed");
      console.warn("Lesson generation failed", {
        attempt,
        providerStatus: status,
        type: err.name,
      });
      if (transient && attempt === 1 && Date.now() - started < 30000) {
        await new Promise((resolve) => setTimeout(resolve, 1000));
        continue;
      }
      const message =
        status === 429
          ? "AI generation has reached its usage limit. Please try again later."
          : invalid
            ? "The AI returned an incomplete lesson. Please retry."
            : err.name === "TimeoutError"
              ? "Lesson generation took too long. Please retry."
              : "Could not generate this lesson. Please try again shortly.";
      return res.status(status === 429 ? 429 : 502).json({ error: message });
    }
  }

  res.json(content);
});
app.use("/api", (_, res) => res.sendStatus(404));
app.use(express.static("client/dist"));
app.get("/{*path}", (_, res) =>
  res.sendFile(resolve("client/dist/index.html")),
);
app.use(finishStream);
app.use((err, req, res, next) => {
  const status =
    err instanceof z.ZodError &&
    !err.issues.some((i) => ["modules", "quiz", "text"].includes(i.path[0]))
      ? 400
      : err.status ||
        (err.providerStatus === 429
          ? 429
          : err.name === "TimeoutError"
            ? 504
            : 502);
  res.status(status).json({
    error:
      status === 400
        ? "Check your input."
        : status === 401
          ? "Please sign in again."
          : status === 413
            ? "Your request is too large. Try a smaller file."
            : status === 429 || err.providerStatus === 429
              ? "Request limit reached. Please try again later."
              : err.name === "TimeoutError"
                ? "The request timed out. Try again shortly."
                : "The server could not complete this request. Please try again shortly.",
  });
});
app.listen(
  env.PORT || 5000,
  secured && env.LOCAL_ONLY !== "true" ? "0.0.0.0" : "127.0.0.1",
  () => {
    console.log("Text to Learn ready");
    initAtlas();
    if (env.RENDER_GIT_COMMIT && env.MINILM_WARMUP !== "false")
      miniLM(["search readiness"], "health").catch(() =>
        console.warn("MiniLM warmup deferred"),
      );
  },
);
