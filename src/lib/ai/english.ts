import type { ItemToken, ItemSentence, ItsFunction } from "wink-nlp";
import wink from "wink-nlp";
import model from "wink-eng-lite-web-model";
import { basicReview } from "./basic";
import type { Issue } from "./policy";
type Vector = ArrayLike<number>;
type Word = {
  raw: string;
  lemma: string;
  pos: string;
  start: number;
  end: number;
};
const content = new Set(["NOUN", "PROPN", "VERB", "ADJ"]);
const weak = new Set(
  "get go do make have be can will want thing like love good very many much also important great favorite favourite best new every day first last".split(
    " ",
  ),
);
const subjects = /^(i|we|they|you|he|she|it)$/i;
const bases = new Set(
  "read write play learn teach eat drink help enjoy love like walk talk take give live work study watch see find run need bring think look speak visit go prefer use keep feel spend tell want know understand improve travel ride cook listen grow provide support make become start meet choose finish practise practice open sleep swim".split(
    " ",
  ),
);
function similarity(a: Vector[], b: Vector[]) {
  const sum = (vs: Vector[]) =>
    Array.from({ length: 50 }, (_, i) => vs.reduce((x, v) => x + v[i], 0));
  const x = sum(a),
    y = sum(b);
  return (
    x.reduce((s, n, i) => s + n * y[i], 0) /
    (Math.hypot(...x) * Math.hypot(...y) || 1)
  );
}
export function createReview(vocabulary: Map<string, Vector>) {
  const nlp = wink(model);
  function analyse(text: string) {
    const sentences: Word[][] = [];
    let offset = 0;
    nlp
      .readDoc(text)
      .sentences()
      .each((sentence: ItemSentence) => {
        const words: Word[] = [];
        sentence.tokens().each((t: ItemToken) => {
          const raw = String(t.out()),
            start = text.indexOf(raw, offset);
          if (start < 0) return;
          offset = start + raw.length;
          words.push({
            raw,
            lemma: String(
              t.out(nlp.its.lemma as unknown as ItsFunction<string>),
            ).toLowerCase(),
            pos: String(t.out(nlp.its.pos)),
            start,
            end: offset,
          });
        });
        if (words.length) sentences.push(words);
      });
    return sentences;
  }
  const terms = (words: Word[]) =>
    words.filter((w) => content.has(w.pos) && !weak.has(w.lemma));
  const vectors = (words: Word[]) =>
    words
      .map(
        (w) => vocabulary.get(w.lemma) ?? vocabulary.get(w.raw.toLowerCase()),
      )
      .filter((v): v is Vector => !!v);
  return (
    task: number,
    text: string,
    topic: string,
    stage: "editing" | "revising" | "brainstorming",
  ) => {
    if (![1, 2, 3].includes(task) || text.length > 12000 || topic.length > 240)
      throw Error();
    const title = analyse(topic).flat();
    if (stage === "brainstorming") {
      if (task === 3) throw Error();
      const prompt = title.some((w) => w.pos === "VERB")
        ? "Why does this activity matter to you?"
        : title.some((w) => w.pos === "PROPN")
          ? "What detail would help a reader picture this subject?"
          : "Which aspect of the topic will you focus on?";
      return {
        questions: [
          prompt,
          "What do you want the reader to remember?",
          "Which example from your own experience could you use?",
          "In what order would you share these ideas?",
        ].slice(0, task === 1 ? 4 : 2),
      };
    }
    const lines = analyse(text),
      issues: Issue[] = [];
    function flag(category: Issue["category"], first: Word, last = first) {
      const start = first.start,
        end = last.end;
      issues.push({
        category,
        start,
        end,
        excerpt: text.slice(start, end),
        optional: false,
        confidence: 1,
      });
    }
    if (stage === "editing") {
      for (const line of lines) {
        for (let i = 1; i < line.length; i++) {
          const a = line[i - 1],
            b = line[i],
            subject = a.raw.toLowerCase(),
            verb = b.raw.toLowerCase();
          if (
            subject === "a" &&
            /^(apple|egg|orange|elephant|idea|example|interesting|old|important|animal|hour|umbrella)$/i.test(
              verb,
            )
          )
            flag("articles", a);
          if (
            subject === "an" &&
            /^(book|student|school|teacher|friend|house|car|dog|cat|big|small|good|university)$/i.test(
              verb,
            )
          )
            flag("articles", a);
          if (!["VERB", "AUX"].includes(b.pos)) continue;
          if (
            i === 1 &&
            /^(reading|writing|running|swimming|learning|playing)$/i.test(
              subject,
            ) &&
            bases.has(verb) &&
            verb !== "read"
          ) {
            flag("agreement", b);
            continue;
          }
          const noun =
            a.pos === "NOUN" &&
            (i === 1 ||
              /^(my|his|her|our|the|a|an|your|their)$/i.test(line[i - 2].raw));
          if (!noun && !subjects.test(subject)) continue;
          if (
            line
              .slice(0, i - 1)
              .some((w) =>
                /^(and|or|if|that|to|did|do|does|can|could|will|would|let|help|helps|saw|see|must|should)$/i.test(
                  w.raw,
                ),
              )
          )
            continue;
          const plural = noun
            ? a.lemma !== subject && subject.endsWith("s")
            : /^(we|they|you|i)$/.test(subject);
          if (
            noun &&
            ((!plural && /(s|ing)$/.test(subject)) ||
              /^(people|children|men|women|fish|police|family|team|class|group|staff|data)$/.test(
                subject,
              ))
          )
            continue;
          if (
            plural
              ? /^(is|has|does)$/.test(verb) ||
                (verb.endsWith("s") && b.lemma !== verb && bases.has(b.lemma))
              : /^(are|have|do)$/.test(verb) ||
                (bases.has(verb) && verb !== "read")
          )
            flag("agreement", b);
        }
      }
    } else if (lines.length >= 3) {
      const anchor = terms([...title, ...lines[0]]),
        topicVectors = vectors(anchor);
      const keys = new Set(anchor.map((w) => w.lemma));
      const scores = lines.map((line) => {
        const words = terms(line),
          v = vectors(words);
        if (words.some((w) => keys.has(w.lemma))) return 1;
        if (v.length < 2 || topicVectors.length < 2) return null;
        return similarity(topicVectors, v);
      });
      for (let i = 1; i < lines.length - 1; i++) {
        const score = scores[i],
          line = lines[i];
        if (
          score !== null &&
          score < 0.215 &&
          // Avoid flagging indirect explanations on weak lexical evidence.
          !line.some((w) =>
            /^(because|therefore|help|allow|enable|reason|example|since|so)$/.test(
              w.lemma,
            ),
          ) &&
          scores.some((s, j) => j > 0 && j !== i && s !== null && s > 0.4) &&
          !line.some((w) =>
            /^(it|they|this|these|them|its|their)$/i.test(w.raw),
          )
        )
          flag("relevance", line[0], line[line.length - 1]);
      }
    }
    return basicReview(task, text, stage, issues);
  };
}
