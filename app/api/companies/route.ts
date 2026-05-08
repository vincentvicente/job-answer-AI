import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export const runtime = "nodejs";

const VALID_STATUS = new Set([
  "applying",
  "interview",
  "offer",
  "rejected",
]);

export async function GET() {
  const companies = await prisma.company.findMany({
    orderBy: { updatedAt: "desc" },
    include: {
      resume: { select: { id: true, name: true, language: true } },
      _count: { select: { questions: true } },
    },
  });

  // Compute answeredCount per company in one extra query
  const ids = companies.map((c) => c.id);
  const answered = ids.length
    ? await prisma.question.groupBy({
        by: ["companyId"],
        where: {
          companyId: { in: ids },
          answers: { some: { isPicked: true } },
        },
        _count: { _all: true },
      })
    : [];

  const answeredMap = new Map(
    answered.map((a) => [a.companyId, a._count._all]),
  );

  return NextResponse.json(
    companies.map((c) => ({
      ...c,
      answeredCount: answeredMap.get(c.id) ?? 0,
      questionCount: c._count.questions,
    })),
  );
}

export async function POST(req: NextRequest) {
  const body = await req.json();
  const {
    name,
    jdText,
    companyNotes,
    resumeId,
    status = "applying",
  } = body ?? {};

  if (!name || typeof name !== "string") {
    return NextResponse.json({ error: "name is required" }, { status: 400 });
  }
  if (!jdText || typeof jdText !== "string") {
    return NextResponse.json({ error: "jdText is required" }, { status: 400 });
  }
  if (!resumeId || typeof resumeId !== "string") {
    return NextResponse.json(
      { error: "resumeId is required" },
      { status: 400 },
    );
  }
  if (!VALID_STATUS.has(status)) {
    return NextResponse.json({ error: "invalid status" }, { status: 400 });
  }

  const resume = await prisma.resume.findUnique({ where: { id: resumeId } });
  if (!resume) {
    return NextResponse.json({ error: "resume not found" }, { status: 400 });
  }

  const company = await prisma.company.create({
    data: {
      name: name.trim(),
      jdText,
      companyNotes: companyNotes ?? null,
      resumeId,
      status,
    },
  });
  return NextResponse.json(company, { status: 201 });
}
