import { getQuickJS } from "quickjs-emscripten";
self.onmessage = async ({ data }) => {
  try {
    const engine = await getQuickJS();
    const context = engine.newContext();
    context.runtime.setMemoryLimit(16 * 1024 * 1024);
    context.runtime.setMaxStackSize(512 * 1024);
    const end = Date.now() + 1600;
    context.runtime.setInterruptHandler(() => Date.now() > end);
    const program =
      'const output=[]; const console={log:(...args)=>{if(output.length<100) output.push(args.map(String).join(" ").slice(0,1000))}};\n' +
      data +
      '\n;output.join("\\n").slice(0,10000)';
    const result = context.evalCode(program);
    if (result.error) {
      const e = context.dump(result.error);
      self.postMessage(String(e.message || e).slice(0, 1000));
      result.error.dispose();
    } else {
      self.postMessage(
        context.getString(result.value) ||
          "Completed. Use console.log to show results.",
      );
      result.value.dispose();
    }
    context.dispose();
  } catch {
    self.postMessage("Execution stopped. Check the code and memory use.");
  }
};
