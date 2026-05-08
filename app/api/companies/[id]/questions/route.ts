import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function POST(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const body = await req.json();
  const { text, language } = body ?? {};

  if (!text || typeof text !== "string") {
    return NextResponse.json({ error: "text is required" }, { status: 400 });
  }
  if (language !== "zh" && language !== "en") {
    return NextResponse.json(
      { error: "language must be 'zh' or 'en'" },
      { status: 400 },
    );
  }

  const company = await prisma.company.findUnique({
    where: { id: params.id },
    select: { id: true },
  });
  if (!company) {
    return NextResponse.json({ error: "company not found" }, { status: 404 });
  }

  // Append to end
  const last = await prisma.question.findFirst({
    where: { companyId: params.id },
    orderBy: { order: "desc" },
    select: { order: true },
  });
  const order = (last?.order ?? -1) + 1;

  const question = await prisma.question.create({
    data: {
      companyId: params.id,
      text: text.trim(),
      language,
      order,
    },
  });
  return NextResponse.json(question, { status: 201 });
}
