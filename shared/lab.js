import { roadmap, retention } from "./adaptive.js";
export const groups = [
  ["Plan", ["reverse", "connect", "vault", "planner", "optimize"]],
  ["Explore", ["debate", "whatif", "panel", "podcast", "analogy"]],
  ["Apply", ["research", "project", "career", "industry"]],
  ["Team", ["team"]],
];
export const tools = {
  reverse: [
    "Reverse learning",
    "Work back from a deliverable to skills, daily tasks and milestones.",
    "What do you want to build, and by when?",
  ],
  connect: [
    "Course connections",
    "Find shared concepts, overlapping lessons and potential prerequisites across your courses.",
  ],
  vault: [
    "Knowledge vault",
    "Search all course notes, saved resources, imported sources and lessons.",
  ],
  planner: [
    "Study planner",
    "Set your available minutes for each day. Unfinished work rolls forward when you return.",
  ],
  optimize: [
    "Curriculum optimizer",
    "Detect gaps, adjust difficulty and test a different sequence without moving your quiz records.",
    "Optional goal or constraint",
  ],
  debate: [
    "Debate arena",
    "Take a position, defend it across rounds, then ask for an evaluation.",
    "Your opening argument or rebuttal",
  ],
  whatif: [
    "What if?",
    "Change an assumption. Compare the baseline with a hypothetical outcome.",
    "What should change?",
  ],
  panel: [
    "Professor panel",
    "Compare five perspectives and see where the explanations agree.",
    "Your question",
  ],
  podcast: [
    "Podcast",
    "Turn a lesson into a chaptered discussion or short revision recording.",
    "Optional focus",
  ],
  analogy: [
    "Explain through my interests",
    "Connect this lesson to something familiar and see where the analogy breaks down.",
    "An interest, activity or analogy",
  ],
  research: [
    "Research assistant",
    "Find publications by DOI and compare available abstracts. Only the search phrase goes to Crossref.",
    "Research topic or DOI",
  ],
  project: [
    "Project mentor",
    "Plan a project or review a public GitHub file or pasted implementation against your milestones.",
    "Goal, milestone or pasted code",
  ],
  career: [
    "Career gap analysis",
    "Compare your experience with a job description and create a practice plan.",
    "Skills, résumé excerpt or portfolio summary",
  ],
  industry: [
    "Real-world applications",
    "Study an industry case, implementation trade-offs and a practice challenge.",
    "Optional industry or use case",
  ],
  team: [
    "Learning team",
    "Eight specialist roles use your current course and scores to produce one reviewed learning plan.",
    "A goal for this study session",
  ],
};
export const flat = (c) => c.modules.flatMap((m) => m.lessons);
export const lessonUrl = (id, i) =>
  "/courses/" +
  encodeURIComponent(id) +
  "/module/" +
  Math.floor(i / 3) +
  "/lesson/" +
  (i % 3);
