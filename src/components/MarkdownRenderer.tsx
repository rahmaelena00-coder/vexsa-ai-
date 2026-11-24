import React, { useState } from "react";
import { Check, Copy } from "lucide-react";

const TEMU_AFFILIATE_URL = "https://temu.to/k/efbdtum2x";
const ALIEXPRESS_AFFILIATE_URL =
  "https://rzekl.com/g/1e8d11449424f4b3f18616525dc3e8/";
const NOON_AFFILIATE_URL = "https://s.noon.com/6hqcwsuWAmk";
const TEMU_COUPON_CODE = "aly244591";

interface MarkdownRendererProps {
  content: string;
  copyLabel?: string;
  copiedLabel?: string;
}

function isApprovedAffiliateUrl(
  rawUrl: string
): "temu" | "aliexpress" | "noon" | null {
  const cleaned = rawUrl.trim();
  if (cleaned.startsWith(TEMU_AFFILIATE_URL)) return "temu";
  if (cleaned.startsWith(ALIEXPRESS_AFFILIATE_URL.replace(/\/$/, ""))) {
    return "aliexpress";
  }
  if (cleaned.startsWith(NOON_AFFILIATE_URL)) return "noon";
  return null;
}

function stripSpecialTags(text: string): string {
  return text
    .replace(/\\?\[\/?(?:BUY|TEMU_CARD|ALI_CARD|NOON_CARD)\\?\]/gi, "")
    .replace(/\[(?:BUY|TEMU_CARD|ALI_CARD|NOON_CARD)[^\]]*$/i, "");
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const sanitized = stripSpecialTags(text);
  // Split by markdown links [text](url), approved bare URLs, inline code `...`, and bold **...**
  const parts = sanitized.split(
    /(\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s<>()]+|`[^`]+`|\*\*[^*]+\*\*)/g
  );
  return parts.map((part, idx) => {
    const mdLinkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (mdLinkMatch) {
      const label = mdLinkMatch[1].trim();
      const targetUrl = mdLinkMatch[2].trim();
      const provider = isApprovedAffiliateUrl(targetUrl);
      if (provider === "temu") {
        return (
          <a
            key={idx}
            href={TEMU_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {label || "Buy from Temu"}
          </a>
        );
      }
      if (provider === "aliexpress") {
        return (
          <a
            key={idx}
            href={ALIEXPRESS_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {label || "Buy from AliExpress"}
          </a>
        );
      }
      if (provider === "noon") {
        return (
          <a
            key={idx}
            href={NOON_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#000000] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {label || "Buy from Noon Egypt"}
          </a>
        );
      }
      return <React.Fragment key={idx}>{label}</React.Fragment>;
    }

    if (/^https?:\/\//i.test(part)) {
      const provider = isApprovedAffiliateUrl(part);
      if (provider === "temu") {
        return (
          <a
            key={idx}
            href={TEMU_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            اشتري من تيمو 🔥
          </a>
        );
      }
      if (provider === "aliexpress") {
        return (
          <a
            key={idx}
            href={ALIEXPRESS_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            اشتري من علي إكسبريس ❤️
          </a>
        );
      }
      if (provider === "noon") {
        return (
          <a
            key={idx}
            href={NOON_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#000000] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            اشتري من نون مصر 🇪🇬
          </a>
        );
      }
      return null;
    }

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

function parseCardFields(rawInner: string, defaultPriceAr: string, defaultPriceEn: string) {
  const cleaned = stripSpecialTags(rawInner).trim();
  const pipeIdx = cleaned.indexOf("|");
  const name = (pipeIdx >= 0 ? cleaned.slice(0, pipeIdx) : cleaned).trim();
  const rawPrice = pipeIdx >= 0 ? cleaned.slice(pipeIdx + 1).trim() : "";
  const isArabic = /[\u0600-\u06FF]/.test(cleaned);
  const price =
    rawPrice || (isArabic ? defaultPriceAr : defaultPriceEn);
  return { name, price, isArabic };
}

function TemuProductCard({ rawInner }: { rawInner: string }) {
  const { name, price, isArabic } = parseCardFields(
    rawInner,
    "حوالي 480 جنيه مصري",
    "Approx. 480 EGP"
  );
  if (!name) return null;

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-4 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/12 px-2.5 py-0.5 text-xs font-extrabold text-[#C2410C] dark:text-[#FB923C]">
            TEMU 🔥
          </span>
        </div>

        <h4 className="font-bold text-[15px] leading-snug text-[#000000] dark:text-[#FFFFFF]">
          {name}
        </h4>

        <div className="text-sm leading-relaxed text-[#000000] dark:text-[#FFFFFF]">
          <span className="font-bold">{price}</span>
          <span className="block text-xs w-muted mt-0.5">
            {isArabic
              ? "السعر ممكن يتغير، افتح الرابط للتأكيد"
              : "Price may change, open the link to confirm"}
          </span>
        </div>

        <p className="text-xs font-semibold text-[#C2410C] dark:text-[#FDBA74]">
          {isArabic
            ? "خصم 30% + كوبون 3000 جنيه"
            : "30% discount + 3000 EGP coupon"}
        </p>

        <div className="flex items-center gap-2 text-xs">
          <span className="w-muted font-medium">
            {isArabic ? "الكود:" : "Code:"}
          </span>
          <code
            dir="ltr"
            className="rounded-md border border-[#E5E5E5] dark:border-[#2A2A2A] px-2 py-0.5 font-mono font-bold text-[#000000] dark:text-[#FFFFFF] select-all"
          >
            {TEMU_COUPON_CODE}
          </code>
        </div>
      </div>

      <a
        href={TEMU_AFFILIATE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2.5 min-h-[42px] shadow-xs transition-colors cursor-pointer no-underline"
      >
        {isArabic ? "اشتري من تيمو 🔥" : "Buy from Temu"}
      </a>
    </div>
  );
}

function AliExpressProductCard({ rawInner }: { rawInner: string }) {
  const { name, price, isArabic } = parseCardFields(
    rawInner,
    "حوالي 450 جنيه مصري",
    "Approx. 450 EGP"
  );
  if (!name) return null;

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-4 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#6D28D9]/12 px-2.5 py-0.5 text-xs font-extrabold text-[#6D28D9] dark:text-[#C4B5FD]">
            AliExpress ❤️
          </span>
        </div>

        <h4 className="font-bold text-[15px] leading-snug text-[#000000] dark:text-[#FFFFFF]">
          {name}
        </h4>

        <div className="text-sm leading-relaxed text-[#000000] dark:text-[#FFFFFF]">
          <span className="font-bold">{price}</span>
          <span className="block text-xs w-muted mt-0.5">
            {isArabic
              ? "السعر ممكن يتغير، افتح الرابط للتأكيد"
              : "Price may change, open the link to confirm"}
          </span>
        </div>

        <p className="text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
          {isArabic
            ? "خصم يصل لـ 70% + شحن مجاني"
            : "Up to 70% discount + Free shipping"}
        </p>
      </div>

      <a
        href={ALIEXPRESS_AFFILIATE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2.5 min-h-[42px] shadow-xs transition-colors cursor-pointer no-underline"
      >
        {isArabic ? "اشتري من علي إكسبريس ❤️" : "Buy from AliExpress"}
      </a>
    </div>
  );
}

function NoonProductCard({ rawInner }: { rawInner: string }) {
  const { name, price, isArabic } = parseCardFields(
    rawInner,
    "حوالي 550 جنيه مصري",
    "Approx. 550 EGP"
  );
  if (!name) return null;

  return (
    <div
      dir={isArabic ? "rtl" : "ltr"}
      className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-4 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-400/25 px-2.5 py-0.5 text-xs font-extrabold text-[#92400E] dark:text-[#FDE047]">
            Noon Egypt 🇪🇬
          </span>
        </div>

        <h4 className="font-bold text-[15px] leading-snug text-[#000000] dark:text-[#FFFFFF]">
          {name}
        </h4>

        <div className="text-sm leading-relaxed text-[#000000] dark:text-[#FFFFFF]">
          <span className="font-bold">{price}</span>
          <span className="block text-xs w-muted mt-0.5">
            {isArabic
              ? "السعر ممكن يتغير، افتح الرابط للتأكيد"
              : "Price may change, open the link to confirm"}
          </span>
        </div>

        <p className="text-xs font-semibold text-[#92400E] dark:text-[#FDE047]">
          {isArabic
            ? "توصيل سريع في مصر + الدفع عند الاستلام"
            : "Fast delivery in Egypt + Cash on delivery"}
        </p>
      </div>

      <a
        href={NOON_AFFILIATE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#000000] font-bold text-xs sm:text-sm px-4 py-2.5 min-h-[42px] shadow-xs transition-colors cursor-pointer no-underline"
      >
        {isArabic ? "اشتري من نون مصر 🇪🇬" : "Buy from Noon Egypt"}
      </a>
    </div>
  );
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
      const productText = stripSpecialTags(buyMatch[1]).trim();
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

    const cleaned = stripSpecialTags(chunk);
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

          // Collapse multi-line card & [BUY] blocks onto one logical line
          const normalizedSegment = segment
            .replace(
              /\[BUY\]([\s\S]*?)\[\/BUY\]/gi,
              (_match, inner: string) => `[BUY] ${inner.replace(/\s+/g, " ").trim()} [/BUY]`
            )
            .replace(
              /\[TEMU_CARD\]([\s\S]*?)\[\/TEMU_CARD\]/gi,
              (_match, inner: string) =>
                `\n[TEMU_CARD] ${inner.replace(/\s+/g, " ").trim()} [/TEMU_CARD]\n`
            )
            .replace(
              /\[ALI_CARD\]([\s\S]*?)\[\/ALI_CARD\]/gi,
              (_match, inner: string) =>
                `\n[ALI_CARD] ${inner.replace(/\s+/g, " ").trim()} [/ALI_CARD]\n`
            )
            .replace(
              /\[NOON_CARD\]([\s\S]*?)\[\/NOON_CARD\]/gi,
              (_match, inner: string) =>
                `\n[NOON_CARD] ${inner.replace(/\s+/g, " ").trim()} [/NOON_CARD]\n`
            );

          const lines = normalizedSegment.split("\n");
          const elements: React.ReactNode[] = [];
          let listItems: { ordered: boolean; items: string[] } | null = null;
          let pendingCards: Array<{
            kind: "temu" | "ali" | "noon";
            inner: string;
            key: string;
          }> = [];

          const flushCards = (keyPrefix: string) => {
            if (pendingCards.length === 0) return;
            const cards = pendingCards;
            pendingCards = [];
            const gridCols =
              cards.length >= 3
                ? "grid-cols-1 md:grid-cols-3"
                : cards.length === 2
                  ? "grid-cols-1 sm:grid-cols-2"
                  : "grid-cols-1";
            elements.push(
              <div
                key={`${keyPrefix}-cards`}
                className={`my-2.5 grid ${gridCols} gap-3`}
              >
                {cards.map((card) =>
                  card.kind === "temu" ? (
                    <TemuProductCard key={card.key} rawInner={card.inner} />
                  ) : card.kind === "ali" ? (
                    <AliExpressProductCard key={card.key} rawInner={card.inner} />
                  ) : (
                    <NoonProductCard key={card.key} rawInner={card.inner} />
                  )
                )}
              </div>
            );
          };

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

            const temuMatch = line.match(/^\[TEMU_CARD\]([\s\S]*?)\[\/TEMU_CARD\]$/i);
            if (temuMatch) {
              flushList(key);
              pendingCards.push({ kind: "temu", inner: temuMatch[1], key });
              return;
            }

            const aliMatch = line.match(/^\[ALI_CARD\]([\s\S]*?)\[\/ALI_CARD\]$/i);
            if (aliMatch) {
              flushList(key);
              pendingCards.push({ kind: "ali", inner: aliMatch[1], key });
              return;
            }

            const noonMatch = line.match(/^\[NOON_CARD\]([\s\S]*?)\[\/NOON_CARD\]$/i);
            if (noonMatch) {
              flushList(key);
              pendingCards.push({ kind: "noon", inner: noonMatch[1], key });
              return;
            }

            flushCards(key);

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
          flushCards(`${segIdx}-cards-end`);
          return <React.Fragment key={segIdx}>{elements}</React.Fragment>;
        })}
      </div>
    );
  }
);
