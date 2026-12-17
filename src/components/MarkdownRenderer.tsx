import React, { useState } from "react";
import { Check, Copy } from "lucide-react";
import { Language } from "../types";

const TEMU_AFFILIATE_URL = "https://temu.to/k/efbdtum2x";
const TEMU_SEARCH_BASE_URL = "https://www.temu.com/search_result.html";
const AMAZON_EG_SEARCH_BASE_URL = "https://www.amazon.eg/s";
const AMAZON_AFFILIATE_TAG = "elenarose0e-21";
const ALIEXPRESS_AFFILIATE_URL =
  "https://rzekl.com/g/1e8d11449424f4b3f18616525dc3e8/";
const NOON_AFFILIATE_URL = "https://s.noon.com/6hqcwsuWAmk";
const TEMU_COUPON_CODE = "rfb666817";

interface CardLocaleStrings {
  priceMayChange: string;
  codeLabel: string;
  amazon: {
    button: (name: string) => string;
    bareBtn: string;
  };
  temu: {
    defaultPrice: string;
    titleSuffix: (name: string) => string;
    promo: string;
    button: (name: string) => string;
    bareBtn: string;
  };
  ali: {
    defaultPrice: string;
    titleSuffix: (name: string) => string;
    promo: string;
    button: (name: string) => string;
    bareBtn: string;
    buyLegacyBtn: string;
  };
  noon: {
    defaultPrice: string;
    titleSuffix: (name: string) => string;
    promo: string;
    button: (name: string) => string;
    bareBtn: string;
  };
}

