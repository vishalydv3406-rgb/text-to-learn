const env = process.env;
export async function modelRequest(
  body,
  { audio = false, stream = false, task = "general" } = {},
) {
  const primary = env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const backup = env.GEMINI_FALLBACK_MODEL || "gemini-3.1-flash-lite";
  const choices = audio
    ? [env.TTS_MODEL || "gemini-2.5-flash-preview-tts"]
    : [
        ...new Set([
          task === "assessment" ? env.ASSESSMENT_MODEL || primary : primary,
          backup,
        ]),
      ];
  const deadline = AbortSignal.timeout(90000);
  for (const model of choices) {
    let r;
    try {
      r = await fetch(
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
          signal:
            task === "assessment" && model !== choices.at(-1)
              ? AbortSignal.any([deadline, AbortSignal.timeout(30000)])
              : deadline,
        },
      );
    } catch (error) {
      if (model === choices.at(-1) || deadline.aborted) throw error;
      continue;
    }
    if (r.ok) return r;
    if (
      ![404, 500, 502, 503, 504].includes(r.status) ||
      model === choices.at(-1)
    )
      throw Object.assign(Error("Generation failed"), {
        providerStatus: r.status,
      });
    await r.body?.cancel();
  }
}
export async function readStream(body, onDraft) {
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
      const parts = JSON.parse(data).candidates?.[0]?.content?.parts || [];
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
  return JSON.parse(text);
}
