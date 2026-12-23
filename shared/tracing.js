// Each lesson represents one skill. Do not count a correction as new evidence.
export function traceSkills(learning = {}) {
  const skills = new Map();
  function observe(index, correct, legacy) {
    const previous = skills.get(index);
    const prior = previous?.mastery ?? 0.25;
    const known = prior * (correct ? 0.9 : 0.1);
    const unknown = (1 - prior) * (correct ? 0.25 : 0.75);
    const posterior = known / (known + unknown);
    const mastery = posterior + (1 - posterior) * 0.12;
    skills.set(index, {
      mastery,
      predicted: 0.25 + 0.65 * mastery,
      delta: mastery - prior,
      attempts: (previous?.attempts || 0) + 1,
      ...(legacy ? { legacy: true } : {}),
    });
  }
  const recorded = new Set();
  for (const event of learning.timeline || []) {
    for (const a of event.answers || []) {
      if (
        !Number.isSafeInteger(a.index) ||
        a.index < 0 ||
        typeof a.correct !== "boolean"
      )
        continue;
      recorded.add(a.index);
      if (a.first !== false) observe(a.index, a.correct, false);
    }
  }
  // Older courses saved a grade per item without a timeline. Prefer events
  // whenever present for a lesson. Skip corrected or ambiguous grades.
  const grades = [];
  for (const [key, g] of Object.entries(learning)) {
    const match = /^q(\d+)_(\d+)$/.exec(key);
    if (
      !match ||
      typeof g?.correct !== "boolean" ||
      recorded.has(Number(match[1]))
    )
      continue;
    if ((g.attempts ?? 1) !== 1 || (g.missed && g.correct)) continue;
    grades.push({
      index: Number(match[1]),
      n: Number(match[2]),
      at: g.at || 0,
      correct: g.correct,
    });
  }
  grades.sort((a, b) => a.at - b.at || a.n - b.n);
  for (const g of grades) observe(g.index, g.correct, true);
  return skills;
}
