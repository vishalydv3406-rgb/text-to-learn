import { catalog } from "./catalog.js";
const guide = `Definitions|Start with a trusted introductory source. Define the main idea in one sentence without repeating its name.|Write a definition and underline any terms that still need explaining.
Vocabulary|Identify three recurring terms and describe how each differs from the others.|Build a glossary with one example per term.
Scope|Find a boundary where the main idea stops applying.|Compare a clear example with a near miss.
Process|Break a worked example into inputs, decisions and results.|Draw arrows between steps and label each decision.
Practice|Reproduce a small example without looking at the solution.|Compare each step against the original.
Troubleshooting|Isolate a cause by changing one condition at a time.|Keep a log of expected and observed outcomes.
Planning|Define a small project with a measurable outcome.|Write a one-sentence acceptance test.
Evaluation|Check your result against a second independent source.|Document one disagreement and resolve it with evidence.
Reflection|Teach the process from memory and check for missing steps.|Record a two-minute explanation and revise it.`;
export function createCourse(
  topic,
  level = "Beginner",
  size = 0,
  seed = false,
) {
  const match = catalog.find(([re]) => re.test(topic));
  const [, name, groups, data] = match || [
    null,
    topic,
    "Foundations|Applied practice|Independent project",
    guide,
  ];
  const rows = data.split("\n").map((x) => x.split("|"));
  const title = seed ? name : topic;
  const challenge = {
    Beginner: "Explain each step to a new learner.",
    Intermediate:
      "Adapt the example to a different setting and justify your changes.",
    Advanced: "Test a boundary case and compare two alternative approaches.",
  }[level];
  const modules = groups
    .split("|")
    .slice(0, size || undefined)
    .map((group, i) => ({
      title: group,
      lessons: rows.slice(i * 3, i * 3 + 3).map(([term, idea, example], j) => {
        const query = name + " " + term;
        const quiz = [
          "Which statement describes " + term + "?",
          "Which example best illustrates " + term + "?",
          "Which concept does this describe? " + idea,
          "Which concept is practiced here? " + example,
        ].map((question, k) => {
          const answer = (i + j + k) % 3;
          return {
            question,
            answer,
            options: [0, 1, 2].map(
              (n) =>
                rows[
                  (i * 3 + j + ((n - answer + 3) % 3) * (k + 1)) % rows.length
                ][[1, 2, 0, 0][k]],
            ),
            explanation: term + " — " + idea,
          };
        });
        return {
          title: term,
          objectives: [
            "Explain " + term.toLowerCase() + " in the context of " + name,
            "Apply the idea in a worked example",
          ],
          topics: [group, term],
          text: idea,
          code:
            match && catalog.indexOf(match) < 2
              ? example.replaceAll("\\n", "\n")
              : "",
          exercise:
            (match && catalog.indexOf(match) < 2
              ? "Predict the result before running the snippet. Change one value and trace what happens."
              : example) +
            " " +
            challenge,
          query,
          quiz,
        };
      }),
    }));
  return {
    title,
    level,
    modules,
    description:
      (match
        ? "Explore " +
          name +
          " through worked examples, hands-on practice and quizzes."
        : "Guided self-study for " +
          topic +
          ". Use the reading links to research each exercise.") +
      " " +
      challenge,
    mode: match ? "Template" : "Study guide",
    done: [],
    saved: false,
  };
}
export function samples() {
  return ["Python", "React Hooks", "UI/UX Design"].map((topic, i) => ({
    ...createCourse(
      topic,
      ["Beginner", "Intermediate", "Beginner"][i],
      0,
      true,
    ),
    id: "sample" + i,
    done: Array.from({ length: [5, 3, 0][i] }, (_, n) => n),
  }));
}
