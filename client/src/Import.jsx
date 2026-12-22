import React, { useState } from "react";
import { Paperclip, X } from "lucide-react";
async function readFile(file) {
  if (file.size > 10 * 1024 * 1024)
    throw Error("Each file must be under 10 MB.");
  let text = "";
  if (/\.pdf$/i.test(file.name)) {
    const pdf = await import("pdfjs-dist");
    pdf.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/build/pdf.worker.min.mjs",
      import.meta.url,
    ).href;
    const task = pdf.getDocument({
      data: await file.arrayBuffer(),
      isEvalSupported: false,
    });
    try {
      const doc = await task.promise;
      for (let i = 1; i <= doc.numPages && text.length < 18000; i++) {
        const page = await doc.getPage(i);
        const content = await page.getTextContent();
        text +=
          "\nPage " + i + " · " + content.items.map((t) => t.str).join(" ");
      }
    } finally {
      await task.destroy();
    }
  } else if (/\.(txt|md)$/i.test(file.name)) text = await file.text();
  else throw Error("Choose PDF, TXT or Markdown files.");
  if (!text.replace(/Page \d+ ·/g, "").trim())
    throw Error(
      "No selectable text found. Use a text-based PDF or transcript.",
    );
  return {
    name: file.name.slice(0, 120),
    text: text.slice(0, 18000),
    clipped: text.length > 18000,
  };
}
export default function Import({
  sources,
  setSources,
  video,
  setVideo,
  reading,
  setReading,
}) {
  const [error, fail] = useState("");
  async function load(e) {
    const files = Array.from(e.target.files);
    e.target.value = "";
    if (files.length + sources.length > 4)
      return fail("Choose up to four sources.");
    setReading(true);
    fail("");
    try {
      const next = [];
      for (const file of files) next.push(await readFile(file));
      setSources([...sources, ...next]);
    } catch (err) {
      fail(err.message);
    } finally {
      setReading(false);
    }
  }
  return (
    <details className="imports">
      <summary>
        <Paperclip /> Add PDFs, notes or YouTube{" "}
        {sources.length > 0 ? "· " + sources.length + " files" : ""}
      </summary>
      <p>
        Choose up to four sources. Only the first 18,000 characters of each file
        are used. Extracted text and video notes are saved with this course and
        sent to Gemini. Leave out sensitive data.
      </p>
      <input
        aria-label="Course files"
        type="file"
        multiple
        disabled={reading}
        accept=".txt,.md,.pdf"
        onChange={load}
      />
      {sources.map((s, i) => (
        <button
          type="button"
          disabled={reading}
          key={i}
          onClick={() => setSources(sources.filter((_, j) => i !== j))}
        >
          <X />
          {s.name} {s.clipped ? "(excerpt)" : ""}
        </button>
      ))}
      <input
        type="url"
        placeholder="Public YouTube URL"
        aria-label="Public YouTube URL"
        value={video}
        onChange={(e) => setVideo(e.target.value)}
      />
      {reading ? "Extracting text…" : error}
    </details>
  );
}
