import { evaluate, fixture, score } from "./evaluation.js";
import { measure } from "./quality.js";
import { teach } from "./team.js";
export async function liveEval() {
  const { result, usage } = await measure(() =>
    evaluate((q, sources) => teach(fixture, q, undefined, sources)),
  );
  return {
    ...score(result, usage.unmetered ? null : usage.cost, true),
    calls: usage.calls,
    input: usage.input,
    output: usage.output,
  };
}
