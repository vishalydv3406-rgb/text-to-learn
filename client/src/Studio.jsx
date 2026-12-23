import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import {
  Orbit,
  ChartNoAxesCombined,
  Speech,
  FlaskConical,
  CodeXml,
  Users,
  AudioLines,
  ArrowRight,
  Layers,
  Check,
} from "lucide-react";
import { retention, roadmap } from "../../shared/adaptive";
import { Practice, Playground, Room } from "./Practice";
import "./studio.css";
const Theater = React.lazy(() => import("./Theater"));
const Tools = React.lazy(() => import("./Tools"));

const menu = [
  ["map", "Concept map", Orbit],
  ["stats", "Analytics", ChartNoAxesCombined],
  ["teach", "Teach-back", Speech],
  ["viva", "Viva", AudioLines],
  ["lab", "Simulation", FlaskConical],
  ["code", "Code", CodeXml],
  ["room", "Study room", Users],
  ["sources", "Sources", Layers],
  ["film", "3D & video", Orbit],
  ["arena", "Quiz arena", Users],
  ["offline", "Offline", Layers],
  ["proof", "Certificate", Check],
  ["showcase", "Portfolio", CodeXml],
];
function point(i, count, r) {
  const a = (2 * Math.PI * i) / count - Math.PI / 2;
  return [200 + r * Math.cos(a), 200 + r * Math.sin(a)];
}
function MapView({ c, flat, index, pick, url }) {
  const points = flat.map((_, i) => point(i, flat.length, 159));
  const modules = c.modules.map((_, i) => point(i * 3 + 1, flat.length, 79));
  const words = flat.map(
    (l) =>
      new Set(
        [l.title, ...(l.topics || [])]
          .join(" ")
          .toLowerCase()
          .match(/[\p{L}\p{N}]{4,}/gu)
          ?.filter(
            (x) =>
              ![
                "with",
                "from",
                "your",
                "this",
                "what",
                "into",
                "using",
                "that",
                "understanding",
              ].includes(x),
          ),
      ),
  );
  const links = words.map((w, j) =>
    j === index ? [] : [...w].filter((t) => words[index].has(t)),
  );
  const item = flat[index];
  return (
    <div className="atlas">
      <div className="orbits">
        <svg aria-hidden="true" viewBox="0 0 400 400">
          {[79, 159].map((r) => (
            <circle
              key={r}
              cx="200"
              cy="200"
              r={r}
              fill="none"
              stroke="#ffffff40"
              strokeDasharray="2 5"
            />
          ))}
          {modules.map(([x, y], i) => (
            <g key={i}>
              <line x1="200" y1="200" x2={x} y2={y} stroke="#a8d6c2" />
              {points.slice(i * 3, i * 3 + 3).map(([a, b], j) => (
                <line
                  key={j}
                  x1={x}
                  y1={y}
                  x2={a}
                  y2={b}
                  stroke={i === Math.floor(index / 3) ? "#ffc586" : "#ffffff55"}
                />
              ))}
            </g>
          ))}
          {links.map(
            (w, i) =>
              w.length > 0 && (
                <path
                  key={i}
                  d={
                    "M" +
                    points[index].join(" ") +
                    " Q200 200 " +
                    points[i].join(" ")
                  }
                  stroke="#ffab69"
                  strokeDasharray="5 3"
                  fill="none"
                />
              ),
          )}
        </svg>
        <Orbit className="sunIcon" />
        {[...modules, ...points].map(([x, y], i) => {
          const m = i < modules.length,
            n = m ? i * 3 : i - modules.length;
          const title = m ? c.modules[i].title : flat[n].title;
          return (
            <button
              key={i}
              style={{ left: x / 4 + "%", top: y / 4 + "%" }}
              title={title}
              aria-label={"Select " + title}
              className={m ? "planet" : c.done.includes(n) ? "doneNode" : ""}
              aria-pressed={m ? Math.floor(index / 3) === i : n === index}
              onClick={() => pick(n)}
            >
              {m ? "M" + (i + 1) : n + 1}
            </button>
          );
        })}
      </div>
      <div className="mapInfo">
        <small>{c.modules[Math.floor(index / 3)].title}</small>
        <h3>
          {index + 1}. {item.title}
        </h3>
        <p>
          {item.objectives?.[0] ||
            "Open this lesson to build its study material."}
        </p>
        <Link to={url(index)}>
          Open lesson <ArrowRight />
        </Link>
        {links.some((w) => w.length > 0) && <h4>Shared concepts</h4>}
        {links.map(
          (w, i) =>
            w.length > 0 && (
              <button key={i} onClick={() => pick(i)}>
                {i + 1}. {w.slice(0, 3).join(" · ")}
              </button>
            ),
        )}
        <p className="legend">
          M = module · Numbers = lessons · Dotted links = shared terms
        </p>
      </div>
    </div>
  );
}
function Stats({ c, flat, pick, index }) {
  const [days, horizon] = useState(1);
  const rows = roadmap(c),
    answers = rows.reduce((v, x) => v + x.answered, 0),
    right = rows.reduce((v, x) => v + x.correct, 0);
  const r = retention(c, index);
  const predict = (n) =>
    Math.round(100 * r.recall * Math.pow(0.8, n / r.interval));
  return (
    <>
      <div className="metrics">
        {[
          ["Lessons done", c.done.length + "/" + flat.length],
          [
            "Quiz accuracy",
            answers ? Math.round((100 * right) / answers) + "%" : "—",
          ],
          [
            "Due or missed",
            rows.filter((x) => ["Review", "Due", "Verify"].includes(x.state))
              .length,
          ],
        ].map(([k, v]) => (
          <div key={k}>
            <strong>{v}</strong>
            {k}
          </div>
        ))}
      </div>
      {r ? (
        <div className="curve">
          <strong>
            Estimated recall · {predict(days)}% after {days} days
          </strong>
          <svg
            viewBox="0 0 320 92"
            role="img"
            aria-label="Estimated retention over fourteen days"
          >
            <path
              d="M10 80H310M10 10H310"
              stroke="#a6c6b4"
              strokeDasharray="3 5"
            />
            <polyline
              points={Array.from(
                { length: 141 },
                (_, n) =>
                  10 + (300 * n) / 140 + "," + (80 - 0.7 * predict(n / 10)),
              ).join(" ")}
              stroke="#135d50"
              strokeWidth="3"
              fill="none"
            />
            <circle
              cx={10 + (300 * days) / 14}
              cy={80 - 0.7 * predict(days)}
              r="5"
              fill="#ef6327"
            />
          </svg>
          <input
            type="range"
            aria-label="Days ahead"
            min="0"
            max="14"
            value={days}
            onChange={(e) => horizon(+e.target.value)}
          />
          <p>
            Today → 14 days · Review by {new Date(r.due).toLocaleDateString()}.
            This estimate uses time, missed answers and successful reviews.
          </p>
        </div>
      ) : (
        <p>Answer a quiz in the selected lesson to see your recall estimate.</p>
      )}
      {rows.map((x) => (
        <button
          className="statRow"
          key={x.index}
          aria-pressed={index === x.index}
          onClick={() => pick(x.index)}
        >
          <span>{x.title}</span>
          <small>{x.state}</small>
          <b>
            {x.correct}/{x.answered}
          </b>
        </button>
      ))}
    </>
  );
}
export default function Studio({
  c,
  courses,
  api,
  change,
  flat,
  url,
  current,
}) {
  const [tab, choose] = useState("map"),
    [index, pick] = useState(
      current ??
        Math.max(
          0,
          flat.findIndex((l) => l.text),
        ),
    ),
    [job, update] = useState(null),
    [err, fail] = useState("");
  const latest = useRef();
  latest.current = { c, api, change };
  const item = flat[index],
    demo = !!import.meta.env.VITE_DEMO;
  const available = menu.filter(
    ([id]) => !demo || ["map", "stats", "code"].includes(id),
  );
  const practice = ["teach", "viva", "lab"].includes(tab);
  const missing = flat.findIndex((l) => !l.text);
  useEffect(() => {
    if (job === null) return;
    let active = true,
      timer;
    async function poll() {
      try {
        const { api, c, change } = latest.current;
        const r = await api("courses/" + c.id + "/prepare/" + job);
        if (!active) return;
        if (r.ready) {
          const course = latest.current.c;
          const modules = structuredClone(course.modules);
          modules[Math.floor(job / 3)].lessons[job % 3] = r.lesson;
          change(course, { modules }, true);
          update(null);
        } else if (!r.running)
          throw Error("Background job stopped. Open the lesson to retry.");
        else timer = setTimeout(poll, 3500);
      } catch (e) {
        if (active) {
          fail(e.message);
          update(null);
        }
      }
    }
    timer = setTimeout(poll, 2500);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [job]);
  async function prepare() {
    fail("");
    const i = !item.text ? index : missing;
    try {
      await api("courses/" + c.id + "/prepare", "POST", { index: i });
      update(i);
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <details className="studio" open={current === undefined}>
      <summary>
        <Orbit /> Learning studio{" "}
        <span>
          {current === undefined ? "Explore your course" : "Practice & tools"}
        </span>
      </summary>
      <div className="studioNav">
        {available.map(([id, title, Icon]) => (
          <button key={id} aria-pressed={tab === id} onClick={() => choose(id)}>
            <Icon />
            {title}
          </button>
        ))}
      </div>
      <div className="panel">
        {!["room", "sources", "arena", "proof", "showcase", "offline"].includes(
          tab,
        ) && (
          <div className="studioPick">
            <select
              aria-label="Studio lesson"
              value={index}
              onChange={(e) => pick(+e.target.value)}
            >
              {flat.map((l, i) => (
                <option key={i} value={i}>
                  {i + 1}. {l.title}
                </option>
              ))}
            </select>
            {!demo && missing >= 0 && (
              <button disabled={job !== null} onClick={prepare}>
                {job !== null
                  ? "Preparing " + (job + 1) + "…"
                  : "Prepare lesson " + ((!item.text ? index : missing) + 1)}
              </button>
            )}
          </div>
        )}
        {err && <p role="alert">{err}</p>}
        {tab === "map" && <MapView {...{ c, flat, index, pick, url }} />}
        {tab === "stats" && <Stats {...{ c, flat, index, pick }} />}
        {practice &&
          (item.text ? (
            <Practice
              key={tab + index}
              mode={tab}
              {...{ c, flat, index, api, change }}
            />
          ) : (
            <p>
              Prepare this lesson first or{" "}
              <Link to={url(index)}>open the lesson →</Link>
            </p>
          ))}
        {tab === "film" && <Theater key={index} {...{ c, index, api, item }} />}
        {demo && tab === "code" && <Playground key={index} item={item} />}
        {!demo &&
          ["code", "arena", "offline", "proof", "showcase"].includes(tab) && (
            <Tools
              key={tab + (tab === "code" ? index : "")}
              {...{ c, courses, item, index, api, change, tab }}
            />
          )}
        {tab === "room" && <Room api={api} />}
        {tab === "sources" && (
          <>
            <h3>Course library</h3>
            <p>
              {c.sources?.length
                ? "Ask the tutor to compare the references or expand a source to read its text."
                : "Create a course with PDFs, notes or YouTube from the home page. The tutor also searches your prepared lessons."}
            </p>
            {c.sources?.map((s, i) => (
              <details key={i}>
                <summary>{s.name}</summary>
                <p className="sourceText">{s.text}</p>
              </details>
            ))}
          </>
        )}
      </div>
    </details>
  );
}
