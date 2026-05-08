// Detect whether a piece of text should be treated as Chinese or English.
// Rule: count CJK ideographs vs. ASCII letters. If CJK chars are > 30% of
// (CJK + letters), it's Chinese. Otherwise English. Defaults to "en" for empty.
export function detectLang(text: string): "zh" | "en" {
  if (!text) return "en";

  let cjk = 0;
  let letters = 0;
  for (const ch of text) {
    const code = ch.codePointAt(0)!;
    // CJK Unified Ideographs ranges (covers CJK Ext A as well)
    if (
      (code >= 0x4e00 && code <= 0x9fff) ||
      (code >= 0x3400 && code <= 0x4dbf)
    ) {
      cjk++;
    } else if (
      (code >= 0x41 && code <= 0x5a) ||
      (code >= 0x61 && code <= 0x7a)
    ) {
      letters++;
    }
  }

  const total = cjk + letters;
  if (total === 0) return "en";
  return cjk / total > 0.3 ? "zh" : "en";
}