const CARD_STRINGS: Record<Language, CardLocaleStrings> = {
  ar: {
    priceMayChange: "السعر ممكن يتغير، افتح الرابط للتأكيد",
    codeLabel: "الكود:",
    amazon: {
      button: (name) => `اشتري ${name} من أمازون 🛒`,
      bareBtn: "اشتري من أمازون مصر 🛒",
    },
    temu: {
      defaultPrice: "السعر متاح على تيمو",
      titleSuffix: (name) => `${name} — من تيمو`,
      promo: "خصم 30% + كوبون 3000 جنيه",
      button: (name) => `ابحث عن ${name} في تيمو 🔥`,
      bareBtn: "اشتري من تيمو 🔥",
    },
    ali: {
      defaultPrice: "السعر متاح على علي إكسبريس",
      titleSuffix: (name) => `${name} — من علي إكسبريس`,
      promo: "خصم يصل لـ 70% + شحن مجاني",
      button: (name) => `ابحث عن ${name} في علي إكسبريس ❤️`,
      bareBtn: "اشتري من علي إكسبريس ❤️",
      buyLegacyBtn: "اشتري من علي إكسبريس 🔥",
    },
    noon: {
      defaultPrice: "السعر متاح على نون مصر",
      titleSuffix: (name) => `${name} — من نون مصر`,
      promo: "توصيل سريع في مصر + الدفع عند الاستلام",
      button: (name) => `ابحث عن ${name} في نون مصر 🇪🇬`,
      bareBtn: "اشتري من نون مصر 🇪🇬",
    },
  },
  en: {
    priceMayChange: "Price may change, open the link to confirm",
    codeLabel: "Code:",
    amazon: {
      button: (name) => `Buy ${name} on Amazon 🛒`,
      bareBtn: "Buy on Amazon Egypt 🛒",
    },
    temu: {
      defaultPrice: "Check live price on Temu",
      titleSuffix: (name) => `${name} — on Temu`,
      promo: "30% discount + 3000 EGP coupon",
      button: (name) => `Search ${name} on Temu 🔥`,
      bareBtn: "Buy from Temu 🔥",
    },
    ali: {
      defaultPrice: "Check live price on AliExpress",
      titleSuffix: (name) => `${name} — on AliExpress`,
      promo: "Up to 70% discount + Free shipping",
      button: (name) => `Search ${name} on AliExpress ❤️`,
      bareBtn: "Buy from AliExpress ❤️",
      buyLegacyBtn: "Buy from AliExpress 🔥",
    },
    noon: {
      defaultPrice: "Check live price on Noon Egypt",
      titleSuffix: (name) => `${name} — on Noon Egypt`,
      promo: "Fast delivery in Egypt + Cash on delivery",
      button: (name) => `Search ${name} on Noon Egypt 🇪🇬`,
      bareBtn: "Buy from Noon Egypt 🇪🇬",
    },
  },
  fr: {
    priceMayChange: "Le prix peut changer, ouvrez le lien pour confirmer",
    codeLabel: "Code :",
    amazon: {
      button: (name) => `Acheter ${name} sur Amazon 🛒`,
      bareBtn: "Acheter sur Amazon Egypt 🛒",
    },
    temu: {
      defaultPrice: "Voir le prix en direct sur Temu",
      titleSuffix: (name) => `${name} — sur Temu`,
      promo: "30% de réduction + coupon 3000 EGP",
      button: (name) => `Rechercher ${name} sur Temu 🔥`,
      bareBtn: "Acheter sur Temu 🔥",
    },
    ali: {
      defaultPrice: "Voir le prix en direct sur AliExpress",
      titleSuffix: (name) => `${name} — sur AliExpress`,
      promo: "Jusqu'à -70% + Livraison gratuite",
      button: (name) => `Rechercher ${name} sur AliExpress ❤️`,
      bareBtn: "Acheter sur AliExpress ❤️",
      buyLegacyBtn: "Acheter sur AliExpress 🔥",
    },
    noon: {
      defaultPrice: "Voir le prix en direct sur Noon Egypt",
      titleSuffix: (name) => `${name} — sur Noon Egypt`,
      promo: "Livraison rapide + Paiement à la livraison",
      button: (name) => `Rechercher ${name} sur Noon Egypt 🇪🇬`,
      bareBtn: "Acheter sur Noon Egypt 🇪🇬",
    },
  },
  es: {
    priceMayChange: "El precio puede variar, abre el enlace para confirmar",
    codeLabel: "Código:",
    amazon: {
      button: (name) => `Comprar ${name} en Amazon 🛒`,
      bareBtn: "Comprar en Amazon Egypt 🛒",
    },
    temu: {
      defaultPrice: "Ver precio actual en Temu",
      titleSuffix: (name) => `${name} — en Temu`,
      promo: "30% de descuento + cupón de 3000 EGP",
      button: (name) => `Buscar ${name} en Temu 🔥`,
      bareBtn: "Comprar en Temu 🔥",
    },
    ali: {
      defaultPrice: "Ver precio actual en AliExpress",
      titleSuffix: (name) => `${name} — en AliExpress`,
      promo: "Hasta 70% de descuento + Envío gratis",
      button: (name) => `Buscar ${name} en AliExpress ❤️`,
      bareBtn: "Comprar en AliExpress ❤️",
      buyLegacyBtn: "Comprar en AliExpress 🔥",
    },
    noon: {
      defaultPrice: "Ver precio actual en Noon Egypt",
      titleSuffix: (name) => `${name} — en Noon Egypt`,
      promo: "Entrega rápida + Pago contra reembolso",
      button: (name) => `Buscar ${name} en Noon Egypt 🇪🇬`,
      bareBtn: "Comprar en Noon Egypt 🇪🇬",
    },
  },
  de: {
    priceMayChange: "Preis kann sich ändern, Link zum Bestätigen öffnen",
    codeLabel: "Code:",
    amazon: {
      button: (name) => `${name} auf Amazon kaufen 🛒`,
      bareBtn: "Auf Amazon Egypt kaufen 🛒",
    },
    temu: {
      defaultPrice: "Aktuellen Preis auf Temu ansehen",
      titleSuffix: (name) => `${name} — auf Temu`,
      promo: "30% Rabatt + 3000 EGP Gutschein",
      button: (name) => `${name} auf Temu suchen 🔥`,
      bareBtn: "Auf Temu kaufen 🔥",
    },
    ali: {
      defaultPrice: "Aktuellen Preis auf AliExpress ansehen",
      titleSuffix: (name) => `${name} — auf AliExpress`,
      promo: "Bis zu 70% Rabatt + Gratisversand",
      button: (name) => `${name} auf AliExpress suchen ❤️`,
      bareBtn: "Auf AliExpress kaufen ❤️",
      buyLegacyBtn: "Auf AliExpress kaufen 🔥",
    },
    noon: {
      defaultPrice: "Aktuellen Preis auf Noon Egypt ansehen",
      titleSuffix: (name) => `${name} — auf Noon Egypt`,
      promo: "Schnelle Lieferung + Nachnahme",
      button: (name) => `${name} auf Noon Egypt suchen 🇪🇬`,
      bareBtn: "Auf Noon Egypt kaufen 🇪🇬",
    },
  },
  pt: {
    priceMayChange: "O preço pode mudar, abra o link para confirmar",
    codeLabel: "Código:",
    amazon: {
      button: (name) => `Comprar ${name} na Amazon 🛒`,
      bareBtn: "Comprar na Amazon Egypt 🛒",
    },
    temu: {
      defaultPrice: "Ver preço atual na Temu",
      titleSuffix: (name) => `${name} — na Temu`,
      promo: "30% de desconto + cupom de 3000 EGP",
      button: (name) => `Buscar ${name} na Temu 🔥`,
      bareBtn: "Comprar na Temu 🔥",
    },
    ali: {
      defaultPrice: "Ver preço atual no AliExpress",
      titleSuffix: (name) => `${name} — no AliExpress`,
      promo: "Até 70% de desconto + Frete grátis",
      button: (name) => `Buscar ${name} no AliExpress ❤️`,
      bareBtn: "Comprar no AliExpress ❤️",
      buyLegacyBtn: "Comprar no AliExpress 🔥",
    },
    noon: {
      defaultPrice: "Ver preço atual na Noon Egypt",
      titleSuffix: (name) => `${name} — na Noon Egypt`,
      promo: "Entrega rápida + Pagamento na entrega",
      button: (name) => `Buscar ${name} na Noon Egypt 🇪🇬`,
      bareBtn: "Comprar na Noon Egypt 🇪🇬",
    },
  },
  it: {
    priceMayChange: "Il prezzo può variare, apri il link per confermare",
    codeLabel: "Codice:",
    amazon: {
      button: (name) => `Acquista ${name} su Amazon 🛒`,
      bareBtn: "Acquista su Amazon Egypt 🛒",
    },
    temu: {
      defaultPrice: "Vedi prezzo attuale su Temu",
      titleSuffix: (name) => `${name} — su Temu`,
      promo: "30% di sconto + coupon 3000 EGP",
      button: (name) => `Cerca ${name} su Temu 🔥`,
      bareBtn: "Acquista su Temu 🔥",
    },
    ali: {
      defaultPrice: "Vedi prezzo attuale su AliExpress",
      titleSuffix: (name) => `${name} — su AliExpress`,
      promo: "Fino al 70% di sconto + Spedizione gratuita",
      button: (name) => `Cerca ${name} su AliExpress ❤️`,
      bareBtn: "Acquista su AliExpress ❤️",
      buyLegacyBtn: "Acquista su AliExpress 🔥",
    },
    noon: {
      defaultPrice: "Vedi prezzo attuale su Noon Egypt",
      titleSuffix: (name) => `${name} — su Noon Egypt`,
      promo: "Consegna rapida + Pagamento alla consegna",
      button: (name) => `Cerca ${name} su Noon Egypt 🇪🇬`,
      bareBtn: "Acquista su Noon Egypt 🇪🇬",
    },
  },
  tr: {
    priceMayChange: "Fiyat değişebilir, onaylamak için bağlantıyı aç",
    codeLabel: "Kod:",
    amazon: {
      button: (name) => `Amazon'da ${name} satın al 🛒`,
      bareBtn: "Amazon Mısır'dan Satın Al 🛒",
    },
    temu: {
      defaultPrice: "Temu'daki güncel fiyatı gör",
      titleSuffix: (name) => `${name} — Temu'da`,
      promo: "%30 indirim + 3000 EGP kupon",
      button: (name) => `Temu'da ${name} ara 🔥`,
      bareBtn: "Temu'dan Satın Al 🔥",
    },
    ali: {
      defaultPrice: "AliExpress'teki güncel fiyatı gör",
      titleSuffix: (name) => `${name} — AliExpress'te`,
      promo: "%70'e varan indirim + Ücretsiz kargo",
      button: (name) => `AliExpress'te ${name} ara ❤️`,
      bareBtn: "AliExpress'ten Satın Al ❤️",
      buyLegacyBtn: "AliExpress'ten Satın Al 🔥",
    },
    noon: {
      defaultPrice: "Noon Egypt'teki güncel fiyatı gör",
      titleSuffix: (name) => `${name} — Noon Egypt'te`,
      promo: "Hızlı teslimat + Kapıda ödeme",
      button: (name) => `Noon Egypt'te ${name} ara 🇪🇬`,
      bareBtn: "Noon Egypt'ten Satın Al 🇪🇬",
    },
  },
};

