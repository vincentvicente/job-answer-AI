import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { CompanyDetailClient } from "./CompanyDetailClient";

export const dynamic = "force-dynamic";

export default async function CompanyDetail({
  params,
}: {
  params: { id: string };
}) {
  const [company, resumes] = await Promise.all([
    prisma.company.findUnique({
      where: { id: params.id },
      include: {
        resume: { select: { id: true, name: true, language: true } },
        questions: {
          orderBy: { order: "asc" },
          include: {
            answers: {
              orderBy: [{ createdAt: "asc" }, { version: "asc" }],
              select: {
                id: true,
                version: true,
                isPicked: true,
                content: true,
                refineHint: true,
                parentId: true,
                createdAt: true,
              },
            },
          },
        },
      },
    }),
    prisma.resume.findMany({
      orderBy: { updatedAt: "desc" },
      select: { id: true, name: true, language: true },
    }),
  ]);

  if (!company) notFound();

  return (
    <CompanyDetailClient
      company={{
        id: company.id,
        name: company.name,
        jdText: company.jdText,
        companyNotes: company.companyNotes,
        status: company.status,
        resumeId: company.resumeId,
        resume: company.resume,
        questions: company.questions.map((q) => ({
          id: q.id,
          text: q.text,
          language: q.language,
          order: q.order,
          answers: q.answers.map((a) => ({
            id: a.id,
            version: a.version,
            isPicked: a.isPicked,
            content: a.content,
            refineHint: a.refineHint,
            parentId: a.parentId,
            createdAt: a.createdAt.toISOString(),
          })),
        })),
      }}
      resumes={resumes}
    />
  );
}
