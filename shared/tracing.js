// Bayesian knowledge tracing. Treat a lesson as one skill. A repeated
// submission on the same quiz item isn't independent evidence.
export function traceSkills(learning = {}) {
  const skills = new Map();
  for (const event of learning.timeline || []) {
    for (const a of event.answers || []) {
      if (a.first === false || typeof a.correct !== "boolean") continue;
      const last = skills.get(a.index);
      const prior = last?.mastery ?? 0.25;
      const known = prior * (a.correct ? 0.9 : 0.1);
      const unknown = (1 - prior) * (a.correct ? 0.25 : 0.75);
      const posterior = known / (known + unknown);
      const mastery = posterior + (1 - posterior) * 0.12;
      skills.set(a.index, {
        mastery,
        predicted: 0.25 + 0.65 * mastery,
        delta: mastery - prior,
        attempts: (last?.attempts || 0) + 1,
      });
    }
  }
  return skills;
}
