import React, { useState } from "react";
import { Paperclip, X } from "lucide-react";
async function scan(source, api) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(2, 1550 / Math.max(source.width, source.height));
  canvas.width = source.width * scale;
  canvas.height = source.height * scale;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (source.page)
    await source.page.render({
      canvasContext: ctx,
      viewport: source.page.getViewport({ scale }),
    }).promise;
  else ctx.drawImage(source, 0, 0, canvas.width, canvas.height);
  return (
    await api("transcribe", "POST", {
      data: canvas.toDataURL("image/jpeg", 0.84),
    })
  ).text;
}
async function readFile(file, api, allowScan) {
  if (file.size > 10 * 1024 * 1024)
    throw Error("Each file must be under 10 MB.");
  let text = "";
  if (/\.(png|jpe?g|webp)$/i.test(file.name)) {
    if (!allowScan)
      throw Error("Enable Gemini scanning before uploading a photo.");
    const photo = await createImageBitmap(file);
    try {
      text = await scan(photo, api);
    } finally {
      photo.close();
    }
  } else if (/\.pdf$/i.test(file.name)) {
    let scans = 0;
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
        let body = content.items
          .map((t) => t.str)
          .join(" ")
          .trim();
        if (!body) {
          if (!allowScan)
            throw Error(
              "This PDF contains an image page. Enable Gemini scanning and select it again.",
            );
          if (++scans > 5)
            throw Error(
              "Split this PDF into files of up to five scanned pages.",
            );
          const { width, height } = page.getViewport({ scale: 1 });
          body = await scan({ width, height, page }, api);
        }
        text += "\nPage " + i + " · " + body;
      }
    } finally {
      await task.destroy();
    }
  } else if (/\.(txt|md)$/i.test(file.name)) text = await file.text();
  else throw Error("Choose a PDF, TXT, Markdown, PNG, JPEG or WebP file.");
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
  api,
  sources,
  setSources,
  video,
  setVideo,
  reading,
  setReading,
}) {
  const [allowScan, allow] = useState(false);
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
      for (const file of files) next.push(await readFile(file, api, allowScan));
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
      <label>
        <input
          type="checkbox"
          checked={allowScan}
          onChange={(e) => allow(e.target.checked)}
        />
        Enable Gemini scanning of photos and image-only PDF pages (up to five
        per PDF). Images are sent for transcription. Check the extracted text
        before generating.
      </label>
      <input
        aria-label="Course files"
        type="file"
        multiple
        disabled={reading}
        accept=".txt,.md,.pdf,.jpg,.jpeg,.webp,.png"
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
      {sources.map((s, i) => (
        <details key={i}>
          <summary>Review {s.name}</summary>
          <textarea
            aria-label="Extracted text"
            value={s.text}
            maxLength={18000}
            onChange={(e) =>
              setSources(
                sources.map((old, j) =>
                  j === i ? { ...old, text: e.target.value } : old,
                ),
              )
            }
          />
        </details>
      ))}
      {reading ? "Extracting text…" : error}
    </details>
  );
}
