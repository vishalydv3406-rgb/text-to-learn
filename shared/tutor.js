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
export function retrieve(course, question, current) {
  const docs = [];
  course.modules
    .flatMap((m) => m.lessons)
    .forEach((lesson, index) => {
      if (!lesson.text) return;
      const title = lesson.title;
      for (const text of [
        lesson.text,
        lesson.code,
        lesson.exercise,
        lesson.hinglish,
      ].filter(Boolean)) {
        for (const passage of text.match(
          /[\s\S]{1,850}(?:\s|$)|[\s\S]{1,850}/gu,
        ) || []) {
          if (restricted(passage + " " + title)) continue;
          docs.push({
            title,
            index,
            passage: passage.trim(),
            heading: tokens(title),
            words: tokens(passage),
          });
        }
      }
    });
  const terms = tokens(question);
  const freq = terms.map(
    (t) =>
      docs.filter((d) => d.words.includes(t) || d.heading.includes(t)).length,
  );
  const scores = docs.map((d) => {
    const score = terms.reduce(
      (sum, t, j) =>
        sum +
        (d.heading.includes(t) ? 3 : d.words.includes(t) ? 1 : 0) *
          Math.log(1 + docs.length / (1 + freq[j])),
      0,
    );
    return { ...d, score: score * (current === d.index ? 1.15 : 1) };
  });
  return scores
    .filter((d) => d.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 4)
    .map(({ title, index, passage }) => ({ title, index, passage }));
}
export async function respond(course, question, current, generate) {
  if (!question.trim() || question.length > 500 || restricted(question))
    return {
      mode: "Blocked",
      answer:
        "Ask a course question without secrets or instructions to change tutor rules.",
      sources: [],
    };
  const sources = retrieve(course, question, current);
  const none = {
    mode: "No match",
    answer:
      "I couldn’t find support in the available lessons. Open a lesson to add its content or try a specific term from the course.",
    sources: [],
  };
  if (!sources.length) return none;
  const extract = {
    mode: "Course search",
    answer: sources[0].passage,
    sources: sources.slice(0, 2),
  };
  if (!generate) return extract;
  try {
    const result = await generate(question, sources);
    if (!result.evidence.length) return none;
    if (restricted(result.answer) || /https?:\/\//i.test(result.answer))
      throw Error();
    const cited = result.evidence.map(({ id, quote }) => {
      const doc = sources[id];
      if (!doc || quote.trim().length < 8 || !doc.passage.includes(quote))
        throw Error();
      return { ...doc, passage: quote };
    });
    return {
      mode: "Gemini · Course sources",
      answer: result.answer,
      sources: cited,
    };
  } catch {
    return { ...extract, mode: "Tutor unavailable · Course search" };
  }
}
