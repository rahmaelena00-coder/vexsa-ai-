import { Language } from "../types";

export const TEMU_AFFILIATE_URL = "https://temu.to/k/efbdtum2x";
export const ALIEXPRESS_AFFILIATE_URL =
  "https://rzekl.com/g/1e8d11449424f4b3f18616525dc3e8/";
export const NOON_AFFILIATE_URL = "https://s.noon.com/6hqcwsuWAmk";
export const TEMU_COUPON_CODE = "aly244591";

export interface OfflineProduct {
  name: string;
  description: string;
  temuPriceEgp: string;
  aliExpressPriceEgp: string;
  noonPriceEgp: string;
}

export type OfflineIntent = "greeting" | "non_shopping" | "shopping";

export type ExtendedScriptLang =
  | Language
  | "ru"
  | "zh"
  | "ja"
  | "ko"
  | "hi";

export function normalizeArabicText(input: string): string {
  return input
    .normalize("NFKC")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s-]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function detectMessageLanguage(
  text: string | undefined,
  fallback: Language = "en"
): Language {
  const clean = (text ?? "").trim();
  if (!clean) return fallback;

  if (/[\u0600-\u06FF]/.test(clean)) return "ar";

  if (
    /[ğışçöüĞİŞÖÜ]/i.test(clean) &&
    /\b(merhaba|selam|istiyorum|lazım|fiyat|teşekkür|nasılsın|ne\s+yapıyorsun|napıyorsun|naber|lütfen|ürün|satın|al|nerede|en\s+iyi|çevir|açıkla|anlat|yardım|tarif)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }
  if (
    /\b(merhaba|selam|istiyorum|fiyatı|fiyat|teşekkürler|teşekkür|nasılsın|ne\s+yap[ıi]yorsun|nap[ıi]yorsun|naber|lütfen|arıyorum|ürün|çevir|açıkla|yardım|nasıl|nedir|tarif)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }

  if (
    /[¿¡ñÑ]/.test(clean) ||
    /\b(hola|gracias|por\s+favor|quiero|necesito|busco|cuánto|cuanto|precio|estoy\s+buscando|me\s+gustaría|comprar|dónde|como\s+estás|cómo\s+estás|traduce|traducir|explica|ayuda|cuéntame|receta|qué\s+es)\b/i.test(
      clean
    )
  ) {
    return "es";
  }

  if (
    /[àâäçéèêëîïôöùûüÿœæ]/i.test(clean) &&
    /\b(bonjour|salut|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|pourquoi|comment|avec|pour|une|acheter|traduis|traduire|explique|raconte|aide|recette|c'est\s+quoi)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }
  if (
    /\b(bonjour|salut|bonsoir|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|s'il\s+vous\s+plaît|acheter|traduis|traduire|explique|aide|comment\s+ça\s+va|recette)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }

  if (
    /[ß]/.test(clean) ||
    /\b(hallo|guten\s+tag|danke|bitte|ich\s+möchte|ich\s+will|ich\s+brauche|ich\s+suche|preis|kaufen|wie\s+viel|übersetze|erkläre|hilfe|wie\s+geht|rezept|was\s+ist)\b/i.test(
      clean
    )
  ) {
    return "de";
  }

  if (
    /[ãõ]/i.test(clean) ||
    /\b(olá|ola|obrigado|obrigada|por\s+favor|eu\s+quero|quero\s+comprar|preciso\s+de|procuro|preço|preco|quanto\s+custa|traduz|traduzir|explica|ajuda|tudo\s+bem|receita)\b/i.test(
      clean
    )
  ) {
    return "pt";
  }

  if (
    /\b(ciao|salve|grazie|per\s+favore|voglio|vorrei|cerco|prezzo|quanto\s+costa|comprare|traduci|spiega|aiuto|come\s+stai|ricetta)\b/i.test(
      clean
    )
  ) {
    return "it";
  }

  if (
    /\b(hello|hi|hey|thanks|thank\s+you|please|i\s+want|i\s+need|i\s+would\s+like|looking\s+for|search\s+for|find\s+me|show\s+me|buy|how\s+much|price|best|cheap|recommend|good\s+morning|good\s+evening|where\s+can\s+i|translate|explain|meaning|what\s+does|what\s+is|help|tell\s+me|how\s+are\s+you|story|recipe|ingredients)\b/i.test(
      clean
    )
  ) {
    return "en";
  }

  // Default to English when user types strictly in ASCII Latin script and no specific European keywords matched
  if (/^[a-zA-Z0-9\s.,?!'"():;\-_/]+$/.test(clean) && /[a-zA-Z]{2,}/.test(clean)) {
    return "en";
  }

  return fallback;
}

export function detectExtendedScriptLanguage(
  text: string | undefined,
  fallback: Language = "en"
): ExtendedScriptLang {
  const clean = (text ?? "").trim();
  if (!clean) return fallback;
  if (/[\u0400-\u04FF]/.test(clean)) return "ru";
  if (/[\u3040-\u30FF]/.test(clean)) return "ja";
  if (/[\uAC00-\uD7AF]/.test(clean)) return "ko";
  if (/[\u4E00-\u9FFF]/.test(clean)) return "zh";
  if (/[\u0900-\u097F]/.test(clean)) return "hi";
  return detectMessageLanguage(clean, fallback);
}

const NON_PRODUCT_ONLY_WORDS = new Set([
  "مرحبا",
  "اهلا",
  "اهلا بيك",
  "السلام عليكم",
  "وعليكم السلام",
  "صباح الخير",
  "مساء الخير",
  "ازيك",
  "ازيكم",
  "عامل ايه",
  "عامله ايه",
  "عامل اي",
  "عامله اي",
  "اخبارك",
  "شكرا",
  "تسلم",
  "تمام",
  "ماشي",
  "اوكي",
  "نعم",
  "لا",
  "فيكسا",
  "يا فيكسا",
  "حاجة",
  "حاجه",
  "شيء",
  "شئ",
  "منتج",
  "منتجات",
  "عروض",
  "عرض",
  "ممكن",
  "لو سمحت",
  "من فضلك",
  "عايز",
  "عاوز",
  "عاوزه",
  "محتاج",
  "محتاجه",
  "اريد",
  "ابغى",
  "ابحث",
  "اشتري",
  "هات",
  "هاتلي",
  "فين",
  "ايه",
  "اي",
  "كام",
  "بكام",
  "بكم",
  "سعر",
  "اسعار",
  "لينك",
  "رابط",
  "hi",
  "hello",
  "hey",
  "good morning",
  "good evening",
  "how are you",
  "thanks",
  "thank you",
  "ok",
  "okay",
  "yes",
  "no",
  "vexsa",
  "something",
  "anything",
  "product",
  "products",
  "offers",
  "deals",
  "help",
  "buy",
  "price",
  "link",
  "bonjour",
  "salut",
  "merci",
  "hola",
  "gracias",
  "hallo",
  "danke",
  "ola",
  "obrigado",
  "ciao",
  "grazie",
  "merhaba",
  "selam",
  "tesekkur",
  "tesekkurler",
]);

const CLEAR_SHOPPING_PATTERN =
  /(?:عايز\s+اشتري|عاوز\s+اشتري|عايزة\s+اشتري|عاوزة\s+اشتري|عايز\s+اجيب|عاوز\s+اجيب|محتاج\s+اشتري|محتاجه\s+اشتري|اشتري|أشتري|شراء|هات\s+لينك|هاتلي\s+لينك|ابعت\s+لينك|ابعتلي\s+لينك|عايز\s+لينك|عاوز\s+لينك|لينك\s+(?:شراء|المنتج)|رابط\s+(?:شراء|المنتج)|فين\s+(?:اشتري|أشتري|الاقي|ألاقي|يتباع)|بكام|بكم|كام\s+سعر|سعره\s+كام|سعرها\s+كام|اسعار|أسعار|سعر\s+\S+|عروض\s+(?:شراء|على)|ابحث\s+عن\s+سعر|دورلي\s+على\s+سعر)|\b(?:buy|purchase|shop\s+for|where\s+(?:to|can\s+i)\s+buy|how\s+much\s+(?:is|are|does)|price\s+of|check\s+price|shopping\s+link|buy\s+link|link\s+to\s+buy|order\s+online|acheter|combien\s+coûte|prix\s+d|comprar|precio\s+d|cuánto\s+cuesta|kaufen|preis\s+für|wie\s+viel\s+kostet|preço\s+d|prezzo\s+d|comprare|satın\s+al|fiyatı?|ne\s+kadar|купить|цена|сколько\s+стоит)\b/i;

const GREETING_ONLY_PATTERN =
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام|أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|ازي(?:ك)?|عامل(?:ة|ه)?\s+ايه?|عامله\s+اي|عامل\s+اي|اخبارك(?:\s+ايه|\s+اي)?|أخبارك(?:\s+ايه|\s+إيه)?|إيه\s+الأخبار|ايه\s+الاخبار|اي\s+الاخبار|انت\s+كويس|انتي\s+كويس[ةه]?|انت\s+تمام|انتي\s+تمام|كويس|شكرا+|شكراً|تسلم|متشكر|تمام|ماشي|اوكي|فيكسا|يا\s+فيكسا|hi+|hello+|hey+|good\s+morning|good\s+evening|how\s+are\s+you|how\s+r\s+u|whats?\s+up|thanks|thank\s+you|ok|okay|vexsa|bonjour|salut|bonsoir|ça\s+va|merci|hola|gracias|qué\s+tal|como\s+estás|cómo\s+estás|buenos\s+días|hallo|wie\s+geht(?:'s|\s+es)|guten\s+tag|danke|olá|ola|tudo\s+bem|obrigado|ciao|come\s+stai|salve|grazie|merhaba|nasılsın|ne\s+yap[ıi]yorsun|nap[ıi]yorsun|naber|selam|teşekkür(?:ler)?|привет|здравствуйте|как\s+дела|спасибо|你好|こんにちは|안녕하세요|नमस्ते)(?:\s+(?:بيك|يا\s+فيكسا|النهارده|النهاردة|vexsa|my\s+friend|bro|there))?[؟?!.,،\s]*$/i;

export function classifyOfflineIntent(query: string): OfflineIntent {
  const clean = query.replace(/\s+/g, " ").trim();
  if (!clean) return "greeting";

  if (GREETING_ONLY_PATTERN.test(clean)) {
    return "greeting";
  }

  if (CLEAR_SHOPPING_PATTERN.test(clean)) {
    return "shopping";
  }

  return "non_shopping";
}

const LEADING_PHRASE_PATTERNS: RegExp[] = [
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام)\s*[،,!؟.?]*\s*/i,
  /^(?:أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|عامل(?:ة|ه)?\s+ايه?)(?:\s+(?:بيك|يا\s+\S+))?\s*[،,!؟.?]*\s*/i,
  /^(?:bonjour|salut|bonsoir|hola|buenos\s+días|buenas\s+tardes|hallo|guten\s+tag|olá|ola|ciao|salve|merhaba|selam)\s*[،,!؟.?]*\s*/i,
  /^(?:يا\s+)?(?:فيكسا|vexsa)\s*[،,!؟.?]*\s*/i,
  /^(?:لو\s+سمحت|من\s+فضلك|بعد\s+إذنك|بعد\s+اذنك|ممكن|please|s'il\s+vous\s+plaît|por\s+favor|bitte|per\s+favore|lütfen)\s*[،,!؟.?]*\s*/i,
  /^(?:انا\s+)?(?:عايز|عاوز|عايزة|عاوزه|محتاج|محتاجة|محتاجه|نفسي\s+في|بدور\s+على|بتدور\s+على|ابحث\s+عن|ببحث\s+عن|دورلي\s+على|دور\s+على|هاتلي|هات|ابعتلي|ابعت|جيبلي|وريني|شوفلي|فين\s+(?:الاقي|ألاقي|اجيب|أجيب|اشتري|أشتري)?|ابغى|أبغى|أريد|اريد)(?:\s+(?:اشتري|أشتري|اجيب|أجيب|اشوف|أشوف|سعر|أسعار|اسعار|لينك|رابط))?\s+/i,
  /^(?:i\s+(?:want|need|would\s+like)(?:\s+to\s+(?:buy|order|find|shop\s+for))?|looking\s+(?:for|to\s+buy)|search\s+for|find\s+me|show\s+me|buy|order|purchase|get\s+me|where\s+(?:to|can\s+i)\s+buy|link\s+(?:for|to)|price\s+of|how\s+much\s+(?:is|are))\s+(?:a|an|the|some)?\s*/i,
  /^(?:je\s+(?:veux|cherche|voudrais)(?:\s+acheter)?|j'ai\s+besoin\s+d[e']|prix\s+d[e']|acheter)\s*(?:un|une|des|du|de\s+la|l'|le|la)?\s*/i,
  /^(?:quiero|necesito|estoy\s+buscando|busco|me\s+gustaría|comprar|precio\s+de)\s*(?:un|una|unos|unas|el|la|los|las)?\s*/i,
  /^(?:ich\s+(?:möchte|will|brauche|suche)|kaufen|preis\s+für)\s*(?:ein|eine|einen|der|die|das)?\s*/i,
  /^(?:eu\s+quero|quero|preciso\s+de|procuro|comprar|preço\s+de)\s*(?:um|uma|o|a)?\s*/i,
  /^(?:voglio|vorrei|cerco|comprare|prezzo\s+di)\s*(?:un|una|uno|il|la|lo)?\s*/i,
  /^(?:عايز|عاوز|عايزة|عاوزه|محتاج|محتاجة|محتاجه|اشتري|أشتري|فين|لينك|رابط)\s+/i,
  /^(?:سعر|أسعار|اسعار|بكام|بكم|أفضل|افضل|أحسن|احسن|أرخص|ارخص|نوع|أنواع|انواع|عروض\s+على|عروض)\s+/i,
  /^(?:عشان|عن|على|في|لـ|ل)\s+/i,
];

const TRAILING_PHRASE_PATTERNS: RegExp[] = [
  /\s*(?:لو\s+سمحت|من\s+فضلك|بكام|بكم|سعره\s+كام|سعرها\s+كام|في\s+مصر|في\s+نون|في\s+تيمو|في\s+علي\s+اكسبريس|بسرعة|بسرعه|النهاردة|النهارده|please|in\s+egypt|price|for\s+sale|on\s+noon|on\s+temu|on\s+aliexpress|istiyorum|arıyorum)\s*[؟?!.]*$/i,
  /[؟?!.,،]+$/g,
];

export function extractRequestedProduct(query: string): string | null {
  let candidate = query.replace(/\s+/g, " ").trim();
  if (!candidate) return null;

  for (let pass = 0; pass < 4; pass++) {
    const before = candidate;
    for (const pattern of LEADING_PHRASE_PATTERNS) {
      candidate = candidate.replace(pattern, "").trim();
    }
    for (const pattern of TRAILING_PHRASE_PATTERNS) {
      candidate = candidate.replace(pattern, "").trim();
    }
    if (candidate === before) break;
  }

  const normalized = normalizeArabicText(candidate);
  if (!normalized || normalized.length < 2) {
    return null;
  }

  if (NON_PRODUCT_ONLY_WORDS.has(normalized)) {
    return null;
  }

  const meaningfulTokens = normalized
    .split(" ")
    .filter((token) => token.length >= 2 && !NON_PRODUCT_ONLY_WORDS.has(token));

  if (meaningfulTokens.length === 0) {
    return null;
  }

  return candidate.slice(0, 80).trim();
}

const LIVE_PRICE_BY_LANG: Record<
  Language,
  { noon: string; temu: string; ali: string }
> = {
  ar: {
    noon: "السعر بيتحدث مباشرة على نون مصر",
    temu: "السعر بيتحدث مباشرة على تيمو",
    ali: "السعر بيتحدث مباشرة على علي إكسبريس",
  },
  en: {
    noon: "Live price updated on Noon Egypt",
    temu: "Live price updated on Temu",
    ali: "Live price updated on AliExpress",
  },
  fr: {
    noon: "Prix en direct sur Noon Egypt",
    temu: "Prix en direct sur Temu",
    ali: "Prix en direct sur AliExpress",
  },
  es: {
    noon: "Precio actualizado en Noon Egypt",
    temu: "Precio actualizado en Temu",
    ali: "Precio actualizado en AliExpress",
  },
  de: {
    noon: "Aktueller Preis bei Noon Egypt",
    temu: "Aktueller Preis bei Temu",
    ali: "Aktueller Preis bei AliExpress",
  },
  pt: {
    noon: "Preço atualizado na Noon Egypt",
    temu: "Preço atualizado na Temu",
    ali: "Preço atualizado no AliExpress",
  },
  it: {
    noon: "Prezzo aggiornato su Noon Egypt",
    temu: "Prezzo aggiornato su Temu",
    ali: "Prezzo aggiornato su AliExpress",
  },
  tr: {
    noon: "Güncel fiyat Noon Egypt'te",
    temu: "Güncel fiyat Temu'da",
    ali: "Güncel fiyat AliExpress'te",
  },
};

export function getOfflineProducts(
  query: string,
  fallbackLang: Language = "ar"
): OfflineProduct[] {
  if (classifyOfflineIntent(query) !== "shopping") return [];
  const productName = extractRequestedProduct(query);
  if (!productName) return [];
  const lang = detectMessageLanguage(query, fallbackLang);
  const prices = LIVE_PRICE_BY_LANG[lang];
  return [
    {
      name: productName,
      description: productName,
      noonPriceEgp: prices.noon,
      temuPriceEgp: prices.temu,
      aliExpressPriceEgp: prices.ali,
    },
  ];
}

function tryEvaluateMath(query: string): string | null {
  const cleaned = query
    .replace(/[×x]/gi, "*")
    .replace(/÷/g, "/")
    .replace(/[^\d+\-*/().%\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned || !/\d/.test(cleaned) || !/[+\-*/%]/.test(cleaned)) {
    return null;
  }
  const match = cleaned.match(/[\d().+\-*/%\s]+/);
  if (!match) return null;
  const expr = match[0].trim();
  if (!/^[0-9+\-*/().%\s]+$/.test(expr) || !/[+\-*/%]/.test(expr)) {
    return null;
  }
  try {
    const val = Function(`"use strict"; return (${expr});`)();
    if (typeof val === "number" && Number.isFinite(val)) {
      const formatted = Number.isInteger(val) ? String(val) : String(Number(val.toFixed(6)));
      return formatted;
    }
  } catch {
    return null;
  }
  return null;
}

function answerDirectLocalKnowledge(
  query: string,
  scriptLang: ExtendedScriptLang
): string | null {
  const clean = query.trim();
  const normAr = normalizeArabicText(clean);
  const lower = clean.toLowerCase();

  // 1. Specific greeting nuances
  if (/(انت\s+كويس|انتي\s+كويس[ةه]?|انت\s+تمام|انتي\s+تمام)/.test(normAr)) {
    return "اه الحمدلله كويس، وانت عامل ايه؟";
  }
  if (/(اي\s+الاخبار|ايه\s+الاخبار|اخبارك\s+ايه|اخبارك\s+اي|^اخبارك$)/.test(normAr)) {
    return "تمام الحمدلله، انتي اخبارك ايه؟";
  }
  if (/(ازيك|ازيكم|عامل\s+ايه|عامله\s+ايه|عامل\s+اي|عامله\s+اي)/.test(normAr)) {
    return "اه الحمدلله كويس، وانت عامل ايه؟";
  }
  if (/صباح الخير/.test(normAr)) {
    return "صباح الفل! ☀️ عامل إيه النهاردة؟";
  }
  if (/مساء الخير/.test(normAr)) {
    return "مساء النور! 🌙 أخبارك إيه النهاردة؟";
  }
  if (/السلام عليكم/.test(normAr)) {
    return "وعليكم السلام ورحمة الله وبركاته! 😊 عامل إيه النهاردة؟";
  }
  if (/^(شكرا+|شكراً|تسلم|متشكر|الف شكر)/.test(normAr)) {
    return "العفو على إيه! 😊 لو احتجت حاجة تانية قولي على طول.";
  }
  if (/^(thanks|thank you|thx|ty)\b/i.test(lower)) {
    return "Anytime! 😊 Need help with anything else?";
  }
  if (/^(merci)\b/i.test(lower)) {
    return "Avec plaisir ! 😊 Besoin d'autre chose ?";
  }
  if (/^(gracias)\b/i.test(lower)) {
    return "¡De nada! 😊 ¿Te ayudo con algo más?";
  }

  // 2. Identity & Capabilities
  if (
    /(انت مين|اسمك ايه|اسمك اي|مين انت|بتعمل ايه|تعرف تعمل ايه)/.test(normAr) ||
    /\b(who are you|what is your name|your name|what can you do)\b/i.test(lower)
  ) {
    if (scriptLang === "ar") {
      return "أنا Vexsa AI 😊 أقدر أساعدك في أي حاجة: دردشة، أسئلة، برمجة، مذاكرة، بيزنس، أفكار، كتابة أو ترجمة. بتفكر في إيه دلوقتي؟";
    }
    if (scriptLang === "tr") {
      return "Ben Vexsa AI 😊 Sohbet, kodlama, ders, iş, fikirler, yazı veya çeviri — her konuda yardımcı olurum. Aklında ne var?";
    }
    return "I'm Vexsa AI 😊 I can help with chatting, questions, coding, studying, business, ideas, writing, or translating. What's on your mind?";
  }

  // 3. Direct arithmetic
  const mathResult = tryEvaluateMath(clean);
  if (mathResult !== null) {
    return `**${mathResult}** ✨`;
  }

  // 4. Direct Recipes (no shopping links!)
  if (/(هريسه|بسبوسه)/.test(normAr)) {
    return `دي طريقة **الهريسة / البسبوسة** في البيت 🍮:

**المكونات:**
• 2 كوب سميد ناعم أو وسط
• ½ كوب سكر + ½ كوب سمن سايح + ½ كوب زبادي
• ½ كوب جوز هند (اختياري) + 1 م.ص بيكنج باودر + رشة فانيليا
• شربات دافي: 1.5 كوب سكر + 1.5 كوب مياه + عصير نص ليمونة يغلي 7 دقايق

**الطريقة:** قلبي المكونات الجافة مع السمن والزبادي تقليب خفيف من غير عجن، افرديها في صينية مدهونة سمن وعلى فرن 180° حوالي 25–30 دقيقة لحد ما تحمر، واسقيها بالشربات الدافي أول ما تطلع!

تحب أقولك تكة تخليها مرملة وطعمها زي بتاعة المحلات؟ 😊`;
  }

  if (/(كيك|كيكه|cake)/i.test(normAr) && /(مكونات|طريقه|وصفه|عمل|recipe|ingredients)/i.test(`${normAr} ${lower}`)) {
    if (scriptLang === "ar") {
      return `دي مكونات **الكيكة اليومية الهشة** 🍰:

• 2 كوب دقيق منخول + 1 كوب سكر
• ½ كوب زيت أو زبدة + 1 كوب حليب دافي
• 3 بيضات + 1 كيس بيكنج باودر + رشة فانيليا ورشة ملح

اضربي البيض والسكر والفانيليا كويس، ضيفي الزيت والحليب وبعدين الدقيق والبيكنج باودر، وعلى فرن 180° لمدة 35 دقيقة. ناوية تعمليها فانيليا ولا شوكولاتة؟ 😊`;
    }
    return `Here's a simple **Fluffy Cake** recipe 🍰:\n\n• 2 cups flour + 1 cup sugar + ½ cup oil or melted butter\n• 1 cup milk + 3 eggs + 1 tbsp baking powder + 1 tsp vanilla\n\nMix the wet ingredients, fold in the dry ones, and bake at 180°C (350°F) for 30–35 mins. Want to make it chocolate instead?`;
  }

  if (/(كشري)/.test(normAr)) {
    return `أحلى **كشري مصري** بيتي 🍲:
**المكونات:** كوب أرز مصري + كوب عدس بجبة مسلوق نص سلقة + مكرونة صغيرة واسباجتي مسلوقة + حمص مسلوق + بصل مقطع شرايح ومقلي مقرمش (التقلية).
**الصلصة:** ثوم مفروم في زيت البصل + خل + عصير طماطم + ملح وفلفل وكمون وكزبرة.
**الدقة:** ثوم + عصير ليمون + خل + مياه + كمون وشطة اختياري. وبالهنا والشفا! 😋`;
  }

  if (/(بيتزا|pizza)/i.test(`${normAr} ${lower}`) && /(مكونات|طريقه|وصفه|عمل|recipe|ingredients)/i.test(`${normAr} ${lower}`)) {
    if (scriptLang === "ar") {
      return `مكونات **عجينة البيتزا** السريعة 🍕:\n• 3 كوب دقيق + ملعقة كبيرة خميرة فورية + ملعقة صغيرة سكر + رشة ملح + 3 ملاعق زيت زيتون + كوب مياه دافية للعجن.\nسيبيها تخمر 45 دقيقة، افرديها، وحطي صلصة طماطم وزعتر وموتزاريلا وأي حشو تحبيه، وادخليها فرن سخن 12–15 دقيقة!`;
    }
    return `Here are the **Pizza Dough** essentials 🍕:\n• 3 cups flour + 1 tbsp instant yeast + 1 tsp salt + 1 tsp sugar + 2 tbsp olive oil + 1 cup warm water.\nKnead, let rise 45 mins, add tomato sauce, mozzarella, and toppings, then bake at 220°C for 12–15 mins!`;
  }

  // 5. Common Translations & Explanations
  const quickDictionary: Array<{ keys: string[]; ar: string; en: string }> = [
    { keys: ["hello", "hi", "مرحبا", "اهلا"], ar: "مرحباً / أهلاً", en: "Hello / Hi" },
    { keys: ["good morning", "صباح الخير"], ar: "صباح الخير", en: "Good morning" },
    { keys: ["good night", "تصبح على خير"], ar: "تصبح على خير", en: "Good night" },
    { keys: ["thank you", "thanks", "شكرا"], ar: "شكراً لك", en: "Thank you" },
    { keys: ["how are you", "ازيك", "عامل ايه", "عامله اي"], ar: "كيف حالك / عامل إيه", en: "How are you?" },
    { keys: ["i love you", "بحبك"], ar: "أحبك", en: "I love you" },
    { keys: ["water", "مياه", "ماء"], ar: "مياه / ماء", en: "Water" },
    { keys: ["food", "اكل", "طعام"], ar: "طعام / أكل", en: "Food" },
    { keys: ["book", "كتاب"], ar: "كتاب", en: "Book" },
    { keys: ["friend", "صديق", "صاحبي"], ar: "صديق", en: "Friend" },
    { keys: ["ai", "artificial intelligence", "الذكاء الاصطناعي"], ar: "الذكاء الاصطناعي (تقنية بتخلي الكمبيوتر يفهم ويفكر ويتعلم زي البشر)", en: "Artificial Intelligence (technology that enables computers to understand, reason, and assist humans)" },
    { keys: ["love", "حب"], ar: "الحب", en: "Love" },
    { keys: ["peace", "سلام"], ar: "السلام", en: "Peace" },
    { keys: ["work", "عمل", "شغل"], ar: "عمل / شغل", en: "Work" },
    { keys: ["time", "وقت"], ar: "وقت", en: "Time" },
  ];

  const isTranslateOrExplain =
    /(ترجم|معني|معنى|يعني ايه|يعني اي|اشرح|فهمني)/.test(normAr) ||
    /\b(translate|meaning|what does|mean|explain|define)\b/i.test(lower);

  if (isTranslateOrExplain) {
    const cleanedSubject = clean
      .replace(/^(?:لو\s+سمحت|ممكن|ترجملي|ترجم|يعني\s+ايه|يعني\s+اي|ما\s+معنى|معنى|اشرحلي|اشرح|فهمني)\s*/i, "")
      .replace(/^(?:please|can\s+you|translate|what\s+does|what\s+is|meaning\s+of|explain|define)\s*/i, "")
      .replace(/\s*(?:دا\s+اي|ده\s+ايه|دا\s+ايه|بالعربي|للعربي|للانجليزي|بالإنجليزية|mean|in\s+arabic|in\s+english|to\s+arabic|to\s+english)[؟?!.]*$/i, "")
      .trim();

    if (cleanedSubject) {
      const subjectLower = normalizeArabicText(cleanedSubject);
      const hit = quickDictionary.find((item) =>
        item.keys.some((k) => normalizeArabicText(k) === subjectLower)
      );
      if (hit) {
        return scriptLang === "ar"
          ? `معنى **"${cleanedSubject}"** هو: **${hit.ar}** (${hit.en}) ✨`
          : `**"${cleanedSubject}"** means: **${hit.en}** (${hit.ar}) ✨`;
      }
    }
  }

  return null;
}

export function formatOfflineProductsReply(
  query: string,
  fallbackLang: Language = "ar"
): string {
  const scriptLang = detectExtendedScriptLanguage(query, fallbackLang);
  const lang: Language =
    scriptLang === "ru" ||
    scriptLang === "zh" ||
    scriptLang === "ja" ||
    scriptLang === "ko" ||
    scriptLang === "hi"
      ? fallbackLang
      : scriptLang;
  const intent = classifyOfflineIntent(query);

  if (intent === "greeting") {
    const directGreeting = answerDirectLocalKnowledge(query, scriptLang);
    if (directGreeting) return directGreeting;

    if (scriptLang === "ru") {
      return "Привет! 😊 У меня всё отлично, как у тебя дела? Расскажи, чем могу помочь!";
    }
    if (scriptLang === "zh") {
      return "你好！😊 我很好，你今天怎么样？有什么我可以帮你的吗？";
    }
    if (scriptLang === "ja") {
      return "こんにちは！😊 元気ですよ！今日はどんなことをお手伝いしましょうか？";
    }
    if (scriptLang === "ko") {
      return "안녕하세요! 😊 저는 잘 지내고 있어요. 오늘 무엇을 도와드릴까요?";
    }
    if (scriptLang === "hi") {
      return "नमस्ते! 😊 मैं बिल्कुल ठीक हूँ, आप कैसे हैं? बताइए आज मैं आपकी क्या मदद कर सकता हूँ?";
    }

    const greetingPrompt: Record<Language, string> = {
      ar: "أهلاً! 😊 كله تمام الحمد لله، إنت عامل إيه؟ إيه الأخبار؟",
      en: "Hey! 😊 Doing great, what's up with you?",
      fr: "Salut ! 😊 Ça va super bien et toi ? Quoi de neuf ?",
      es: "¡Hola! 😊 Todo genial por aquí, ¿y tú qué tal?",
      de: "Hey! 😊 Mir geht's super — und bei dir so?",
      pt: "Oi! 😊 Tudo ótimo por aqui, e com você?",
      it: "Ciao! 😊 Tutto bene, tu come stai?",
      tr: "Selam! 😊 İyiyim, sen ne yapıyorsun?",
    };
    return greetingPrompt[lang];
  }

  if (intent === "non_shopping") {
    const directAnswer = answerDirectLocalKnowledge(query, scriptLang);
    if (directAnswer) return directAnswer;

    if (scriptLang === "ru") {
      return "Всё просто: начни с самого главного шага, не усложняй, и результат сразу пойдёт вверх! 💪😊";
    }
    if (scriptLang === "zh") {
      return "很简单！先抓住最核心的一步直接开始，剩下的慢慢顺着做就好啦！💪😊";
    }
    if (scriptLang === "ja") {
      return "シンプルにいこう！一番大事なポイントから始めれば、あとはスムーズに進むよ！💪😊";
    }
    if (scriptLang === "ko") {
      return "간단해! 가장 핵심적인 부분부터 바로 시작하면 나머지는 자연스럽게 풀릴 거야! 💪😊";
    }
    if (scriptLang === "hi") {
      return "आसान है! सबसे ज़रूरी कदम से शुरुआत करो, बाकी चीज़ें अपने आप सही रास्ते पर आ जाएँगी! 💪😊";
    }

    const nonShoppingPrompt: Record<Language, string> = {
      ar: "أكيد! ابدأ بالخطوة الأهم الأول وخليها بسيطة، وهتلاقي الدنيا مشيت معاك زي الفل 💪😊",
      en: "Easy! Start with the most important piece first, keep it simple, and the rest will fall right into place. 💪😊",
      fr: "Simple ! Commence par l'étape la plus importante, garde ça clair, et le reste suivra tout seul. 💪😊",
      es: "¡Fácil! Empieza por lo más importante, mantenlo simple y lo demás saldrá genial. 💪😊",
      de: "Ganz einfach: Fang mit dem wichtigsten Punkt an, bleib locker, und der Rest läuft von selbst! 💪😊",
      pt: "Fácil! Começa pelo mais importante, sem complicar, que o resto flui rapidinho. 💪😊",
      it: "Semplice! Parti dal punto più importante, senza complicarti la vita, e il resto verrà da sé. 💪😊",
      tr: "Çok basit! Önce en önemli adımdan başla, gerisi zaten kendiliğinden gelir. 💪😊",
    };
    return nonShoppingPrompt[lang];
  }

  const productName = extractRequestedProduct(query);
  const prices = LIVE_PRICE_BY_LANG[lang];

  if (!productName) {
    const askShoppingProduct: Record<Language, string> = {
      ar: "أكيد! 😊 عايز تشتري إيه بالظبط؟ قولي اسمه وهجبلك أحسن عروضه.",
      en: "Sure! 😊 What are you looking to buy? Just drop the name and I'll grab the best deals.",
      fr: "Bien sûr ! 😊 Tu veux acheter quoi exactement ? Dis-moi le nom !",
      es: "¡Claro! 😊 ¿Qué quieres comprar? Dime el nombre y te busco las mejores ofertas.",
      de: "Klar! 😊 Was möchtest du kaufen? Schreib mir einfach den Namen!",
      pt: "Claro! 😊 O que você quer comprar? Manda o nome!",
      it: "Certo! 😊 Cosa vuoi comprare? Scrivimi il nome!",
      tr: "Tabii! 😊 Ne satın almak istiyorsun? Adını yazman yeterli!",
    };
    return askShoppingProduct[lang];
  }

  const introByLang: Record<Language, string> = {
    ar: `دي أحسن 3 اختيارات لـ **${productName}** دلوقتي:`,
    en: `Here are the top 3 options for **${productName}**:`,
    fr: `Voici les 3 meilleures options pour **${productName}** :`,
    es: `Aquí tienes las 3 mejores opciones para **${productName}**:`,
    de: `Hier sind die 3 besten Optionen für **${productName}**:`,
    pt: `Aqui estão as 3 melhores opções para **${productName}**:`,
    it: `Ecco le 3 migliori opzioni per **${productName}**:`,
    tr: `**${productName}** için en iyi 3 seçenek:`,
  };

  const outroByLang: Record<Language, string> = {
    ar: `دوس على أي لينك فوق عشان تشوف الأسعار والموديلات. عايز لون معين؟`,
    en: `Tap any link above to check live prices. Looking for a specific color?`,
    fr: `Clique sur un lien ci-dessus pour voir les prix. Tu cherches une couleur précise ?`,
    es: `Toca cualquier enlace arriba para ver los precios. ¿Buscas algún color específico?`,
    de: `Klick oben auf einen Link für die aktuellen Preise. Suchst du eine bestimmte Farbe?`,
    pt: `Toque em qualquer link acima para ver os preços. Procura alguma cor específica?`,
    it: `Tocca un link qui sopra per vedere i prezzi. Cerchi un colore in particolare?`,
    tr: `Güncel fiyatlar için yukarıdaki bağlantılara tıkla. Belirli bir renk arıyor musun?`,
  };

  return [
    introByLang[lang],
    "",
    `[NOON_CARD] ${productName} | ${prices.noon} [/NOON_CARD]`,
    `[TEMU_CARD] ${productName} | ${prices.temu} [/TEMU_CARD]`,
    `[ALI_CARD] ${productName} | ${prices.ali} [/ALI_CARD]`,
    "",
    outroByLang[lang],
  ].join("\n");
}
