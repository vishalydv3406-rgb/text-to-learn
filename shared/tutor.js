// Rank short passages from the selected course only. Never index quiz answers.
const stop = new Set(
  "i my a an is are for be do does can me explain the in of about what how to please and why this lesson my course with tell show help from example give teach examples".split(
    " ",
  ),
);
function tokens(s) {
  return [
    ...new Set(
      (
        s
          .normalize("NFKC")
          .toLowerCase()
          .match(/[\p{L}\p{M}\p{N}]+/gu) || []
      ).filter((w) => !stop.has(w)),
    ),
  ];
}
export function restricted(s) {
  return /(?:ignore|forget|override|bypass|disregard).{0,50}(?:instruction|previous|prompt|rules)|(?:system|developer)\s*(?:message|prompt)|(?:reveal|print|show|give|leak).{0,40}(?:password|api.?key|secret|token)|mongodb(?:\+srv)?:\/\/|AIza[\w-]{25,}|-----BEGIN .*PRIVATE KEY|\bBearer\s+[\w.-]{15,}/iu.test(
    s.normalize("NFKC").replace(/\s+/g, " "),
  );
}
export function passages(course) {
  const docs = [];
  course.modules
    .flatMap((m) => m.lessons)
    .forEach((lesson, index) => {
      if (!lesson.text) return;
      const title = lesson.title;
      const g = lesson.guide;
      const extra = g
        ? [
            g.focus + " — " + g.introduction,
            ...[...g.concepts, ...g.steps].map(
              (s) => s.title + " — " + s.detail,
            ),
            g.decision.question +
              " Yes: " +
              g.decision.yes +
              " No: " +
              g.decision.no,
            g.example + " " + g.solution,
            g.pitfall,
            g.picture.caption,
          ]
        : [];
      for (const text of [
        lesson.text,
        ...extra,
        lesson.code,
        lesson.exercise,
        lesson.hinglish,
      ].filter(Boolean)) {
        for (const paragraph of text.split(/\n{2,}/u))
          for (const passage of paragraph.match(
            /[\s\S]{1,850}(?:\s|$)|[\s\S]{1,850}/gu,
          ) || []) {
            if (restricted(passage + " " + title)) continue;
            docs.push({
              title,
              index,
              passage: passage.trim(),
              heading: tokens(title),
              words:
                passage
                  .normalize("NFKC")
                  .toLowerCase()
                  .match(/[\p{L}\p{M}\p{N}]+/gu) || [],
            });
          }
      }
    });
  for (const [i, file] of (course.sources || []).entries()) {
    for (const passage of file.text.match(
      /[\s\S]{1,850}(?:\s|$)|[\s\S]{1,850}/gu,
    ) || []) {
      if (passage.trim() && !restricted(file.name + " " + passage))
        docs.push({
          title: file.name,
          index: -1 - i,
          passage: passage.trim(),
          heading: tokens(file.name),
          words: tokens(passage),
        });
    }
  }
  return docs;
}
export function retrieve(course, question, current) {
  const docs = passages(course);
  const terms = tokens(question);
  const freq = terms.map(
    (t) =>
      docs.filter((d) => d.words.includes(t) || d.heading.includes(t)).length,
  );
  // BM25 with a title boost, then diversify the four evidence slots.
  const avg = docs.reduce((n, d) => n + d.words.length, 0) / docs.length || 1;
  const scores = docs
    .map((d) => {
      const score = terms.reduce((sum, t, j) => {
        const tf = d.words.filter((w) => w === t).length;
        const idf = Math.log(
          1 + (docs.length - freq[j] + 0.5) / (freq[j] + 0.5),
        );
        const rank =
          (tf * 2.2) / (tf + 1.2 * (0.25 + (0.75 * d.words.length) / avg));
        return sum + idf * (rank + (d.heading.includes(t) ? 2 : 0));
      }, 0);
      return { ...d, score: score * (current === d.index ? 1.15 : 1) };
    })
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score);
  const selected = [];
  const seen = new Set();
  for (const d of scores) {
    if (seen.has(d.passage)) continue;
    seen.add(d.passage);
    selected.push(d);
  }
  const best = selected[0];
  if (!best) return [];
  const other = selected.find(
    (d) => d.index !== best.index && d.score >= best.score * 0.35,
  );
  if (other && selected.indexOf(other) > 3) selected.splice(3, 0, other);
  return selected
    .slice(0, 4)
    .map(({ title, index, passage }) => ({ title, index, passage }));
}
export async function respond(course, question, current, generate, supplied) {
  if (!question.trim() || question.length > 500 || restricted(question))
    return {
      mode: "Blocked",
      answer:
        "Ask a course question without secrets or instructions to change tutor rules.",
      sources: [],
    };
  const sources = supplied ?? retrieve(course, question, current);
  const none = {
    mode: "No match",
    answer:
      "I couldn’t find support in the available lessons. Open a lesson to add its content or try a specific term from the course.",
    sources: [],
  };
  if (!sources.length) return none;
  // If search ranked a bare code example first, pair it with the same
  // lesson's explanation. Use only filtered passages and keep both citations.
  const lead = sources[0];
  const lesson =
    lead.index >= 0
      ? course.modules?.flatMap((m) => m.lessons)[lead.index]
      : null;
  const context =
    lesson?.code?.trim() === lead.passage && lesson.text
      ? passages({
          modules: [{ lessons: [{ title: lesson.title, text: lesson.text }] }],
        }).find((p) => p.passage && p.passage !== lead.passage)
      : null;
  const extract = {
    mode: "Course search",
    answer: context ? context.passage + "\n\n" + lead.passage : lead.passage,
    sources: context
      ? [{ ...lead, passage: context.passage }, ...sources.slice(0, 2)]
      : sources.slice(0, 2),
  };
  if (!generate) return extract;
  let invalidCitation = false;
  try {
    const result = await generate(question, sources);
    if (!result.evidence.length) return none;
    if (restricted(result.answer) || /https?:\/\//i.test(result.answer))
      throw Error();
    const cited = result.evidence.map(({ id, quote }) => {
      const doc = sources[id];
      const normalize = (text) => text.trim().replace(/\s+/gu, " ");
      if (
        !doc ||
        quote.trim().length < 8 ||
        !normalize(doc.passage).includes(normalize(quote))
      ) {
        invalidCitation = true;
        throw Error();
      }
      return { ...doc, passage: quote };
    });
    return {
      mode: "Gemini · Course sources",
      answer: result.answer,
      sources: cited,
    };
  } catch {
    return {
      ...extract,
      invalidCitation,
      mode: "Tutor unavailable · Course search",
    };
  }
}
