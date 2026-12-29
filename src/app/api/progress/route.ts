import { validatedCompleted } from "@/lib/model";
import {
  session,
  setCompleted,
  rateLimit,
  readJSON,
  errorResponse,
} from "@/lib/server/session";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    const body = await readJSON(request);
    const completed = validatedCompleted(body.tasks);
    const current = (await session(true))!;
    rateLimit(`sync:${current.id}`, 120);
    await setCompleted(current.id, Math.max(current.completed, completed));
    return Response.json(
      { completed: Math.max(current.completed, completed) },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (e) {
    return errorResponse(e);
  }
}
