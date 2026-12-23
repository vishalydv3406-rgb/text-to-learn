import { lessonVariant } from "../../shared/fire";
import { LessonCode } from "./CodeExample";
import { codingTopic } from "../../shared/coding";
import { Confidence, Focus, Insight, useStudy } from "./Focus";
import { Review } from "./Quality";
import { Coaching } from "./Adaptive";
import VisualGuide from "./VisualGuide";
import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { Download, Check, ArrowRight, Volume2 } from "lucide-react";

// Keep long generated paragraphs readable on screen and across PDF page breaks.
function paragraphs(text) {
  return text
    .split(/\n+/)
    .filter(Boolean)
    .flatMap((line) => {
      if (line.length < 680) return [line];
      const blocks = [];
      let block = "";
      for (const sentence of line.split(/(?<=[.!?।])\s+/u)) {
        if (block.length > 380) {
          blocks.push(block);
          block = "";
        }
        block += (block ? " " : "") + sentence;
      }
      return [...blocks, block];
    })
    .map((part, i) => <p key={i}>{part}</p>);
}

async function download(node, title) {
  const [{ default: capture }, { jsPDF }] = await Promise.all([
    import("html2canvas"),
    import("jspdf"),
  ]);
  const doc = new jsPDF();
  let y = 14;
  for (const element of [...node.children].flatMap((e) =>
    e.className === "print" || e.classList.contains("vg")
      ? [...e.children]
      : [e],
  )) {
    if (element.classList.contains("lesson-code")) {
      const code = element.querySelector(".program code")?.textContent;
      if (code) {
        doc.setFont("courier", "normal");
        doc.setFontSize(9);
        doc.setTextColor(28, 40, 39);
        for (const line of doc.splitTextToSize(code, 178)) {
          if (y > 279) {
            doc.addPage();
            y = 14;
          }
          doc.text(line, 14, y + 4);
          y += 4.3;
        }
        y += 4;
      }
      continue;
    }
    const canvas = await capture(element, {
      scale: 1.75,
      backgroundColor: "#ffffff",
      onclone: (doc, element) => {
        doc.documentElement.dataset.theme = "day";
        if (element.tagName === "B") element.style.display = "block";
      },
    });
    const height = (canvas.height * 182) / canvas.width;
    if (y > 14 && y + height > 283) {
      doc.addPage();
      y = 14;
    }
    const width = height > 265 ? (182 * 265) / height : 182;
    doc.addImage(
      canvas.toDataURL("image/jpeg", 0.94),
      "JPEG",
      14,
      y,
      width,
      Math.min(height, 265),
    );
    y += Math.min(height, 265) + 5;
  }
  doc.save(title + ".pdf");
}
function Quiz({ q, n, c, index, learn, format, flush }) {
  const [choice, mark] = useState(null),
    [confidence, rate] = useState(null);
  const result = c.learning?.["q" + index + "_" + n];
  const [local, select] = useState(null),
    [saving, save] = useState(false),
    [error, fail] = useState("");
  const pick = learn
    ? (c.learning?.["q" + index + "_" + n]?.pick ?? null)
    : local;
  async function answer(i) {
    if (!learn) {
      select(i);
      return;
    }
    if (saving || i === pick) return;
    save(true);
    fail("");
    try {
      flush.current();
      await learn(c, { type: "quiz", index, n, pick: i, confidence, format });
      mark(null);
      rate(null);
    } catch (e) {
      fail("Answer not saved. " + e.message);
    } finally {
      save(false);
    }
  }
  return (
    <section className="module phaseQuiz">
      <h3>
        {n + 1}. {q.question}
      </h3>
      {q.options.map((o, i) => (
        <button
          key={i}
          className={"line " + ((choice ?? pick) === i ? "selected" : "")}
          disabled={saving}
          aria-pressed={(choice ?? pick) === i}
          onClick={() => (learn ? mark(i) : answer(i))}
        >
          {o}
        </button>
      ))}
      {learn && (
        <>
          <Confidence value={confidence} onChange={rate} disabled={saving} />
          <button
            className="primary"
            disabled={
              saving || choice === null || choice === pick || !confidence
            }
            onClick={() => answer(choice)}
          >
            {saving
              ? "Saving…"
              : pick === null
                ? "Submit answer"
                : "Update answer"}
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {pick !== null && (choice === null || choice === pick) && (
        <p role="status">
          {learn && <Insight result={result} />}
          <b>{pick === q.answer ? "Correct!" : "Try again."}</b> {q.explanation}
        </p>
      )}
    </section>
  );
}
export default function Lesson({ c, change, api, index, url, flat, learn }) {
  const item = flat[index],
    done = c.done.includes(index),
    ref = useRef();
  const [attempt, retry] = useState(0);
  const [error, fail] = useState(""),
    [video, setVideo] = useState(""),
    [audio, setAudio] = useState(""),
    [busy, setBusy] = useState("");
  const { format, choose, flush } = useStudy(c, index, learn, item);
  const path =
    "courses/" + c.id + "/" + Math.floor(index / 3) + "/" + (index % 3);
  useEffect(() => {
    let active = true;
    if (!item.text)
      api(path + "/generate", "POST")
        .then((data) => {
          if (!active) return;
          const modules = structuredClone(c.modules);
          modules[Math.floor(index / 3)].lessons[index % 3] = data;
          change(c, { modules }, true);
        })
        .catch((e) => {
          if (active) fail(e.message || "Lesson generation failed.");
        });
    else if (!import.meta.env.VITE_DEMO)
      api("youtube?query=" + encodeURIComponent(item.query))
        .then((r) => setVideo(r.id))
        .catch(() => {});
    return () => {
      active = false;
    };
  }, [item.text, attempt]);
  useEffect(
    () => () => {
      if (audio) URL.revokeObjectURL(audio);
    },
    [audio],
  );
  async function run(label, fn) {
    setBusy(label);
    fail("");
    try {
      await fn();
    } catch (e) {
      fail(e.message);
    } finally {
      setBusy("");
    }
  }
  if (!item.text)
    return (
      <p>
        {error || "Preparing your lesson…"}{" "}
        {error && (
          <button
            onClick={() => {
              fail("");
              retry((n) => n + 1);
            }}
          >
            Retry
          </button>
        )}
      </p>
    );
  const query = encodeURIComponent(item.query);
  async function buildGuide() {
    const guide = await api(path + "/guide", "POST");
    const modules = structuredClone(c.modules);
    modules[Math.floor(index / 3)].lessons[index % 3].guide = guide;
    await change(c, { modules }, true);
  }
  return (
    <>
      <div className="row heading">
        <small>
          Lesson {index + 1} of {flat.length}
        </small>
        <button
          disabled={!!busy}
          onClick={() =>
            run("Creating PDF…", () => download(ref.current, item.title))
          }
        >
          <Download />
          Download PDF
        </button>
      </div>
      {learn && <Focus {...{ c, item, format, choose }} />}
      {!item.guide && !import.meta.env.VITE_DEMO && (
        <div className="module">
          <b>Visual guide</b>
          <p>
            Add an illustration, a concept map, a decision flowchart and a
            worked example to this lesson and its PDF.
          </p>
          <button
            className="primary"
            disabled={!!busy}
            onClick={() => run("Drawing your visual guide…", buildGuide)}
          >
            Build visual guide
          </button>
        </div>
      )}
      {busy || error ? <p role="status">{busy || error}</p> : null}
      <div ref={ref}>
        <h1>{item.title}</h1>
        {item.review && <Review report={item.review} />}
        <b>{item.topics.join(" · ")}</b>
        <h3>Learning objectives</h3>
        <ul>
          {item.objectives.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </ul>
        {paragraphs(item.text)}
        {item.code &&
          (import.meta.env.VITE_DEMO || lessonVariant(item) === "custom") && (
            <pre>{item.code}</pre>
          )}
        {!import.meta.env.VITE_DEMO &&
          (item.code ||
            codingTopic(
              [c.title, c.topic, item.title, ...item.topics].join(" "),
            )) && <LessonCode key={index} {...{ c, item, api, index }} />}
        {item.guide && <VisualGuide guide={item.guide} />}
        <h3>Try it yourself</h3>
        <p>{item.exercise}</p>
        {item.hinglish && paragraphs(item.hinglish)}
        <h3>Further study</h3>
        <p>Suggested reading and video topic — {item.query}</p>
        <div className="print">
          {item.quiz.map((q, i) => (
            <section key={i}>
              <b>{q.question}</b>
              {q.options.map((x, j) => (
                <p key={j}>
                  {j + 1}. {x}
                </p>
              ))}
              Answer {q.answer + 1} — {q.explanation}
            </section>
          ))}
        </div>
      </div>
      <div className="row filters">
        <a
          target="_blank"
          rel="noreferrer"
          href={"https://www.google.com/search?q=" + query + "+tutorial"}
        >
          Find readings ↗
        </a>
        <a
          target="_blank"
          rel="noreferrer"
          href={"https://www.youtube.com/results?search_query=" + query}
        >
          Search YouTube ↗
        </a>
        {item.hinglish && (
          <button
            disabled={!!busy}
            onClick={() =>
              run("Preparing audio…", async () =>
                setAudio(
                  URL.createObjectURL(await api(path + "/audio", "POST")),
                ),
              )
            }
          >
            <Volume2 />
            Listen in Hinglish
          </button>
        )}
      </div>
      {audio && <audio autoPlay controls src={audio} />}
      {video && (
        <iframe
          title="Video lesson"
          src={"https://www.youtube-nocookie.com/embed/" + video}
          allowFullScreen
        />
      )}
      <h2>Knowledge check</h2>
      {learn && (
        <p>
          Each answer updates your learning path. You can correct a mistake and
          verify it with fresh practice.
        </p>
      )}
      {item.quiz.map((q, n) => (
        <Quiz key={n} {...{ q, n, c, index, learn, format, flush }} />
      ))}
      {learn && <Coaching {...{ c, index, url, learn }} />}
      <div className="row filters">
        <button
          className="primary"
          disabled={!!busy}
          onClick={() =>
            change(c, {
              done: done
                ? c.done.filter((n) => n !== index)
                : [...c.done, index],
            })
          }
        >
          <Check />
          {done ? "Completed · Undo" : "Mark complete"}
        </button>
        <Link to={index + 1 < flat.length ? url(index + 1) : "/course/" + c.id}>
          {index + 1 < flat.length ? "Next lesson" : "Course overview"} →
        </Link>
      </div>
    </>
  );
}
