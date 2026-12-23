import { traceSkills } from "./tracing.js";
export function needsConfirmation(answers, review) {
  if (review?.correct && review.confidence === "low") return true;
  return answers.some(
    (v) =>
      v?.correct &&
      v.confidence === "low" &&
      (!review?.correct || review.at < v.at),
  );
}
// Derive the roadmap from per-question evidence, never from completion alone.
export function roadmap(c, now = Date.now()) {
  const skills = traceSkills(c.learning);
  const a = c.learning || {};
  const rows = c.modules
    .flatMap((m) => m.lessons)
    .map((lesson, index) => {
      const base = a["base" + Math.floor(index / 3)];
      const quiz = lesson.quiz || [];
      const answers = quiz.map((q, n) => a["q" + index + "_" + n]);
      const answered = answers.filter(Boolean).length;
      const correct = answers.filter((x) => x?.correct).length;
      const confidentMiss = answers.findIndex(
        (x) => x && !x.correct && x.confidence === "high",
      );
      const missed =
        confidentMiss >= 0
          ? confidentMiss
          : answers.findIndex((x) => x && !x.correct);
      const fixed = answers.some((x) => x?.missed);
      const review = a["review" + index];
      const complete = answered > 0 && answered === quiz.length;
      let state = "New",
        reason = "Build the next skill in your course.",
        rank = 5;
      if (missed >= 0) {
        state = "Review";
        rank = 0;
        reason =
          "Revisit question " + (missed + 1) + ": " + quiz[missed].question;
      } else if (review && !review.correct) {
        state = "Review";
        rank = 0;
        reason = "Practice again: " + review.topic;
      } else if (answered && !complete) {
        state = "In progress";
        rank = 2;
        reason =
          "Finish the remaining " +
          (quiz.length - answered) +
          " quiz question(s).";
      } else if (complete) {
        const latestMiss = Math.max(0, ...answers.map((x) => x.lastMiss || 0));
        if (fixed && (!review?.correct || review.at < latestMiss)) {
          state = "Verify";
          rank = 1;
          reason =
            "You corrected an earlier mistake. Try a different question to check your understanding.";
        } else {
          const due = retention(c, index, now).due;
          if (now >= due) {
            state = "Due";
            rank = 1;
            reason = "Check what you remember with a fresh question.";
          } else {
            state = "Strong";
            rank = 9;
            reason =
              "All quiz answers correct. Review again " +
              new Date(due).toLocaleDateString(undefined, {
                month: "short",
                day: "numeric",
              }) +
              ".";
          }
        }
      } else if (c.done.includes(index)) {
        state = "Unchecked";
        rank = 6;
        reason = "Completed without recorded quiz evidence.";
      } else if (index % 3 === 0 && base) {
        state = base.correct ? "Familiar" : "Focus";
        rank = base.correct ? 7 : 3;
        reason = base.correct
          ? "Your starting check suggests prior knowledge. Confirm it with the lesson quiz."
          : "Your starting check flagged " + base.topic + ".";
      }
      if (
        confidentMiss >= 0 ||
        (review?.confidence === "high" && !review.correct)
      ) {
        rank = -1;
        reason = "Possible misconception. " + reason;
      } else if (state === "Strong" && needsConfirmation(answers, review)) {
        state = "Verify";
        rank = 1;
        reason =
          "You answered correctly with low confidence. Check your reasoning with a fresh question.";
      }
      const forecast = skills.get(index);
      return {
        forecast,
        index,
        title: lesson.title,
        state,
        reason,
        rank,
        answered,
        correct,
        missed,
        total: quiz.length,
      };
    });
  return rows.sort(
    (a, b) =>
      a.rank - b.rank ||
      (a.forecast?.predicted ?? 1) - (b.forecast?.predicted ?? 1) ||
      a.index - b.index,
  );
}
export function grade(question, pick, previous, now = Date.now()) {
  if (!Number.isInteger(pick) || pick < 0 || pick >= question.options.length)
    throw RangeError("Invalid option");
  const correct = pick === question.answer;
  return {
    attempts: (previous?.attempts ?? (previous ? 1 : 0)) + 1,
    successes:
      (previous?.successes ?? Number(!!previous?.correct)) + Number(correct),
    pick,
    correct,
    at: now,
    missed: !correct || !!previous?.missed,
    lastMiss: correct ? previous?.lastMiss || 0 : now,
    topic: question.topic || question.question,
  };
}
export function retention(c, index, now = Date.now()) {
  const a = c.learning || {},
    review = a["review" + index];
  const rows = Object.entries(a)
    .filter(([k]) => k.startsWith("q" + index + "_"))
    .map(([, v]) => v);
  if (review) rows.push(review);
  if (!rows.length) return null;
  const at = Math.max(...rows.map((r) => r.at));
  const misses = rows.filter((r) => r.missed).length;
  const confirmed =
    review?.correct && review.at >= at && !needsConfirmation(rows, review);
  const interval = Math.min(
    60,
    ((confirmed ? 7 : 2) *
      Math.pow(
        1.7,
        confirmed ? Math.max(0, (review?.successes || 0) - 1) : 0,
      )) /
      (1 + misses * 0.35 + rows.filter((r) => !r.correct).length),
  );
  const span = interval * 86400000;
  return {
    at,
    interval,
    due: at + span,
    recall: Math.pow(0.8, Math.max(0, now - at) / span),
  };
}
