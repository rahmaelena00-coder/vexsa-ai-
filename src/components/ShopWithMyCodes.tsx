import React, { useState } from "react";
import { Check, Copy, ExternalLink, Tag } from "lucide-react";

interface ShopCodeItem {
  id: string;
  name: string;
  code?: string;
  href: string;
}

const SHOP_ITEMS: ShopCodeItem[] = [
  {
    id: "amazon",
    name: "Amazon",
    code: "elenarose0e-21",
    href: "https://www.amazon.com/?tag=elenarose0e-21",
  },
  {
    id: "temu",
    name: "Temu",
    code: "rfb666817",
    href: "https://www.temu.com",
  },
  {
    id: "noon",
    name: "Noon",
    code: "ELENA18",
    href: "https://www.noon.com",
  },
  {
    id: "namshi",
    name: "Namshi",
    code: "rose19",
    href: "https://www.namshi.com",
  },
  {
    id: "aliexpress",
    name: "AliExpress",
    href: "https://rzekl.com/g/1e8d11449424f4b3f18616525dc3e8/",
  },
];

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fall back to execCommand below
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export const ShopWithMyCodes: React.FC = () => {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (item: ShopCodeItem) => {
    const valueToCopy = item.code ?? item.href;
    const ok = await copyToClipboard(valueToCopy);
    if (ok) {
      setCopiedId(item.id);
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === item.id ? null : prev));
      }, 2000);
    }
  };

  return (
    <section
      dir="ltr"
      aria-label="Shop With My Codes"
      className="mx-auto w-full max-w-3xl pt-2 pb-1"
    >
      <div className="flex items-center justify-between gap-2 px-1 mb-2.5">
        <h2 className="font-display text-sm sm:text-base font-extrabold text-[#000000] dark:text-[#FFFFFF] inline-flex items-center gap-1.5 tracking-tight">
          <Tag className="w-4 h-4 shrink-0" />
          <span>Shop With My Codes</span>
        </h2>
        <span className="w-muted text-[11px] font-medium">
          Tap Copy &amp; Shop
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
        {SHOP_ITEMS.map((item) => {
          const isCopied = copiedId === item.id;
          return (
            <div
              key={item.id}
              className="w-card rounded-2xl border p-3 flex flex-col justify-between gap-2.5 shadow-xs transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-display text-sm font-extrabold text-[#000000] dark:text-[#FFFFFF]">
                    {item.name}
                  </span>
                </div>

                <div className="w-surface rounded-xl border border-[#E5E5E5] dark:border-[#2A2A2A] px-2.5 py-1.5 flex items-center justify-between gap-2">
                  {item.code ? (
                    <code className="font-mono text-xs font-bold text-[#000000] dark:text-[#FFFFFF] truncate select-all">
                      {item.code}
                    </code>
                  ) : (
                    <span className="w-muted text-[11px] font-semibold truncate">
                      Offer via link
                    </span>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleCopy(item)}
                    aria-label={
                      item.code
                        ? `Copy ${item.name} code ${item.code}`
                        : `Copy ${item.name} link`
                    }
                    className="w-btn-secondary shrink-0 inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-bold cursor-pointer transition-colors"
                  >
                    {isCopied ? (
                      <>
                        <Check className="w-3 h-3 shrink-0" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3 h-3 shrink-0" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <a
                href={item.href}
                target="_blank"
                rel="noopener noreferrer"
                className="w-btn-primary w-full min-h-[36px] rounded-xl px-3 py-1.5 inline-flex items-center justify-center gap-1.5 text-xs font-bold no-underline transition-colors"
              >
                <span>Shop {item.name}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            </div>
          );
        })}
      </div>
    </section>
  );
};
