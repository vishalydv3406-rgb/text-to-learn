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
export function Study({ c, current, api, url, flat }) {
  const dialog = useRef(),
    end = useRef();
  const [tab, choose] = useState("Tutor"),
    [chat, set] = useState([]),
    [q, input] = useState(""),
    [waiting, wait] = useState(false);
  const [engine, enginePick] = useState("gemini");
  const [draft, preview] = useState("");
  const topic =
    flat[current]?.title ||
    flat.find((l) => l.text)?.title ||
    c.sources?.[0]?.name;
  function open(t) {
    choose(t);
    dialog.current.showModal();
  }
  async function ask(question) {
    if (!question.trim() || waiting) return;
    wait(true);
    input("");
    set((old) => [...old, { question }]);
    const previous = chat.at(-1)?.sources?.[0];
    const follow =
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
              engine,
              current,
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
    end.current?.scrollIntoView({ block: "nearest" });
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
                  <option value="gemini">Gemini · Hybrid search</option>
                  <option value="team">Tutor team · GraphRAG + review</option>
                  <option value="graph">GraphRAG · Linked sources</option>
                  <option value="hf">Hugging Face MiniLM + Gemini</option>
                  <option value="local">MiniLM · Excerpts only</option>
                </select>
                <small>
                  {engine === "team"
                    ? "A coach plans, a writer cites, and a reviewer checks the draft before release. Uses more model calls."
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
              Search {c.sources?.length || 0} documents and{" "}
              {flat.filter((l) => l.text).length} available lessons and their
              visual guides. Ask a follow-up or open a citation to check the
              source.
            </p>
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
              m.question ? (
                <div className="mine" key={i}>
                  {m.question}
                </div>
              ) : (
                <div className="answer" key={i}>
                  <small>
                    {[m.mode, m.method].filter(Boolean).join(" · ")}
                  </small>
                  {m.stages?.map((step) => (
                    <small key={step} style={{ display: "block" }}>
                      {step}
                    </small>
                  ))}
                  <p>{m.answer}</p>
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
              <p>{draft ? "Draft · " + draft : "Checking the course…"}</p>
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
              placeholder="Ask about a concept…"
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
