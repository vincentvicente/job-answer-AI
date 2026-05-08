import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const resume = await prisma.resume.findUnique({ where: { id: params.id } });
  if (!resume) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json(resume);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const body = await req.json();
  const { name, language, content } = body ?? {};

  const data: Record<string, string> = {};
  if (typeof name === "string") data.name = name;
  if (language === "zh" || language === "en") data.language = language;
  if (typeof content === "string") data.content = content;

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "no fields to update" },
      { status: 400 },
    );
  }

  try {
    const resume = await prisma.resume.update({
      where: { id: params.id },
      data,
    });
    return NextResponse.json(resume);
  } catch {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  // Block deletion if any company is using this resume
  const inUse = await prisma.company.count({
    where: { resumeId: params.id },
  });
  if (inUse > 0) {
    return NextResponse.json(
      { error: `这份简历正被 ${inUse} 家公司使用，无法删除` },
      { status: 409 },
    );
  }

  try {
    await prisma.resume.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
}
