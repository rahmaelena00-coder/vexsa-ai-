import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Language, SocialPayload } from "../types";
import { UI_TRANSLATIONS } from "../i18n";
import { MarkdownRenderer } from "./MarkdownRenderer";

interface SocialCaptionsViewProps {
  data: SocialPayload;
  language: Language;
}

export const SocialCaptionsView: React.FC<SocialCaptionsViewProps> = React.memo(({ data, language }) => {
  const t = UI_TRANSLATIONS[language];
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const cleanBuyMarkup = (value: string) =>
    value.replace(/\\?\[\/?(?:BUY|TEMU_CARD|ALI_CARD|NOON_CARD)\\?\]/gi, "").replace(/\s{2,}/g, " ").trim();

  const formatHashtag = (tag: string) => {
    const clean = tag.trim().replace(/\s+/g, "_");
    return clean.startsWith("#") ? clean : `#${clean}`;
  };

  const handleCopyOne = async (index: number) => {
    const item = data.captions[index];
    if (!item) return;
    const tags = item.hashtags.map(formatHashtag).join(" ");
    const fullText = `${cleanBuyMarkup(item.text)}\n\n${tags}`.trim();
    try {
      await navigator.clipboard.writeText(fullText);
      setCopiedIndex(index);
      setTimeout(() => setCopiedIndex(null), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const handleCopyAll = async () => {
    const allText = data.captions
      .map((item, idx) => {
        const tags = item.hashtags.map(formatHashtag).join(" ");
        return `${idx + 1}. (${item.vibe})\n${cleanBuyMarkup(item.text)}\n${tags}`;
      })
      .join("\n\n---\n\n");
    try {
      await navigator.clipboard.writeText(allText);
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p dir="auto" className="text-[15px] leading-relaxed text-[#000000] dark:text-[#FFFFFF]">{cleanBuyMarkup(data.intro)}</p>
        {data.captions.length > 1 && (
          <button
            type="button"
            onClick={handleCopyAll}
            className="w-btn-primary inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer min-h-[44px] shrink-0"
          >
            {copiedAll ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copiedAll ? t.copiedAll5 : t.copyAll5}</span>
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 gap-3">
        {data.captions.map((caption, idx) => {
          const isCopied = copiedIndex === idx;
          return (
            <article
              key={idx}
              className="w-card rounded-2xl border p-4"
            >
              <div className="flex items-center justify-between gap-3 mb-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold">
                  <span className="font-mono tabular-nums text-[#000000] dark:text-[#FFFFFF]">
                    0{idx + 1}
                  </span>
                  <span className="w-muted" aria-hidden="true">
                    ·
                  </span>
                  <span className="w-muted">{caption.vibe}</span>
                </div>

                <button
                  type="button"
                  onClick={() => handleCopyOne(idx)}
                  aria-label={`${t.copy} ${idx + 1}`}
                  className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold cursor-pointer min-h-[44px] shrink-0 ${
                    isCopied ? "w-btn-primary" : "w-surface border border-[#E5E5E5] dark:border-[#2A2A2A] text-[#000000] dark:text-[#FFFFFF]"
                  }`}
                >
                  {isCopied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{isCopied ? t.copied : t.copy}</span>
                </button>
              </div>

              <MarkdownRenderer
                content={caption.text}
                language={language}
                copyLabel={t.copy}
                copiedLabel={t.copied}
              />

              {caption.hashtags && caption.hashtags.length > 0 && (
                <div className="w-divider mt-3 pt-2.5 border-t flex flex-wrap gap-x-2.5 gap-y-1 text-[13px] text-[#525252] dark:text-[#A3A3A3]">
                  {caption.hashtags.map((tag, tagIdx) => (
                    <span key={tagIdx} dir="auto" className="font-semibold">
                      {formatHashtag(tag)}
                    </span>
                  ))}
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
});
