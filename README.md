# Job Answer AI

> AI-assisted answers for job application questions — paste your résumé, the JD, and the question, get a tailored draft you can refine and reuse.

A personal local tool that sits between your résumé library and the dozens of free-text questions every job application wants you to answer (*"Why us?"*, *"Tell us about a time you led a team"*, *"What excites you about this role?"*). Instead of rewriting the same paragraphs from scratch, you keep your context in one place and let Claude draft, refine, and version answers that are actually grounded in *your* experience and *this* JD.

Built for one user (you), runs locally on SQLite, no auth, no cloud sync.

---

## What it does

- **Résumé library** — store multiple versions (e.g. `English-Fullstack`, `中文-Backend`) and pick which one applies per company.
- **Per-company workspace** — JD + your private notes about the company + a list of questions they asked.
- **Streaming generation** — Claude drafts an answer grounded in your résumé, the JD, and your notes, streamed token-by-token via SSE.
- **Refine loop** — type a one-liner like *"shorter, more concrete numbers"* and get a new version chained to the previous one.
- **Version history** — every draft is kept; pick the one you actually used; copy it out with one click.
- **Bilingual** — auto-detects Chinese vs English per question, with manual override.
- **Application status** — track each company through `Applying → Interviewing → Offer / Rejected`.

---

## Tech stack

- **Next.js 14** (App Router, RSC + Client Components)
- **Prisma 6** with **SQLite** (single-file local DB)
- **Anthropic SDK** with `claude-sonnet-4-6` (configurable in `lib/claude.ts`)
- **Tailwind CSS** + custom shadcn-style primitives
- **TypeScript** strict mode
- Server-Sent Events for streaming, `AbortController` for cancellation

---

## Getting started

### 1. Install

```bash
git clone https://github.com/vincentvicente/job-answer-AI.git
cd job-answer-AI
npm install
```

### 2. Configure environment

```bash
# DATABASE_URL is already set in .env (points at prisma/dev.db)
# Add your Anthropic API key in .env.local:
echo 'ANTHROPIC_API_KEY=sk-ant-...' > .env.local
```

Get a key at <https://console.anthropic.com/>.

### 3. Initialize the database

```bash
npx prisma migrate dev
```

This creates `prisma/dev.db` from the migration in `prisma/migrations/`.

### 4. Run

```bash
npm run dev
```

Open <http://localhost:3000>.

First-run flow: **Resumes → New resume**, then **Companies → New company**, then click into the company and add questions one by one.

---

## Project layout

```
app/
├── layout.tsx               # Root layout (header, max-w container)
├── page.tsx                 # Home — companies list (RSC)
├── HomeClient.tsx           # Companies UI + new-company form
├── company/[id]/
│   ├── page.tsx             # Company detail (RSC, loads everything)
│   └── CompanyDetailClient.tsx  # Split-pane: info+questions | answer
├── resumes/
│   ├── page.tsx
│   └── ResumesClient.tsx
└── api/
    ├── companies/...        # CRUD
    ├── questions/...        # CRUD
    ├── resumes/...          # CRUD
    ├── answers/[id]/pick/   # Toggle isPicked (transactional)
    ├── generate/route.ts    # SSE: first draft for a question
    └── refine/route.ts      # SSE: refine an existing answer

lib/
├── prisma.ts                # Hot-reload-safe singleton
├── claude.ts                # Anthropic client + friendlyClaudeError
├── prompts.ts               # buildGenerateSystem / buildRefineUser etc.
├── lang.ts                  # CJK ratio language detection
└── utils.ts                 # cn() helper

components/ui/               # button, card, input, label, textarea
prisma/schema.prisma         # Resume / Company / Question / Answer
docs/plans/                  # Design doc (2026-05-07)
```

---

## Data model (overview)

| Model      | Key fields                                                                         | Notes                                                          |
| ---------- | ---------------------------------------------------------------------------------- | -------------------------------------------------------------- |
| `Resume`   | `name`, `language`, `content`                                                      | Reusable; bound 1-to-many to companies.                        |
| `Company`  | `name`, `jdText`, `companyNotes`, `resumeId`, `status`                             | One résumé per application.                                    |
| `Question` | `text`, `language`, `order`, `companyId`                                           | Cascade-deletes answers.                                       |
| `Answer`   | `content`, `version`, `parentId`, `refineHint`, `isPicked`                         | Versions monotonic per question; only one `isPicked` per Q.    |

Generation always carries the full context: résumé content + JD + company notes + question. Refines additionally include the previous answer + the user's refine hint.

---

## Streaming flow

```
client                        server (route.ts)               Anthropic
  │ POST /api/generate ──────▶  │
  │                             │ load context from Prisma
  │                             │ open ReadableStream + SSE
  │                             │   anthropic.messages.stream(…)  ──▶
  │ ◀── event: token  data:{…}  │ ◀── content_block_delta
  │ ◀── event: token  data:{…}  │
  │       (user clicks Stop)    │
  │ AbortController.abort() ─▶  │ aborted → persist partial as draft
  │ ◀── event: aborted          │
  │                             │ (or on completion)
  │ ◀── event: done {answerId}  │ persist final, set isPicked=true
```

Both `/api/generate` and `/api/refine` follow this pattern. Partial drafts are kept (`isPicked: false`) so cancelled work isn't lost.

---

## Configuration

| Env var             | Where        | Required | Notes                                                  |
| ------------------- | ------------ | -------- | ------------------------------------------------------ |
| `ANTHROPIC_API_KEY` | `.env.local` | yes      | Used by all `/api/generate` and `/api/refine` calls.   |
| `DATABASE_URL`      | `.env`       | yes      | Default `file:./dev.db` (SQLite). Already committed.   |

Model is set in `lib/claude.ts` (`DEFAULT_MODEL = "claude-sonnet-4-6"`). Swap to `claude-opus-4-6` (already exported as `OPUS_MODEL`) if you want longer / more thoughtful drafts at the cost of speed.

---

## Design notes & punted features

The full design lives in [`docs/plans/2026-05-07-job-answer-studio-design.md`](./docs/plans/2026-05-07-job-answer-studio-design.md).

**Intentionally out of scope (so far):**
- PDF/DOCX résumé upload — paste-text is enough for one user
- Auth / multi-user / cloud sync
- Long-context strategies (current prompt fits everything in one shot)
- Export to Notion / Google Docs / etc.
- Question import from a JD (auto-extract probable application questions)

If you fork this for your own use and want any of the above, the design doc has notes on where each one would slot in.

---

## License

MIT — do whatever you want, no warranty.
