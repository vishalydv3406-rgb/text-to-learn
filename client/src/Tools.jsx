import React, { useState, useRef, useEffect } from "react";
import { Playground } from "./Practice";
import Proof from "./Proof";
import "./tools.css";
const examples = {
  python: "print(sum(range(1, 11)))",
  java: "class Main {\n  public static void main(String[] args) {\n    System.out.println(55);\n  }\n}",
  cpp: "#include <iostream>\nint main() { std::cout << 55; }",
};
function Runner({ api, item }) {
  const [lang, set] = useState("js"),
    [files, save] = useState(examples),
    [out, print] = useState(""),
    [ok, allow] = useState(false),
    [stdin, input] = useState(""),
    [busy, wait] = useState(false);
  async function run() {
    wait(true);
    try {
      const r = await api("run", "POST", {
        language: lang,
        code: files[lang],
        stdin,
        consent: ok,
      });
      print(r.output + "\nExit · " + r.exit);
    } catch (e) {
      print(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <select
        aria-label="Programming language"
        disabled={busy}
        value={lang}
        onChange={(e) => {
          set(e.target.value);
          print("");
        }}
      >
        <option value="js">JavaScript · local</option>
        <option value="python">Python 3</option>
        <option value="java">Java 21</option>
        <option value="cpp">C++17</option>
      </select>
      {lang === "js" ? (
        <Playground item={item} />
      ) : (
        <div className="editor">
          <textarea
            aria-label="Source code"
            spellCheck={false}
            maxLength={16000}
            value={files[lang]}
            onChange={(e) => save({ ...files, [lang]: e.target.value })}
          />
          <input
            placeholder="Standard input"
            maxLength={2000}
            value={stdin}
            onChange={(e) => input(e.target.value)}
          />
          <label>
            <input
              type="checkbox"
              checked={ok}
              onChange={(e) => allow(e.target.checked)}
            />
            Send code and input to Wandbox for isolated execution. Omit private
            data.
          </label>
          <button className="primary" disabled={!ok || busy} onClick={run}>
            {busy ? "Running…" : "Run code"}
          </button>
          <pre>{out}</pre>
        </div>
      )}
    </>
  );
}
function Arena({ api, c }) {
  const [code, join] = useState(""),
    [key, type] = useState(""),
    [game, set] = useState(),
    [err, error] = useState(""),
    [busy, wait] = useState(false);
  const client = useRef();
  client.current = api;
  useEffect(() => {
    if (!code) return;
    const ctrl = new AbortController();
    async function feed() {
      try {
        while (!ctrl.signal.aborted)
          await client.current(
            "matches/" + code,
            "GET",
            undefined,
            (x) => {
              if (!x.alive && !ctrl.signal.aborted) set(x);
            },
            ctrl.signal,
          );
      } catch (e) {
        if (!ctrl.signal.aborted) error(e.message);
      }
    }
    feed();
    return () => ctrl.abort();
  }, [code]);
  async function act(action, pick) {
    wait(true);
    error("");
    try {
      if (!action)
        join((await api("courses/" + c.id + "/match", "POST", {})).code);
      else await api("matches/" + code, "POST", { action, pick });
    } catch (e) {
      error(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h3>Live quiz arena</h3>
      <p>
        Share your game code with signed-in learners. The host advances each
        round. Up to 12 players and 10 questions. Games expire after one hour or
        a restart.
      </p>
      {!code ? (
        <>
          <button disabled={busy} onClick={() => act()}>
            Host a game
          </button>
          <input
            placeholder="Game code"
            value={key}
            onChange={(e) => type(e.target.value.trim())}
          />
          <button
            disabled={!/^[a-f0-9]{16}$/.test(key)}
            onClick={() => {
              join(key);
              error("");
            }}
          >
            Join game
          </button>
        </>
      ) : (
        <>
          <div className="actions">
            <code>{code}</code>
            <button
              onClick={() => {
                join("");
                set(null);
                error("");
              }}
            >
              Leave game
            </button>
          </div>
          {game && (
            <>
              <ol>
                {game.board.map((p) => (
                  <li key={p.name}>
                    {p.name} · {p.score} points
                  </li>
                ))}
              </ol>
              {game.last && (
                <details>
                  <summary>Last answer · {game.last.answer}</summary>
                  {game.last.explanation}
                </details>
              )}
              <h3>
                {game.round < 0
                  ? "Lobby"
                  : game.round === game.total
                    ? "Final results"
                    : game.question}
              </h3>
              {game.options?.map((x, i) => (
                <button
                  key={i}
                  disabled={busy || game.answered}
                  onClick={() => act("answer", i)}
                >
                  {x}
                </button>
              ))}
              {game.question && (
                <p>
                  {game.answered ? "Answer locked · " : ""}
                  {game.count} responses
                </p>
              )}
              {game.host && game.round < game.total && (
                <button
                  disabled={busy}
                  className="primary"
                  onClick={() => act("next")}
                >
                  {game.round < 0 ? "Start quiz" : "Close round"}
                </button>
              )}
            </>
          )}
        </>
      )}
      {err && <p role="alert">{err}</p>}
    </>
  );
}
function Showcase({ c, courses, api, change }) {
  const projects = courses.filter((x) => x.lab?.showcase);
  function portfolio() {
    const doc =
      document.implementation.createHTMLDocument("Learning portfolio");
    const add = (el, tag, text) => {
      const child = doc.createElement(tag);
      child.textContent = text;
      el.append(child);
      return child;
    };
    add(
      doc.head,
      "style",
      "body{font:17px/1.6 system-ui;background:#f1f6f2;color:#103532;max-width:830px;padding:5%;margin:auto;overflow-wrap:anywhere}article{padding:5%;border:1px solid #b9d4cb;border-radius:20px;background:white;margin:24px 0}h1{font:50px Georgia}a{color:#095e58}p{white-space:pre-wrap}",
    );
    add(doc.body, "h1", "Learning portfolio");
    for (const course of projects) {
      const p = course.lab.showcase,
        card = add(doc.body, "article", "");
      add(card, "small", course.level + " · " + course.title);
      add(card, "h2", p.name);
      add(card, "p", p.description || "");
      add(card, "strong", p.language || "GitHub");
      add(card, "p", p.reflection);
      add(card, "a", "Explore project ↗").href = "https://github.com/" + p.name;
    }
    const a = document.createElement("a");
    a.href = URL.createObjectURL(
      new Blob(
        [
          '<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">',
          doc.head.innerHTML,
          doc.body.outerHTML,
        ],
        { type: "text/html" },
      ),
    );
    a.download = "learning-portfolio.html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  const [repo, set] = useState(""),
    [reflection, write] = useState(""),
    [err, status] = useState(""),
    [busy, wait] = useState(false);
  const project = c.lab?.showcase;
  async function save() {
    wait(true);
    try {
      const data = await api("courses/" + c.id + "/showcase", "POST", {
        repo: repo
          .trim()
          .replace(/^https:\/\/github.com\//, "")
          .replace(/\/$/, ""),
        reflection,
      });
      change(c, { lab: { ...c.lab, showcase: data } }, true);
      status("Project saved");
    } catch (e) {
      status(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <>
      <h3>GitHub project showcase</h3>
      <p>
        Attach one public project per course. Importing again replaces it. Your
        reflection stays in this workspace unless you export it.
      </p>
      <input
        placeholder="github.com URL or owner/repository"
        value={repo}
        onChange={(e) => set(e.target.value)}
      />
      <textarea
        placeholder="What did you build and learn?"
        maxLength={600}
        value={reflection}
        onChange={(e) => write(e.target.value)}
      />
      <button disabled={!repo || busy} onClick={save}>
        Import repository
      </button>
      <span role="status">{err}</span>
      {projects.length > 0 && (
        <details>
          <summary>Library portfolio · {projects.length} projects</summary>
          {projects.map((x) => (
            <p key={x.id}>
              {x.title} · {x.lab.showcase.name}
            </p>
          ))}
          <button onClick={portfolio}>
            Download all projects and reflections as HTML
          </button>
        </details>
      )}
      {project && (
        <article>
          <h3>
            <a
              target="_blank"
              rel="noreferrer"
              href={"https://github.com/" + project.name}
            >
              {project.name} ↗
            </a>
          </h3>
          <b>
            {project.language} · ★ {project.stars}
          </b>
          <p>{project.description}</p>
          <p>{project.reflection}</p>
          <button
            onClick={() => {
              const link = document.createElement("a");
              link.href = URL.createObjectURL(
                new Blob(
                  [
                    [
                      c.title,
                      "https://github.com/" + project.name,
                      project.description,
                      project.reflection,
                    ].join("\n\n"),
                  ],
                  { type: "text/plain" },
                ),
              );
              link.download = "portfolio.txt";
              link.click();
              setTimeout(() => URL.revokeObjectURL(link.href), 5000);
            }}
          >
            Export project
          </button>
        </article>
      )}
    </>
  );
}
function Offline({ c }) {
  const [note, set] = useState("");
  async function save() {
    try {
      const lessons = c.modules
        .flatMap((m) => m.lessons)
        .filter((l) => l.text)
        .map(({ title, text, quiz, exercise, code }) => ({
          title,
          text,
          quiz,
          exercise,
          code,
        }));
      if (!lessons.length) throw Error("Prepare a lesson first.");
      await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const cache = await caches.open("ttl-books");
      await cache.put(
        "/books/" + c.id,
        Response.json({ title: c.title, lessons }),
      );
      set(
        lessons.length +
          " lessons saved. Open Offline library once to install it.",
      );
    } catch (e) {
      set(e.message);
    }
  }
  return (
    <>
      <h3>Offline library</h3>
      <p>
        Save prepared lessons and quizzes on this device. Anyone using this
        browser can read them even after logout. Practice stays offline. Remove
        copies in the offline library.
      </p>
      <button onClick={save}>Save on device</button>
      <p role="status">{note}</p>
      <a href="/offline.html">Open offline library ↗</a>
    </>
  );
}
export default function Tools(props) {
  const { tab } = props;
  const Component = {
    arena: Arena,
    proof: Proof,
    showcase: Showcase,
    offline: Offline,
    code: Runner,
  }[tab];
  return (
    <div className="work">
      <Component {...props} />
    </div>
  );
}
