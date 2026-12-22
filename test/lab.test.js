import { test } from "node:test";
import assert from "node:assert/strict";
import {
  groups,
  tools,
  schedule,
  library,
  links,
  localDay,
  validOrder,
} from "../shared/lab.js";
import {
  records,
  githubFile,
  publicFile,
  coordinate,
  roles,
  prompts,
} from "../server/lab-tools.js";
const date = new Date(2026, 11, 21, 10);
const c = (id = "A") => ({
  id,
  title: id,
  done: [],
  learning: {},
  modules: [
    {
      lessons: ["Binary search", "Graphs", "Sorting"].map((title) => ({
        title,
        text: title + " foundations",
        quiz: [{ question: "Why?", options: ["A", "B"] }],
      })),
    },
  ],
});
test("All 15 tools reachable", () => {
  const all = groups.flatMap((x) => x[1]);
  assert.equal(new Set(all).size, 15);
  assert.deepEqual(all, Object.keys(tools));
  for (const k of Object.keys(prompts)) assert.ok(tools[k]);
});
test("Overlap connects different courses only", () => {
  const a = c(),
    b = c("B");
  const r = links([a, b], a, 0);
  assert.equal(r.length, 1);
  assert.equal(r[0].course, "B");
  assert.equal(r[0].kind, "Overlap");
});
test("Vault returns notes, sources and readings without assessment records", () => {
  const a = c();
  a.lab = { notes: [{ title: "My Graphs", text: "directed" }] };
  a.sources = [{ name: "Notes", text: "Graphs" }];
  assert.equal(library([a], "graphs").length, 3);
  assert.equal(library([a], "Why").length, 0);
});
test("Planner honors unavailable days and warns on deadlines", () => {
  const a = c();
  a.lab = { deadline: "2026-12-21" };
  const r = schedule([a], [0, 15, 0, 0, 0, 0, 0], date);
  assert.equal(r.slots[0].date, "2026-12-22");
  assert.equal(r.slots[0].late, true);
  assert.equal(r.backlog.length, 1);
});
test("Weak lessons rise above custom order without rewriting grades", () => {
  const a = c();
  a.lab = { order: [1, 0, 2] };
  a.learning.q2_0 = { correct: false, at: +date };
  const old = structuredClone(a);
  const r = schedule([a], Array(7).fill(60), date);
  assert.deepEqual(
    r.slots.map((x) => x.index),
    [2, 1, 0],
  );
  assert.deepEqual(a, old);
});
test("Unfinished tasks roll to a new day", () => {
  const a = c(),
    tomorrow = new Date(2026, 11, 22);
  assert.equal(
    schedule([a], Array(7).fill(30), tomorrow).slots[0].date,
    localDay(tomorrow),
  );
});
test("Only complete permutations qualify", () => {
  for (const a of [[1, 1], [0, 3], [0], [-1, 1]])
    assert.equal(validOrder(a, 2), false);
  assert.equal(validOrder([1, 0], 2), true);
});
test("Public source paths are constrained", () => {
  assert.equal(
    githubFile("org/repo/src/main.cpp"),
    "https://api.github.com/repos/org/repo/contents/src/main.cpp",
  );
  for (const f of [
    "https://example.org/a.cpp",
    "org/repo/.env",
    "org/repo/../x.py",
  ])
    assert.throws(() => githubFile(f));
});
test("Scholarly metadata preserves DOI and missing evidence", () => {
  const rows = records([
    { DOI: "10.1234/article", title: ["Study"] },
    { DOI: "invalid", title: ["Other"] },
  ]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].abstract, "");
});
test("All eight agents receive preceding evidence", async () => {
  const out = await coordinate(async (role, task, prior) => {
    assert.equal(roles[prior.length][0], role);
    return role + " done";
  });
  assert.equal(out.length, 8);
  assert.equal(out.at(-1).role, "Mentor");
});
test("Orchestration stops on a failed stage", async () => {
  let n = 0;
  await assert.rejects(
    coordinate(async () => {
      if (++n === 3) throw Error("offline");
      return "ok";
    }),
  );
  assert.equal(n, 3);
});
test("Learning objectives alone cannot link unrelated subjects", () => {
  const a = c(),
    b = c("B");
  a.modules[0].lessons = [
    { title: "Orion", objectives: ["Understand the role of stars in the sky"] },
  ];
  b.modules[0].lessons = [
    {
      title: "Plant cells",
      objectives: ["Understand the role of cells in photosynthesis"],
    },
  ];
  assert.deepEqual(links([a, b], a, 0), []);
});
test("Public file reader uses the contents endpoint if raw delivery fails", async (t) => {
  const urls = [];
  t.mock.method(globalThis, "fetch", async (url) => {
    urls.push(url);
    return urls.length === 1
      ? new Response("", { status: 503 })
      : new Response("export const a=1");
  });
  assert.equal(await publicFile("org/repo/src/main.js"), "export const a=1");
  assert.deepEqual(urls, [
    "https://raw.githubusercontent.com/org/repo/HEAD/src/main.js",
    "https://api.github.com/repos/org/repo/contents/src/main.js",
  ]);
});
test("Optimizer accepts complete numberings and uses adaptive ranks for incomplete proposals", async () => {
  const { proposal } = await import("../shared/lab.js");
  const rows = [{ index: 2 }, { index: 1 }, { index: 0 }];
  assert.deepEqual(proposal([2, 1, 3], rows), { order: [1, 0, 2] });
  assert.deepEqual(proposal([0, 2, 1], rows), { order: [0, 2, 1] });
  assert.deepEqual(proposal([2, 2, 1], rows), {
    order: [2, 1, 0],
    fallback: true,
  });
});
