import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  Compass,
  CalendarDays,
  BookOpen,
  Network,
  Sparkles,
  MessagesSquare,
  GitBranch,
  Users,
  Headphones,
  Lightbulb,
  Library,
  FolderKanban,
  Briefcase,
  Factory,
  Workflow,
  ArrowRight,
} from "lucide-react";
import {
  groups,
  tools,
  flat,
  lessonUrl,
  links,
  library,
  schedule,
} from "../../shared/lab";
import "./lab.css";
const icons = [
  Compass,
  Network,
  BookOpen,
  CalendarDays,
  GitBranch,
  MessagesSquare,
  GitBranch,
  Users,
  Headphones,
  Lightbulb,
  Library,
  FolderKanban,
  Briefcase,
  Factory,
  Workflow,
];
const renderText = (sections) =>
  sections.map((x) => x.heading + "\n" + x.body).join("\n\n");
export default function Lab({ courses, api, change }) {
  const { id, lesson } = useParams(),
    nav = useNavigate(),
    [mode, select] = useState("reverse");
  const c = courses.find((x) => x.id === id) || courses[0];
  if (!c)
    return (
      <main className="wrap">
        <h1>Learning Lab</h1>
        <Link to="/">Create a course to begin →</Link>
      </main>
    );
  const items = flat(c),
    index = items[Number(lesson)] ? Number(lesson) : 0;
  return (
    <main className="wrap lab">
      <header>
        <div>
          <small>TEXT TO LEARN</small>
          <h1>Learning Lab</h1>
        </div>
        <div className="lab-context">
          <label>
            Course
            <select
              value={c.id}
              onChange={(e) => nav("/lab/" + e.target.value + "/0")}
            >
              {courses.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.title}
                </option>
              ))}
            </select>
          </label>
          <label>
            Lesson
            <select
              value={index}
              onChange={(e) => nav("/lab/" + c.id + "/" + e.target.value)}
            >
              {items.map((x, i) => (
                <option key={i} value={i}>
                  {i + 1}. {x.title}
                </option>
              ))}
            </select>
          </label>
        </div>
      </header>
      <div className="lab-grid">
        <aside aria-label="Learning tools">
          {groups.map(([name, modes]) => (
            <div key={name}>
              <small>{name}</small>
              {modes.map((k) => {
                const Icon = icons[Object.keys(tools).indexOf(k)];
                return (
                  <button
                    key={k}
                    aria-pressed={mode === k}
                    onClick={() => select(k)}
                  >
                    <Icon />
                    {tools[k][0]}
                  </button>
                );
              })}
            </div>
          ))}
        </aside>
        <section>
          <div className="lab-heading">
            <small>
              {groups.find((x) => x[1].includes(mode))[0]} / {c.level}
            </small>
            <h2>{tools[mode][0]}</h2>
            <p>{tools[mode][1]}</p>
            <Link to={lessonUrl(c.id, index)}>
              {items[index].title} <ArrowRight />
            </Link>
          </div>
          <Workspace
            key={c.id + ":" + index + ":" + mode}
            {...{ c, courses, index, mode, api, change }}
          />
        </section>
      </div>
    </main>
  );
}
function Workspace({ c, courses, index, mode, api, change }) {
  const [busy, wait] = useState(""),
    [error, fail] = useState(""),
    [message, tell] = useState("");
  const base = "courses/" + c.id + "/lab",
    lab = c.lab || {};
  const cancel = useRef(null);
  useEffect(() => () => cancel.current?.abort(), []);
  async function run(action, label = "Saving…") {
    if (busy) return;
    wait(label);
    fail("");
    tell("");
    try {
      await action();
    } catch (e) {
      fail(e.message);
    } finally {
      wait("");
    }
  }
  async function save(data, owner = c) {
    const patch = await api("courses/" + owner.id + "/lab", "PATCH", data);
    await change(owner, { lab: patch }, true);
    tell("Saved");
  }
  async function note(title, text) {
    if (!text.trim()) throw Error("Enter something to save.");
    if (text.length > 24000)
      throw Error("Shorten the note to 24,000 characters.");
    await save({ kind: "note", title: title.slice(0, 200), text });
    tell("Saved to Knowledge vault");
  }
  const props = {
    mode,
    api,
    lab,
    note,
    run,
    save,
    c,
    index,
    courses,
    busy,
    base,
    wait,
    cancel,
  };
  return (
    <div className="lab-work">
      <fieldset disabled={!!busy}>
        {mode === "planner" ? (
          <Planner {...props} />
        ) : mode === "vault" ? (
          <Vault {...props} />
        ) : mode === "connect" ? (
          <Connections {...props} />
        ) : (
          <Generator {...props} />
        )}
      </fieldset>
      {busy && <p role="status">{busy}</p>}
      {error && <p role="alert">{error}</p>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
function Connections({ courses, c, index }) {
  const list = links(courses, c, index);
  return (
    <>
      {!list.length && (
        <p>
          No matching titles or topics yet. Try another lesson or open more
          courses.
        </p>
      )}
      {list.map((x) => (
        <Link key={x.href} className="lab-result" to={x.href}>
          <small>
            {x.kind} · {x.course}
          </small>
          <strong>{x.title}</strong>Shared concepts ·{" "}
          {x.common.slice(0, 6).join(", ")}
        </Link>
      ))}
    </>
  );
}
function Vault({ courses, c, run, note, save }) {
  const [q, search] = useState(""),
    [text, edit] = useState(""),
    [title, name] = useState(""),
    [only, filter] = useState(false);
  const rows = library(courses, q).filter((x) => !only || x.kind === "Note");
  return (
    <>
      <details>
        <summary>+ Save a note or resource</summary>
        <label>
          Title
          <input
            value={title}
            maxLength={200}
            onChange={(e) => name(e.target.value)}
          />
        </label>
        <label>
          Note or resource URL
          <textarea
            value={text}
            maxLength={24000}
            onChange={(e) => edit(e.target.value)}
          />
        </label>
        <button
          className="primary"
          onClick={() =>
            run(async () => {
              await note(title.trim() || c.title, text);
              edit("");
              name("");
            })
          }
        >
          Save note
        </button>
      </details>
      <label>
        Search your library
        <input
          type="search"
          placeholder="Topic, term or phrase"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
      </label>
      <button aria-pressed={only} onClick={() => filter(!only)}>
        {only ? "Show all content" : "Notes only"}
      </button>
      <p>
        {rows.length} {rows.length === 1 ? "result" : "results"}
      </p>
      {rows.map((x, i) => (
        <details key={x.id || x.href || i}>
          <summary>
            {x.kind} · {x.title}
          </summary>
          <small>{x.course}</small>
          <p>{x.text || "Open the lesson to generate the reading."}</p>
          {x.href && <Link to={x.href}>Open lesson →</Link>}
          {x.id && (
            <button
              onClick={() => {
                if (confirm("Remove this saved note?"))
                  run(() =>
                    save(
                      { kind: "remove", id: x.id },
                      courses.find((y) => y.id === x.courseId),
                    ),
                  );
              }}
            >
              Remove note
            </button>
          )}
        </details>
      ))}
    </>
  );
}
function Planner({ courses, c, api, lab, run, save }) {
  const [minutes, set] = useState([45, 45, 45, 45, 45, 90, 90]),
    [deadline, date] = useState(lab.deadline ?? c.learning?.exam ?? ""),
    [loaded, ready] = useState(false),
    [err, warn] = useState("");
  useEffect(() => {
    let live = true;
    api("lab/week")
      .then((x) => {
        if (live && x.minutes?.length === 7) set(x.minutes);
      })
      .catch(() => {
        if (live)
          warn(
            "Could not load your saved hours. Reopen the planner to retry before saving.",
          );
      })
      .finally(() => {
        if (live) ready(true);
      });
    return () => {
      live = false;
    };
  }, []);
  const { slots, backlog } = schedule(
    courses.map((x) =>
      x.id === c.id ? { ...x, lab: { ...lab, deadline } } : x,
    ),
    minutes,
  );
  return (
    <>
      <label>
        Target date for this course
        <input
          type="date"
          value={deadline}
          onChange={(e) => date(e.target.value)}
        />
      </label>
      <p>Minutes available across your library. Enter 0 for a rest day.</p>
      {err && <p role="alert">{err}</p>}
      <div className="lab-days">
        {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((d, i) => (
          <label key={d}>
            {d}
            <input
              type="number"
              min="0"
              max="720"
              disabled={!loaded || !!err}
              value={minutes[i]}
              onChange={(e) =>
                set(
                  minutes.map((v, n) =>
                    n === i
                      ? Math.floor(
                          Math.min(720, Math.max(0, Number(e.target.value))),
                        )
                      : v,
                  ),
                )
              }
            />
          </label>
        ))}
      </div>
      <button
        className="primary"
        disabled={!loaded || !!err}
        onClick={() =>
          run(async () => {
            await api("lab/week", "PUT", { minutes });
            await save({ kind: "deadline", deadline });
            warn("");
          })
        }
      >
        Save schedule
      </button>
      <h3>Next 14 days</h3>
      <p>
        Deadlines and weak topics come first. Review sessions follow quiz
        evidence. Study blocks start at 15 minutes.
      </p>
      {backlog.length > 0 && (
        <p role="status">{backlog.length} tasks need more study time.</p>
      )}
      {!slots.length && <p>No sessions scheduled in this window.</p>}
      {slots.map((x) => (
        <Link className="lab-result" key={x.href} to={x.href}>
          <small>
            {x.date} · {x.time} min · {x.activity}{" "}
            {x.late ? "· Past deadline" : ""}
          </small>
          <strong>{x.title}</strong>
          {x.course}
        </Link>
      ))}
    </>
  );
}
function Generator({
  api,
  mode,
  c,
  index,
  lab,
  run,
  save,
  note,
  base,
  wait,
  cancel,
}) {
  const [question, ask] = useState(""),
    [extra, detail] = useState(""),
    [file, repo] = useState(""),
    [language, lang] = useState("English"),
    [format, style] = useState("Dialogue"),
    [level, difficulty] = useState("Beginner");
  const [result, set] = useState({}),
    [turns, record] = useState([]),
    [stage, progress] = useState([]);
  const [task, add] = useState("");
  const items = flat(c),
    title = tools[mode][0],
    sections = result.sections || result.chapters || [];
  const checklist = lab.milestones || [];
  const team = mode === "team";
  const lesson = items[index];
  const persisted = lab.order?.length ? lab.order : [];
  const setList = (milestones) => save({ kind: "milestones", milestones });
  async function generate(end = false) {
    if (
      !end &&
      !question.trim() &&
      !["optimize", "podcast", "industry", "project"].includes(mode)
    )
      throw Error("Enter a topic or a question first.");
    if (mode === "career" && !extra.trim())
      throw Error("Add a job description.");
    cancel.current = new AbortController();
    progress([]);
    set({});
    const data = {
      mode,
      index,
      question: end
        ? "Finish the debate. Evaluate my arguments."
        : question.trim(),
      extra,
      file: file.trim(),
      format,
      language,
      level,
      history: renderText(turns).slice(-6000),
    };
    const r = await api(
      base,
      "POST",
      data,
      team
        ? (e) => {
            if (e.stage) wait("Working · " + e.stage);
            if (e.completed) progress((x) => [...x, e.completed]);
          }
        : null,
      cancel.current.signal,
    );
    if (!r || r.error)
      throw Error(r?.error || "The session ended early. Retry to continue.");
    if (mode === "debate") {
      record((x) => [
        ...x,
        {
          heading: end ? "Final evaluation" : "Your argument",
          body: data.question,
        },
        ...r.sections,
      ]);
      ask("");
    } else set({ ...r, language });
  }
  const output = mode === "debate" ? turns : sections.length ? sections : stage;
  return (
    <>
      {mode === "optimize" && persisted.length > 0 && (
        <details open>
          <summary>Active study sequence</summary>
          <Sequence order={persisted} c={c} />
          <button onClick={() => run(() => save({ kind: "order", order: [] }))}>
            Restore original order
          </button>
        </details>
      )}
      {mode === "debate" && (
        <label>
          Opponent level
          <select value={level} onChange={(e) => difficulty(e.target.value)}>
            {["Beginner", "Intermediate", "Advanced"].map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </label>
      )}
      {mode === "podcast" && (
        <div className="lab-context">
          <label>
            Language
            <select value={language} onChange={(e) => lang(e.target.value)}>
              {["English", "Hindi", "Hinglish"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            Format
            <select value={format} onChange={(e) => style(e.target.value)}>
              {["Dialogue", "Lecture", "Revision"].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {mode === "project" && (
        <>
          <label>
            Public GitHub file · optional
            <input
              placeholder="owner/repository/src/main.cpp"
              value={file}
              onChange={(e) => repo(e.target.value)}
            />
          </label>
          <p>
            Reads the first 12,000 characters from the default branch. Review
            only. Code is never executed.
          </p>
        </>
      )}
      <label>
        {tools[mode][2]}
        <textarea
          rows={mode === "project" || mode === "career" ? 6 : 3}
          maxLength={mode === "research" ? 240 : 14000}
          value={question}
          onChange={(e) => ask(e.target.value)}
        />
      </label>
      {mode === "career" && (
        <label>
          Target job description
          <textarea
            rows="5"
            value={extra}
            maxLength={12000}
            onChange={(e) => detail(e.target.value)}
          />
        </label>
      )}
      {team && (
        <p>
          Runs eight AI roles with one retry for temporary errors. Verification
          uses this lesson as evidence. Keep this page open until the mentor
          finishes.
        </p>
      )}
      {!lesson.text && (
        <p>
          Only the lesson outline is available.{" "}
          <Link to={lessonUrl(c.id, index)}>
            Open the lesson for full context →
          </Link>
        </p>
      )}
      <p className="lab-hint">
        Your input, selected lesson, course outline and learning signals go to
        Gemini. Omit personal identifiers, credentials and private code.
      </p>
      <div className="lab-actions">
        <button
          className="primary"
          disabled={team && !lesson.text}
          onClick={() => run(() => generate(), "Working…")}
        >
          <Sparkles />
          {team
            ? "Run learning team"
            : mode === "research"
              ? "Find and compare"
              : mode === "debate"
                ? "Send argument"
                : mode === "podcast"
                  ? "Write episode"
                  : "Generate"}
        </button>
        {turns.length > 0 && (
          <>
            <button onClick={() => run(() => generate(true), "Evaluating…")}>
              Finish debate
            </button>
            <button onClick={() => record([])}>Start over</button>
          </>
        )}
      </div>
      {mode === "project" && (
        <details open>
          <summary>
            Project milestones · {checklist.filter((x) => x.done).length} /{" "}
            {checklist.length}
          </summary>
          {checklist.map((x, i) => (
            <label key={i} className="lab-task">
              <input
                type="checkbox"
                checked={x.done}
                onChange={() =>
                  run(() =>
                    setList(
                      checklist.map((y, n) =>
                        i === n ? { ...y, done: !y.done } : y,
                      ),
                    ),
                  )
                }
              />
              {x.title}
            </label>
          ))}
          <label>
            New milestone
            <input
              maxLength={300}
              value={task}
              onChange={(e) => add(e.target.value)}
            />
          </label>
          <button
            disabled={!task.trim() || checklist.length >= 20}
            onClick={() =>
              run(async () => {
                await setList([...checklist, { title: task, done: false }]);
                add("");
              })
            }
          >
            + Add milestone
          </button>
        </details>
      )}
      {output.map((x, i) => (
        <article key={i}>
          <h3>{x.heading}</h3>
          <p>{x.body}</p>
        </article>
      ))}
      {result.chapters && (
        <Player
          wait={wait}
          chapters={result.chapters}
          language={result.language || language}
          base={base}
          api={api}
          run={run}
        />
      )}
      {result.records?.map((x, i) => (
        <article key={x.doi}>
          <small>
            {x.author} · {x.year}
          </small>
          <h3>
            <a
              href={"https://doi.org/" + x.doi}
              target="_blank"
              rel="noreferrer"
            >
              [{i + 1}] {x.title} ↗
            </a>
          </h3>
          <p>{x.abstract || "Metadata only. No abstract supplied."}</p>
        </article>
      ))}
      {result.order && (
        <>
          <h3>Proposed sequence</h3>
          {result.fallback && (
            <p>
              The generated sequence was incomplete. This draft uses your
              learning path instead.
            </p>
          )}
          <p>
            Adjust the draft before applying. Deadlines and review needs still
            take priority.
          </p>
          <Sequence
            order={result.order}
            c={c}
            move={(position, delta) => {
              const order = [...result.order],
                to = position + delta;
              [order[position], order[to]] = [order[to], order[position]];
              set({ ...result, order });
            }}
          />
          <button
            onClick={() =>
              run(() => save({ kind: "order", order: result.order }))
            }
          >
            Use this order in the planner
          </button>
        </>
      )}
      {output.length > 0 && (
        <button
          className="lab-save"
          onClick={() =>
            run(() =>
              note(
                title + " · " + lesson.title,
                renderText(output) +
                  (result.records || [])
                    .map(
                      (x, i) =>
                        "\n[" +
                        (i + 1) +
                        "] " +
                        x.title +
                        " https://doi.org/" +
                        x.doi,
                    )
                    .join(""),
              ),
            )
          }
        >
          Save to knowledge vault
        </button>
      )}
    </>
  );
}
function Sequence({ order, c, move }) {
  const items = flat(c);
  return (
    <ol>
      {order.map((i, pos) => (
        <li key={i}>
          <div className="lab-sort">
            <Link to={lessonUrl(c.id, i)}>{items[i].title}</Link>
            {move && (
              <>
                <button
                  aria-label={"Move up " + items[i].title}
                  disabled={!pos}
                  onClick={() => move(pos, -1)}
                >
                  ↑
                </button>
                <button
                  aria-label={"Move down " + items[i].title}
                  disabled={pos === order.length - 1}
                  onClick={() => move(pos, 1)}
                >
                  ↓
                </button>
              </>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
function Player({ chapters, language, api, base, run, wait }) {
  const [url, set] = useState(""),
    [times, mark] = useState([]),
    [current, focus] = useState(0);
  const player = useRef(null),
    ready = useRef([]);
  useEffect(
    () => () => {
      if (url) URL.revokeObjectURL(url);
      window.speechSynthesis?.cancel();
    },
    [url],
  );
  async function build() {
    const buffers = [],
      starts = [];
    let size = 0;
    for (const [i, chapter] of chapters.entries()) {
      wait("Recording chapter " + (i + 1) + " of " + chapters.length + "…");
      if (!ready.current[i]) {
        const blob = await api(base + "/audio", "POST", {
          text: chapter.body,
          language,
        });
        const buffer = await blob.arrayBuffer();
        if (buffer.byteLength <= 44) throw Error("No audio was returned.");
        ready.current[i] = buffer;
      }
      const buffer = ready.current[i];
      starts.push(size / 48000);
      size += buffer.byteLength - 44;
      buffers.push(buffer);
    }
    const header = buffers[0].slice(0, 44),
      view = new DataView(header);
    view.setUint32(4, size + 36, true);
    view.setUint32(40, size, true);
    mark(starts);
    set(
      URL.createObjectURL(
        new Blob([header, ...buffers.map((x) => x.slice(44))], {
          type: "audio/wav",
        }),
      ),
    );
  }
  function speak() {
    speechSynthesis.cancel();
    chapters.forEach((x, i) => {
      const u = new SpeechSynthesisUtterance(x.body);
      u.lang = language === "English" ? "en-IN" : "hi-IN";
      u.onstart = () => focus(i);
      speechSynthesis.speak(u);
    });
  }
  return (
    <article>
      <h3>Listen · {language}</h3>
      {!url && (
        <button onClick={() => run(build, "Recording chapters…")}>
          Generate downloadable audio
        </button>
      )}
      {url && (
        <>
          <audio
            controls
            ref={player}
            src={url}
            onTimeUpdate={(e) =>
              focus(
                times.findLastIndex((t) => t <= e.currentTarget.currentTime),
              )
            }
          />
          <a href={url} download="lesson.wav">
            Download WAV ↓
          </a>
        </>
      )}
      {!url && "speechSynthesis" in window && (
        <div className="lab-actions">
          <button onClick={speak}>Browser narration</button>
          <button onClick={() => speechSynthesis.cancel()}>Stop</button>
        </div>
      )}
      {chapters.map((x, i) => (
        <button
          key={i}
          aria-pressed={i === current}
          disabled={!url}
          onClick={() => {
            player.current.currentTime = times[i];
            player.current.play();
          }}
        >
          {i + 1}. {x.heading}
        </button>
      ))}
      <p aria-live="polite">{chapters[current]?.body}</p>
    </article>
  );
}
