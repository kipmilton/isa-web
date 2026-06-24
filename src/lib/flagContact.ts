// Detect and redact contact info from public Q&A text.
// Catches Kenyan phone numbers, emails, social handles, URLs, and contact keywords.

const PATTERNS: { name: string; re: RegExp }[] = [
  { name: "phone", re: /(?:\+?254|0)\s?(?:7|1)\d{2}\s?\d{3}\s?\d{3}/g },
  { name: "email", re: /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi },
  { name: "handle", re: /(?:^|\s)@[A-Za-z0-9_.]{2,}/g },
  { name: "url", re: /\b(?:https?:\/\/|www\.)[^\s<>]+/gi },
  {
    name: "keyword",
    re: /\b(whatsapp|telegram|instagram|tiktok|snapchat|dm me|call me|text me|find me on|reach me on|hit me up|wa\.me)\b/gi,
  },
];

export interface FlagContactResult {
  redacted: string;
  flagged: boolean;
  matches: string[];
}

export function flagContact(text: string): FlagContactResult {
  let out = text || "";
  const matches: string[] = [];
  for (const { re } of PATTERNS) {
    out = out.replace(re, (m) => {
      matches.push(m.trim());
      return " [contact removed] ";
    });
  }
  // Collapse extra spaces introduced by replacement.
  out = out.replace(/\s+/g, " ").trim();
  return { redacted: out, flagged: matches.length > 0, matches };
}
