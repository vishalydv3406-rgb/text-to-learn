import React, { useState } from "react";
import { Copy, Download, CodeXml } from "lucide-react";
import {
  languages,
  simulate,
  sample,
  standardBfs,
  codingTopic,
  languageOf,
} from "../../shared/coding";
import { bfsExample } from "../../shared/bfs";
import "./coding.css";

export function Language({ language, onChange, disabled }) {
  return (
    <select
      aria-label="Code language"
      value={language}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
    >
      {Object.keys(languages).map((l) => (
        <option key={l}>{l}</option>
      ))}
    </select>
  );
}
function Trace() {
  const [input, edit] = useState(sample),
    [frames, load] = useState(() => simulate(sample)),
    [step, to] = useState(0),
    [error, fail] = useState("");
  const f = frames[step];
  return (
    <details className="walk">
      <summary>Step through BFS</summary>
      <p>
        Edit the example or use the sample graph. The simulator follows the BFS
        queue in your browser. Up to 30 vertices.
      </p>
      <textarea
        aria-label="Graph input"
        rows="6"
        maxLength={1300}
        value={input}
        onChange={(e) => {
          edit(e.target.value);
          load([]);
          fail("");
          to(0);
        }}
      />
      <div className="code-actions">
        <button
          onClick={() => {
            try {
              load(simulate(input));
              to(0);
              fail("");
            } catch (e) {
              fail(e.message);
            }
          }}
        >
          Simulate
        </button>
        <button
          onClick={() => {
            edit(sample);
            load(simulate(sample));
            to(0);
            fail("");
          }}
        >
          Reset sample
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {f && (
        <>
          <div role="status">
            <b>{f.label}</b>
            <p>Queue · {f.queue.join(" → ") || "empty"}</p>
          </div>
          <div className="distances">
            {f.dist.map((d, i) => (
              <div key={i} data-seen={d >= 0}>
                <small>v{i + 1}</small>
                <b>{d}</b>
              </div>
            ))}
          </div>
          <div className="code-actions">
            <button disabled={!step} onClick={() => to(step - 1)}>
              Back
            </button>
            <span>
              Step {step + 1} of {frames.length}
            </span>
            <button
              disabled={step === frames.length - 1}
              onClick={() => to(step + 1)}
            >
              Next step
            </button>
            <button onClick={() => to(frames.length - 1)}>Finish</button>
          </div>
        </>
      )}
    </details>
  );
}
export function Program({ data }) {
  const [copied, notify] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(data.code);
      notify("Copied");
    } catch {
      notify("Select the code to copy manually");
    }
  }
  function download() {
    const a = document.createElement("a");
    a.download = "Main." + languages[data.language];
    a.href = URL.createObjectURL(
      new Blob([data.code + "\n"], { type: "text/plain" }),
    );
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  return (
    <div className="program">
      <small>
        {data.builtin
          ? "Built-in example"
          : "AI example · Check before running"}{" "}
        · {data.language}
      </small>
      <h3>{data.title}</h3>
      <p>{data.idea}</p>
      <div className="code-actions">
        <button onClick={copy}>
          <Copy />
          Copy code
        </button>
        <button onClick={download}>
          <Download />
          Download .{languages[data.language]}
        </button>
        <span role="status">{copied}</span>
      </div>
      <pre tabIndex={0}>
        <code>{data.code}</code>
      </pre>
      <p>{data.format}</p>
      {data.input && (
        <>
          <b>Sample input</b>
          <pre>{data.input}</pre>
        </>
      )}
      <b>Expected output</b>
      <pre>{data.output}</pre>
      <details open>
        <summary>Dry run</summary>
        <ol>
          {data.steps.map((s, i) => (
            <li key={i}>{s}</li>
          ))}
        </ol>
      </details>
      {data.builtin && <Trace />}
      <p>
        <b>Complexity</b> · {data.complexity}
      </p>
      <p>
        <b>Watch for</b> · {data.pitfall}
      </p>
    </div>
  );
}

export function LessonCode({ item, c, api, index }) {
  const label = item.title + " " + (c.topic || c.title);
  const special =
    standardBfs(item.title) ||
    (!item.code &&
      standardBfs(c.topic || c.title) &&
      !/\b(?:grid|matrix|oranges?|weighted|directed)\b/i.test(item.title));
  const [language, pick] = useState(() => languageOf(label)),
    [result, show] = useState(null),
    [error, fail] = useState(""),
    [busy, wait] = useState(false);
  const data = special ? bfsExample(language) : result;
  async function generate() {
    wait(true);
    fail("");
    try {
      show(
        await api("courses/" + c.id + "/code", "POST", {
          question: (
            "Implement " +
            item.title +
            " for the course " +
            c.title
          ).slice(0, 500),
          language,
          current: index,
        }),
      );
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  return (
    <div className="lesson-code">
      <div className="code-actions">
        <Language
          language={language}
          disabled={busy}
          onChange={(l) => {
            pick(l);
            show(null);
            fail("");
          }}
        />
        {!special && !data && (
          <button onClick={generate} disabled={busy}>
            <CodeXml />
            {busy ? "Writing example…" : "Show code"}
          </button>
        )}
      </div>
      {error && <p role="alert">{error}</p>}
      {data && <Program key={data.language} data={data} />}
    </div>
  );
}
