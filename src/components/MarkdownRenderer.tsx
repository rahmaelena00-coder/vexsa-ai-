import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

interface MarkdownRendererProps {
  content: string;
  copyLabel?: string;
  copiedLabel?: string;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  // Split by inline code `...` and bold **...**
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g);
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

        const lines = segment.split("\n");
        const elements: React.ReactNode[] = [];
        let listItems: { ordered: boolean; items: string[] } | null = null;

        const flushList = (keyPrefix: string) => {
          if (!listItems) return;
          if (listItems.ordered) {
            elements.push(
              <ol key={`${keyPrefix}-ol`} className="list-decimal list-inside space-y-1.5 ps-1 text-[#000000] dark:text-[#FFFFFF]">
                {listItems.items.map((item, i) => (
                  <li key={i} dir="auto" className="leading-[1.7]">
                    {renderInlineFormatting(item)}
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
                    <span>{renderInlineFormatting(item)}</span>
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
                {renderInlineFormatting(line.slice(4))}
              </h4>
            );
            return;
          }

          if (line.startsWith("## ") || line.startsWith("# ")) {
            flushList(key);
            const headingText = line.replace(/^#{1,2}\s+/, "");
            elements.push(
              <h3 key={key} dir="auto" className="font-display text-[17px] font-bold text-[#000000] dark:text-[#FFFFFF] pt-1.5">
                {renderInlineFormatting(headingText)}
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
          elements.push(
            <p key={key} dir="auto" className="leading-[1.75]">
              {renderInlineFormatting(line)}
            </p>
          );
        });

        flushList(`${segIdx}-end`);
        return <React.Fragment key={segIdx}>{elements}</React.Fragment>;
      })}
    </div>
  );
});
