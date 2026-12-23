import { evaluate, score } from "./evaluation.js";
const offline = score(await evaluate());
console.log("Offline tutor regression", JSON.stringify(offline));
if (!offline.pass) throw Error("Retrieval, citation or latency regression");
if (process.env.GEMINI_API_KEY || process.argv.includes("--live")) {
  if (!process.env.GEMINI_API_KEY)
    throw Error("Set GEMINI_API_KEY for the live benchmark");
  const { liveEval } = await import("./live-eval.js");
  const report = await liveEval();
  console.log("Live tutor benchmark", JSON.stringify(report));
  if (!report.pass)
    throw Error("Tutor missed quality, latency or cost threshold");
}
