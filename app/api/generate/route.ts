import { NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { anthropic, DEFAULT_MODEL, friendlyClaudeError } from "@/lib/claude";
import { buildGenerateSystem, buildGenerateUser } from "@/lib/prompts";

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

  let body: { questionId?: string };
  try {
    body = await req.json();
  } catch {
    return new Response(JSON.stringify({ error: "invalid JSON" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }
  const { questionId } = body;
  if (!questionId) {
    return new Response(JSON.stringify({ error: "questionId is required" }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  // Load full context up front (fail fast before opening the SSE stream)
  const question = await prisma.question.findUnique({
    where: { id: questionId },
    include: {
      company: { include: { resume: true } },
    },
  });
  if (!question) {
    return new Response(JSON.stringify({ error: "question not found" }), {
      status: 404,
      headers: { "Content-Type": "application/json" },
    });
  }

  const system = buildGenerateSystem(question.language as "zh" | "en");
  const userMsg = buildGenerateUser({
    companyName: question.company.name,
    jdText: question.company.jdText,
    companyNotes: question.company.companyNotes,
    resumeContent: question.company.resume.content,
    questionText: question.text,
    language: question.language as "zh" | "en",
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
          // Persist partial draft (not picked) so user doesn't lose work
          if (collected.trim()) {
            const created = await persistAnswer(questionId, collected, false);
            send("aborted", { answerId: created.id });
          } else {
            send("aborted", {});
          }
          controller.close();
          return;
        }

        // Persist as next version, picked. Unset old picked.
        const answer = await prisma.$transaction(async (tx) => {
          const last = await tx.answer.findFirst({
            where: { questionId },
            orderBy: { version: "desc" },
            select: { version: true },
          });
          await tx.answer.updateMany({
            where: { questionId, isPicked: true },
            data: { isPicked: false },
          });
          return tx.answer.create({
            data: {
              questionId,
              content: collected,
              version: (last?.version ?? 0) + 1,
              parentId: null,
              isPicked: true,
            },
          });
        });

        send("done", { answerId: answer.id, content: collected });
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

async function persistAnswer(
  questionId: string,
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
        content,
        version: (last?.version ?? 0) + 1,
        parentId: null,
        isPicked: picked,
      },
    });
  });
}
