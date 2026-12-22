import React, { useState } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import { Activity, History, ScanEye, ArrowUpRight } from "lucide-react";
import {
  profile,
  readiness,
  formats,
  history,
  snapshot,
  calibration,
  guidance,
} from "../../shared/twin";
import "./twin.css";
const pct = (n) => (n == null ? "—" : Math.round(100 * n) + "%");
const clock = (t) =>
  t
    ? new Date(t).toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      })
    : "Today";
const duration = (s) =>
  s < 60 ? Math.round(s) + "s" : (s / 60).toFixed(1) + " min";
const url = (id, i) =>
  "/courses/" + id + "/module/" + Math.floor(i / 3) + "/lesson/" + (i % 3);
function Timeline({ c }) {
  const points = [...(c.learning?.days || []), ...history(c)].sort(
    (a, b) => a.at - b.at,
  );
  const [cursor, set] = useState(null);
  if (!points.length)
    return (
      <section className="memory">
        <h2>Learning Time Machine</h2>
        <p>
          Answer a quiz to record your first snapshot. Earlier results without
          timestamps cannot be replayed.
        </p>
      </section>
    );
  const live = snapshot(c, []);
  const events = [...points, live];
  const i = Math.min(cursor ?? Math.max(0, points.length - 2), points.length),
    selected = events[i];
  const x = (n) => 12 + (576 * n) / points.length;
  const y = (p) => 110 - 96 * (p.readiness || 0);
  const delta =
    selected.readiness == null || live.readiness == null
      ? null
      : Math.round((live.readiness - selected.readiness) * 100);
  const lessons = c.modules.flatMap((m) => m.lessons);
  const mistakes = points
    .flatMap((e, n) =>
      e.answers.filter((a) => !a.correct).map((a) => ({ ...a, n })),
    )
    .reverse();
  return (
    <section className="memory">
      <h2>
        <History /> Learning Time Machine
      </h2>
      <p>
        Each step is a submitted check or the first visit of a study day. The
        last point estimates recall now.
      </p>
      <div className="memoryScore">
        <div>
          <small>{cursor === points.length ? "Now" : clock(selected.at)}</small>
          <strong>{pct(selected.readiness)}</strong>
        </div>
        <div>
          <small>Now</small>
          <strong>{pct(live.readiness)}</strong>
        </div>
        <div>
          <small>Change</small>
          <strong>
            {delta == null ? "—" : (delta > 0 ? "+" : "") + delta + " pts"}
          </strong>
        </div>
      </div>
      <svg
        viewBox="0 0 600 122"
        role="img"
        aria-label="Readiness by checkpoint"
      >
        {[14, 62, 110].map((h) => (
          <path
            key={h}
            d={"M12 " + h + " H588"}
            stroke="#ffffff30"
            strokeDasharray="4 5"
          />
        ))}
        <polyline
          points={events.map((e, j) => x(j) + "," + y(e)).join(" ")}
          stroke="#9cebc7"
          strokeWidth="3"
          fill="none"
        />
        <path d={"M" + x(i) + " 8 V114"} stroke="#f9ae67" />
        <circle cx={x(i)} cy={y(selected)} r="7" fill="#ffad65" />
      </svg>
      <input
        type="range"
        aria-label="Replay checkpoint"
        min="0"
        max={points.length}
        value={i}
        onChange={(e) => set(+e.target.value)}
      />
      <div className="focusTitle">
        <button disabled={!i} onClick={() => set(i - 1)}>
          ← Earlier
        </button>
        <small>
          {i + 1} / {events.length}
        </small>
        <button disabled={i === points.length} onClick={() => set(i + 1)}>
          Later →
        </button>
      </div>
      <div aria-live="polite">
        {selected.answers.map((a, j) => (
          <article key={j}>
            <b>
              {calibration(a)} · {lessons[a.index]?.title}
            </b>
            <p>{a.question}</p>Your answer · {a.chosen}
            <br />
            Correct answer · {a.solution}
            <p>{a.explanation}</p>
            <Link to={url(c.id, a.index)}>Revisit lesson ↗</Link>
          </article>
        ))}
      </div>
      <details>
        <summary>Compare lesson estimates</summary>
        {lessons.map((l, n) => (
          <p key={n}>
            {l.title} · {selected.levels[n] ?? "—"} → {live.levels[n] ?? "—"} /
            100
          </p>
        ))}
      </details>
      {mistakes.length > 0 && (
        <details>
          <summary>Replay earlier mistakes ({mistakes.length})</summary>
          {mistakes.map((a, j) => (
            <button key={j} onClick={() => set(a.n)}>
              {clock(events[a.n].at)} · {a.question}
            </button>
          ))}
        </details>
      )}
    </section>
  );
}
function Forecast({ c, learn, p }) {
  const [date, set] = useState(c.learning?.exam || ""),
    [note, status] = useState(""),
    [busy, wait] = useState(false);
  const now = Date.now(),
    today = new Date(now - new Date().getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 10);
  const estimate = readiness(
    p.rows,
    date && date >= today ? new Date(date + "T23:59:59").getTime() : now,
  );
  async function save() {
    wait(true);
    try {
      await learn(c, { type: "exam", date: date || null });
      status("Saved");
    } catch (e) {
      status(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="exam">
      <div>
        <b>{pct(estimate)}</b> projected readiness{" "}
        {date && date >= today ? "on exam day" : "today"}
      </div>
      <div className="examFields">
        <label>
          Exam date{" "}
          <input
            type="date"
            min={today}
            value={date}
            onChange={(e) => {
              set(e.target.value);
              status("");
            }}
          />
        </label>
        <button disabled={busy || (!!date && date < today)} onClick={save}>
          Save date
        </button>
        <span role="status">{note}</span>
      </div>
      <small>
        Assumes no further practice. The estimate weights quiz mastery by
        predicted recall, with untested lessons counting as zero. It does not
        predict an exam grade.
      </small>
    </div>
  );
}
function Report({ c, courses, learn }) {
  const p = profile(c ? [c] : courses);
  const score = readiness(p.rows, Date.now());
  const weak = p.rows
    .filter((r) => r.mastery != null)
    .sort(
      (a, b) =>
        Number(b.urgent) - Number(a.urgent) ||
        a.mastery * a.recall - b.mastery * b.recall,
    );
  const priority =
    weak.find((r) => r.urgent || r.mastery * r.recall < 0.8) ||
    p.rows.find((r) => r.mastery == null) ||
    weak[0];
  const calibrated = p.attempts.filter((x) => x.confidence);
  const groups = [
    "Possible misconception",
    "Knowledge gap",
    "Uncertain knowledge",
    "Strong understanding",
  ];
  return (
    <>
      <section className="twinHero">
        <div>
          <small>LEARNING DIGITAL TWIN</small>
          <h1>{c?.title || "Your learning profile"}</h1>
          <p>
            {p.coverage
              ? p.strategy
              : "Take a lesson quiz to start measuring your progress."}
          </p>
          {priority && (
            <Link to={url(priority.course, priority.index)}>
              {priority.urgent ? "Recheck" : p.coverage ? "Practice" : "Start"}{" "}
              · {priority.title}
              <ArrowUpRight />
            </Link>
          )}
        </div>
        <div
          className="twinRing"
          style={{ "--amount": (score || 0) * 360 + "deg" }}
        >
          <div>
            <strong>{pct(score)}</strong>
            <small>Readiness</small>
          </div>
        </div>
      </section>
      <div className="twinFacts">
        {[
          ["Lessons assessed", p.coverage + " / " + p.rows.length],
          ["Suggested level", p.coverage ? p.difficulty : "Pending"],
          ["Study time", duration(p.seconds)],
          ["Time per first answer", p.speed ? duration(p.speed) : "—"],
        ].map(([label, v]) => (
          <div key={label}>
            <small>{label}</small>
            <b>{v}</b>
          </div>
        ))}
      </div>
      {c ? (
        <Forecast {...{ c, learn, p }} />
      ) : (
        <p>Choose a course above to set an exam date and replay its history.</p>
      )}
      <div className="twinGrid">
        <section>
          <h2>
            <Activity /> Study formats
          </h2>
          <p>
            {p.pace} pace · {p.practice}% practice / {100 - p.practice}% theory
          </p>
          {p.styles.map((s) => (
            <div key={s.key} className="formatResult">
              <div className="focusTitle">
                <b>
                  {formats[s.key]} {p.format === s.key ? "· suggested" : ""}
                </b>
                <span>
                  {duration(s.seconds)} · {s.correct}/{s.count}
                </span>
              </div>
              <progress value={s.rate || 0} max="1" />
            </div>
          ))}
          <small>
            {p.reason} Counts show correct first answers by selected format.
            Study time pauses in hidden tabs and after inactivity. These
            patterns are estimates.
          </small>
        </section>
        <section>
          <h2>
            <ScanEye /> Confidence calibration
          </h2>
          {groups.map((g) => {
            const list = calibrated.filter((x) => calibration(x) === g);
            return (
              <details key={g}>
                <summary>
                  {g} · {list.length}
                </summary>
                {list.length ? (
                  <>
                    <p>{guidance(list[0])}</p>
                    {list
                      .slice(-3)
                      .reverse()
                      .map((x, n) => (
                        <p key={n}>
                          {x.question} · {x.explanation}
                        </p>
                      ))}
                  </>
                ) : (
                  <p>No answers in this group yet.</p>
                )}
              </details>
            );
          })}
          <small>
            Includes corrections and practice checks. Open a group to review
            recent answers.
          </small>
        </section>
      </div>
      {c && <Timeline c={c} />}
      <section className="skills">
        <h2>Concept mastery</h2>
        <p>
          Each lesson represents a concept. Corrected answers get partial credit
          until a fresh check confirms them. Retained mastery discounts for time
          since practice.
        </p>
        {p.rows.map((r) => (
          <Link to={url(r.course, r.index)} key={r.course + r.index}>
            <div>
              <b>{r.title}</b>
              <small>
                {r.urgent
                  ? "Confident mistake · "
                  : r.uncertain
                    ? "Needs confirmation · "
                    : ""}
                {r.misses > 1 ? "Repeated mistakes · " : ""}
                {r.misses} misses · {r.answered}/{r.total} answered
              </small>
            </div>
            <span>
              Mastery <b>{pct(r.mastery)}</b>
            </span>
            <span>
              Retained{" "}
              <b>{pct(r.mastery == null ? null : r.mastery * r.recall)}</b>
            </span>
          </Link>
        ))}
      </section>
    </>
  );
}
export default function Twin({ courses, learn }) {
  const { id } = useParams(),
    nav = useNavigate();
  const c = courses.find((x) => x.id === id);
  return (
    <main className="wrap twin">
      <div className="focusTitle">
        <Link to={c ? "/course/" + c.id : "/courses"}>
          ← {c ? "Course overview" : "My courses"}
        </Link>
        <select
          aria-label="Learning profile course"
          value={c?.id || ""}
          onChange={(e) =>
            nav("/twin" + (e.target.value ? "/" + e.target.value : ""))
          }
        >
          <option value="">All courses</option>
          {courses.map((x) => (
            <option key={x.id} value={x.id}>
              {x.title}
            </option>
          ))}
        </select>
      </div>
      <Report key={c?.id || "all"} {...{ c, courses, learn }} />
    </main>
  );
}
