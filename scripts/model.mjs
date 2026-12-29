import { build } from "esbuild";
import { readFileSync } from "node:fs";
import { embeddings } from "wink-embeddings-small-en-50d";
// Centre and quantize the vocabulary at build time, never on a learner's device.
const rows = Object.entries(embeddings).filter(
  ([k, v]) => /^[a-z]+$/.test(k) && v.length === 50,
);
const means = Array.from(
  { length: 50 },
  (_, i) => rows.reduce((a, [, v]) => a + v[i], 0) / rows.length,
);
const vectors = rows.map(([, v]) => {
  const x = v.map((a, i) => a - means[i]);
  const norm = Math.hypot(...x) || 1;
  return x.map((a) => Math.round((127 * a) / norm));
});
const licenses = ["wink-nlp", "wink-eng-lite-web-model"].map((name) =>
  readFileSync("node_modules/" + name + "/LICENSE", "utf8"),
);
await build({
  entryPoints: ["src/lib/ai/review.worker.ts"],
  bundle: true,
  platform: "browser",
  minify: true,
  target: "es2020",
  outfile: "public/writing-model-v1.js",
  banner: {
    js:
      "/*! " +
      licenses.join("\n") +
      "\nWord vectors: wink-embeddings-small-en-50d (MIT), thegreatbey, GloVe, Pennington, Socher and Manning, Stanford. */",
  },
  define: {
    WORDS: JSON.stringify(rows.map(([k]) => k).join(" ")),
    PACKED: JSON.stringify(Buffer.from(vectors.flat()).toString("base64")),
  },
});
