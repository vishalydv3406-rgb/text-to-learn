// Leave the backup model time inside the same request budget, including body reads.
const firstMs = {
  planner: 8000,
  verifier: 8000,
  decompose: 8000,
  tutor: 8000,
  lesson: 45000,
  video: 45000,
  guide: 40000,
  assessment: 30000,
  outline: 25000,
  review: 15000,
};
const buffered = new WeakMap();
export const jsonBody = (res) =>
  buffered.has(res) ? buffered.get(res) : res.json();
export async function requestModels(
  models,
  task,
  stream,
  send,
  track,
  timeout = (ms) => AbortSignal.timeout(ms),
) {
  // Reviewed answers make several sequential calls before the learner sees a result.
  const shortCall =
    !stream && ["planner", "verifier", "decompose", "tutor"].includes(task);
  const deadline = timeout(shortCall ? 18000 : 90000);
  for (const model of models) {
    const last = model === models.at(-1);
    const signal =
      last || stream
        ? deadline
        : AbortSignal.any([deadline, timeout(firstMs[task] ?? 30000)]);
    const finish = track(model, task);
    try {
      const response = await send(model, signal);
      if (!response.ok) {
        await response.body?.cancel().catch(() => {});
        throw Object.assign(Error("Generation failed"), {
          providerStatus: response.status,
        });
      }
      // Keep streams live. Never restart after delivering any output to the learner.
      if (!last && !stream) buffered.set(response, await response.json());
      response.finish = finish;
      return response;
    } catch (error) {
      finish(null, true);
      if (
        last ||
        deadline.aborted ||
        (error.providerStatus &&
          ![404, 408, 500, 502, 503, 504].includes(error.providerStatus))
      )
        throw error;
    }
  }
}
