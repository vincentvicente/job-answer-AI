import { NextResponse } from "next/server";
import { anthropic, DEFAULT_MODEL } from "@/lib/claude";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  // Confirm DB is reachable
  const resumeCount = await prisma.resume.count();

  // Confirm Claude is reachable
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json(
      { ok: false, error: "ANTHROPIC_API_KEY missing in .env.local" },
      { status: 500 },
    );
  }

  try {
    const msg = await anthropic.messages.create({
      model: DEFAULT_MODEL,
      max_tokens: 64,
      messages: [
        { role: "user", content: "Say 'ready' in one word." },
      ],
    });

    const text =
      msg.content[0].type === "text" ? msg.content[0].text : "(non-text)";

    return NextResponse.json({
      ok: true,
      db: { resumeCount },
      claude: { model: DEFAULT_MODEL, reply: text.trim() },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return NextResponse.json(
      { ok: false, error: `Claude call failed: ${message}` },
      { status: 500 },
    );
  }
}
