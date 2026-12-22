import { setTimeout as delay } from "node:timers/promises";

// Retry only the model call. A database write must never be replayed here.
export async function requestOutline(generate, pause = delay) {
  const started = Date.now();
  for (let attempt = 1; ; attempt++) {
    try {
      return { data: await generate() };
    } catch (err) {
      const status = err.providerStatus;
      const malformed =
        err.name === "ZodError" ||
        err instanceof SyntaxError ||
        err.message === "Empty generation";
      const temporary =
        [500, 502, 503, 504].includes(status) ||
        (err instanceof TypeError && err.message === "fetch failed");
      if (
        (temporary || malformed) &&
        attempt === 1 &&
        Date.now() - started < 25000
      ) {
        await pause(1000);
        continue;
      }
      if (status === 429)
        return {
          status: 429,
          error:
            "The AI request limit was reached. Try generating your course again later.",
        };
      if (err.name === "TimeoutError")
        return {
          status: 504,
          error: "Course generation timed out. Please try again.",
        };
      if (temporary)
        return {
          status: 503,
          error:
            "The AI service is temporarily unavailable. Wait a minute and try again.",
        };
      if (malformed)
        return {
          status: 502,
          error:
            "The AI returned an incomplete course outline. Please try again.",
        };
      if (status)
        return {
          status: 502,
          error:
            "The AI service rejected the course request. If this continues, contact support.",
        };
      throw err;
    }
  }
}
