import React, { useState, useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { formats, profile, calibration, guidance } from "../../shared/twin";
export function Confidence({ value, onChange, disabled }) {
  return (
    <div role="group" aria-label="Confidence" className="certainty">
      <span>How sure are you?</span>
      {["low", "high"].map((level) => (
        <button
          type="button"
          key={level}
          disabled={disabled}
          aria-pressed={value === level}
          onClick={() => onChange(level)}
        >
          {level === "high" ? "High" : "Low"}
        </button>
      ))}
    </div>
  );
}
export function Insight({ result }) {
  if (!result?.confidence) return null;
  return (
    <span className="insight">
      <strong>{calibration(result)}</strong> · {guidance(result)}
    </span>
  );
}
export function useStudy(c, index, learn, item) {
  const [format, choose] = useState(() => profile([c]).format);
  const latest = useRef();
  latest.current = { learn, c, index };
  const flush = useRef(() => {});
  useEffect(() => {
    if (!learn || !item.text) return;
    let seconds = 0,
      active = Date.now(),
      last = active;
    const touch = () => {
      active = Date.now();
    };
    const record = () => {
      const n = Math.min(60, Math.floor(seconds));
      if (!n) return;
      seconds -= n;
      const { learn, c, index } = latest.current;
      learn(c, { index, format, type: "study", seconds: n }).catch(() => {
        seconds += n;
      });
    };
    flush.current = record;
    const tick = () => {
      const now = Date.now();
      if (!document.hidden && now - active < 90000)
        seconds += Math.min(now - last, 2000) / 1000;
      last = now;
      if (seconds >= 30) record();
    };
    const timer = setInterval(tick, 1000);
    const events = ["keydown", "pointerdown", "scroll", "focus"];
    events.forEach((name) => window.addEventListener(name, touch));
    const visibility = () => {
      if (document.hidden) record();
      else touch();
    };
    document.addEventListener("visibilitychange", visibility);
    return () => {
      clearInterval(timer);
      record();
      events.forEach((name) => window.removeEventListener(name, touch));
      document.removeEventListener("visibilitychange", visibility);
    };
  }, [index, format, item.text, !!learn]);
  return { format, choose, flush };
}
export function Focus({ c, item, format, choose }) {
  const plan = profile([c]);
  const [step, advance] = useState(0);
  const chunks = item.text.split(/\n+|(?<=[.!?])\s+(?=[A-Z])/).filter(Boolean);
  const example =
    item.guide?.example ||
    item.code ||
    chunks.find((x) => /example|suppose|imagine|consider|such as/i.test(x));
  return (
    <section className="focusBox">
      <div className="focusTitle">
        <b>Study format</b>
        <Link to={"/twin/" + c.id}>Learning twin ↗</Link>
      </div>
      <div className="focusModes">
        {Object.entries(formats).map(([k, name]) => (
          <button key={k} aria-pressed={k === format} onClick={() => choose(k)}>
            {name}
          </button>
        ))}
      </div>
      <div className="focusBody">
        {format === "text" && (
          <>
            <p>{chunks[step]}</p>
            <div className="focusTitle">
              <button disabled={!step} onClick={() => advance(step - 1)}>
                ← Back
              </button>
              <small>
                {step + 1} / {chunks.length}
              </small>
              <button
                disabled={step + 1 >= chunks.length}
                onClick={() => advance(step + 1)}
              >
                Next idea →
              </button>
            </div>
          </>
        )}
        {format === "diagram" && (
          <div className="treeTwin">
            <strong>{item.title}</strong>
            <span>↓</span>
            <div>
              {item.topics.map((topic, i) => (
                <b key={i}>{topic}</b>
              ))}
            </div>
            <span>↓</span>
            {item.objectives[0]}
          </div>
        )}
        {format === "example" && (
          <>
            <b>Work through an example</b>
            {example ? <pre>{example}</pre> : <p>{item.exercise}</p>}
            <p>Which rule from the lesson explains the outcome?</p>
          </>
        )}
        {format === "exercise" && (
          <>
            <b>Try this without notes</b>
            <p>{item.exercise}</p>
            <details>
              <summary>Show a hint</summary>
              {item.objectives[0]} · {chunks[0]}
            </details>
          </>
        )}
      </div>
      <small>
        {plan.pace} pace · {plan.practice}% practice target · Visible study time
        and first answers help choose the next format. You can switch anytime.
      </small>
    </section>
  );
}
