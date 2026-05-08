"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Plus, Trash2, ArrowRight, X, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from "@/components/ui/card";

type ResumeRef = { id: string; name: string; language: string };

type CompanyRow = {
  id: string;
  name: string;
  status: string;
  resume: ResumeRef | null;
  questionCount: number;
  answeredCount: number;
  updatedAt: string;
};

const STATUS_LABELS: Record<
  string,
  { label: string; dot: string; pill: string }
> = {
  applying: {
    label: "Applying",
    dot: "bg-fg-muted",
    pill: "bg-bg-elev-2 text-fg-muted border-border",
  },
  interview: {
    label: "Interviewing",
    dot: "bg-accent",
    pill: "bg-accent/10 text-accent border-accent/30",
  },
  offer: {
    label: "Offer",
    dot: "bg-success",
    pill: "bg-success/10 text-success border-success/30",
  },
  rejected: {
    label: "Rejected",
    dot: "bg-danger",
    pill: "bg-danger/10 text-danger border-danger/30",
  },
};

export function HomeClient({
  companies,
  resumes,
}: {
  companies: CompanyRow[];
  resumes: ResumeRef[];
}) {
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [, startTransition] = useTransition();

  const refresh = () => startTransition(() => router.refresh());

  if (resumes.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-fg-muted">
            Add a resume first, then come back to track companies.
          </p>
          <Link href="/resumes">
            <Button>
              Go to Resumes <ArrowRight className="size-4" />
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {!creating && (
        <div className="flex justify-end">
          <Button onClick={() => setCreating(true)}>
            <Plus className="size-4" /> New company
          </Button>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      {creating && (
        <CompanyEditor
          resumes={resumes}
          onCancel={() => {
            setCreating(false);
            setError(null);
          }}
          onSaved={() => {
            setCreating(false);
            setError(null);
            refresh();
          }}
          onError={setError}
        />
      )}

      {companies.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center text-fg-muted">
            No companies yet. Click <span className="text-fg">New company</span>{" "}
            to add one.
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-3">
          {companies.map((c) => {
            const status = STATUS_LABELS[c.status] ?? STATUS_LABELS.applying;
            const progress =
              c.questionCount === 0
                ? 0
                : Math.round((c.answeredCount / c.questionCount) * 100);
            return (
              <Card
                key={c.id}
                className="group transition hover:border-border-strong hover:shadow-lg hover:shadow-black/20"
              >
                <CardContent className="flex items-center justify-between gap-4 py-4">
                  <Link
                    href={`/company/${c.id}`}
                    className="flex flex-1 items-center justify-between gap-4"
                  >
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-base font-medium">
                          {c.name}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-medium ${status.pill}`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${status.dot}`}
                          />
                          {status.label}
                        </span>
                      </div>
                      <div className="text-xs text-fg-muted">
                        Resume:{" "}
                        <span className="text-fg/80">
                          {c.resume?.name ?? "(deleted)"}
                        </span>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-5">
                      <div className="text-right">
                        <div className="text-sm font-medium tabular-nums">
                          {c.answeredCount}
                          <span className="text-fg-muted">
                            /{c.questionCount}
                          </span>
                        </div>
                        <div className="text-[11px] text-fg-muted">
                          {progress}% answered
                        </div>
                      </div>
                      <ArrowRight className="size-4 text-fg-muted transition group-hover:translate-x-0.5 group-hover:text-fg" />
                    </div>
                  </Link>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={async (e) => {
                      e.preventDefault();
                      if (
                        !confirm(
                          `Delete company "${c.name}" and all its questions and answers?`,
                        )
                      )
                        return;
                      const res = await fetch(`/api/companies/${c.id}`, {
                        method: "DELETE",
                      });
                      if (!res.ok) {
                        const j = await res.json().catch(() => ({}));
                        setError(j.error ?? "Delete failed");
                        return;
                      }
                      setError(null);
                      refresh();
                    }}
                    title="Delete company"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

function CompanyEditor({
  resumes,
  onCancel,
  onSaved,
  onError,
}: {
  resumes: ResumeRef[];
  onCancel: () => void;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState("");
  const [jdText, setJdText] = useState("");
  const [companyNotes, setCompanyNotes] = useState("");
  const [resumeId, setResumeId] = useState(resumes[0]?.id ?? "");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim() || !jdText.trim() || !resumeId) {
      onError("Company name, JD, and resume are required");
      return;
    }
    setSaving(true);
    try {
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          jdText,
          companyNotes: companyNotes.trim() || null,
          resumeId,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        onError(j.error ?? "Create failed");
        return;
      }
      onSaved();
    } finally {
      setSaving(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>New company</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="c-name">Company / Role</Label>
            <Input
              id="c-name"
              placeholder="Anthropic — Backend Engineer"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="c-resume">Resume</Label>
            <select
              id="c-resume"
              className="flex h-9 w-full rounded-md border border-border bg-bg-elev px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              value={resumeId}
              onChange={(e) => setResumeId(e.target.value)}
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.language === "zh" ? "中文" : "EN"})
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-jd">Job Description (JD)</Label>
          <Textarea
            id="c-jd"
            placeholder="Paste the full job description here..."
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            rows={8}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="c-notes">Company notes (optional)</Label>
          <Textarea
            id="c-notes"
            placeholder="About the company, recent news, product direction, your research..."
            value={companyNotes}
            onChange={(e) => setCompanyNotes(e.target.value)}
            rows={5}
          />
        </div>
      </CardContent>
      <CardFooter className="gap-2">
        <Button onClick={submit} disabled={saving}>
          <Save className="size-4" /> {saving ? "Creating…" : "Create"}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          <X className="size-4" /> Cancel
        </Button>
      </CardFooter>
    </Card>
  );
}
