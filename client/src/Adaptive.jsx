import { Confidence, Insight } from "./Focus";
import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Route, ArrowRight, Sparkles } from "lucide-react";
import { roadmap } from "../../shared/adaptive";
import "./adaptive.css";

function Check({ c, index, learn }) {
  const base = index === undefined;
  const session = c.learning?.[base ? "placement" : "practice" + index];
  const [busy, wait] = useState(false),
    [error, fail] = useState(""),
    [confidence, rate] = useState({}),
    [picks, pick] = useState({}),
    [submitted, show] = useState(false);
  const results = base
    ? c.modules.map((_, n) => c.learning?.["base" + n])
    : [c.learning?.["review" + index]];
  async function run() {
    wait(true);
    fail("");
    try {
      await learn(
        c,
        session
          ? {
              type: "submit",
              index,
              token: session.token,
              confidence: session.questions.map((_, n) => confidence[n]),
              picks: session.questions.map((_, n) => picks[n]),
            }
          : { type: "prepare", index },
      );
      show(!!session);
      pick({});
      rate({});
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="ad-check">
      {session &&
        session.questions.map((q, n) => (
          <fieldset key={session.token + n} disabled={busy}>
            <legend>
              {n + 1}. {q.question}
            </legend>
            {q.options.map((o, j) => (
              <label key={j}>
                <input
                  type="radio"
                  name={session.token + n}
                  checked={picks[n] === j}
                  onChange={() => pick((old) => ({ ...old, [n]: j }))}
                />
                {o}
              </label>
            ))}
            <Confidence
              disabled={busy}
              value={confidence[n]}
              onChange={(v) => rate((old) => ({ ...old, [n]: v }))}
            />
          </fieldset>
        ))}
      {!session && results[0] && (
        <details key={results[0].at} open={submitted || !base}>
          <summary>
            {base
              ? "Starting check · " +
                results.filter((x) => x?.correct).length +
                " / " +
                results.length
              : "Last practice · " +
                (results[0].correct ? "Correct" : "Review needed")}
          </summary>
          {results.map(
            (x, n) =>
              x && (
                <p key={n}>
                  <b>
                    {x.correct ? "Correct" : "Review"} · {x.topic}
                  </b>
                  <br />
                  <Insight result={x} />
                  {x.explanation}
                </p>
              ),
          )}
        </details>
      )}
      <button
        className="ad-action"
        disabled={
          busy ||
          (!!session &&
            session.questions.some(
              (_, n) => picks[n] === undefined || !confidence[n],
            ))
        }
        onClick={run}
      >
        <Sparkles />
        {busy
          ? session
            ? "Saving…"
            : "Preparing questions…"
          : session
            ? "Update my path"
            : base
              ? results[0]
                ? "Retake starting check"
                : "Check my starting level"
              : "Try a fresh AI question"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function Next({ row, url }) {
  return (
    <Link className="ad-next" to={url(row.index)}>
      <span>
        <small>
          {row.state} · Lesson {row.index + 1}
        </small>
        <strong>{row.title}</strong>
        <span>{row.reason}</span>
        {row.forecast && (
          <small>
            Estimated mastery {Math.round(100 * row.forecast.mastery)}% · Next
            answer {Math.round(100 * row.forecast.predicted)}% likely correct ·{" "}
            {row.forecast.attempts}{" "}
            {row.forecast.attempts === 1 ? "observation" : "observations"}
            {row.forecast.legacy ? " · Saved quiz grades" : ""}
          </small>
        )}
      </span>
      <ArrowRight />
    </Link>
  );
}
export function Roadmap({ c, url, learn }) {
  const rows = roadmap(c),
    strong = rows.filter((x) => x.state === "Strong").length;
  return (
    <section className="ad-panel" aria-label="Personalized learning path">
      <div className="ad-title">
        <Route /> Your learning path{" "}
        <span>
          {strong} / {rows.length} strong
        </span>
      </div>
      <p>
        Start with one question per module. Quiz answers refine your path as you
        learn. Within each priority, practice weaker skills first. Bayesian
        estimates use initial answers and fresh checks from the last 240 events.
        For lessons without recorded events, estimates use saved quiz grades and
        skip corrections.
      </p>
      <Check {...{ c, learn }} />
      <h3>
        {strong === rows.length ? "All lessons strong" : "Recommended next"}
      </h3>
      <Next row={rows[0]} url={url} />
      <details>
        <summary>Full roadmap · {rows.length} lessons</summary>
        <p>
          Missed questions come first. Corrected mistakes need a fresh check.
          Confident misses get priority. Review intervals change with mistakes
          and successful practice.
        </p>
        {rows.map((row) => (
          <Next key={row.index} row={row} url={url} />
        ))}
      </details>
    </section>
  );
}
export function Coaching({ c, index, url, learn }) {
  const rows = roadmap(c),
    row = rows.find((x) => x.index === index);
  const next = rows[0];
  return (
    <section className="ad-panel" aria-label="Lesson coaching">
      <div className="ad-title">
        <Route />
        {row.state}
        <span>
          {row.correct} / {row.total} correct
        </span>
      </div>
      <p aria-live="polite">{row.reason}</p>
      {row.missed >= 0 && (
        <p>
          <b>Review tip</b> ·{" "}
          {
            c.modules.flatMap((m) => m.lessons)[index].quiz[row.missed]
              .explanation
          }
        </p>
      )}
      {(row.answered === row.total || c.learning?.["practice" + index]) && (
        <Check {...{ c, index, learn }} />
      )}
      {next.index !== index && (
        <>
          <h3>Recommended next</h3>
          <Next row={next} url={url} />
        </>
      )}
      <Link className="ad-back" to={"/course/" + c.id}>
        View full learning path →
      </Link>
    </section>
  );
}
