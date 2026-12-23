import { passages, restricted } from "./tutor.js";

// Round-robin selection keeps one high-ranked passage per subquestion before
// filling the writer's remaining citation slots. Recheck course ownership by text.
export function pool(course, groups) {
  const valid = new Map(
    passages(course).map((d) => [JSON.stringify([d.index, d.passage]), d]),
  );
  const rows = [],
    seen = new Set();
  for (let i = 0; i < 4; i++)
    for (const group of groups) {
      const d = group[i];
      if (!d || seen.has(d.passage)) continue;
      const actual = valid.get(JSON.stringify([d.index, d.passage]));
      if (!actual) continue;
      const { index, title, passage } = actual;
      rows.push({ index, title, passage, ...(d.via ? { via: d.via } : {}) });
      seen.add(passage);
      if (rows.length === 4) return rows;
    }
  return rows;
}
export function queries(plan) {
  return [
    ...new Set(
      plan
        .map((q) => q.trim())
        .filter(
          (q) => q && q.length <= 180 && !restricted(q) && !/:\/\//.test(q),
        ),
    ),
  ].slice(0, 3);
}
export function gaps(c) {
  const a = c.learning || {};
  return c.modules
    .flatMap((m) => m.lessons)
    .flatMap((lesson, index) => {
      if (!lesson.text) return [];
      const flags = a["unclear" + index] || [];
      const review = a["review" + index];
      const since = Math.max(
        a["resolved" + index] || 0,
        review?.correct ? review.at || 0 : 0,
      );
      const mistakes = [];
      for (const [n, q] of (lesson.quiz || []).entries()) {
        const g = a["q" + index + "_" + n];
        if (g && (g.at || 0) > since && (g.missed || !g.correct))
          mistakes.push({
            question: q.question,
            wrong: g.correct ? undefined : q.options[g.pick],
            explanation: q.explanation,
          });
      }
      if (review && !review.correct && review.at > since)
        mistakes.push({
          question: review.question,
          explanation: review.explanation,
        });
      const chats = flags.filter((x) => x.at > since).length,
        count = mistakes.length + chats;
      if (!count) return [];
      return [{ index, title: lesson.title, mistakes, chats, count }];
    })
    .sort((a, b) => b.count - a.count);
}

// Only the reviewer-gated team can select complete passages by ID.
// Out-of-range IDs remain invalid so respond rejects the entire citation set.
export function attachEvidence({ answer, ids }, sources) {
  return {
    answer,
    evidence: [...new Set(ids)].map((id) => ({
      id,
      quote: sources[id]?.passage ?? "",
    })),
  };
}
