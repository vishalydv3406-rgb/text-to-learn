import { Language, Program } from "./CodeExample";
import {
  wantsCode,
  standardBfs,
  languageOf,
  codeQuery,
} from "../../shared/coding";
import { bfsExample } from "../../shared/bfs";
import { restricted } from "../../shared/tutor";
import { gaps } from "../../shared/inquiry";
import { Feedback } from "./Quality";
import React, { useState, useRef, useEffect } from "react";
import { Link } from "react-router-dom";
import {
  MessagesSquare,
  ArrowUp,
  Check,
  X,
  Layers,
  Compass,
  RotateCcw,
  ArrowRight,
} from "lucide-react";
import { respond } from "../../shared/tutor";
import "./study.css";

export function Trail({ c, url, flat, next }) {
  const [position, select] = useState(Math.max(0, next));
  return (
    <section className="trail">
      <div className="row">
        <Compass /> Course trail{" "}
        <span>
          {c.done.length} / {flat.length} complete
        </span>
      </div>
      <div className="map">
        <svg
          viewBox="0 0 700 110"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          {Array.from({ length: 18 }, (_, i) => (
            <path
              key={i}
              d={
                "M-10 " +
                (130 - i * 9) +
                " Q130 " +
                (50 - i * 11) +
                " 210 " +
                (100 - i * 9) +
                " T430 " +
                (70 - i * 8) +
                " T740 " +
                (95 - i * 9)
              }
              fill="none"
              stroke="#ffffff18"
            />
          ))}
          <polyline
            points={flat
              .map(
                (_, i) =>
                  (i * 700) / (flat.length - 1) +
                  "," +
                  (55 + 30 * Math.cos(i * 1.05)),
              )
              .join(" ")}
            strokeDasharray="5 5"
            stroke="#fbd499"
            strokeWidth="2"
            fill="none"
          />
        </svg>
        {flat.map((l, i) => (
          <button
            aria-label={"Preview " + l.title}
            key={i}
            className={c.done.includes(i) ? "done" : ""}
            aria-pressed={i === position}
            style={{
              left: (i * 100) / (flat.length - 1) + "%",
              top: ((55 + 30 * Math.cos(i * 1.05)) * 100) / 110 + "%",
            }}
            onClick={() => select(i)}
          >
            {c.done.includes(i) ? <Check /> : i + 1}
          </button>
        ))}
      </div>
      <Link className="row" to={url(position)}>
        {" "}
        {position + 1}. {flat[position].title}
        <ArrowRight />
      </Link>
    </section>
  );
}

