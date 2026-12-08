import { useMemo } from "react";

type FadeTextProps = {
  text: string;
  streaming?: boolean;
  className?: string;
  onCartClick?: () => void;
};

export default function FadeText({ text, streaming = false, className = "", onCartClick }: FadeTextProps) {
  const tokens = useMemo(() => {
    const safe = streaming ? text.replace(/\S+$/, "") : text;
    return safe.split(/(\*?\*?\[[^\]]+\]\([^)]+\)\*?\*?|\*\*[^*]+\*\*|\s+)/).filter(Boolean);
  }, [text, streaming]);
  const wordCount = useMemo(() => (text.match(/\S+/g) || []).length, [text]);
  const intervalMs = Math.max(8, Math.min(115, 1800 / Math.max(wordCount, 1)));
  return (
    <p className={`whitespace-pre-wrap leading-relaxed ${className}`}>
      {tokens.map((token, i) => {
        if (/^\s+$/.test(token)) return token;
        const link = token.match(/^\*?\*?\[([^\]]+)\]\(([^)]+)\)\*?\*?$/);
        if (link) {
          const delay = `${streaming ? 0 : Math.floor(i * intervalMs)}ms`;
          return link[2] === "/cart" && onCartClick
            ? <button key={i} type="button" onClick={onCartClick} className="word-in inline border-0 bg-transparent p-0 align-baseline font-semibold text-orange-600 underline" style={{ animationDelay: delay }}>{link[1]}</button>
            : <a key={i} href={link[2]} target={link[2].startsWith("http") ? "_blank" : undefined} rel={link[2].startsWith("http") ? "noreferrer" : undefined} className="word-in font-semibold text-orange-600 underline" style={{ animationDelay: delay }}>{link[1]}</a>;
        }
        const bold = token.startsWith("**") && token.endsWith("**");
        const content = bold ? token.slice(2, -2) : token;
        const wordTokens = bold ? content.split(/(\s+)/).filter(Boolean) : [content];
        const words = wordTokens.map((word, wordIndex) => /^\s+$/.test(word) ? word : (
          <span key={`${i}-${wordIndex}`} className="word-in" style={{ animationDelay: `${streaming ? 0 : Math.floor(i * intervalMs)}ms` }}>{word}</span>
        ));
        return bold ? <strong key={i}>{words}</strong> : words;
      })}
    </p>
  );
}
