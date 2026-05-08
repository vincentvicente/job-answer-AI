# Job Answer AI — Design Doc

**Date**: 2026-05-07
**Status**: Approved, ready to build
**Owner**: vicentezhu
**Codename**: `job-answer-ai` (renamed from `job-answer-studio`)

---

## 1. Problem & Goals

求职投递时，每家公司的 application 表单都会问 5–8 个开放问题（"Why us?" / "Tell us about a time..." 等），需要基于个人简历、JD、公司情况一一定制回答。手动写费时且容易前后矛盾。

**目标**：本地单用户工具，输入 简历 + JD + 公司名 + 公司补充信息 + 问题 → AI 生成定制化答案，支持微调和版本管理，所有数据归档以便复用。

**非目标**：
- 多用户 / 账号系统 / 部署 / SaaS
- 自动从 JD 抽取问题
- 联网搜索公司信息（手动粘贴即可）
- PDF 简历解析（粘贴文本足够）

---

## 2. 技术栈

| 层 | 选择 | 理由 |
|---|---|---|
| 框架 | Next.js 14 App Router | 全栈一体，SSE 友好 |
| UI | React + Tailwind + shadcn/ui | 开发快，组件齐 |
| 数据库 | SQLite + Prisma | 文件即数据库，零运维 |
| LLM | `@anthropic-ai/sdk` (Claude) | Sonnet 4.6 默认，可切 Opus |
| 流式 | Server-Sent Events | 单向流，比 WS 简单 |
| 配置 | `.env.local` | `ANTHROPIC_API_KEY` 等 |

**项目结构**：
```
job-answer-studio/
├── app/
│   ├── page.tsx                  # 公司列表
│   ├── company/[id]/page.tsx     # 公司详情（问题+答案）
│   ├── resumes/page.tsx          # 简历管理
│   └── api/
│       ├── generate/route.ts     # SSE 流式生成
│       └── refine/route.ts       # SSE 微调
├── lib/
│   ├── prisma.ts
│   ├── claude.ts
│   ├── prompts.ts
│   └── lang.ts                   # 语言检测
├── prisma/schema.prisma
└── data.db
```

---

## 3. 数据模型

```prisma
model Resume {
  id        String   @id @default(cuid())
  name      String
  language  String   // "zh" | "en"
  content   String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  companies Company[]
}

model Company {
  id           String   @id @default(cuid())
  name         String
  jdText       String
  companyNotes String?
  resumeId     String
  resume       Resume   @relation(fields: [resumeId], references: [id])
  status       String   @default("applying") // applying|interview|offer|rejected
  createdAt    DateTime @default(now())
  questions    Question[]
}

model Question {
  id        String   @id @default(cuid())
  companyId String
  company   Company  @relation(fields: [companyId], references: [id])
  text      String
  language  String   // "zh" | "en"
  order     Int
  createdAt DateTime @default(now())
  answers   Answer[]
}

model Answer {
  id          String   @id @default(cuid())
  questionId  String
  question    Question @relation(fields: [questionId], references: [id])
  content     String
  version     Int
  refineHint  String?
  parentId    String?
  isPicked    Boolean  @default(false)
  createdAt   DateTime @default(now())
}
```

设计要点：
- Company 绑定一份 Resume（求职季每家通常一份对口简历）
- Answer 用版本链：v1 是首次生成，v2/v3 是微调后产物，`parentId` 指向上一版
- `isPicked` 标记最终采用版，复制按钮认它
- `refineHint` 记录"为什么改"，回看时知道上下文

---

## 4. 生成流程与 Prompt

### 流程
```
选公司 → 问题列表 → 点问题 → 输入框
   → 自动检测语言（可手改）
   → 生成 v1（流式）
   → 不满意？输入微调指令 → 生成 v2 → ...
   → 采用某版 → isPicked=true → 复制
```

### Prompt 模板（v1 首次生成）
```
System:
你是一位求职辅导专家，正在帮用户回答 {company.name} 的招聘问题。
你的回答必须：
1. 严格基于用户简历中的真实经历，不编造
2. 紧扣 JD 要求的能力和这家公司的特点
3. 用 {detected_language} 回答
4. 风格：专业、具体、有数字/项目名，避免空话套话

User:
[简历]
{resume.content}

[职位描述]
{company.jdText}

[公司补充信息]
{company.companyNotes || "无"}

[问题]
{question.text}

请给出回答。
```

### Prompt 模板（微调）
```
System: (同上)

User:
[原问题]
{question.text}

[上一版回答]
{previousAnswer.content}

[修改要求]
{refineHint}

请按修改要求改写上一版回答，保持核心内容真实。
```

### 模型参数
- Model: `claude-sonnet-4-6` 默认；UI 可切 `claude-opus-4-6`
- `max_tokens: 2048`
- `temperature: 0.7`
- `stream: true`

### 语言检测
简单规则：汉字字符占比 > 30% 判中文，否则英文。结果展示在问题输入框旁，用户可点切换。

---

## 5. UI 结构

### 主页 `/`
公司投递列表。每行：公司名 / 职位 / 已答数 / 简历 / 状态。右上 `[+ 新公司]`，底部 `[简历管理] [设置]`。

### 公司详情 `/company/[id]`
左右分栏。左侧：公司信息、问题列表（带状态 emoji ✅ 🟡 ⚪）、`[+ 添加问题]`。右侧：选中问题的输入区 + 答案展示 + 微调输入 + 版本 tab + `[采用此版][复制]`。

### `/resumes`
标准 CRUD：列表 + 编辑（name / language / content）。

### 公司编辑弹窗
name / jdText / companyNotes / resumeId 选择 / status。

### 视觉
shadcn 默认暗色主题，字体 `Inter + 思源黑体`（中英混排）。

---

## 6. 实现里程碑

| M | 内容 | 估时 |
|---|---|---|
| M1 | 骨架：Next.js init / Tailwind / shadcn / Prisma+SQLite / Claude 调用打通（非流式） | 半天 |
| M2 | `/resumes` CRUD | 半天 |
| M3 | 主页公司列表 + `/company/[id]` 骨架 + 问题增删 | 1 天 |
| M4 | 核心：流式生成 v1（SSE / Prompt / 语言检测 / 写库） | 1–1.5 天 |
| M5 | 微调与版本（refine API / 版本切换 / isPicked / 复制） | 1 天 |
| M6 | 状态字段 / 错误处理 / 抛光 | 半天 |

**MVP 起点 = M4 完成**。M5/M6 是体验提升。

---

## 7. 未在 MVP 中的功能（明确 punt）

- 多模型对比（GPT 同时生成）
- 联网搜索公司信息
- PDF 简历上传解析
- 跨公司"相似问题历史答案推荐"（向量检索）
- 投递看板视图、统计图表
- 部署 / 多用户

如果 MVP 用得舒服且有真实需求，再回来评估。
