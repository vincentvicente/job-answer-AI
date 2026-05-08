import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { anthropic, DEFAULT_MODEL, friendlyClaudeError } from "@/lib/claude";
import { buildRefineSystem, buildRefineUser } from "@/lib/prompts";

export const runtime = "nodejs";
export const maxDuration = 120;

function sse(event: string, data: unknown) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

export async function POST(req: NextRequest) {
  if (!process.env.ANTHROPIC_API_KEY) {
    return new Response(
      JSON.stringify({ error: "ANTHROPIC_API_KEY missing" }),
      { status: 500, headers: { "Content-Type": "application/json" } },
    );
  }

  let body: { parentAnswerId?: string; refineHint?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const { parentAnswerId, refineHint } = body;
  if (!parentAnswerId || !refineHint || !refineHint.trim()) {
    return new Response(
      JSON.stringify({ error: "parentAnswerId and refineHint are required" }),
      { status: 400, headers: { "Content-Type": "application/json" } },
    );
  }

  const parent = await prisma.answer.findUnique({
    where: { id: parentAnswerId },
    include: {
      question: { include: { company: { include: { resume: true } } } },
    },
  });
  if (!parent) {
    return new Response(JSON.stringify({ error: "parent answer not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const q = parent.question;
  const lang = q.language as "zh" | "en";
  const system = buildRefineSystem(lang);
  const userMsg = buildRefineUser({
    companyName: q.company.name,
    jdText: q.company.jdText,
    companyNotes: q.company.companyNotes,
    resumeContent: q.company.resume.content,
    questionText: q.text,
    language: lang,
    previousAnswer: parent.content,
    refineHint: refineHint.trim(),
  });

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) =>
        controller.enqueue(encoder.encode(sse(event, data)));

      let collected = "";
      const aborted = req.signal;

      try {
        const claudeStream = anthropic.messages.stream(
          {
            model: DEFAULT_MODEL,
            max_tokens: 2048,
            temperature: 0.7,
            system,
            messages: [{ role: "user", content: userMsg }],
          },
          { signal: aborted },
        );

        for await (const event of claudeStream) {
          if (aborted.aborted) break;
          if (
            event.type === "content_block_delta" &&
            event.delta.type === "text_delta"
          ) {
            const t = event.delta.text;
            collected += t;
            send("token", { text: t });
          }
        }

        if (aborted.aborted) {
          if (collected.trim()) {
            const drafted = await persistRefine(
              parent.questionId,
              parent.id,
              refineHint.trim(),
              collected,
              false,
            );
            send("aborted", { answerId: drafted.id });
          } else {
            send("aborted", {});
          }
          controller.close();
          return;
        }

        const answer = await persistRefine(
          parent.questionId,
          parent.id,
          refineHint.trim(),
          collected,
          true,
        );
        send("done", { answerId: answer.id, version: answer.version });
        controller.close();
      } catch (err) {
        send("error", { error: friendlyClaudeError(err) });
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      "Connection": "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}

async function persistRefine(
  questionId: string,
  parentId: string,
  refineHint: string,
  content: string,
  picked: boolean,
) {
  return prisma.$transaction(async (tx) => {
    const last = await tx.answer.findFirst({
      where: { questionId },
      orderBy: { version: "desc" },
      select: { version: true },
    });
    if (picked) {
      await tx.answer.updateMany({
        where: { questionId, isPicked: true },
        data: { isPicked: false },
      });
    }
    return tx.answer.create({
      data: {
        questionId,
        parentId,
        refineHint,
        content,
        version: (last?.version ?? 0) + 1,
        isPicked: picked,
      },
    });
  });
}
