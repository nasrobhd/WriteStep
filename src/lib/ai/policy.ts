import { z } from "zod";
import type { Feedback } from "../model";
// All learner-facing advice is reviewed static text. The model can select categories,
// but cannot inject prose, corrections, HTML, or instructions into a response.
export const taxonomy = {
  topic_clarity: [
    "revising",
    "Topic sentence clarity",
    "The main idea may not be clear enough to guide this paragraph.",
    "What single main idea should your reader understand?",
  ],
  relevance: [
    "revising",
    "Supporting details",
    "A detail may not clearly support the main idea.",
    "How does each detail connect to your topic sentence?",
  ],
  development: [
    "revising",
    "Development of ideas",
    "An idea may need more explanation or evidence.",
    "Where could you explain your thinking in more detail?",
  ],
  specificity: [
    "revising",
    "Specificity",
    "An explanation may be too general for the reader.",
    "Which detail could you make more specific?",
  ],
  unity: [
    "revising",
    "Paragraph unity",
    "The paragraph may move away from its central idea.",
    "Do all your sentences develop the same main idea?",
  ],
  organization: [
    "revising",
    "Logical order",
    "The order of ideas may make the paragraph difficult to follow.",
    "What order would help your reader follow your thinking?",
  ],
  coherence: [
    "revising",
    "Coherence",
    "The relationship between ideas may be unclear.",
    "How do your ideas connect to one another?",
  ],
  transitions: [
    "revising",
    "Transitions and conjunctions",
    "A connection between sentences may need attention.",
    "Do your connecting words express the relationship you intend?",
  ],
  conclusion: [
    "revising",
    "Concluding sentence",
    "The ending may not bring the main idea to a clear close.",
    "How does your ending connect back to the main idea?",
  ],
  grammar: [
    "editing",
    "Grammar",
    "A grammatical pattern may need attention.",
    "Do the words in each sentence fit together grammatically?",
  ],
  agreement: [
    "editing",
    "Subject–verb agreement",
    "The verb form may not agree with its subject.",
    "Which verb form should follow each subject?",
  ],
  tense: [
    "editing",
    "Verb tenses",
    "A verb tense may not match the intended time.",
    "Do your verb tenses match when events happen?",
  ],
  articles: [
    "editing",
    "Articles",
    "An article may be missing or used inappropriately.",
    "Which nouns need an article, and what kind?",
  ],
  pronouns: [
    "editing",
    "Pronouns",
    "A pronoun may not clearly match the noun it refers to.",
    "Is it clear what each pronoun refers to?",
  ],
  prepositions: [
    "editing",
    "Prepositions",
    "A preposition may not express the intended relationship.",
    "Do your prepositions fit the relationships you mean?",
  ],
  vocabulary: [
    "editing",
    "Word choice",
    "A word may not fit its intended meaning or grammatical role.",
    "Do your word choices express your intended meaning?",
  ],
  structure: [
    "editing",
    "Sentence structure",
    "A sentence may be incomplete or join clauses incorrectly.",
    "Does each sentence express a complete, clearly connected thought?",
  ],
  spelling: [
    "editing",
    "Spelling",
    "A word may be misspelled.",
    "Have you checked the spelling of unfamiliar words?",
  ],
  punctuation: [
    "editing",
    "Punctuation",
    "Punctuation may not mark the sentence boundaries or pauses correctly.",
    "Where do your sentences begin and end?",
  ],
  capitalization: [
    "editing",
    "Capitalization",
    "A capital letter may be missing or unnecessary.",
    "Have you checked sentence beginnings and proper nouns?",
  ],
  indentation: [
    "editing",
    "Indentation",
    "The paragraph does not begin with an indent.",
    "Have you indented the first line of your paragraph?",
  ],
  formatting: [
    "editing",
    "Paragraph formatting",
    "The writing includes a line break inside a single-paragraph exercise.",
    "Does your writing form one continuous paragraph?",
  ],
} as const;
export type Category = keyof typeof taxonomy;
export const issueSchema = z
  .object({
    category: z.enum(Object.keys(taxonomy) as [Category, ...Category[]]),
    start: z.number().int().min(0),
    end: z.number().int().min(0),
    excerpt: z.string().max(12000),
    confidence: z.number().min(0).max(1),
    optional: z.boolean(),
  })
  .strict();
export const analysisSchema = z
  .object({ issues: z.array(issueSchema) })
  .strict();
export type Issue = z.infer<typeof issueSchema>;
export function detectFormatting(text: string): Issue[] {
  const issues: Issue[] = [];
  if (!/^(\t| {2,})/.test(text))
    issues.push({
      category: "indentation",
      start: 0,
      end: 0,
      excerpt: "",
      confidence: 1,
      optional: false,
    });
  const match = /\r?\n/.exec(text);
  if (match)
    issues.push({
      category: "formatting",
      start: match.index,
      end: match.index + match[0].length,
      excerpt: match[0],
      confidence: 1,
      optional: false,
    });
  return issues;
}
export function normalizeIssues(
  raw: Issue[],
  text: string,
  stage: "revising" | "editing",
): Issue[] {
  const keys = new Set<string>();
  return raw.filter((i) => {
    const key = `${i.category}:${i.start}:${i.end}`;
    if (
      taxonomy[i.category][0] !== stage ||
      i.optional ||
      i.confidence < 0.8 ||
      i.end < i.start ||
      i.end > text.length ||
      text.slice(i.start, i.end) !== i.excerpt ||
      keys.has(key)
    )
      return false;
    keys.add(key);
    return true;
  });
}
export function enforcePolicy(
  task: number,
  issues: Issue[],
  stage: "revising" | "editing",
): Feedback {
  if (task < 1 || task > 3)
    throw Error("AI assistance is unavailable for independent writing.");
  const message =
    issues.length === 0
      ? "No major issues were detected. Read your paragraph once more before continuing."
      : task === 3
        ? stage === "editing"
          ? "Some parts of your paragraph may need further attention. Read it carefully and review your language."
          : "Your paragraph may need further revision. Read it again and consider how clearly your ideas work together."
        : "Read the feedback, then make your own changes. You remain the author.";
  if (task === 3) return { message, count: issues.length, items: [] };
  if (task === 2) {
    const counts = new Map<Category, number>();
    for (const i of issues)
      counts.set(i.category, (counts.get(i.category) ?? 0) + 1);
    return {
      message,
      count: issues.length,
      items: [...counts].map(([category, count]) => ({
        category: taxonomy[category][1],
        count,
        hint: taxonomy[category][3],
      })),
    };
  }
  return {
    message,
    count: issues.length,
    items: issues.map((i) => ({
      category: taxonomy[i.category][1],
      hint: taxonomy[i.category][3],
      explanation: taxonomy[i.category][2],
      excerpt: i.excerpt,
      start: i.start,
      end: i.end,
    })),
  };
}
