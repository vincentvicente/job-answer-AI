import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const VALID_STATUS = new Set([
  "applying",
  "interview",
  "offer",
  "rejected",
]);

export async function GET(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  const company = await prisma.company.findUnique({
    where: { id: params.id },
    include: {
      resume: true,
      questions: { orderBy: { order: "asc" } },
    },
  });
  if (!company) {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
  return NextResponse.json(company);
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } },
) {
  const body = await req.json();
  const { name, jdText, companyNotes, resumeId, status } = body ?? {};

  const data: Record<string, unknown> = {};
  if (typeof name === "string") data.name = name.trim();
  if (typeof jdText === "string") data.jdText = jdText;
  if (typeof companyNotes === "string" || companyNotes === null) {
    data.companyNotes = companyNotes;
  }
  if (typeof resumeId === "string") {
    const resume = await prisma.resume.findUnique({ where: { id: resumeId } });
    if (!resume) {
      return NextResponse.json({ error: "resume not found" }, { status: 400 });
    }
    data.resumeId = resumeId;
  }
  if (typeof status === "string") {
    if (!VALID_STATUS.has(status)) {
      return NextResponse.json({ error: "invalid status" }, { status: 400 });
    }
    data.status = status;
  }

  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      { error: "no fields to update" },
      { status: 400 },
    );
  }

  try {
    const company = await prisma.company.update({
      where: { id: params.id },
      data,
    });
    return NextResponse.json(company);
  } catch {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: { id: string } },
) {
  try {
    // Cascade configured on Question (which cascades to Answer)
    await prisma.company.delete({ where: { id: params.id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "not found" }, { status: 404 });
  }
}
