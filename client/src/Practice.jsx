import { Voice } from "./Voice";
import React, { useState, useRef, useEffect } from "react";
import { Play, Send, RotateCcw } from "lucide-react";
export function Practice({ mode, c, flat, index, api, change }) {
  const [turns, set] = useState([]),
    [step, show] = useState(),
    [value, input] = useState(""),
    [busy, wait] = useState(false),
    [err, fail] = useState("");
  const label = {
    teach:
      "Explain this concept in your own words. Get a correction and try teaching it again.",
    viva: "Answer three increasingly specific questions, one at a time. Listen to each prompt, then dictate or type your answer.",
    lab: "Make three decisions in a simulated scenario. Each choice changes the next situation.",
  }[mode];
  const finished = turns.length === 3;
  async function run(answer = "") {
    if (busy) return;
    wait(true);
    fail("");
    const next = step ? [...turns, { question: step.next, answer }] : [];
    try {
      const result = await api("courses/" + c.id + "/practice", "POST", {
        mode,
        index,
        turns: next,
        answer,
      });
      set(next);
      show(result);
      input("");
      if (answer)
        change(
          c,
          {
            learning: {
              [mode + index]: {
                score: result.score,
                misconception: result.misconception,
                correction: result.correction,
                at: Date.now(),
              },
            },
          },
          true,
        );
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const last = c.learning?.[mode + index];
  return (
    <div className="exercise">
      <small>{flat[index].title}</small>
      {!step ? (
        <>
          <h3>{label}</h3>
          {last && (
            <p>
              Last score · {last.score}/100 {last.correction}
            </p>
          )}
          <button className="primary" disabled={busy} onClick={() => run()}>
            <Play /> Begin{" "}
            {mode === "lab"
              ? "simulation"
              : mode === "teach"
                ? "teach-back"
                : "viva"}
          </button>
        </>
      ) : (
        <>
          {turns.map((t, i) => (
            <details key={i}>
              <summary>Round {i + 1} · Your answer</summary>
              <p>{t.question}</p>
              <p>{t.answer}</p>
            </details>
          ))}
          {turns.length > 0 && (
            <strong className="score">AI feedback · {step.score}/100</strong>
          )}
          <p>{step.feedback}</p>
          {step.misconception && (
            <aside>
              <b>Possible misconception</b>
              <p>{step.misconception}</p>
              {step.correction}
            </aside>
          )}
          <h3>{step.next}</h3>
          {mode === "viva" && !finished && (
            <Voice
              question={step.next}
              answer={value}
              edit={input}
              busy={busy}
            />
          )}
          {finished ? (
            <button
              onClick={() => {
                set([]);
                show(null);
              }}
            >
              <RotateCcw /> Start another session
            </button>
          ) : (
            <>
              {mode === "lab" &&
                step.choices.map((choice, i) => (
                  <button
                    className="option"
                    key={i}
                    disabled={busy}
                    onClick={() => run(choice)}
                  >
                    {i + 1}. {choice}
                  </button>
                ))}
              <textarea
                maxLength={1500}
                value={value}
                placeholder={
                  mode === "lab"
                    ? "Or describe your own action…"
                    : "Your answer…"
                }
                onChange={(e) => input(e.target.value)}
              />
              <button
                className="primary"
                disabled={!value.trim() || busy}
                onClick={() => run(value.trim())}
              >
                <Send /> Submit answer
              </button>
            </>
          )}
        </>
      )}
      {busy && <p role="status">Preparing your next step…</p>}
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
export function Playground({ item }) {
  const [code, edit] = useState(
      item?.code && /console\.log/.test(item.code)
        ? item.code
        : "// Print the first eight triangular numbers\nlet total = 0;\nfor (let n = 1; n <= 8; n++) {\n  total += n;\n  console.log(n, total);\n}",
    ),
    [out, print] = useState("Run the program to see output.");
  const worker = useRef();
  function stop() {
    worker.current?.terminate();
    worker.current = null;
  }
  useEffect(() => stop, []);
  function run() {
    stop();
    print("Running…");
    const w = new Worker(new URL("./sandbox.js", import.meta.url), {
      type: "module",
    });
    worker.current = w;
    function finish(message) {
      if (worker.current === w) {
        stop();
        print(message);
      }
    }
    w.onmessage = (e) => finish(e.data);
    w.onerror = () => finish("Execution failed to load.");
    setTimeout(() => finish("Time limit reached."), 8000);
    w.postMessage(code);
  }
  return (
    <div className="editor">
      <div className="row">
        JavaScript · QuickJS{" "}
        <button onClick={run}>
          <Play /> Run code
        </button>
      </div>
      <textarea
        aria-label="JavaScript editor"
        spellCheck={false}
        value={code}
        maxLength={20000}
        onChange={(e) => edit(e.target.value)}
        onKeyDown={(e) => {
          if (e.ctrlKey && e.key === "Enter") run();
        }}
      />
      <pre>{out}</pre>
      <small>
        Isolated worker · No DOM or network API · Ctrl + Enter to run
      </small>
    </div>
  );
}
export function Room({ api }) {
  const [code, set] = useState(""),
    [key, enter] = useState(""),
    [posts, update] = useState([]),
    [text, input] = useState(""),
    [err, fail] = useState(""),
    [status, state] = useState("");
  const client = useRef(api);
  client.current = api;
  useEffect(() => {
    if (!code) return;
    const ctrl = new AbortController();
    async function connect() {
      while (!ctrl.signal.aborted) {
        try {
          state("Connecting…");
          await client.current(
            "rooms/" + code + "/feed",
            "GET",
            undefined,
            (m) => {
              state("Live");
              if (m.posts) update(m.posts);
            },
            ctrl.signal,
          );
        } catch (e) {
          if (ctrl.signal.aborted) return;
          state("Disconnected");
          fail(e.message);
          return;
        }
      }
    }
    connect();
    return () => ctrl.abort();
  }, [code]);
  async function action(fn) {
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    }
  }
  return (
    <div>
      <h3>Shared study board</h3>
      <p>
        Anyone signed in with your room code can read and post notes. Only board
        messages are shared. Rooms expire in one hour or on server restart.
      </p>
      {!code ? (
        <>
          <button
            className="primary"
            onClick={() =>
              action(async () => set((await api("rooms", "POST", {})).code))
            }
          >
            Create room
          </button>
          <div className="row">
            <input
              placeholder="Paste a room code"
              value={key}
              onChange={(e) => enter(e.target.value.trim())}
            />
            <button
              disabled={!/^[\da-f-]{36}$/.test(key)}
              onClick={() => {
                set(key);
                fail("");
              }}
            >
              Join
            </button>
          </div>
        </>
      ) : (
        <>
          <div className="row">
            <b>{status}</b>
            <button
              onClick={() => action(() => navigator.clipboard.writeText(code))}
            >
              Copy code
            </button>
            <button
              onClick={() => {
                set("");
                update([]);
                fail("");
              }}
            >
              Leave
            </button>
          </div>
          <code>{code}</code>
          <div className="posts" aria-live="polite">
            {posts.map((p) => (
              <p key={p.id}>
                <b>{p.author}</b> {p.text}
              </p>
            ))}
          </div>
          <textarea
            maxLength={600}
            placeholder="Write a shared note…"
            value={text}
            onChange={(e) => input(e.target.value)}
          />
          <button
            className="primary"
            disabled={!text.trim() || status !== "Live"}
            onClick={() =>
              action(async () => {
                await api("rooms/" + code + "/post", "POST", { text });
                input("");
              })
            }
          >
            Post note
          </button>
        </>
      )}
      {err && <p role="alert">{err}</p>}
    </div>
  );
}
