import { prisma } from "@/lib/prisma";
import { HomeClient } from "./HomeClient";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [resumes, companies] = await Promise.all([
    prisma.resume.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, language: true },
    }),
    prisma.company.findMany({
      orderBy: { updatedAt: "desc" },
      include: {
        resume: { select: { id: true, name: true, language: true } },
        _count: { select: { questions: true } },
      },
    }),
  ]);

  // Compute answered counts in one query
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

  const enriched = companies.map((c) => ({
    id: c.id,
    name: c.name,
    status: c.status,
    resume: c.resume,
    questionCount: c._count.questions,
    answeredCount: answeredMap.get(c.id) ?? 0,
    updatedAt: c.updatedAt.toISOString(),
  }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Companies</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Track the companies you&apos;re applying to, their JDs, questions, and answers.
        </p>
      </div>
      <HomeClient companies={enriched} resumes={resumes} />
    </div>
  );
}
