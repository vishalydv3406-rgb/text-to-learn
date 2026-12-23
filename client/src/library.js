// Only the initial library read may retry. Never replay a mutation on transport failure.
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export async function loadLibrary(read, signal, status, wait = sleep) {
  const delays = [1500, 3500, 7000, 10000];
  const deadline = Date.now() + 75000;
  for (let n = 0; ; n++) {
    signal.throwIfAborted();
    try {
      const remaining = deadline - Date.now();
      if (remaining <= 0)
        throw Error("The library took too long to load. Please retry.");
      const timeout = AbortSignal.timeout(Math.min(18000, remaining));
      return await read(AbortSignal.any([signal, timeout]));
    } catch (e) {
      signal.throwIfAborted();
      const temporary =
        [502, 503, 504].includes(e.status) ||
        e.name === "TimeoutError" ||
        e instanceof TypeError;
      if (!temporary) throw e;
      if (n === delays.length || Date.now() + delays[n] >= deadline)
        throw Error(
          "The library is still unavailable. Check your connection and retry.",
        );
      status(
        "Connecting to your library again… " + (n + 1) + " / " + delays.length,
      );
      await wait(delays[n]);
    }
  }
}

// Keep a delayed practice result or timer response from replacing newer quiz history.
export function mergeProgress(previous = {}, patch) {
  const next = { ...previous, ...patch };
  if (patch.study && previous.study) {
    next.study = { ...previous.study };
    for (const [name, seconds] of Object.entries(patch.study))
      next.study[name] = Math.max(next.study[name] || 0, seconds);
  }
  return next;
}

export function lessonQueue() {
  const tails = new Map();
  return function enqueue(id, fn) {
    const task = (tails.get(id) || Promise.resolve()).then(fn);
    const settled = task
      .catch(() => {})
      .finally(() => {
        if (tails.get(id) === settled) tails.delete(id);
      });
    tails.set(id, settled);
    return task;
  };
}