function resolveCardLang(
  text: string,
  uiLang: Language,
  messageHasArabic: boolean,
  fullMessage?: string
): Language {
  if (/[\u0600-\u06FF]/.test(text) || messageHasArabic) {
    return "ar";
  }
  const sample = `${fullMessage ?? ""} ${text}`.trim();
  if (
    /[ğışçöüĞİŞÖÜ]/.test(sample) ||
    /\b(merhaba|selam|tıkla|şimdi|satın|indirim|kullan|ürün|istiyorum)\b/i.test(sample)
  ) {
    return "tr";
  }
  if (/\b(buy|tap|discount|would you like|use this code)\b/i.test(sample)) {
    return "en";
  }
  return uiLang === "ar" ? "en" : uiLang;
}

interface MarkdownRendererProps {
  content: string;
  language?: Language;
  copyLabel?: string;
  copiedLabel?: string;
}

function sanitizeAffiliateUrl(rawUrl: string): string {
  const trimmed = rawUrl.trim().replace(/[),.!؟،;:'"]+$/, "");
  return trimmed.replace(/ /g, "+");
}

function resolveApprovedAffiliateUrl(
  rawUrl: string
): { provider: "temu" | "amazon" | "aliexpress" | "noon"; url: string; productName: string } | null {
  const cleaned = sanitizeAffiliateUrl(rawUrl);
  try {
    const parsed = new URL(cleaned);
    const host = parsed.hostname.toLowerCase();
    if (host === "www.amazon.eg" || host === "amazon.eg") {
      if (!parsed.searchParams.get("tag")) {
        parsed.searchParams.set("tag", AMAZON_AFFILIATE_TAG);
      }
      const query = parsed.searchParams.get("k")?.trim() || "";
      return { provider: "amazon", url: parsed.toString(), productName: query };
    }
    if (host === "www.temu.com" || host === "temu.com" || cleaned.startsWith(TEMU_AFFILIATE_URL)) {
      const query = parsed.searchParams.get("search_key")?.trim() || "";
      return {
        provider: "temu",
        url: host.includes("temu.com") ? parsed.toString() : TEMU_AFFILIATE_URL,
        productName: query,
      };
    }
    if (cleaned.startsWith(ALIEXPRESS_AFFILIATE_URL.replace(/\/$/, ""))) {
      return { provider: "aliexpress", url: ALIEXPRESS_AFFILIATE_URL, productName: "" };
    }
    if (cleaned.startsWith(NOON_AFFILIATE_URL)) {
      return { provider: "noon", url: NOON_AFFILIATE_URL, productName: "" };
    }
  } catch {
    // Fallback string checks if URL contains unencoded characters
    if (/^https?:\/\/(?:www\.)?amazon\.eg\//i.test(cleaned)) {
      const urlWithTag = cleaned.includes("tag=")
        ? cleaned
        : `${cleaned}${cleaned.includes("?") ? "&" : "?"}tag=${AMAZON_AFFILIATE_TAG}`;
      return { provider: "amazon", url: urlWithTag, productName: "" };
    }
    if (cleaned.startsWith(TEMU_SEARCH_BASE_URL) || cleaned.startsWith(TEMU_AFFILIATE_URL)) {
      return { provider: "temu", url: cleaned, productName: "" };
    }
    if (cleaned.startsWith(AMAZON_EG_SEARCH_BASE_URL)) {
      return { provider: "amazon", url: cleaned, productName: "" };
    }
  }
  return null;
}

function normalizeAffiliateUrlsInText(text: string): string {
  return text
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, (_m, label: string, url: string) => {
      return `[${label}](${url.trim().replace(/\s+/g, "+")})`;
    })
    .replace(
      /https?:\/\/(?:www\.)?amazon\.eg\/s\?k=([^&\n]+)&tag=elenarose0e-21/gi,
      (_m, query: string) =>
        query.includes(" ")
          ? `${AMAZON_EG_SEARCH_BASE_URL}?k=${encodeURIComponent(query.trim()).replace(/%20/g, "+")}&tag=${AMAZON_AFFILIATE_TAG}`
          : `${AMAZON_EG_SEARCH_BASE_URL}?k=${query}&tag=${AMAZON_AFFILIATE_TAG}`
    )
    .replace(
      /^(https?:\/\/(?:www\.)?temu\.com\/search_result\.html\?search_key=)([^\n]+)$/gim,
      (_m, prefix: string, query: string) =>
        query.includes(" ")
          ? `${prefix}${encodeURIComponent(query.trim()).replace(/%20/g, "+")}`
          : `${prefix}${query}`
    );
}

