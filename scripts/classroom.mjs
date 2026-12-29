// Local-only. Run with no provider keys against a separate production build.
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";
const url = "http://127.0.0.1:3137";
const server = spawn(
  process.execPath,
  [
    "node_modules/next/dist/bin/next",
    "start",
    "--hostname",
    "127.0.0.1",
    "--port",
    "3137",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      OLLAMA_MODEL: "",
      GEMINI_API_KEY: "",
      GEMINI_MODEL: "",
      WRITESTEP_SESSION_SECRET: randomBytes(32).toString("hex"),
    },
  },
);
const cookies = new Set();
const timings = [];
async function post(path, data, cookie = "") {
  const r = await fetch(url + "/api/" + path, {
    method: "POST",
    headers: { "content-type": "application/json", origin: url, cookie },
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(r.status, 200, path + " " + r.status);
  return r;
}
try {
  for (let i = 0; i < 40; i++) {
    if (server.exitCode !== null) throw Error("Server failed to start");
    await delay(250);
    if (
      await fetch(url)
        .then((r) => r.ok)
        .catch(() => false)
    )
      break;
  }
  assert.equal(server.exitCode, null);
  await Promise.all(
    Array.from({ length: 60 }, async (_, i) => {
      const start = performance.now();
      const tasks = [1, 2, 3, 4].map((number) => ({
        id: "task-" + number,
        number,
        practice: false,
        topic: "",
        ideas: [""],
        topicSentence: "",
        supports: [""],
        conclusion: "",
        paragraph: "",
        wholeMode: false,
        stage: -1,
        reached: -1,
        done: [],
        checks: {},
        complete: false,
      }));
      const r = await post("progress", { tasks });
      const cookie = r.headers.get("set-cookie").split(";")[0];
      cookies.add(cookie);
      assert.equal((await r.json()).completed, 0);
      for (const stage of ["revising", "editing"]) {
        const x = await post(
          "feedback",
          {
            task: 1,
            stage,
            topic: "Books",
            paragraph: "i likes books. My group is " + i + ".",
          },
          cookie,
        );
        const result = await x.json();
        assert.match(result.message, /Basic check/);
        if (stage === "editing")
          assert(result.items.some((t) => t.excerpt === "likes"));
      }
      timings.push(performance.now() - start);
    }),
  );
  assert.equal(cookies.size, 60);
  timings.sort((a, b) => a - b);
  console.log({
    uniqueSessions: cookies.size,
    requests: timings.length * 3,
    sessionP95ms: Math.round(timings[56]),
  });
} finally {
  server.kill();
}
