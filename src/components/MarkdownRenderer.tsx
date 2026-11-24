import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

const ALIEXPRESS_AFFILIATE_URL =
  "https://rzekl.com/g/1e8d11449424f4b3f18616525dc3e8/";

interface MarkdownRendererProps {
  content: string;
  copyLabel?: string;
  copiedLabel?: string;
}

function stripBuyTags(text: string): string {
  return text.replace(/\\?\[\/?BUY\\?\]/gi, "");
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const sanitized = stripBuyTags(text);
  // Split by inline code `...` and bold **...**
  const parts = sanitized.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          dir="ltr"
          className="w-surface inline-block rounded-md border border-[#E5E5E5] dark:border-[#2A2A2A] px-1.5 py-0.5 text-[13px] text-[#000000] dark:text-[#FFFFFF] font-mono mx-0.5"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[#000000] dark:text-[#FFFFFF]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function renderTextWithBuyButtons(text: string): React.ReactNode {
  const buyBlockRegex = /(\[BUY\][\s\S]*?\[\/BUY\])/gi;
  if (!/\[BUY\]/i.test(text) && !/\[\/BUY\]/i.test(text)) {
    return renderInlineFormatting(text);
  }

  const chunks = text.split(buyBlockRegex);
  return chunks.map((chunk, idx) => {
    const buyMatch = chunk.match(/^\[BUY\]([\s\S]*?)\[\/BUY\]$/i);
    if (buyMatch) {
      const productText = stripBuyTags(buyMatch[1]).trim();
      if (!productText) return null;
      return (
        <div key={`buy-${idx}`} className="my-2 flex flex-col items-start gap-2">
          <div dir="auto" className="leading-[1.75] text-[#000000] dark:text-[#FFFFFF]">
            {renderInlineFormatting(productText)}
          </div>
          <a
            href={ALIEXPRESS_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            اشتري من علي إكسبريس 🔥
          </a>
        </div>
      );
    }

    const cleaned = stripBuyTags(chunk);
    if (!cleaned.trim()) return null;
    return <React.Fragment key={`txt-${idx}`}>{renderInlineFormatting(cleaned)}</React.Fragment>;
  });
}

function CodeBlock({
  code,
  language,
  copyLabel = "Copy",
  copiedLabel = "Copied",
}: {
  code: string;
  language?: string;
  copyLabel?: string;
  copiedLabel?: string;
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div dir="ltr" className="w-surface my-3 overflow-hidden rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A]">
      <div className="w-card w-divider flex items-center justify-between border-b px-3 py-1.5 text-xs">
        <span className="font-mono font-semibold text-[#000000] dark:text-[#FFFFFF]">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="w-btn-primary inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <pre className="w-surface overflow-x-auto p-3.5 text-[13px] leading-relaxed text-[#000000] dark:text-[#FFFFFF] font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = React.memo(
  ({ content, copyLabel, copiedLabel }) => {
    // Split content into code blocks and regular text blocks
    const segments = content.split(/(```[\s\S]*?```)/g);

    return (
      <div className="space-y-2.5 text-[15px] leading-[1.75] text-[#000000] dark:text-[#FFFFFF] break-words">
        {segments.map((segment, segIdx) => {
          if (segment.startsWith("```") && segment.endsWith("```")) {
            const inner = segment.slice(3, -3);
            const firstNewline = inner.indexOf("\n");
            const language = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : "";
            const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
            return (
              <CodeBlock
                key={segIdx}
                code={code.trimEnd()}
                language={language}
                copyLabel={copyLabel}
                copiedLabel={copiedLabel}
              />
            );
          }

          // Collapse multi-line [BUY]...[/BUY] blocks onto one logical line so list/paragraph parsing stays intact
          const normalizedSegment = segment.replace(
            /\[BUY\]([\s\S]*?)\[\/BUY\]/gi,
            (_match, inner: string) => `[BUY] ${inner.replace(/\s+/g, " ").trim()} [/BUY]`
          );

          const lines = normalizedSegment.split("\n");
          const elements: React.ReactNode[] = [];
          let listItems: { ordered: boolean; items: string[] } | null = null;

          const flushList = (keyPrefix: string) => {
            if (!listItems) return;
            if (listItems.ordered) {
              elements.push(
                <ol key={`${keyPrefix}-ol`} className="list-decimal list-inside space-y-1.5 ps-1 text-[#000000] dark:text-[#FFFFFF]">
                  {listItems.items.map((item, i) => (
                    <li key={i} dir="auto" className="leading-[1.7]">
                      {renderTextWithBuyButtons(item)}
                    </li>
                  ))}
                </ol>
              );
            } else {
              elements.push(
                <ul key={`${keyPrefix}-ul`} className="space-y-1.5 ps-1 text-[#000000] dark:text-[#FFFFFF]">
                  {listItems.items.map((item, i) => (
                    <li key={i} dir="auto" className="flex items-start gap-2 leading-[1.7]">
                      <span className="mt-2.5 h-1.5 w-1.5 rounded-full bg-[#000000] dark:bg-[#FFFFFF] shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1">{renderTextWithBuyButtons(item)}</span>
                    </li>
                  ))}
                </ul>
              );
            }
            listItems = null;
          };

          lines.forEach((rawLine, lineIdx) => {
            const line = rawLine.trim();
            const key = `${segIdx}-${lineIdx}`;

            if (!line) {
              flushList(key);
              return;
            }

            if (line.startsWith("### ")) {
              flushList(key);
              elements.push(
                <h4 key={key} dir="auto" className="font-display text-base font-bold text-[#000000] dark:text-[#FFFFFF] pt-1">
                  {renderTextWithBuyButtons(line.slice(4))}
                </h4>
              );
              return;
            }

            if (line.startsWith("## ") || line.startsWith("# ")) {
              flushList(key);
              const headingText = line.replace(/^#{1,2}\s+/, "");
              elements.push(
                <h3 key={key} dir="auto" className="font-display text-[17px] font-bold text-[#000000] dark:text-[#FFFFFF] pt-1.5">
                  {renderTextWithBuyButtons(headingText)}
                </h3>
              );
              return;
            }

            const unorderedMatch = line.match(/^[-*•]\s+(.*)$/);
            if (unorderedMatch) {
              if (listItems && listItems.ordered) flushList(key);
              if (!listItems) listItems = { ordered: false, items: [] };
              listItems.items.push(unorderedMatch[1]);
              return;
            }

            const orderedMatch = line.match(/^\d+[.)]\s+(.*)$/);
            if (orderedMatch) {
              if (listItems && !listItems.ordered) flushList(key);
              if (!listItems) listItems = { ordered: true, items: [] };
              listItems.items.push(orderedMatch[1]);
              return;
            }

            flushList(key);
            if (/\[BUY\]/i.test(line) || /\[\/BUY\]/i.test(line)) {
              elements.push(
                <div key={key} dir="auto" className="leading-[1.75]">
                  {renderTextWithBuyButtons(line)}
                </div>
              );
            } else {
              elements.push(
                <p key={key} dir="auto" className="leading-[1.75]">
                  {renderInlineFormatting(line)}
                </p>
              );
            }
          });

          flushList(`${segIdx}-end`);
          return <React.Fragment key={segIdx}>{elements}</React.Fragment>;
        })}
      </div>
    );
  }
);
