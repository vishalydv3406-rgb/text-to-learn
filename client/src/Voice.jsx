import React, { useState, useRef, useEffect } from "react";
export function Voice({ question, answer, edit, busy }) {
  const ref = useRef(),
    [state, set] = useState(""),
    [lang, language] = useState("en-IN");
  const Recognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  useEffect(
    () => () => {
      ref.current?.abort();
      window.speechSynthesis?.cancel();
    },
    [question],
  );
  function listen() {
    if (ref.current) {
      ref.current.stop();
      return;
    }
    window.speechSynthesis?.cancel();
    const r = new Recognition();
    r.lang = lang;
    r.interimResults = false;
    r.onresult = (e) =>
      edit((answer + " " + e.results[0][0].transcript).trim().slice(0, 1500));
    r.onend = () => {
      ref.current = null;
      set((old) =>
        old === "Listening…" ? "Check the transcript before submitting." : old,
      );
    };
    r.onerror = () =>
      set(
        "Speech unavailable. Check microphone permission or type your answer.",
      );
    try {
      ref.current = r;
      r.start();
      set("Listening…");
    } catch {
      ref.current = null;
      set("Microphone unavailable.");
    }
  }
  return (
    <div className="work">
      <small>
        Your browser may process speech online. Answers are sent only on
        submission.
      </small>
      <div className="actions">
        <select
          aria-label="Spoken language"
          value={lang}
          onChange={(e) => language(e.target.value)}
        >
          <option value="en-IN">English · India</option>
          <option value="hi-IN">Hindi</option>
          <option value="en-US">English · US</option>
        </select>
        {window.speechSynthesis && (
          <button
            disabled={busy || !!ref.current}
            onClick={() => {
              speechSynthesis.cancel();
              const u = new SpeechSynthesisUtterance(question);
              u.lang = lang;
              speechSynthesis.speak(u);
            }}
          >
            Read question
          </button>
        )}
        {Recognition ? (
          <button disabled={busy} onClick={listen}>
            {state === "Listening…" ? "Stop" : "Speak answer"}
          </button>
        ) : (
          <small>Dictation unavailable in this browser. Type below.</small>
        )}
      </div>
      <span role="status">{state}</span>
    </div>
  );
}
