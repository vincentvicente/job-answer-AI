"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil, Trash2, Save, X } from "lucide-react";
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

type Resume = {
  id: string;
  name: string;
  language: string;
  content: string;
  createdAt: string | Date;
  updatedAt: string | Date;
};

type EditorState =
  | { mode: "closed" }
  | { mode: "create" }
  | { mode: "edit"; id: string };

export function ResumesClient({ initialResumes }: { initialResumes: Resume[] }) {
  const router = useRouter();
  const [editor, setEditor] = useState<EditorState>({ mode: "closed" });
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const refresh = () => startTransition(() => router.refresh());

  if (initialResumes.length === 0 && editor.mode === "closed") {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-16 text-center">
          <p className="text-fg-muted">No resumes yet. Create your first one.</p>
          <Button onClick={() => setEditor({ mode: "create" })}>
            <Plus className="size-4" /> New resume
          </Button>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      {editor.mode === "closed" && (
        <div className="flex justify-end">
          <Button onClick={() => setEditor({ mode: "create" })}>
            <Plus className="size-4" /> New resume
          </Button>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-danger/30 bg-danger/10 p-3 text-sm text-danger">
          {error}
        </div>
      )}

      {editor.mode !== "closed" && (
        <Editor
          initial={
            editor.mode === "edit"
              ? initialResumes.find((r) => r.id === editor.id)
              : undefined
          }
          onCancel={() => {
            setEditor({ mode: "closed" });
            setError(null);
          }}
          onSaved={() => {
            setEditor({ mode: "closed" });
            setError(null);
            refresh();
          }}
          onError={setError}
        />
      )}

      <div className="grid gap-3">
        {initialResumes.map((r) => (
          <Card
            key={r.id}
            className="transition hover:border-border-strong"
          >
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle className="flex items-center gap-2">
                  <span>{r.name}</span>
                  <span className="rounded-full border border-border bg-bg-elev-2 px-2 py-0.5 text-[11px] font-normal text-fg-muted">
                    {r.language === "zh" ? "中文" : "English"}
                  </span>
                </CardTitle>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => setEditor({ mode: "edit", id: r.id })}
                    title="Edit"
                  >
                    <Pencil className="size-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={async () => {
                      if (!confirm(`Delete resume "${r.name}"?`)) return;
                      const res = await fetch(`/api/resumes/${r.id}`, {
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
                    title="Delete"
                    disabled={isPending}
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <p className="line-clamp-3 whitespace-pre-wrap text-sm text-fg-muted">
                {r.content}
              </p>
            </CardContent>
            <CardFooter className="text-xs text-fg-muted">
              Updated {new Date(r.updatedAt).toLocaleString("en-US")}
            </CardFooter>
          </Card>
        ))}
      </div>
    </div>
  );
}

function Editor({
  initial,
  onCancel,
  onSaved,
  onError,
}: {
  initial?: Resume;
  onCancel: () => void;
  onSaved: () => void;
  onError: (msg: string) => void;
}) {
  const [name, setName] = useState(initial?.name ?? "");
  const [language, setLanguage] = useState<"zh" | "en">(
    (initial?.language as "zh" | "en") ?? "en",
  );
  const [content, setContent] = useState(initial?.content ?? "");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    if (!name.trim() || !content.trim()) {
      onError("Name and content are required");
      return;
    }
    setSaving(true);
    try {
      const url = initial ? `/api/resumes/${initial.id}` : "/api/resumes";
      const method = initial ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: name.trim(), language, content }),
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
        <CardTitle>{initial ? "Edit resume" : "New resume"}</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
          <div className="space-y-1.5">
            <Label htmlFor="r-name">Name</Label>
            <Input
              id="r-name"
              placeholder="e.g., English-Fullstack / 中文-后端"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label>Language</Label>
            <div className="flex h-9 items-center gap-1 rounded-md border border-border bg-bg-elev p-1">
              <button
                type="button"
                onClick={() => setLanguage("en")}
                className={`rounded px-3 py-1 text-xs transition ${
                  language === "en"
                    ? "bg-accent text-accent-fg"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                English
              </button>
              <button
                type="button"
                onClick={() => setLanguage("zh")}
                className={`rounded px-3 py-1 text-xs transition ${
                  language === "zh"
                    ? "bg-accent text-accent-fg"
                    : "text-fg-muted hover:text-fg"
                }`}
              >
                中文
              </button>
            </div>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="r-content">Resume content</Label>
          <Textarea
            id="r-content"
            placeholder="Paste your resume body here..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={14}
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
