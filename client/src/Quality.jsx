import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import "./quality.css";
export function Review({ report: r }) {
  return (
    <details
      className={"checkReport " + (r.flagged ? "flag" : "")}
      open={r.flagged}
    >
      <summary>
        {r.flagged ? "Review needed" : "Sampled claims supported"} ·{" "}
        {r.claims.length} claims checked {r.revised ? "· Revised once" : ""}
      </summary>
      <p>{r.advice}</p>
      {r.claims.map((row, i) => (
        <article key={i}>
          <b>{row.status}</b> · {row.claim}
          {row.url && (
            <blockquote>
              “{row.quote}”{" "}
              <a href={row.url} target="_blank" rel="noreferrer">
                {new URL(row.url).hostname} ↗
              </a>
            </blockquote>
          )}
        </article>
      ))}
      <small>
        AI compares selected claims with public references. Missing evidence
        does not establish a claim is false. Check the full source before
        relying on it.
      </small>
    </details>
  );
}
export function Feedback({ trace, api }) {
  const [note, set] = useState("");
  async function send(e) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const fields = Object.fromEntries(
      [...data].filter(([, v]) => v).map(([k, v]) => [k, v === "yes"]),
    );
    set("Saving…");
    try {
      await api("quality/" + trace, "POST", fields);
      set("Feedback saved");
    } catch {
      set("Could not save. Try again.");
    }
  }
  return note === "Feedback saved" ? (
    <small>{note}</small>
  ) : (
    <details>
      <summary>Rate this answer</summary>
      <form className="judge" onSubmit={send}>
        {[
          ["helpful", "Helpful?"],
          ["relevant", "On topic?"],
          ["grounded", "Supported by the sources?"],
        ].map(([name, label]) => (
          <label key={name}>
            {label}{" "}
            <select required={name !== "grounded"} name={name}>
              <option value="">Unsure</option>
              <option value="yes">Yes</option>
              <option value="no">No</option>
            </select>
          </label>
        ))}
        <button>Save feedback</button>
        {note}
      </form>
    </details>
  );
}
const percent = (n) => (n == null ? "—" : Math.round(n * 100) + "%");
const usd = (n) => (n == null ? "—" : "$" + n.toFixed(5));
export function Quality({ api, courses }) {
  const [report, reportSet] = useState(null),
    [testing, testSet] = useState(false);
  async function benchmarkLive() {
    testSet(true);
    try {
      reportSet(await api("benchmark", "POST", {}));
    } catch (e) {
      reportSet({ error: e.message });
    } finally {
      testSet(false);
    }
  }
  const [data, show] = useState(),
    [err, error] = useState(""),
    [selected, pick] = useState(""),
    [all, globalScope] = useState(false),
    [refresh, load] = useState(0);
  useEffect(() => {
    let active = true;
    error("");
    show(null);
    api("quality" + (all ? "?all=1" : ""))
      .then((d) => {
        if (active) show(d);
      })
      .catch((e) => {
        if (active) error(e.message);
      });
    return () => {
      active = false;
    };
  }, [all, refresh]);
  if (!data)
    return (
      <main className="wrap">
        <p>{err || "Loading evaluations…"}</p>
        {err && <button onClick={() => load(refresh + 1)}>Retry</button>}
      </main>
    );
  const s = data.courses.find((x) => x.id === selected) || data.summary;
  const b = data.benchmark;
  return (
    <main className="wrap observatory">
      <Link to="/">← Home</Link>
      <div className="instrument">
        <small>
          {data.global ? "ADMIN · ALL LEARNERS" : "PERSONAL WORKSPACE"} / LAST
          30 DAYS
        </small>
        <h1>AI evaluation dashboard</h1>
        <div className="row">
          <select
            aria-label="Evaluation course"
            value={selected}
            onChange={(e) => pick(e.target.value)}
          >
            <option value="">All courses</option>
            {data.courses
              .filter((x) => x.id)
              .map((x) => (
                <option key={x.id} value={x.id}>
                  {courses.find((c) => c.id === x.id)?.title ||
                    "Course " + x.id.slice(0, 8)}
                </option>
              ))}
          </select>
          <button onClick={() => load(refresh + 1)}>Refresh</button>
          {data.admin && (
            <button
              onClick={() => {
                pick("");
                globalScope(!all);
              }}
            >
              {all ? "Personal view" : "Admin view"}
            </button>
          )}
        </div>
        <p>
          {s.calls} model requests · {s.tutors} tutor responses · {s.checked}{" "}
          sampled claims · {s.ratings} ratings
        </p>
      </div>
      <section className="instrument">
        <h2>Tutor benchmark</h2>
        <p>
          Three fixed programming questions test keyword retrieval and the live
          tutor team. Uses AI quota. No personal course data is sent.
        </p>
        <button disabled={testing} onClick={benchmarkLive}>
          {testing ? "Testing tutor…" : "Run live benchmark"}
        </button>
        {report?.error ? (
          <p role="alert">{report.error}</p>
        ) : (
          report && (
            <div role="status">
              <p>
                <b>{report.pass ? "Passed" : "Needs review"}</b> · Top result{" "}
                {report.top}/{report.n} · Answer and citation checks{" "}
                {report.correct}/{report.n} · Slowest {report.maxMs} ms ·
                Estimated {usd(report.cost)}
              </p>
              <p>
                {report.calls} model calls · {report.input} input /{" "}
                {report.output} output tokens · Forged citation{" "}
                {report.rejected ? "blocked" : "missed"}
              </p>
              {report.results.map((x) => (
                <p key={x.title}>
                  {x.title} · {x.grounded ? "Matched reference" : "Check reply"}{" "}
                  · {x.ms} ms
                </p>
              ))}
            </div>
          )
        )}
        <details>
          <summary>Release thresholds</summary>
          <p>
            All three top results, at least two reviewed answers matching
            expected terms with citations, forged quote blocked, up to 30
            seconds per question and $0.03 estimated total. This small sample
            checks regressions and cannot establish factual accuracy across
            subjects.
          </p>
        </details>
      </section>
      <section className="instrument">
        <h2>Tutor traces</h2>
        <p>
          95th percentile latency{" "}
          {s.p95 == null ? "—" : (s.p95 / 1000).toFixed(1) + "s"} · Reviewer
          acceptance {percent(s.accepted)}
        </p>
        {!s.recent?.length && (
          <p>Ask the tutor a question to see its model calls here.</p>
        )}
        {s.recent?.map((t) => (
          <details
            key={t.trace}
            style={{ padding: "10px 0", overflowWrap: "anywhere" }}
          >
            <summary>
              {new Date(t.at).toLocaleString()} · {t.engine} · {t.ms} ms ·{" "}
              {t.hit ? "Cache hit" : usd(t.cost)}
            </summary>
            <p>
              {t.outcome}{" "}
              {t.verified === false
                ? "· Draft rejected"
                : t.verified
                  ? "· Reviewed"
                  : ""}{" "}
              · {t.trace.slice(0, 8)}
            </p>
            {t.steps.map((step, i) => (
              <p key={i}>
                {step.task} · {step.model} · {step.ms} ms ·{" "}
                {step.failed
                  ? "Failed"
                  : step.input == null
                    ? "Unmetered"
                    : step.input + " in / " + (step.output ?? 0) + " out"}
              </p>
            ))}
          </details>
        ))}
      </section>
      {[
        [
          "Inference",
          [
            ["Input tokens", s.input.toLocaleString()],
            ["Output & reasoning", s.output.toLocaleString()],
            ["Estimated spend", usd(s.cost)],
            ["Model failures", percent(s.failures)],
            [
              "Mean tutor latency",
              s.latency == null ? "—" : (s.latency / 1000).toFixed(1) + "s",
            ],
            ["Cache hits", percent(s.cache)],
          ],
          "Estimates use configured rates per million tokens. " +
            s.unmetered +
            " requests lack usage data. Provider billing may differ.",
        ],
        [
          "Evidence and feedback",
          [
            ["Citation quote match", percent(s.citation)],
            ["Claims supported", percent(s.support)],
            ["Contradicted claims", percent(s.contradictions)],
            ["Answer relevance", percent(s.relevance)],
            ["Groundedness", percent(s.grounded)],
            ["Helpful answers", percent(s.feedback)],
          ],
          "Contradictions are a proxy for hallucinations on sampled claims. Quote matches check exact text. Relevance, groundedness and helpfulness come from learner ratings.",
        ],
        [
          "Retrieval benchmark",
          [
            ["Precision @ 4", percent(b.precision)],
            ["Recall @ 4", percent(b.recall)],
          ],
          "Fixed keyword search benchmark using " +
            b.size +
            " labeled photography questions and distinct lesson titles. These results do not measure live vector retrieval.",
        ],
      ].map(([title, rows, explain]) => (
        <section key={title}>
          <h2>{title}</h2>
          <div className="readings">
            {rows.map(([name, v]) => (
              <article key={name}>
                <small>{name}</small>
                <strong>{v}</strong>
              </article>
            ))}
          </div>
          <p>{explain}</p>
        </section>
      ))}
      <p>
        Based on the latest 5,000 events. A dash means there are no observations
        yet.
      </p>
    </main>
  );
}
