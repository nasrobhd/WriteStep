import { z } from "zod";
import { geminiProvider } from "@/lib/ai/provider";
import { enforcePolicy } from "@/lib/ai/policy";
import {
  session,
  rateLimit,
  readJSON,
  errorResponse,
  HttpError,
} from "@/lib/server/session";
export const runtime = "nodejs";
const requestSchema = z
  .object({
    task: z.number().int().min(1).max(4),
    stage: z.enum(["brainstorming", "revising", "editing"]),
    topic: z.string().trim().min(1).max(240),
    paragraph: z.string().max(12000).default(""),
    practice: z.boolean().default(false),
  })
  .strict();
export async function POST(request: Request) {
  try {
    const body = requestSchema.parse(await readJSON(request));
    if (body.task === 4 || body.practice)
      throw new HttpError(
        "AI assistance is unavailable for independent writing.",
        403,
      );
    const current = await session();
    if (!current)
      throw new HttpError(
        "Save your progress before requesting feedback.",
        401,
      );
    if (body.task !== current.completed + 1)
      throw new HttpError(
        "AI feedback is available only for your current unlocked task.",
        403,
      );
    if (body.stage === "brainstorming" && body.task === 3)
      throw new HttpError("AI questions are unavailable at this stage.", 403);
    rateLimit(`ai:${current.id}`, 8);
    rateLimit(
      "ai:global",
      Number(process.env.AI_GLOBAL_REQUESTS_PER_MINUTE) || 120,
    );
    if (body.stage === "brainstorming") {
      const questions = await geminiProvider.questions(body.topic);
      return Response.json(
        { questions: questions.slice(0, body.task === 1 ? 4 : 2) },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    if (!body.paragraph.trim())
      throw new HttpError("Write your paragraph before requesting feedback.");
    const issues = await geminiProvider.analyze(
      body.paragraph,
      body.topic,
      body.stage,
    );
    return Response.json(enforcePolicy(body.task, issues, body.stage), {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (e) {
    return errorResponse(e);
  }
}