function Cards({ flat }) {
  const cards = flat
    .filter((l) => l.quiz)
    .flatMap((l) => l.quiz.map((q) => ({ ...q, title: l.title })));
  const [deck, set] = useState(cards),
    [flipped, flip] = useState(false);
  const item = deck[0];
  if (!cards.length)
    return <p>Open a lesson to generate its first review cards.</p>;
  if (!item)
    return (
      <>
        <h2>Deck complete</h2>
        <button onClick={() => set(cards)}>
          <RotateCcw /> Study again
        </button>
      </>
    );
  return (
    <>
      <div className="row">
        <Layers /> {deck.length} remaining
      </div>
      <button
        className={"flash " + (flipped ? "flip" : "")}
        onClick={() => flip(!flipped)}
      >
        <small>{item.title}</small>
        <strong>{flipped ? item.options[item.answer] : item.question}</strong>
        {flipped && <span>{item.explanation}</span>}
        <em>{flipped ? "Show question" : "Reveal answer"}</em>
      </button>
      {flipped && (
        <div className="row">
          <button
            onClick={() => {
              set([...deck.slice(1), item]);
              flip(false);
            }}
          >
            <RotateCcw /> Again
          </button>
          <button
            className="primary"
            onClick={() => {
              set(deck.slice(1));
              flip(false);
            }}
          >
            <Check /> Got it
          </button>
        </div>
      )}
    </>
  );
}
export function Study({ c, current, api, url, flat, learn }) {
  const dialog = useRef(),
    end = useRef();
  const [tab, choose] = useState("Tutor"),
    [chat, set] = useState([]),
    [q, input] = useState(""),
    [waiting, wait] = useState(false);
  const [engine, enginePick] = useState("gemini");
  const [language, pickLanguage] = useState(() =>
    languageOf(c.topic || c.title),
  );
  const [writing, setWriting] = useState(false);
  const [draft, preview] = useState("");
  const topic =
    flat[current]?.title ||
    flat.find((l) => l.text)?.title ||
    c.sources?.[0]?.name;
  function open(t) {
    choose(t);
    dialog.current.showModal();
  }
  const issues = learn ? gaps(c) : [];
  const [notice, notify] = useState("");
  async function mark(event) {
    try {
      await learn(c, event);
      notify(
        event.type === "resolve"
          ? "Review dismissed. Quiz history is unchanged."
          : "Added to your review list.",
      );
    } catch {
      notify("Could not save the review. Try again.");
    }
  }
  function reteach(row) {
    if (waiting) return;
    set([]);
    enginePick("team");
    open("Tutor");
    ask(
      (
        "Teach me " +
        row.title +
        " again with a worked example and a new practice question."
      ).slice(0, 490),
      row,
    );
  }
  async function ask(question, remedy, force = false) {
    if (!question.trim() || waiting) return;
    wait(true);
    input("");
    set((old) => [...old, { question }]);
    const coding =
      !remedy &&
      !restricted(question) &&
      (force ||
        engine === "code" ||
        wantsCode(question) ||
        (!/no code|without code/i.test(question) &&
          !!chat.at(-1)?.program &&
          /^(?:now |in )?(?:python|cpp|c\+\+|java|javascript|js)\s*$/i.test(
            question.trim(),
          )));
    if (coding) {
      const task = codeQuery(
        question,
        chat.at(-1)?.task || chat.at(-2)?.question,
        flat[current]?.title
          ? flat[current].title + " " + (flat[current].exercise || "")
          : c.topic || c.title,
      );
      const lang = languageOf(question, language);
      setWriting(true);
      try {
        if (restricted(task))
          throw Error("Remove sensitive details and try again.");
        let program;
        if (standardBfs(task)) program = bfsExample(lang);
        else if (engine === "local" || import.meta.env.VITE_DEMO)
          throw Error(
            "For generated programs, choose Code tutor. Local search only has the built-in multi-source BFS example.",
          );
        else
          program = await api("courses/" + c.id + "/code", "POST", {
            question: task,
            language: lang,
            current,
          });
        set((old) => [...old, { program, task }]);
      } catch (e) {
        set((old) => [...old, { answer: e.message, task }]);
      } finally {
        setWriting(false);
        wait(false);
      }
      return;
    }
    const previous = chat.at(-1)?.sources?.[0];
    const follow =
      !remedy &&
      previous &&
      /^(why|how so|what about|and |can you|give |show |explain (it|that|this)|tell me more)|\b(it|this|that|those|these|they|them|their|its)\b/i.test(
        question,
      );
    const context = follow
      ? "\nPrevious topic: " +
        previous.title +
        " (" +
        chat.at(-2)?.question?.slice(0, 90) +
        ")"
      : "";
    const query = question + context.slice(0, 500 - question.length);
    try {
      const result = import.meta.env.VITE_DEMO
        ? await respond(c, query, current)
        : await api(
            "courses/" + c.id + "/tutor",
            "POST",
            {
              question: query,
              engine: remedy ? "reteach" : engine,
              current: remedy?.index ?? current,
            },
            (event) => preview(event.draft || ""),
          );
      set((old) => [...old, result]);
    } catch {
      set((old) => [
        ...old,
        { answer: "The tutor could not connect. Wait a minute and try again." },
      ]);
    } finally {
      preview("");
      wait(false);
    }
  }
  useEffect(() => {
    if (chat.at(-1)?.program)
      end.current?.previousElementSibling?.scrollIntoView({ block: "start" });
    else end.current?.scrollIntoView({ block: "nearest" });
  }, [chat, tab, draft]);
  return (
    <>
      <div className="toolbox">
        <button onClick={() => open("Tutor")}>
          <MessagesSquare /> Ask tutor
        </button>
        <button onClick={() => open("Flashcards")}>
          <Layers /> Flashcards
        </button>
      </div>
      {learn && (
        <details
          className="module"
          style={{ padding: "12px 18px", margin: "12px 0" }}
        >
          <summary style={{ cursor: "pointer", fontWeight: 700 }}>
            Misconception review · {issues.length}{" "}
            {issues.length === 1 ? "lesson" : "lessons"}
          </summary>
          <p>
            Two or more quiz mistakes or tutor flags in a lesson suggest a
            recurring gap. A fresh correct check clears it. Only lesson flags
            are saved from chat.
          </p>
          {!issues.length && (
            <p>
              No gaps flagged yet. Choose “Still unclear” on a tutor response to
              review a concept here.
            </p>
          )}
          {issues.map((row) => (
            <div className="module" key={row.index}>
              <small>
                {row.count >= 2
                  ? "Possible recurring misconception"
                  : "Worth revisiting"}{" "}
                · {row.mistakes.length} quiz or practice{" "}
                {row.mistakes.length === 1 ? "miss" : "misses"} · {row.chats}{" "}
                tutor flags
              </small>
              <h3>{row.title}</h3>
              {row.mistakes.slice(0, 2).map((m, i) => (
                <p key={i}>
                  {m.question}
                  {m.wrong ? " — You chose “" + m.wrong + "”" : ""}
                </p>
              ))}
              <div className="toolbox">
                <button disabled={waiting} onClick={() => reteach(row)}>
                  Teach me again
                </button>
                <button
                  onClick={() => mark({ type: "resolve", index: row.index })}
                >
                  Dismiss
                </button>
              </div>
            </div>
          ))}
          <small role="status">{notice}</small>
        </details>
      )}
      <dialog ref={dialog} className="study" aria-label="Study companion">
        <div className="row tabs">
          {["Tutor", "Flashcards"].map((t) => (
            <button key={t} aria-pressed={tab === t} onClick={() => choose(t)}>
              {t}
            </button>
          ))}
          <button
            aria-label="Close study companion"
            onClick={() => dialog.current.close()}
          >
            <X />
          </button>
        </div>
        <section hidden={tab !== "Flashcards"}>
          <Cards key={flat.filter((l) => l.quiz).length} flat={flat} />
        </section>
        <section hidden={tab !== "Tutor"}>
          <div className="thread" aria-live="polite">
            <h2>Ask your tutor</h2>
            {!import.meta.env.VITE_DEMO && (
              <label className="modelChoice">
                Search engine
                <select
                  value={engine}
                  disabled={waiting}
                  onChange={(e) => {
                    enginePick(e.target.value);
                    set([]);
                  }}
                >
                  <option value="code">Code tutor · Complete programs</option>
                  <option value="gemini">Gemini · Hybrid search</option>
                  <option value="agentic">
                    Agentic RAG · Multi-step research
                  </option>
                  <option value="team">Tutor team · GraphRAG + review</option>
                  <option value="graph">GraphRAG · Linked sources</option>
                  <option value="hf">Hugging Face MiniLM + Gemini</option>
                  <option value="local">MiniLM · Excerpts only</option>
                </select>
                <small>
                  {engine === "code"
                    ? "Generate a complete program with examples and complexity. AI examples can use general programming knowledge."
                    : engine === "agentic"
                      ? "Break a question into searches, compare sources and check the synthesis. Uses additional AI calls."
                      : engine === "team"
                        ? "A coach plans, a writer cites, and a reviewer checks the draft and can request one rewrite. Uses more model calls."
                        : engine === "graph"
                          ? "Expand hybrid results with concepts shared by lessons and documents."
                          : engine === "local"
                            ? "Runs on the app server without sending your question to Gemini. Uses keyword search if MiniLM is unavailable."
                            : engine === "hf"
                              ? "MiniLM ranks passages on the server. Gemini writes the answer and provides backup search."
                              : "Search by keyword and meaning."}
                </small>
              </label>
            )}
            <p>
              Code requests use the code tutor outside local mode. Search{" "}
              {c.sources?.length || 0} documents and{" "}
              {flat.filter((l) => l.text).length} available lessons and their
              visual guides. Ask a follow-up or open a citation to check the
              source.
            </p>
            {!import.meta.env.VITE_DEMO && (
              <div className="code-actions">
                <Language
                  language={language}
                  disabled={waiting}
                  onChange={pickLanguage}
                />
                <button
                  disabled={waiting}
                  onClick={() =>
                    ask(q.trim() || "Multi-source BFS", null, true)
                  }
                >
                  {q.trim() ? "Show code" : "Try multi-source BFS"}
                </button>
              </div>
            )}
            {topic ? (
              <button
                className="hint"
                onClick={() => ask(("Explain " + topic).slice(0, 500))}
              >
                Explain {topic}
                <ArrowUp />
              </button>
            ) : (
              <p>Open a lesson to add material for the tutor.</p>
            )}
            {chat.length > 0 && !waiting && (
              <button className="hint" onClick={() => set([])}>
                Clear conversation
              </button>
            )}
            {chat.map((m, i) =>
              m.program ? (
                <div className="answer" key={i}>
                  {m.program.builtin && (
                    <div className="code-actions">
                      {["C++", "Python", "Java", "JavaScript"].map((lang) => (
                        <button
                          key={lang}
                          aria-pressed={m.program.language === lang}
                          onClick={() => {
                            pickLanguage(lang);
                            set((old) =>
                              old.map((msg, j) =>
                                i === j
                                  ? { ...msg, program: bfsExample(lang) }
                                  : msg,
                              ),
                            );
                          }}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                  )}
                  <Program key={m.program.language} data={m.program} />
                </div>
              ) : m.question ? (
                <div className="mine" key={i}>
                  {m.question}
                </div>
              ) : (
                <div className="answer" key={i}>
                  <small>
                    {[m.mode, m.method].filter(Boolean).join(" · ")}
                  </small>
                  {m.stages?.map((step, n) => (
                    <small key={n} style={{ display: "block" }}>
                      {step}
                    </small>
                  ))}
                  {m.parts?.length > 0 && (
                    <details>
                      <summary>
                        Research plan · {m.parts.length} searches
                      </summary>
                      {m.parts.map((x) => (
                        <p key={x.query}>
                          {x.query} · {x.count} passages
                        </p>
                      ))}
                    </details>
                  )}
                  <p style={{ whiteSpace: "pre-wrap" }}>{m.answer}</p>
                  {learn &&
                    m.trace &&
                    m.sources?.find((s) => s.index >= 0) &&
                    (() => {
                      const { index, title } = m.sources.find(
                        (s) => s.index >= 0,
                      );
                      const flagged = c.learning?.["unclear" + index]?.some(
                        (x) => x.trace === m.trace,
                      );
                      return (
                        <button
                          className="hint"
                          disabled={flagged}
                          onClick={() =>
                            mark({ type: "unclear", index, trace: m.trace })
                          }
                        >
                          {flagged ? "Flagged for review" : "Still unclear"} ·{" "}
                          {title}
                        </button>
                      );
                    })()}
                  {notice && i === chat.length - 1 && (
                    <small role="status">{notice}</small>
                  )}
                  {m.links?.length > 0 && (
                    <details>
                      <summary>Explore retrieval paths</summary>
                      {m.links.map((edge, i) => (
                        <p key={i}>
                          {edge.title} → {edge.term} → {edge.target}
                        </p>
                      ))}
                    </details>
                  )}
                  {m.trace && <Feedback trace={m.trace} api={api} />}
                  {m.sources?.map((s, j) => (
                    <details key={j}>
                      <summary>
                        Source {j + 1} · {s.title}
                      </summary>
                      {s.via && (
                        <small>
                          Linked from {s.via.title} through “{s.via.term}”
                        </small>
                      )}
                      <blockquote>{s.passage}</blockquote>
                      {s.index < 0 ? (
                        <small>Course library · Source {-s.index}</small>
                      ) : (
                        <Link
                          to={url(s.index)}
                          onClick={() => dialog.current.close()}
                        >
                          Open lesson ↗
                        </Link>
                      )}
                    </details>
                  ))}
                </div>
              ),
            )}
            {waiting && (
              <p>
                {writing
                  ? "Writing program…"
                  : draft
                    ? "Draft · " + draft
                    : "Checking the course…"}
              </p>
            )}
            <div ref={end} />
          </div>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault();
              ask(q);
            }}
          >
            <input
              placeholder={
                engine === "code"
                  ? "Algorithm or coding problem…"
                  : "Ask about a concept…"
              }
              aria-label="Course question"
              value={q}
              maxLength={500}
              onChange={(e) => input(e.target.value)}
            />
            <button disabled={waiting || !q.trim()} aria-label="Send question">
              <ArrowUp />
            </button>
          </form>
        </section>
      </dialog>
    </>
  );
}
