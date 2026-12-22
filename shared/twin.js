import { retention } from "./adaptive.js";
export const formats = {
  text: "Text",
  diagram: "Diagram",
  example: "Example",
  exercise: "Exercise",
};
export const day = 86400000;
export function calibration(result) {
  if (!result?.confidence) return "";
  return result.correct
    ? result.confidence === "high"
      ? "Strong understanding"
      : "Uncertain knowledge"
    : result.confidence === "high"
      ? "Possible misconception"
      : "Knowledge gap";
}
export function guidance(result) {
  if (!result?.confidence) return "";
  if (result.correct)
    return result.confidence === "high"
      ? "Apply this rule to a new example."
      : "Explain why the other choices fail before moving on.";
  return result.confidence === "high"
    ? "Compare your assumption with the correct rule. Find a case where your choice fails."
    : "Review the basic definition, then work through one example.";
}
export function concepts(c, now = Date.now()) {
  const a = c.learning || {};
  return c.modules
    .flatMap((m) => m.lessons)
    .map((item, index) => {
      const quiz = item.quiz || [];
      const answers = quiz
        .map((q, n) => a["q" + index + "_" + n])
        .filter(Boolean);
      const review = a["review" + index];
      const r = retention(c, index, now);
      const score = answers.reduce(
        (sum, v) =>
          sum +
          (!v.correct
            ? 0
            : v.missed && !(review?.correct && review.at >= v.lastMiss)
              ? 0.6
              : 1),
        0,
      );
      const mastery = answers.length
        ? (score + Number(!!review?.correct)) / (quiz.length + Number(!!review))
        : null;
      const evidence = review ? [...answers, review] : answers;
      return {
        index,
        title: item.title,
        mastery,
        interval: r?.interval,
        at: r?.at,
        recall: r?.recall,
        answered: answers.length,
        total: quiz.length,
        misses: evidence.reduce(
          (n, x) =>
            n +
            (x.attempts != null ? x.attempts - x.successes : Number(x.missed)),
          0,
        ),
        urgent: evidence.some((x) => x.confidence === "high" && !x.correct),
        uncertain: evidence.some((x) => x.confidence === "low" && x.correct),
      };
    });
}
export function readiness(rows, at) {
  if (!rows.some((r) => r.mastery != null)) return null;
  return (
    rows.reduce(
      (s, r) =>
        s +
        (r.mastery == null
          ? 0
          : r.mastery *
            Math.pow(0.8, Math.max(0, at - r.at) / (day * r.interval))),
      0,
    ) / rows.length
  );
}
export function history(c) {
  return c.learning?.timeline || [];
}
export function profile(courses, now = Date.now()) {
  const rows = courses.flatMap((c) =>
    concepts(c, now).map((row) => ({ ...row, course: c.id })),
  );
  const attempts = courses
    .flatMap((c) => history(c))
    .sort((a, b) => a.at - b.at)
    .flatMap((event) => event.answers);
  const styles = Object.keys(formats).map((key) => {
    let count = 0,
      correct = 0;
    for (const c of courses) {
      const saved = c.learning?.formatScores?.[key];
      if (saved) {
        count += saved.count;
        correct += saved.correct;
      } else {
        const list = history(c)
          .flatMap((e) => e.answers)
          .filter((x) => x.format === key && x.first);
        count += list.length;
        correct += list.filter((x) => x.correct).length;
      }
    }
    return {
      key,
      seconds: courses.reduce((n, c) => n + (c.learning?.study?.[key] || 0), 0),
      count,
      correct,
      rate: count ? correct / count : null,
    };
  });
  const tried = rows.filter((r) => r.mastery != null);
  const accuracy = tried.length
    ? tried.reduce(
        (n, r) => n + Math.min(1, (r.mastery * r.total) / r.answered),
        0,
      ) / tried.length
    : null;
  const measured = styles.filter((x) => x.count >= 2);
  const best = measured.sort(
    (a, b) => b.rate - a.rate || b.seconds - a.seconds,
  )[0];
  const preference = styles.slice().sort((a, b) => b.seconds - a.seconds)[0];
  const format =
    best?.key || (preference?.seconds >= 30 ? preference.key : "text");
  const urgent = rows.some((r) => r.urgent);
  const foundation = urgent || (accuracy !== null && accuracy < 0.55);
  const advanced =
    !urgent &&
    tried.filter((r) => r.answered === r.total).length >= 2 &&
    accuracy >= 0.85;
  const practice = foundation ? 35 : advanced ? 70 : 50;
  const first = styles.reduce((n, x) => n + x.count, 0),
    seconds = styles.reduce((n, x) => n + x.seconds, 0);
  return {
    rows,
    attempts,
    styles,
    format,
    practice,
    seconds,
    speed: first && seconds ? seconds / first : null,
    coverage: tried.length,
    pace: foundation ? "Guided" : advanced ? "Challenge" : "Balanced",
    strategy: foundation
      ? "Break the rule into small steps and correct one mistake at a time."
      : advanced
        ? "Try a transfer problem before reading the solution."
        : "Alternate a short explanation with a worked problem.",
    difficulty: foundation
      ? "Beginner"
      : advanced
        ? "Advanced"
        : "Intermediate",
    reason: best
      ? "Based on first attempts in formats with at least two answers."
      : format !== "text"
        ? "Based on recent study time."
        : "Try different formats to personalize future lessons.",
  };
}
export function snapshot(c, answers, now = Date.now()) {
  const rows = concepts(c, now);
  return {
    at: now,
    readiness: readiness(rows, now),
    levels: rows.map((r) =>
      r.mastery == null ? null : Math.round(100 * r.mastery * r.recall),
    ),
    answers,
  };
}
export function tutorPlan(c) {
  const p = profile([c]);
  if (!p.coverage && p.seconds < 30) return "";
  const focus = {
    text: "Explain in short paragraphs.",
    diagram: "Give a clear visual sequence using arrows between concepts.",
    example: "Lead with an applied example.",
    exercise: "Lead with a practical task, then show the reasoning.",
  };
  return (
    " Adapt the lesson to this learning profile. " +
    p.pace +
    " pace. " +
    p.strategy +
    " " +
    focus[p.format] +
    " Aim for " +
    p.practice +
    "% applied practice and " +
    (100 - p.practice) +
    "% theory. "
  );
}
