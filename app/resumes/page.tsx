import { prisma } from "@/lib/prisma";
import { ResumesClient } from "./ResumesClient";

export const dynamic = "force-dynamic";

export default async function ResumesPage() {
  const resumes = await prisma.resume.findMany({
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Resumes</h1>
        <p className="mt-1 text-sm text-fg-muted">
          Manage reusable resume versions. Each company application binds to one of these.
        </p>
      </div>
      <ResumesClient initialResumes={resumes} />
    </div>
  );
}