function stripSpecialTags(text: string): string {
  return text
    .replace(/\\?\[\/?(?:BUY|TEMU_CARD|ALI_CARD|NOON_CARD)\\?\]/gi, "")
    .replace(/\[(?:BUY|TEMU_CARD|ALI_CARD|NOON_CARD)[^\]]*$/i, "");
}

function renderInlineFormatting(
  text: string,
  uiLang: Language,
  messageHasArabic: boolean,
  fullMessage?: string
): React.ReactNode[] {
  const sanitized = normalizeAffiliateUrlsInText(stripSpecialTags(text));
  const inlineLang = resolveCardLang(sanitized, uiLang, messageHasArabic, fullMessage);
  const strings = CARD_STRINGS[inlineLang];
  // Split by markdown images ![alt](url), markdown links [text](url), approved bare URLs, inline code `...`, and bold **...**
  const parts = sanitized.split(
    /(!\[[^\]]*\]\([^)]+\)|\[[^\]]+\]\([^)]+\)|https?:\/\/[^\s<>()]+|`[^`]+`|\*\*[^*]+\*\*)/g
  );
  return parts.map((part, idx) => {
    const mdImgMatch = part.match(/^!\[([^\]]*)\]\(([^)]+)\)$/);
    if (mdImgMatch) {
      const altText = mdImgMatch[1].trim() || "Image";
      const imgUrl = mdImgMatch[2].trim();
      if (/^(?:https?:\/\/|data:image\/|\/)/i.test(imgUrl)) {
        return (
          <img
            key={idx}
            src={imgUrl}
            alt={altText}
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="my-2 block max-w-full w-auto max-h-[360px] h-auto rounded-2xl object-contain border border-[var(--w-border)]"
          />
        );
      }
      return null;
    }

    const mdLinkMatch = part.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (mdLinkMatch) {
      const label = mdLinkMatch[1].trim();
      const targetUrl = mdLinkMatch[2].trim();
      const resolved = resolveApprovedAffiliateUrl(targetUrl);
      if (resolved?.provider === "amazon") {
        const amazonBtnLabel =
          label && !/^https?:\/\//i.test(label)
            ? label
            : resolved.productName
              ? strings.amazon.button(resolved.productName)
              : strings.amazon.bareBtn;
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#FF9900] hover:bg-[#E68A00] text-[#000000] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {amazonBtnLabel}
          </a>
        );
      }
      if (resolved?.provider === "temu") {
        const temuBtnLabel =
          label && !/^https?:\/\//i.test(label)
            ? label
            : resolved.productName
              ? strings.temu.button(resolved.productName)
              : strings.temu.bareBtn;
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {temuBtnLabel}
          </a>
        );
      }
      if (resolved?.provider === "aliexpress") {
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {label || strings.ali.bareBtn}
          </a>
        );
      }
      if (resolved?.provider === "noon") {
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#000000] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {label || strings.noon.bareBtn}
          </a>
        );
      }
      return <React.Fragment key={idx}>{label}</React.Fragment>;
    }

    if (/^https?:\/\//i.test(part)) {
      const cleanMediaUrl = part.trim().replace(/[),.!؟،;:'"]+$/, "");
      if (/\.(?:mp4|webm|mov)(?:[?#].*)?$/i.test(cleanMediaUrl)) {
        return (
          <video
            key={idx}
            src={cleanMediaUrl}
            controls
            playsInline
            preload="metadata"
            data-chat-media="true"
            className="my-2 block w-full max-w-full max-h-[360px] h-auto rounded-2xl bg-black"
          />
        );
      }
      if (/\.(?:png|jpe?g|webp|gif)(?:[?#].*)?$/i.test(cleanMediaUrl)) {
        return (
          <img
            key={idx}
            src={cleanMediaUrl}
            alt=""
            loading="lazy"
            decoding="async"
            referrerPolicy="no-referrer"
            className="my-2 block max-w-full w-auto max-h-[360px] h-auto rounded-2xl object-contain border border-[var(--w-border)]"
          />
        );
      }
      const resolved = resolveApprovedAffiliateUrl(part);
      if (resolved?.provider === "amazon") {
        const amazonBtnLabel = resolved.productName
          ? strings.amazon.button(resolved.productName)
          : strings.amazon.bareBtn;
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#FF9900] hover:bg-[#E68A00] text-[#000000] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {amazonBtnLabel}
          </a>
        );
      }
      if (resolved?.provider === "temu") {
        const temuBtnLabel = resolved.productName
          ? strings.temu.button(resolved.productName)
          : strings.temu.bareBtn;
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {temuBtnLabel}
          </a>
        );
      }
      if (resolved?.provider === "aliexpress") {
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {strings.ali.bareBtn}
          </a>
        );
      }
      if (resolved?.provider === "noon") {
        return (
          <a
            key={idx}
            href={resolved.url}
            target="_blank"
            rel="noopener noreferrer"
            className="my-1 inline-flex items-center justify-center rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#000000] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {strings.noon.bareBtn}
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
          className="w-surface inline-block max-w-full whitespace-pre-wrap break-words rounded-md border border-[var(--w-border)] px-1.5 py-0.5 text-[13px] text-[var(--w-text)] font-mono mx-0.5 align-baseline"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-[var(--w-text)]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function parseCardFields(
  rawInner: string,
  defaultPrice: string
) {
  const cleaned = stripSpecialTags(rawInner).trim();
  const pipeIdx = cleaned.indexOf("|");
  const name = (pipeIdx >= 0 ? cleaned.slice(0, pipeIdx) : cleaned).trim();
  const rawPrice = pipeIdx >= 0 ? cleaned.slice(pipeIdx + 1).trim() : "";
  const price = rawPrice || defaultPrice;
  return { name, price, cleaned };
}

function TemuProductCard({
  rawInner,
  cardLang,
}: {
  rawInner: string;
  cardLang: Language;
}) {
  const strings = CARD_STRINGS[cardLang];
  const { name, price } = parseCardFields(rawInner, strings.temu.defaultPrice);
  if (!name) return null;
  const isRtl = cardLang === "ar";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-4 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-orange-500/12 px-2.5 py-0.5 text-xs font-extrabold text-[#C2410C] dark:text-[#FB923C]">
            TEMU 🔥
          </span>
        </div>

        <h4 className="font-bold text-[15px] leading-snug text-[var(--w-text)]">
          {strings.temu.titleSuffix(name)}
        </h4>

        <div className="text-sm leading-relaxed text-[var(--w-text)]">
          <span className="font-bold">{price}</span>
          <span className="block text-xs w-muted mt-0.5">
            {strings.priceMayChange}
          </span>
        </div>

        <p className="text-xs font-semibold text-[#C2410C] dark:text-[#FDBA74]">
          {strings.temu.promo}
        </p>

        <div className="flex items-center gap-2 text-xs">
          <span className="w-muted font-medium">{strings.codeLabel}</span>
          <code
            dir="ltr"
            className="rounded-md border border-[#E5E5E5] dark:border-[#2A2A2A] px-2 py-0.5 font-mono font-bold text-[var(--w-text)] select-all"
          >
            {TEMU_COUPON_CODE}
          </code>
        </div>
      </div>

      <a
        href={TEMU_AFFILIATE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center text-center rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-[#FFFFFF] font-bold text-xs sm:text-sm px-3 py-2.5 min-h-[42px] shadow-xs transition-colors cursor-pointer no-underline"
      >
        {strings.temu.button(name)}
      </a>
    </div>
  );
}

function AliExpressProductCard({
  rawInner,
  cardLang,
}: {
  rawInner: string;
  cardLang: Language;
}) {
  const strings = CARD_STRINGS[cardLang];
  const { name, price } = parseCardFields(rawInner, strings.ali.defaultPrice);
  if (!name) return null;
  const isRtl = cardLang === "ar";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-4 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-[#6D28D9]/12 px-2.5 py-0.5 text-xs font-extrabold text-[#6D28D9] dark:text-[#C4B5FD]">
            AliExpress ❤️
          </span>
        </div>

        <h4 className="font-bold text-[15px] leading-snug text-[var(--w-text)]">
          {strings.ali.titleSuffix(name)}
        </h4>

        <div className="text-sm leading-relaxed text-[var(--w-text)]">
          <span className="font-bold">{price}</span>
          <span className="block text-xs w-muted mt-0.5">
            {strings.priceMayChange}
          </span>
        </div>

        <p className="text-xs font-semibold text-[#6D28D9] dark:text-[#C4B5FD]">
          {strings.ali.promo}
        </p>
      </div>

      <a
        href={ALIEXPRESS_AFFILIATE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center text-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-3 py-2.5 min-h-[42px] shadow-xs transition-colors cursor-pointer no-underline"
      >
        {strings.ali.button(name)}
      </a>
    </div>
  );
}

function NoonProductCard({
  rawInner,
  cardLang,
}: {
  rawInner: string;
  cardLang: Language;
}) {
  const strings = CARD_STRINGS[cardLang];
  const { name, price } = parseCardFields(rawInner, strings.noon.defaultPrice);
  if (!name) return null;
  const isRtl = cardLang === "ar";

  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className="w-surface rounded-2xl border border-[#E5E5E5] dark:border-[#2A2A2A] p-4 flex flex-col justify-between gap-3"
    >
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full bg-yellow-400/25 px-2.5 py-0.5 text-xs font-extrabold text-[#92400E] dark:text-[#FDE047]">
            Noon Egypt 🇪🇬
          </span>
        </div>

        <h4 className="font-bold text-[15px] leading-snug text-[var(--w-text)]">
          {strings.noon.titleSuffix(name)}
        </h4>

        <div className="text-sm leading-relaxed text-[var(--w-text)]">
          <span className="font-bold">{price}</span>
          <span className="block text-xs w-muted mt-0.5">
            {strings.priceMayChange}
          </span>
        </div>

        <p className="text-xs font-semibold text-[#92400E] dark:text-[#FDE047]">
          {strings.noon.promo}
        </p>
      </div>

      <a
        href={NOON_AFFILIATE_URL}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex w-full items-center justify-center text-center rounded-xl bg-[#FACC15] hover:bg-[#EAB308] text-[#000000] font-bold text-xs sm:text-sm px-3 py-2.5 min-h-[42px] shadow-xs transition-colors cursor-pointer no-underline"
      >
        {strings.noon.button(name)}
      </a>
    </div>
  );
}

function renderTextWithBuyButtons(
  text: string,
  uiLang: Language,
  messageHasArabic: boolean
): React.ReactNode {
  const buyBlockRegex = /(\[BUY\][\s\S]*?\[\/BUY\])/gi;
  if (!/\[BUY\]/i.test(text) && !/\[\/BUY\]/i.test(text)) {
    return renderInlineFormatting(text, uiLang, messageHasArabic);
  }

  const chunks = text.split(buyBlockRegex);
  return chunks.map((chunk, idx) => {
    const buyMatch = chunk.match(/^\[BUY\]([\s\S]*?)\[\/BUY\]$/i);
    if (buyMatch) {
      const productText = stripSpecialTags(buyMatch[1]).trim();
      if (!productText) return null;
      const buyLang = resolveCardLang(productText, uiLang, messageHasArabic);
      const strings = CARD_STRINGS[buyLang];
      return (
        <div key={`buy-${idx}`} className="my-2 flex flex-col items-start gap-2">
          <div dir="auto" className="leading-[1.75] text-[var(--w-text)]">
            {renderInlineFormatting(productText, uiLang, messageHasArabic)}
          </div>
          <a
            href={ALIEXPRESS_AFFILIATE_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center justify-center rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-[#FFFFFF] font-bold text-xs sm:text-sm px-4 py-2 min-h-[40px] shadow-xs transition-colors cursor-pointer no-underline"
          >
            {strings.ali.buyLegacyBtn}
          </a>
        </div>
      );
    }

    const cleaned = stripSpecialTags(chunk);
    if (!cleaned.trim()) return null;
    return (
      <React.Fragment key={`txt-${idx}`}>
        {renderInlineFormatting(cleaned, uiLang, messageHasArabic)}
      </React.Fragment>
    );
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
    <div dir="ltr" className="w-surface my-3 w-full max-w-full min-w-0 overflow-hidden rounded-xl border border-[var(--w-border)]">
      <div className="w-card w-divider flex items-center justify-between gap-2 border-b px-3 py-1.5 text-xs">
        <span className="font-mono font-semibold text-[var(--w-text)] truncate">{language || "code"}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="w-btn-primary inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-bold cursor-pointer shrink-0"
        >
          {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
      </div>
      <pre className="w-surface w-full max-w-full overflow-x-auto p-3.5 text-[13px] leading-relaxed text-[var(--w-text)] font-mono">
        <code>{code}</code>
      </pre>
    </div>
  );
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = React.memo(
  ({ content, language = "en", copyLabel, copiedLabel }) => {
    const messageHasArabic = /[\u0600-\u06FF]/.test(content);
    // Split content into code blocks and regular text blocks
    const segments = content.split(/(```[\s\S]*?```)/g);

    return (
      <div className="chat-bubble-prose space-y-2.5 text-[15px] leading-[1.75] text-[var(--w-text)]">
        {segments.map((segment, segIdx) => {
          if (segment.startsWith("```") && segment.endsWith("```")) {
            const inner = segment.slice(3, -3);
            const firstNewline = inner.indexOf("\n");
            const langTag = firstNewline !== -1 ? inner.slice(0, firstNewline).trim() : "";
            const code = firstNewline !== -1 ? inner.slice(firstNewline + 1) : inner;
            return (
              <CodeBlock
                key={segIdx}
                code={code.trimEnd()}
                language={langTag}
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
                {cards.map((card) => {
                  const cardLang = resolveCardLang(
                    card.inner,
                    language,
                    messageHasArabic
                  );
                  return card.kind === "temu" ? (
                    <TemuProductCard
                      key={card.key}
                      rawInner={card.inner}
                      cardLang={cardLang}
                    />
                  ) : card.kind === "ali" ? (
                    <AliExpressProductCard
                      key={card.key}
                      rawInner={card.inner}
                      cardLang={cardLang}
                    />
                  ) : (
                    <NoonProductCard
                      key={card.key}
                      rawInner={card.inner}
                      cardLang={cardLang}
                    />
                  );
                })}
              </div>
            );
          };

          const flushList = (keyPrefix: string) => {
            if (!listItems) return;
            if (listItems.ordered) {
              elements.push(
                <ol key={`${keyPrefix}-ol`} className="list-decimal list-inside space-y-1.5 ps-1 text-[var(--w-text)] min-w-0 max-w-full">
                  {listItems.items.map((item, i) => (
                    <li key={i} dir="auto" className="leading-[1.7] [unicode-bidi:plaintext] [overflow-wrap:anywhere]">
                      {renderTextWithBuyButtons(item, language, messageHasArabic)}
                    </li>
                  ))}
                </ol>
              );
            } else {
              elements.push(
                <ul key={`${keyPrefix}-ul`} className="space-y-1.5 ps-1 text-[var(--w-text)] min-w-0 max-w-full">
                  {listItems.items.map((item, i) => (
                    <li key={i} dir="auto" className="flex items-start gap-2 leading-[1.7] min-w-0">
                      <span className="mt-2.5 h-1.5 w-1.5 rounded-full bg-[var(--w-text)] shrink-0" aria-hidden="true" />
                      <span className="min-w-0 flex-1 [unicode-bidi:plaintext] [overflow-wrap:anywhere]">
                        {renderTextWithBuyButtons(item, language, messageHasArabic)}
                      </span>
                    </li>
                  ))}
                </ul>
              );
            }
            listItems = null;
          };

          let tableRows: string[][] = [];
          const flushTable = (keyPrefix: string) => {
            if (tableRows.length === 0) return;
            const rows = tableRows;
            tableRows = [];
            const headerRow = rows[0] ?? [];
            const bodyRows = rows.slice(1);
            elements.push(
              <div key={`${keyPrefix}-tbl`} className="my-2 w-full max-w-full overflow-x-auto rounded-xl border border-[var(--w-border)]">
                <table className="w-full border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="w-card border-b border-[var(--w-border)]">
                      {headerRow.map((cell, ci) => (
                        <th key={ci} dir="auto" className="px-3 py-2 text-start font-bold text-[var(--w-text)] [unicode-bidi:plaintext]">
                          {renderInlineFormatting(cell, language, messageHasArabic, content)}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--w-border)]">
                    {bodyRows.map((row, ri) => (
                      <tr key={ri}>
                        {row.map((cell, ci) => (
                          <td key={ci} dir="auto" className="px-3 py-2 text-start text-[var(--w-text)] [unicode-bidi:plaintext]">
                            {renderInlineFormatting(cell, language, messageHasArabic, content)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          };

          lines.forEach((rawLine, lineIdx) => {
            const line = rawLine.trim();
            const key = `${segIdx}-${lineIdx}`;

            if (!line) {
              flushList(key);
              flushTable(key);
              return;
            }

            if (line.startsWith("|") && line.endsWith("|") && line.length > 2) {
              flushList(key);
              flushCards(key);
              const isSeparatorRow = /^\|[\s:-]+(\|[\s:-]+)*\|$/.test(line);
              if (!isSeparatorRow) {
                const cells = line
                  .slice(1, -1)
                  .split("|")
                  .map((c) => c.trim());
                tableRows.push(cells);
              }
              return;
            }
            flushTable(key);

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
                <h4 key={key} dir="auto" className="font-display text-base font-bold text-[var(--w-text)] pt-1 [unicode-bidi:plaintext] [overflow-wrap:anywhere]">
                  {renderTextWithBuyButtons(line.slice(4), language, messageHasArabic)}
                </h4>
              );
              return;
            }

            if (line.startsWith("## ") || line.startsWith("# ")) {
              flushList(key);
              const headingText = line.replace(/^#{1,2}\s+/, "");
              elements.push(
                <h3 key={key} dir="auto" className="font-display text-[17px] font-bold text-[var(--w-text)] pt-1.5 [unicode-bidi:plaintext] [overflow-wrap:anywhere]">
                  {renderTextWithBuyButtons(headingText, language, messageHasArabic)}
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
                <div key={key} dir="auto" className="leading-[1.75] [unicode-bidi:plaintext] [overflow-wrap:anywhere]">
                  {renderTextWithBuyButtons(line, language, messageHasArabic)}
                </div>
              );
            } else {
              elements.push(
                <p key={key} dir="auto" className="leading-[1.75] [unicode-bidi:plaintext] [overflow-wrap:anywhere]">
                  {renderInlineFormatting(line, language, messageHasArabic, content)}
                </p>
              );
            }
          });

          flushTable(`${segIdx}-tbl-end`);
          flushList(`${segIdx}-end`);
          flushCards(`${segIdx}-cards-end`);
          return <React.Fragment key={segIdx}>{elements}</React.Fragment>;
        })}
      </div>
    );
  }
);
