"use client";

import { useState, useTransition, useRef, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  Save,
  X,
  Check,
  Circle,
  CircleDot,
  Sparkles,
  Square,
  Copy,
  RotateCcw,
} from "lucide-react";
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
import { detectLang } from "@/lib/lang";

type ResumeRef = { id: string; name: string; language: string };

type AnswerSummary = {
  id: string;
  version: number;
  isPicked: boolean;
  content: string;
  refineHint: string | null;
  parentId: string | null;
  createdAt: string;
};

type QuestionRow = {
  id: string;
  text: string;
  language: string;
  order: number;
  answers: AnswerSummary[];
};

type Company = {
  id: string;
  name: string;
  jdText: string;
  companyNotes: string | null;
  status: string;
  resumeId: string;
  resume: ResumeRef | null;
  questions: QuestionRow[];
};

const STATUS_LABELS: Record<string, string> = {
  applying: "Applying",
  interview: "Interviewing",
  offer: "Offer",
  rejected: "Rejected",
};

export function CompanyDetailClient({
  company,
  resumes,
}: {
  company: Company;
  resumes: ResumeRef[];
}) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const [editingInfo, setEditingInfo] = useState(false);
  const [selectedQid, setSelectedQid] = useState<string | null>(
    company.questions[0]?.id ?? null,
  );
  const [error, setError] = useState<string | null>(null);

  const refresh = () => startTransition(() => router.refresh());
  const selected = company.questions.find((q) => q.id === selectedQid) ?? null;

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm text-fg-muted transition hover:text-fg"
        >
          <ArrowLeft className="size-4" /> Back to companies
        </Link>
      </div>

      {error && (
        <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-[340px_1fr]">
        {/* Left pane: company info + question list */}
        <div className="space-y-4">
          {editingInfo ? (
            <CompanyInfoEditor
              company={company}
              resumes={resumes}
              onCancel={() => setEditingInfo(false)}
              onSaved={() => {
                setEditingInfo(false);
                refresh();
              }}
              onError={setError}
            />
          ) : (
            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="leading-tight">{company.name}</CardTitle>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setEditingInfo(true)}
                    title="Edit company"
                  >
                    <Pencil className="size-4" />
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="space-y-2.5 text-sm">
                <InfoRow label="Status">
                  <StatusSwitch
                    companyId={company.id}
                    current={company.status}
                    onChanged={refresh}
                    onError={setError}
                  />
                </InfoRow>
                <InfoRow label="Resume">
                  <span className="text-fg/90">
                    {company.resume?.name ?? "(deleted)"}
                  </span>
                </InfoRow>
                <InfoRow label="JD">
                  <span className="line-clamp-2 text-fg-muted">
                    {company.jdText}
                  </span>
                </InfoRow>
                {company.companyNotes && (
                  <InfoRow label="Notes">
                    <span className="line-clamp-2 text-fg-muted">
                      {company.companyNotes}
                    </span>
                  </InfoRow>
                )}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center justify-between text-sm">
                <span>Questions</span>
                <span className="rounded-full border border-border bg-bg-elev-2 px-2 py-0.5 text-[11px] font-normal text-fg-muted">
                  {company.questions.length}
                </span>
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1">
              {company.questions.length === 0 ? (
                <p className="px-1 py-3 text-xs text-fg-muted">
                  No questions yet — add the first one below.
                </p>
              ) : (
                company.questions.map((q, i) => {
                  const hasPicked = q.answers.some((a) => a.isPicked);
                  const hasDraft = !hasPicked && q.answers.length > 0;
                  const Icon = hasPicked
                    ? Check
                    : hasDraft
                      ? CircleDot
                      : Circle;
                  const iconColor = hasPicked
                    ? "text-success"
                    : hasDraft
                      ? "text-accent"
                      : "text-fg-muted";
                  const isActive = q.id === selectedQid;
                  return (
                    <button
                      key={q.id}
                      onClick={() => setSelectedQid(q.id)}
                      className={`group flex w-full items-start gap-2 rounded-md px-2 py-2 text-left text-sm transition ${
                        isActive
                          ? "bg-bg-elev-2 text-fg ring-1 ring-border-strong"
                          : "text-fg-muted hover:bg-bg-elev-2 hover:text-fg"
                      }`}
                    >
                      <Icon
                        className={`mt-0.5 size-4 shrink-0 ${iconColor}`}
                      />
                      <span className="flex-1 min-w-0">
                        <span className="text-[11px] font-medium uppercase tracking-wide text-fg-muted">
                          Q{i + 1} · {q.language === "zh" ? "中" : "EN"}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-sm">
                          {q.text}
                        </span>
                      </span>
                    </button>
                  );
                })
              )}
              <AddQuestionForm
                companyId={company.id}
                onAdded={(newId) => {
                  setError(null);
                  setSelectedQid(newId);
                  refresh();
                }}
                onError={setError}
              />
            </CardContent>
          </Card>
        </div>

        {/* Right pane: selected question + answer */}
        <div>
          {!selected ? (
            <Card>
              <CardContent className="flex flex-col items-center gap-2 py-20 text-center text-fg-muted">
                <Sparkles className="size-6 text-accent/60" />
                <p>Pick a question on the left, or add a new one to start.</p>
              </CardContent>
            </Card>
          ) : (
            <QuestionPane
              question={selected}
              onChanged={refresh}
              onDeleted={() => {
                setSelectedQid(
                  company.questions.find((q) => q.id !== selected.id)?.id ??
                    null,
                );
                refresh();
              }}
              onError={setError}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function InfoRow({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-[64px_1fr] items-start gap-3">
      <span className="text-[11px] font-medium uppercase tracking-wide text-fg-muted">
        {label}
      </span>
      <span>{children}</span>
    </div>
  );
}

const STATUS_DOT: Record<string, string> = {
  applying: "bg-fg-muted",
  interview: "bg-accent",
  offer: "bg-success",
  rejected: "bg-danger",
};

function StatusSwitch({
  companyId,
  current,
  onChanged,
  onError,
}: {
  companyId: string;
  current: string;
  onChanged: () => void;
  onError: (msg: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  return (
    <span className="inline-flex items-center gap-2">
      <span
        className={`size-2 rounded-full ${STATUS_DOT[current] ?? "bg-fg-muted"}`}
      />
      <select
        value={current}
        disabled={busy}
        onChange={async (e) => {
          const next = e.target.value;
          if (next === current) return;
          setBusy(true);
          try {
            const res = await fetch(`/api/companies/${companyId}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status: next }),
            });
            if (!res.ok) {
              const j = await res.json().catch(() => ({}));
              onError(j.error ?? "Status update failed");
              return;
            }
            onChanged();
          } finally {
            setBusy(false);
          }
        }}
        className="rounded-md border border-border bg-bg-elev px-2 py-0.5 text-xs hover:bg-bg-elev-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {Object.entries(STATUS_LABELS).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </span>
  );
}

function CompanyInfoEditor({
  company,
  resumes,
  onCancel,
  onSaved,
  onError,
}: {
  company: Company;
  resumes: ResumeRef[];
  onCancel: () => void;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(company.name);
  const [jdText, setJdText] = useState(company.jdText);
  const [companyNotes, setCompanyNotes] = useState(company.companyNotes ?? "");
  const [resumeId, setResumeId] = useState(company.resumeId);
  const [status, setStatus] = useState(company.status);
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    setSaving(true);
    try {
      const res = await fetch(`/api/companies/${company.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim(),
          jdText,
          companyNotes: companyNotes.trim() || null,
          resumeId,
          status,
        }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        onError(j.error ?? "Save failed");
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
        <CardTitle>Edit company</CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="space-y-1.5">
          <Label>Company / Role</Label>
          <Input value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label>Resume</Label>
            <select
              className="flex h-9 w-full rounded-md border border-border bg-bg-elev px-3 text-sm"
              value={resumeId}
              onChange={(e) => setResumeId(e.target.value)}
            >
              {resumes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                </option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5">
            <Label>Status</Label>
            <select
              className="flex h-9 w-full rounded-md border border-border bg-bg-elev px-3 text-sm"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              {Object.entries(STATUS_LABELS).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label>JD</Label>
          <Textarea
            value={jdText}
            onChange={(e) => setJdText(e.target.value)}
            rows={6}
          />
        </div>
        <div className="space-y-1.5">
          <Label>Notes</Label>
          <Textarea
            value={companyNotes}
            onChange={(e) => setCompanyNotes(e.target.value)}
            rows={4}
          />
        </div>
      </CardContent>
      <CardFooter className="gap-2">
        <Button onClick={submit} disabled={saving}>
          <Save className="size-4" /> {saving ? "Saving…" : "Save"}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          <X className="size-4" /> Cancel
        </Button>
      </CardFooter>
    </Card>
  );
}

function AddQuestionForm({
  companyId,
  onAdded,
  onError,
}: {
  companyId: string;
  onAdded: (newId: string) => void;
  onError: (msg: string) => void;
}) {
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [language, setLanguage] = useState<"zh" | "en">("en");
  const [busy, setBusy] = useState(false);

  // Auto-update language as text changes
  const onTextChange = (v: string) => {
    setText(v);
    if (v.trim()) setLanguage(detectLang(v));
  };

  const submit = async () => {
    if (!text.trim()) {
      onError("Question text is required");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/companies/${companyId}/questions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: text.trim(), language }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        onError(j.error ?? "Add failed");
        return;
      }
      const created = await res.json();
      setText("");
      setOpen(false);
      onAdded(created.id);
    } finally {
      setBusy(false);
    }
  };

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mt-1 flex w-full items-center gap-2 rounded-md border border-dashed border-border px-2 py-2 text-sm text-fg-muted transition hover:border-border-strong hover:bg-bg-elev-2 hover:text-fg"
      >
        <Plus className="size-4" /> Add question
      </button>
    );
  }

  return (
    <div className="mt-2 space-y-2 rounded-md border border-border bg-bg-elev-2 p-2">
      <Textarea
        autoFocus
        placeholder="Paste the question text here..."
        value={text}
        onChange={(e) => onTextChange(e.target.value)}
        rows={3}
      />
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 rounded-md border border-border bg-bg-elev p-0.5">
          <button
            type="button"
            onClick={() => setLanguage("en")}
            className={`rounded px-2 py-0.5 text-xs transition ${
              language === "en"
                ? "bg-accent text-accent-fg"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLanguage("zh")}
            className={`rounded px-2 py-0.5 text-xs transition ${
              language === "zh"
                ? "bg-accent text-accent-fg"
                : "text-fg-muted hover:text-fg"
            }`}
          >
            中
          </button>
        </div>
        <div className="flex gap-1">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setText("");
              setOpen(false);
            }}
            disabled={busy}
          >
            Cancel
          </Button>
          <Button size="sm" onClick={submit} disabled={busy}>
            {busy ? "Adding…" : "Add"}
          </Button>
        </div>
      </div>
    </div>
  );
}

function QuestionPane({
  question,
  onChanged,
  onDeleted,
  onError,
}: {
  question: QuestionRow;
  onChanged: () => void;
  onDeleted: () => void;
  onError: (msg: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(question.text);
  const [language, setLanguage] = useState<"zh" | "en">(
    (question.language as "zh" | "en") ?? "en",
  );

  const save = async () => {
    const res = await fetch(`/api/questions/${question.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: text.trim(), language }),
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      onError(j.error ?? "Save failed");
      return;
    }
    setEditing(false);
    onChanged();
  };

  const remove = async () => {
    if (!confirm("Delete this question and all its answers?")) return;
    const res = await fetch(`/api/questions/${question.id}`, {
      method: "DELETE",
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      onError(j.error ?? "Delete failed");
      return;
    }
    onDeleted();
  };

  return (
    <div className="space-y-3">
      <Card>
        <CardHeader>
          <div className="flex items-start justify-between gap-2">
            <CardTitle className="text-[11px] font-medium uppercase tracking-wide text-fg-muted">
              Question · {language === "zh" ? "中文" : "English"}
            </CardTitle>
            <div className="flex gap-1">
              {!editing && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setEditing(true)}
                  title="Edit question"
                >
                  <Pencil className="size-4" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                onClick={remove}
                title="Delete question"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {editing ? (
            <div className="space-y-2">
              <Textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={4}
              />
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 rounded-md border border-border bg-bg-elev p-0.5">
                  <button
                    type="button"
                    onClick={() => setLanguage("en")}
                    className={`rounded px-2 py-0.5 text-xs ${
                      language === "en"
                        ? "bg-accent text-accent-fg"
                        : "text-fg-muted"
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => setLanguage("zh")}
                    className={`rounded px-2 py-0.5 text-xs ${
                      language === "zh"
                        ? "bg-accent text-accent-fg"
                        : "text-fg-muted"
                    }`}
                  >
                    中
                  </button>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      setText(question.text);
                      setLanguage(
                        (question.language as "zh" | "en") ?? "en",
                      );
                      setEditing(false);
                    }}
                  >
                    Cancel
                  </Button>
                  <Button size="sm" onClick={save}>
                    Save
                  </Button>
                </div>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap text-base leading-relaxed">
              {question.text}
            </p>
          )}
        </CardContent>
      </Card>

      <AnswerPanel
        question={question}
        onChanged={onChanged}
        onError={onError}
      />
    </div>
  );
}

type StreamMode = "generate" | "refine";

function AnswerPanel({
  question,
  onChanged,
  onError,
}: {
  question: QuestionRow;
  onChanged: () => void;
  onError: (msg: string) => void;
}) {
  const answers = question.answers; // already ordered by createdAt asc
  const picked = answers.find((a) => a.isPicked) ?? null;

  // Which version is currently shown in the viewer
  const [shownId, setShownId] = useState<string | null>(picked?.id ?? null);
  // Re-sync shownId when picked changes (e.g., after generate / refine / pick)
  useEffect(() => {
    setShownId(picked?.id ?? null);
  }, [picked?.id]);

  // When question switches, abort any in-flight stream
  const [streaming, setStreaming] = useState(false);
  const [streamMode, setStreamMode] = useState<StreamMode>("generate");
  const [streamText, setStreamText] = useState("");
  const [refineHint, setRefineHint] = useState("");
  const [copyOk, setCopyOk] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setStreaming(false);
    setStreamText("");
    setRefineHint("");
  }, [question.id]);

  const shown = answers.find((a) => a.id === shownId) ?? picked ?? null;

  const consumeStream = async (
    res: Response,
  ): Promise<{ ok: boolean }> => {
    if (!res.ok || !res.body) {
      const j = await res.json().catch(() => ({}));
      onError(j.error ?? "Generation failed");
      return { ok: false };
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buf = "";
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += decoder.decode(value, { stream: true });
      while (true) {
        const idx = buf.indexOf("\n\n");
        if (idx === -1) break;
        const block = buf.slice(0, idx);
        buf = buf.slice(idx + 2);
        let evt = "message";
        let dataLine = "";
        for (const line of block.split("\n")) {
          if (line.startsWith("event: ")) evt = line.slice(7);
          else if (line.startsWith("data: ")) dataLine = line.slice(6);
        }
        if (!dataLine) continue;
        let data: unknown;
        try {
          data = JSON.parse(dataLine);
        } catch {
          continue;
        }
        if (evt === "token") {
          setStreamText((prev) => prev + (data as { text: string }).text);
        } else if (evt === "done" || evt === "aborted") {
          return { ok: true };
        } else if (evt === "error") {
          onError((data as { error: string }).error ?? "Claude call failed");
          return { ok: false };
        }
      }
    }
    return { ok: true };
  };

  const runStream = async (
    mode: StreamMode,
    body: Record<string, unknown>,
  ) => {
    onError("");
    setStreamMode(mode);
    setStreamText("");
    setStreaming(true);
    const ctrl = new AbortController();
    abortRef.current = ctrl;
    try {
      const res = await fetch(
        mode === "generate" ? "/api/generate" : "/api/refine",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: ctrl.signal,
        },
      );
      const { ok } = await consumeStream(res);
      if (ok) onChanged();
    } catch (err) {
      if ((err as { name?: string })?.name !== "AbortError") {
        onError(err instanceof Error ? err.message : String(err));
      } else {
        onChanged(); // refresh in case server persisted a draft
      }
    } finally {
      setStreaming(false);
      abortRef.current = null;
    }
  };

  const stop = () => abortRef.current?.abort();
  const generate = () => runStream("generate", { questionId: question.id });
  const refine = () => {
    if (!shown) return;
    if (!refineHint.trim()) {
      onError("Please describe what to change");
      return;
    }
    runStream("refine", {
      parentAnswerId: shown.id,
      refineHint: refineHint.trim(),
    }).then(() => setRefineHint(""));
  };

  const pick = async (answerId: string) => {
    const res = await fetch(`/api/answers/${answerId}/pick`, {
      method: "POST",
    });
    if (!res.ok) {
      const j = await res.json().catch(() => ({}));
      onError(j.error ?? "Pick failed");
      return;
    }
    onChanged();
  };

  const copyText = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopyOk(true);
      setTimeout(() => setCopyOk(false), 1500);
    } catch {
      onError("Copy failed — please select and copy manually");
    }
  };

  // --- Render ---

  // Streaming view
  if (streaming) {
    return (
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="flex items-center gap-2 text-[11px] font-medium uppercase tracking-wide text-fg-muted">
              {streamMode === "generate" ? "Generating" : "Refining"}…
              <span className="inline-block size-2 animate-pulse rounded-full bg-accent" />
            </CardTitle>
            <Button variant="secondary" size="sm" onClick={stop}>
              <Square className="size-3.5" /> Stop
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          <pre className="whitespace-pre-wrap font-sans text-base leading-relaxed">
            {streamText || (
              <span className="text-fg-muted">Waiting for Claude…</span>
            )}
          </pre>
        </CardContent>
      </Card>
    );
  }

  // No answers yet
  if (answers.length === 0) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-12 text-center">
          <Sparkles className="size-6 text-accent" />
          <p className="text-fg-muted">
            No answer yet. Let Claude draft one for you?
          </p>
          <Button onClick={generate}>
            <Sparkles className="size-4" /> Generate answer
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Has at least one answer; show version tabs + viewer + refine box
  return (
    <div className="space-y-3">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Version tabs */}
            <div className="flex flex-wrap items-center gap-1">
              {answers.map((a) => {
                const isShown = a.id === shown?.id;
                const isPicked = a.isPicked;
                return (
                  <button
                    key={a.id}
                    onClick={() => setShownId(a.id)}
                    className={`flex items-center gap-1 rounded-md border px-2 py-1 text-xs transition ${
                      isShown
                        ? "border-accent bg-accent/10 text-fg"
                        : "border-border text-fg-muted hover:bg-bg-elev-2 hover:text-fg"
                    }`}
                    title={
                      a.refineHint
                        ? `Refine hint: ${a.refineHint}`
                        : "Generated from scratch"
                    }
                  >
                    v{a.version}
                    {isPicked && <Check className="size-3 text-success" />}
                  </button>
                );
              })}
            </div>
            <div className="flex flex-wrap gap-1">
              {shown && !shown.isPicked && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => pick(shown.id)}
                >
                  <Check className="size-3.5" /> Pick this version
                </Button>
              )}
              <Button
                variant="secondary"
                size="sm"
                onClick={() => shown && copyText(shown.content)}
                disabled={!shown}
              >
                <Copy className="size-3.5" /> {copyOk ? "Copied" : "Copy"}
              </Button>
              <Button variant="secondary" size="sm" onClick={generate}>
                <RotateCcw className="size-3.5" /> Regenerate
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {shown ? (
            <pre className="whitespace-pre-wrap font-sans text-base leading-relaxed">
              {shown.content}
            </pre>
          ) : (
            <p className="text-fg-muted">No version to display.</p>
          )}
        </CardContent>
        {shown && (
          <CardFooter className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-fg-muted">
            <span>
              v{shown.version} ·{" "}
              {new Date(shown.createdAt).toLocaleString("en-US")}
            </span>
            {shown.parentId && shown.refineHint && (() => {
              const parent = answers.find((a) => a.id === shown.parentId);
              return (
                <span>
                  Refined from v{parent?.version ?? "?"}:{" "}
                  <span className="text-fg">{shown.refineHint}</span>
                </span>
              );
            })()}
            {shown.isPicked && (
              <span className="text-success">✓ Picked</span>
            )}
          </CardFooter>
        )}
      </Card>

      {/* Refine input */}
      <Card>
        <CardHeader>
          <CardTitle className="text-[11px] font-medium uppercase tracking-wide text-fg-muted">
            Refine (rewrite from v{shown?.version ?? "?"})
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2">
            <Input
              placeholder="e.g., make it shorter / more conversational / add concrete numbers"
              value={refineHint}
              onChange={(e) => setRefineHint(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  refine();
                }
              }}
              disabled={!shown}
            />
            <Button onClick={refine} disabled={!shown || !refineHint.trim()}>
              <Sparkles className="size-4" /> Refine
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
