import { requestModels, jsonBody } from "./model-fallback.js";
import { track } from "./quality.js";
const budgets = {
  outline: 3000,
  tutor: 1600,
  coding: 5200,
  assessment: 1800,
  lesson: 9400,
  review: 2200,
  repair: 3000,
  guide: 6200,
  video: 4800,
  general: 3600,
};
const env = process.env;
export async function modelRequest(
  body,
  { audio = false, stream = false, task = "general" } = {},
) {
  const primary = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  if (!audio)
    body = {
      ...body,
      generationConfig: {
        ...body.generationConfig,
        maxOutputTokens: budgets[task] || budgets.general,
      },
    };
  const simple = ["tutor", "review"].includes(task)
    ? env.SIMPLE_MODEL || "gemini-3.1-flash-lite"
    : primary;
  const backup = env.GEMINI_FALLBACK_MODEL || "gemini-3.1-flash-lite";
  const choices = audio
    ? [env.TTS_MODEL || "gemini-2.5-flash-preview-tts"]
    : [
        ...new Set([
          task === "assessment" ? env.ASSESSMENT_MODEL || primary : simple,
          simple === backup ? primary : backup,
        ]),
      ];
  return requestModels(
    choices,
    audio ? "audio" : task,
    stream,
    (model, signal) =>
      fetch(
        "https://generativelanguage.googleapis.com/v1beta/models/" +
          model +
          (stream ? ":streamGenerateContent?alt=sse" : ":generateContent"),
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": env.GEMINI_API_KEY,
          },
          body: JSON.stringify(body),
          signal,
        },
      ),
    track,
  );
}
export async function readStream(body, onDraft, finish = () => {}) {
  let usage;
  try {
    let buffer = "",
      text = "";
    for await (const chunk of body.pipeThrough(new TextDecoderStream())) {
      buffer += chunk;
      const lines = buffer.split("\n");
      buffer = lines.pop();
      for (const line of lines) {
        if (!line.startsWith("data:")) continue;
        const data = line.slice(5).trim();
        if (!data || data === "[DONE]") continue;
        const packet = JSON.parse(data);
        usage = packet.usageMetadata || usage;
        const parts = packet.candidates?.[0]?.content?.parts || [];
        text += parts
          .filter((p) => !p.thought)
          .map((p) => p.text || "")
          .join("");
        const match = text.match(/"answer"\s*:\s*"((?:[^"\\]|\\.)*)/);
        if (match) {
          let value;
          try {
            value = JSON.parse('"' + match[1] + '"');
          } catch {
            continue;
          }
          onDraft(value.slice(0, 2000));
        }
      }
    }
    const result = JSON.parse(text);
    finish(usage);
    return result;
  } catch (e) {
    finish(usage, true);
    throw e;
  }
}
export async function unpack(res) {
  try {
    const data = await jsonBody(res);
    res.finish(data.usageMetadata);
    return data;
  } catch (e) {
    res.finish(null, true);
    throw e;
  }
}
