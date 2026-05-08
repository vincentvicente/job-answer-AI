// Prompt assembly for answer generation.
// See docs/plans/2026-05-07-job-answer-studio-design.md §4

export type GeneratePromptInput = {
  companyName: string;
  jdText: string;
  companyNotes: string | null;
  resumeContent: string;
  questionText: string;
  language: "zh" | "en";
};

export function buildGenerateSystem(language: "zh" | "en") {
  const langName = language === "zh" ? "Chinese (中文)" : "English";
  return [
    "You are a job-application coach helping the user answer recruiting questions.",
    "Your answer must:",
    "1. Be strictly grounded in real experiences from the user's resume — do NOT fabricate.",
    "2. Closely tie back to the JD's required skills and the company's distinctive context.",
    `3. Be written in ${langName}.`,
    "4. Use a tone that is professional, concrete, and rich in specifics (numbers, project names) — avoid generic platitudes.",
    "5. Length should suit the question (open-ended → 200–400 words; short → 1–2 paragraphs).",
    "Output the answer body only. No preamble like 'Here is...' and no markdown headers.",
  ].join("\n");
}

export type RefinePromptInput = GeneratePromptInput & {
  previousAnswer: string;
  refineHint: string;
};

export function buildRefineSystem(language: "zh" | "en") {
  // Same role and rules as generate; we just describe the new task in user message.
  return buildGenerateSystem(language);
}

export function buildRefineUser(input: RefinePromptInput) {
  const sections: string[] = [];

  sections.push(`[Resume]`);
  sections.push(input.resumeContent.trim());

  sections.push(`\n[Job Description]`);
  sections.push(input.jdText.trim());

  sections.push(`\n[Company Notes]`);
  sections.push((input.companyNotes ?? "").trim() || "(none provided)");

  sections.push(`\n[Question]`);
  sections.push(input.questionText.trim());

  sections.push(`\n[Previous Answer]`);
  sections.push(input.previousAnswer.trim());

  sections.push(`\n[Revision Request]`);
  sections.push(input.refineHint.trim());

  const closer =
    input.language === "zh"
      ? "\n请按照修改要求改写上一版回答，保持核心内容真实，不要新增简历中没有的经历。直接给出改写后的答案正文，不要前言。"
      : "\nRevise the previous answer per the request above. Keep core facts grounded in the resume — do not invent new experiences. Output only the revised answer body.";
  sections.push(closer);

  return sections.join("\n");
}

export function buildGenerateUser(input: GeneratePromptInput) {
  const sections: string[] = [];

  sections.push(`[Resume — ${input.companyName ? "for application to " + input.companyName : "user"}]`);
  sections.push(input.resumeContent.trim());

  sections.push(`\n[Job Description]`);
  sections.push(input.jdText.trim());

  sections.push(`\n[Company Notes]`);
  sections.push((input.companyNotes ?? "").trim() || "(none provided)");

  sections.push(`\n[Question]`);
  sections.push(input.questionText.trim());

  const closer =
    input.language === "zh"
      ? "\n请用中文给出回答。"
      : "\nPlease provide your answer in English.";
  sections.push(closer);

  return sections.join("\n");
}