const stop = new Set(
  "the and for with into from how what your this are using introduction lesson understanding fundamentals basics learning through guide to of in as an by on at is its it their about you and or understand introduce identify apply define recognize explain describe compare distinguish demonstrate explore learn explain analyze different examples common use methods important role importance key concept concepts principles basic advanced first example these each practical foundation process simple real world essential core new main".split(
    " ",
  ),
);
function terms(s) {
  return [
    ...new Set(
      (s.toLowerCase().match(/[\p{L}\p{N}+#]+/gu) || []).filter(
        (t) => t.length > 1 && !stop.has(t),
      ),
    ),
  ];
}
export function links(courses, c, i) {
  const source = flat(c)[i];
  if (!source) return [];
  const describe = (x) =>
    terms([x.title, ...(x.topics || []), ...(x.objectives || [])].join(" "));
  const words = describe(source);
  return courses
    .filter((x) => x.id !== c.id)
    .flatMap((x) =>
      flat(x).map((l, n) => {
        const target = describe(l),
          common = words.filter((w) => target.includes(w));
        const headings = terms(
          source.title +
            " " +
            l.title +
            " " +
            (source.topics || []).join(" ") +
            " " +
            (l.topics || []).join(" "),
        );
        const score =
          common.length >= 2 || common.some((t) => headings.includes(t))
            ? common.length / Math.max(1, new Set([...target, ...words]).size)
            : 0;
        return {
          course: x.title,
          title: l.title,
          href: lessonUrl(x.id, n),
          common,
          score,
          kind:
            score >= 0.55
              ? "Overlap"
              : x.done.includes(n)
                ? "Prior learning"
                : "Related lesson",
        };
      }),
    )
    .filter((x) => x.score)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
}
export function library(courses, query) {
  const words = terms(query).length
    ? terms(query)
    : query.trim()
      ? [query.toLowerCase().trim()]
      : [];
  const all = courses.flatMap((c) =>
    [
      ...(c.lab?.notes || []).map((n) => ({ ...n, kind: "Note" })),
      ...(c.sources || []).map((s) => ({
        title: s.name,
        text: s.text,
        kind: "Source",
      })),
      ...flat(c).map((l, i) => ({
        title: l.title,
        text: [l.text, l.exercise, ...(l.topics || [])]
          .filter(Boolean)
          .join(" "),
        href: lessonUrl(c.id, i),
        kind: "Lesson",
      })),
    ].map((x) => {
      const body = x.text || "",
        t = (x.title || "").toLowerCase(),
        b = body.toLowerCase();
      const matches = words.filter((w) => t.includes(w) || b.includes(w));
      const pos = Math.max(
        0,
        b.indexOf(matches.find((w) => b.includes(w)) || "") - 60,
      );
      return {
        ...x,
        course: c.title,
        courseId: c.id,
        excerpt: body.slice(pos, pos + 230),
        score: matches.reduce((n, w) => n + (t.includes(w) ? 3 : 1), 0),
      };
    }),
  );
  return all
    .filter((x) => !words.length || x.score)
    .sort((a, b) => b.score - a.score);
}
export function validOrder(order, n) {
  return (
    Array.isArray(order) &&
    order.length === n &&
    new Set(order).size === n &&
    order.every((x) => Number.isInteger(x) && x >= 0 && x < n)
  );
}
export function localDay(d) {
  return [
    d.getFullYear(),
    String(d.getMonth() + 1).padStart(2, "0"),
    String(d.getDate()).padStart(2, "0"),
  ].join("-");
}
export function schedule(courses, minutes, now = new Date()) {
  const slots = [],
    backlog = [];
  const work = courses
    .flatMap((c) => {
      const rows = roadmap(c, +now),
        order = c.lab?.order || [];
      return rows.map((row) => {
        const due = retention(c, row.index, +now)?.due;
        return {
          ...row,
          course: c.title,
          href: lessonUrl(c.id, row.index),
          deadline: (c.lab?.deadline ?? c.learning?.exam) || "9999-12-31",
          available: row.state === "Strong" ? due || Infinity : 0,
          position: validOrder(order, rows.length)
            ? order.indexOf(row.index)
            : row.index,
        };
      });
    })
    .sort(
      (a, b) =>
        a.deadline.localeCompare(b.deadline) ||
        Math.min(a.rank, 4) - Math.min(b.rank, 4) ||
        a.position - b.position,
    );
  for (let day = 0; day < 14; day++) {
    const date = new Date(now);
    date.setDate(date.getDate() + day);
    date.setHours(23, 59, 59, 999);
    let left = minutes[(date.getDay() + 6) % 7];
    while (left >= 15) {
      const i = work.findIndex((w) => w.available <= +date);
      if (i < 0) break;
      const [w] = work.splice(i, 1),
        time = Math.min(w.rank >= 4 && w.state !== "Strong" ? 30 : 15, left);
      const key = localDay(date);
      slots.push({
        ...w,
        date: key,
        time,
        late: key > w.deadline,
        activity:
          w.state === "Strong" || w.rank < 2
            ? "Review"
            : w.state === "Unchecked"
              ? "Practice"
              : "Study",
      });
      left -= time;
    }
  }
  const horizon = new Date(now);
  horizon.setDate(horizon.getDate() + 13);
  horizon.setHours(23, 59, 59, 999);
  backlog.push(...work.filter((x) => x.available <= +horizon));
  return { slots, backlog };
}
// Accept a one-based permutation only when it covers every lesson.
export function proposal(order, rows) {
  const n = rows.length;
  if (validOrder(order, n)) return { order };
  const oneBased = Array.isArray(order) ? order.map((i) => i - 1) : [];
  if (validOrder(oneBased, n)) return { order: oneBased };
  return { order: rows.map((r) => r.index), fallback: true };
}
