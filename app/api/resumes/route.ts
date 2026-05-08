import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET() {
  const resumes = await prisma.resume.findMany({
    orderBy: { updatedAt: "desc" },
  });
  return NextResponse.json(resumes);
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const { name, language, content } = body ?? {};

  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }
  if (language !== "zh" && language !== "en") {
    return NextResponse.json(
      { error: "language must be 'zh' or 'en'" },
      { status: 400 },
    );
  }
  if (!content || typeof content !== "string") {
    return NextResponse.json(
      { error: "content is required" },
      { status: 400 },
    );
  }

  const resume = await prisma.resume.create({
    data: { name, language, content },
  });
  return NextResponse.json(resume, { status: 201 });
}
