import {
  detectFormatting,
  enforcePolicy,
  normalizeIssues,
  type Issue,
} from "./policy";

// Conservative checks only. Never infer relevance or meaning from keywords.
export function basicReview(
  task: number,
  text: string,
  stage: "editing" | "revising",
  modelIssues?: Issue[],
) {
  const issues: Issue[] = stage === "editing" ? detectFormatting(text) : [];
  function add(category: Issue["category"], start: number, end: number) {
    issues.push({
      category,
      start,
      end,
      excerpt: text.slice(start, end),
      confidence: 1,
      optional: false,
    });
  }
  if (stage === "editing") {
    for (const m of text.matchAll(
      /(?:^|[!?]\s+|\.\s+)(?:\s*["“(]?)?([a-z])/g,
    )) {
      const pos = m.index! + m[0].length - 1;
      add("capitalization", pos, pos + 1);
    }
    for (const m of text.matchAll(/\bi\b/g))
      add("capitalization", m.index!, m.index! + 1);
    for (const m of text.matchAll(
      /\b(?:(?:we|they|you)\s+(is|was|has|does)|I\s+(is|has|does|likes|plays|reads|goes)|(?:he|she|it)\s+(are|have|do))\b/gi,
    )) {
      const verb = m[1] || m[2] || m[3];
      const end = m.index! + m[0].length;
      add("agreement", end - verb.length, end);
    }
    for (const m of text.matchAll(
      /\b(?:teh|recieve|becuase|freind|enviroment|alot|writting)\b/gi,
    ))
      add("spelling", m.index!, m.index! + m[0].length);
    const trimmed = text.trimEnd();
    if (trimmed && !/[.!?…]["”’')\]]*$/.test(trimmed))
      add("punctuation", trimmed.length, trimmed.length);
  } else {
    const sentences =
      typeof Intl.Segmenter !== "function"
        ? Array.from(text.trim().matchAll(/[^.!?]+[.!?]*\s*/g), (m) => ({
            segment: m[0],
            index: m.index!,
          }))
        : Array.from(
            new Intl.Segmenter("en", { granularity: "sentence" }).segment(
              text.trim(),
            ),
          );
    if (sentences.length < 3) add("development", text.length, text.length);
    const seen = new Set<string>();
    for (const s of sentences) {
      const key = s.segment.trim().toLowerCase();
      if (key.length > 12 && seen.has(key)) {
        const start = text.length - text.trimStart().length + s.index;
        add("coherence", start, start + s.segment.trimEnd().length);
      }
      seen.add(key);
    }
  }
  const result = enforcePolicy(
    task,
    normalizeIssues([...issues, ...(modelIssues ?? [])], text, stage),
    stage,
  );
  result.message =
    (modelIssues ? "On-device language check. " : "Basic check · No AI. ") +
    (result.count
      ? result.message
      : "No patterns were flagged. Use the checklist to review your work.") +
    (task === 3
      ? ""
      : stage === "editing"
        ? " Only selected language and formatting patterns are checked."
        : modelIssues
          ? " Consider whether each sentence supports your topic. The model may miss connections."
          : " This checks paragraph length and repeated sentences, not meaning.");
  return result;
}
