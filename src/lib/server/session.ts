import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { cookies } from "next/headers";
let database: DatabaseSync | undefined;
function db() {
  if (!database) {
    const dir = resolve(
      process.env.VERCEL
        ? "/tmp/writestep"
        : (process.env.WRITESTEP_DATA_DIR ?? ".data"),
    );
    mkdirSync(dir, { recursive: true });
    database = new DatabaseSync(join(dir, "progress.sqlite"));
    database.exec(
      "PRAGMA busy_timeout=3000; PRAGMA journal_mode=WAL; CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY, completed INTEGER NOT NULL DEFAULT 0, updated INTEGER NOT NULL); CREATE TABLE IF NOT EXISTS limits(key TEXT PRIMARY KEY, count INTEGER NOT NULL, reset INTEGER NOT NULL); CREATE INDEX IF NOT EXISTS limit_expiry ON limits(reset);",
    );
  }
  return database;
}
const secret = process.env.WRITESTEP_SESSION_SECRET;
function sign(value: string) {
  return createHmac("sha256", secret!).update(value).digest("hex");
}
async function writeSession(id: string, completed: number) {
  const payload = [id, completed, Date.now() + 31536000000].join(".");
  (await cookies()).set("writestep-session", payload + "." + sign(payload), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: 31536000,
  });
}
export async function session(create = false) {
  const jar = await cookies();
  let id = jar.get("writestep-session")?.value;
  if (process.env.VERCEL && !secret)
    throw new HttpError("Session configuration is missing.", 503);
  if (secret) {
    const [uuid, level, expiry, mac, extra] = (id ?? "").split(".");
    if (
      extra === undefined &&
      /^[a-f0-9]{64}$/.test(mac) &&
      Number(expiry) > Date.now() &&
      timingSafeEqual(
        Buffer.from(mac),
        Buffer.from(sign([uuid, level, expiry].join("."))),
      )
    ) {
      return { id: uuid, completed: Number(level) };
    }
    return create ? { id: randomUUID(), completed: 0 } : undefined;
  }
  let row = id
    ? (db().prepare("SELECT id,completed FROM sessions WHERE id=?").get(id) as
        { id: string; completed: number } | undefined)
    : undefined;
  if (!row && create) {
    id = randomUUID();
    db()
      .prepare("INSERT INTO sessions(id,completed,updated) VALUES(?,0,?)")
      .run(id, Date.now());
    jar.set("writestep-session", id, {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 31536000,
    });
    row = { id, completed: 0 };
  }
  return row;
}
export async function setCompleted(id: string, completed: number) {
  if (secret) return writeSession(id, completed);
  db()
    .prepare(
      "UPDATE sessions SET completed=MAX(completed,?),updated=? WHERE id=?",
    )
    .run(completed, Date.now(), id);
}
export function rateLimit(key: string, max = 12, window = 60000) {
  const now = Date.now();
  const conn = db();
  conn.prepare("DELETE FROM limits WHERE reset <= ?").run(now);
  const written = conn
    .prepare(
      "INSERT INTO limits(key,count,reset) VALUES(?,1,?) ON CONFLICT(key) DO UPDATE SET count=count+1 WHERE count < ?",
    )
    .run(key, now + window, max);
  if (!written.changes)
    throw new HttpError("Too many requests. Wait a minute and try again.", 429);
}
export class HttpError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export async function readJSON(request: Request) {
  const origin = request.headers.get("origin");
  if (origin) {
    let originUrl: URL;
    try {
      originUrl = new URL(origin);
    } catch {
      throw new HttpError("Request origin is not allowed.", 403);
    }
    const requestUrl = new URL(request.url);
    const expectedHost =
      request.headers.get("x-forwarded-host")?.split(",")[0]?.trim() ||
      request.headers.get("host") ||
      requestUrl.host;
    const expectedProto =
      request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim() ||
      requestUrl.protocol.replace(/:$/, "");
    if (
      originUrl.host !== expectedHost ||
      originUrl.protocol.replace(/:$/, "") !== expectedProto
    )
      throw new HttpError("Request origin is not allowed.", 403);
  }
  if (!request.headers.get("content-type")?.includes("application/json"))
    throw new HttpError("JSON is required.", 415);
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError("Request body is missing.");
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    bytes += value.length;
    if (bytes > 250000) {
      await reader.cancel();
      throw new HttpError("This request is too large.", 413);
    }
    chunks.push(value);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString());
  } catch {
    throw new HttpError("Invalid JSON.");
  }
}
export function errorResponse(e: unknown) {
  const status =
    e instanceof HttpError
      ? e.status
      : e instanceof Error &&
          (e.name === "ZodError" ||
            [
              "Finish the earlier stages first.",
              "This task is locked.",
              "Invalid pathway.",
            ].includes(e.message))
        ? 400
        : 503;
  const headers: Record<string, string> = { "Cache-Control": "no-store" };
  if (status === 429) headers["Retry-After"] = "60";
  return Response.json(
    {
      error:
        e instanceof HttpError
          ? e.message
          : status === 400
            ? "Please check the submitted information."
            : "Service unavailable. Keep writing and try again later.",
    },
    { status, headers },
  );
}
