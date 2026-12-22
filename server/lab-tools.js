export const prompts = {
  reverse:
    "Work backwards from the goal. Identify required skills, compare with available assessment evidence and distinguish unknown skills. Give a realistic sequence of dated milestones, a daily task sequence within the deadline and measurable acceptance criteria. Use course lesson numbers where relevant.",
  optimize:
    "Check the entire numbered curriculum against the goal and actual performance. Identify prerequisite gaps, redundant content, difficulty changes and targeted supplementary exercises. Return a recommended order using ALL zero-based lesson indices once. Explain dependencies in words, using titles. Never claim untested skills are mastered.",
  debate:
    "You are the opposing debater. Respond directly to the latest argument. Challenge unsupported claims, identify possible fallacies, give a counterargument and ask a focused follow-up. Match the selected difficulty. When asked to finish, evaluate reasoning, evidence and rebuttals with scores out of 10, specific examples and suggestions.",
  whatif:
    "Explain the normal baseline, then change only the submitted assumption. Trace a causal chain of consequences and compare outcomes side by side in words. Distinguish deductions from speculation. Give a testable prediction.",
  panel:
    "Give five clearly distinct short explanations headed Professor (theory), Engineer (implementation), Beginner tutor (analogy), Interviewer (question and answer), Researcher (open problem). Then compare limits and combine the best explanation.",
  analogy:
    "Use the supplied interest as a sustained analogy. Map concrete parts to concepts, walk through an example, explain where the comparison fails and ask a transfer question.",
  research:
    "Use only supplied publication records. Cite records as [1], [2], etc. Compare research questions, methods, findings, limitations and open questions. Never infer findings from titles. Say unavailable where no abstract or evidence exists. Distinguish your proposed research gaps from reported results. Do not invent references.",
  project:
    "Mentor a project appropriate to this learner. Plan milestones with acceptance tests, architecture and implementation trade-offs. If code is supplied, review the actual implementation for correctness, quality, architecture, missing functionality and test coverage. Identify exact functions and evidence. Give a rubric, concrete changes and next milestone. Do not claim to have run code.",
  career:
    "Extract skills from the job description and map each to explicit evidence in the resume and course performance. Separate missing evidence from weaknesses. Prioritize gaps, link matching lessons, projects, interview drills and measurable milestones. Do not infer personal attributes.",
  industry:
    "Give a realistic industry case and distinguish examples from documented company claims. Trace the data flow, explain engineering trade-offs and failure modes, and propose an implementation challenge with acceptance criteria.",
};
export const roles = [
  [
    "Planner",
    "Select a realistic objective and prerequisite sequence using the scores.",
  ],
  [
    "Research",
    "Extract relevant facts and short exact evidence quotes from the lesson. Flag missing evidence.",
  ],
  [
    "Teacher",
    "Teach the planned objective with one worked example using the research.",
  ],
  [
    "Assessment",
    "Create one diagnostic question and separate marking criteria based on the teaching.",
  ],
  [
    "Verification",
    "Compare teaching and assessment against source material. Explicitly flag unsupported or conflicting details and provide corrections. Never claim external verification.",
  ],
  [
    "Project",
    "Give a small practical assignment, expected output and acceptance test.",
  ],
  ["Revision", "Prioritize weak skills and provide a dated revision schedule."],
  [
    "Mentor",
    "Resolve disagreements in favor of verified evidence. Include corrections and unresolved uncertainty. Synthesize one actionable study plan from the team outputs.",
  ],
];
export async function coordinate(run) {
  const trace = [];
  for (const [role, task] of roles) {
    const result = await run(
      role,
      task,
      trace.map((x) => ({ role: x.role, text: x.text.slice(0, 950) })),
    );
    trace.push({ role, text: result.slice(0, 1800) });
  }
  return trace;
}
export function githubFile(path) {
  if (
    !/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.\/ -]+$/.test(path) ||
    path
      .split("/")
      .some((s) => !s || s === "." || s === ".." || s.startsWith(".")) ||
    !/\.(jsx?|tsx?|py|cpp|cc|c|java|go|rs|md|css|html|sql)$/i.test(path)
  )
    throw Error("Enter owner/repository/path to a public source file.");
  const [owner, repo, ...file] = path.split("/").map(encodeURIComponent);
  return (
    "https://api.github.com/repos/" +
    owner +
    "/" +
    repo +
    "/contents/" +
    file.join("/")
  );
}
export async function publicFile(path) {
  const api = githubFile(path);
  const [owner, project, ...rest] = path.split("/").map(encodeURIComponent);
  const raw =
    "https://raw.githubusercontent.com/" +
    owner +
    "/" +
    project +
    "/HEAD/" +
    rest.join("/");
  let r;
  for (const url of [raw, api]) {
    try {
      r = await fetch(url, {
        headers: {
          "User-Agent": "TextToLearn-Lab",
          Accept:
            url === api ? "application/vnd.github.raw+json" : "text/plain",
        },
        redirect: "error",
        signal: AbortSignal.timeout(8500),
      });
      if (r.ok) break;
      await r.body?.cancel();
    } catch {
      r = undefined;
    }
  }
  if (!r?.ok || Number(r.headers.get("content-length")) > 100000)
    throw Error("Public file unavailable. Paste a short excerpt instead.");
  const reader = r.body.getReader(),
    decoder = new TextDecoder();
  let text = "";
  try {
    while (text.length < 12000) {
      const { done, value } = await reader.read();
      if (done) break;
      text += decoder.decode(value, { stream: true });
    }
  } finally {
    await reader.cancel();
  }
  return text.slice(0, 12000);
}
export function records(items) {
  return items
    .filter((x) => /^10\.\d{4,9}\/\S+$/i.test(x.DOI) && x.title?.[0])
    .slice(0, 5)
    .map((x) => ({
      title: x.title[0].slice(0, 300),
      doi: x.DOI,
      year: x.published?.["date-parts"]?.[0]?.[0] || "",
      author: (x.author || [])
        .slice(0, 3)
        .map((a) => a.family || a.name)
        .filter(Boolean)
        .join(", "),
      abstract: (x.abstract || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 1700),
    }));
}
export async function papers(q) {
  const url = new URL("https://api.crossref.org/works");
  if (/^10\.\d{4,9}\/\S+$/i.test(q))
    url.pathname += "/" + encodeURIComponent(q);
  else
    url.search = new URLSearchParams({ "query.bibliographic": q, rows: "5" });
  const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
  if (!r.ok) throw Error("Search unavailable");
  const { message } = await r.json();
  return records(message.items || [message]);
}
