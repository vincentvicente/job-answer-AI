import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const answer = await prisma.answer.findUnique({
    where: { id: params.id },
    select: { id: true, questionId: true },
  });
  if (!answer) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }

  await prisma.$transaction([
    prisma.answer.updateMany({
      where: { questionId: answer.questionId, isPicked: true },
      data: { isPicked: false },
    }),
    prisma.answer.update({
      where: { id: params.id },
      data: { isPicked: true },
    }),
  ]);

  return NextResponse.json({ ok: true });
}
