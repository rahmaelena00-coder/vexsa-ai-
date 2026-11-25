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
    /\b(merhaba|selam|istiyorum|lazım|fiyat|teşekkür|nasılsın|lütfen|ürün|satın|al|nerede|en\s+iyi|çevir|açıkla|anlat|yardım|tarif)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }
  if (
    /\b(merhaba|selam|istiyorum|fiyatı|fiyat|teşekkürler|teşekkür|nasılsın|lütfen|arıyorum|ürün|çevir|açıkla|yardım|nasıl|nedir|tarif)\b/i.test(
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
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام|أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|ازي(?:ك)?|عامل(?:ة|ه)?\s+ايه?|عامله\s+اي|عامل\s+اي|اخبارك|أخبارك|إيه\s+الأخبار|ايه\s+الاخبار|شكرا+|شكراً|تسلم|تمام|ماشي|اوكي|فيكسا|يا\s+فيكسا|hi+|hello+|hey+|good\s+morning|good\s+evening|how\s+are\s+you|how\s+r\s+u|whats?\s+up|thanks|thank\s+you|ok|okay|vexsa|bonjour|salut|bonsoir|ça\s+va|merci|hola|gracias|qué\s+tal|como\s+estás|cómo\s+estás|buenos\s+días|hallo|wie\s+geht(?:'s|\s+es)|guten\s+tag|danke|olá|ola|tudo\s+bem|obrigado|ciao|come\s+stai|salve|grazie|merhaba|nasılsın|selam|teşekkür(?:ler)?|привет|здравствуйте|как\s+дела|спасибо|你好|こんにちは|안녕하세요|नमस्ते)(?:\s+(?:بيك|يا\s+فيكسا|النهارده|النهاردة|vexsa|my\s+friend|bro|there))?[؟?!.,،\s]*$/i;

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
  if (/صباح الخير/.test(normAr)) {
    return "صباح النور والسرور يا فندم! ☀️ نورت الدنيا، قولي تحب أساعدك في إيه النهاردة؟";
  }
  if (/مساء الخير/.test(normAr)) {
    return "مساء الفل يا فندم! 🌙 عامل إيه النهاردة؟ قولي تحب نتكلم في إيه؟";
  }
  if (/السلام عليكم/.test(normAr)) {
    return "وعليكم السلام ورحمة الله وبركاته! 😊 أهلاً بيك يا فندم، أساعدك إزاي النهاردة؟";
  }
  if (/^(شكرا+|شكراً|تسلم|متشكر|الف شكر)/.test(normAr)) {
    return "العفو يا فندم تحت أمرك في أي وقت! 😊 لو احتجت أي حاجة تانية قولي فوراً.";
  }
  if (/^(thanks|thank you|thx|ty)\b/i.test(lower)) {
    return "You're very welcome! 😊 Let me know anytime if there's anything else I can help you with.";
  }
  if (/^(merci)\b/i.test(lower)) {
    return "Avec plaisir ! 😊 Dites-moi si je peux vous aider pour autre chose.";
  }
  if (/^(gracias)\b/i.test(lower)) {
    return "¡Con mucho gusto! 😊 Dime si necesitas ayuda con algo más.";
  }

  // 2. Identity & Capabilities
  if (
    /(انت مين|اسمك ايه|اسمك اي|مين انت|بتعمل ايه|تعرف تعمل ايه)/.test(normAr) ||
    /\b(who are you|what is your name|your name|what can you do|help me)\b/i.test(lower)
  ) {
    if (scriptLang === "ar") {
      return "أنا Vexsa، مساعدك الذكي! 😊 تقدر تسألني في أي حاجة: دردشة طبيعية، ترجمة لأي لغة، شرح دروس ومفاهيم، وصفات أكل، كتابة بوستات، وكمان لو حابب تقارن أسعار منتجات وتشتري أونلاين. تحب نبدأ بإيه؟";
    }
    return "I'm Vexsa, your smart AI assistant! 😊 I can chat naturally, translate languages, explain topics, share recipes, write captions, help with study or work, and compare deals whenever you ask. What would you like to do?";
  }

  // 3. Direct arithmetic
  const mathResult = tryEvaluateMath(clean);
  if (mathResult !== null) {
    if (scriptLang === "ar") {
      return `الناتج هو: **${mathResult}** ✨`;
    }
    return `The result is **${mathResult}** ✨`;
  }

  // 4. Direct Recipes (no shopping links!)
  if (/(هريسه|بسبوسه)/.test(normAr)) {
    return `أكيد يا فندم! دي مكونات وطريقة عمل **الهريسة / البسبوسة** في البيت بسهولة 🍮:

**المكونات:**
• 2 كوب سميد (دقيق بسبوسة) ناعم أو وسط
• ½ كوب سكر
• ½ كوب سمن أو زبدة سايحة
• ½ كوب زبادي (أو لبن رايب)
• ½ كوب جوز هند مبشور (اختياري)
• 1 ملعقة صغيرة بيكنج باودر
• رشة فانيليا
• مكسرات للوش (لوز أو بندق أو سوداني)

**للشربات (القطر):**
• 1.5 كوب سكر + 1.5 كوب مياه + عصير نصف ليمونة + فانيليا (يغلي 7 دقايق ويكون دافي).

**الطريقة:**
1. اخلطي السميد والسكر وجوز الهند والبيكنج باودر، وبعدين قلبي معاهم السمن والزبادي تقليب خفيف بدون عجن.
2. افردي الخليط في صينية مدهونة سمن وقطعيها وحطي المكسرات.
3. ادخليها فرن سخن على 180 درجة حوالي 25–30 دقيقة لحد ما تاخد لون دهبي، واسقيها بالشربات الدافي أول ما تطلع!

تحب أقولك أسرار نجاحها عشان تطلع طرية زي المحلات؟ 😊`;
  }

  if (/(كيك|كيكه|cake)/i.test(normAr) && /(مكونات|طريقه|وصفه|عمل|recipe|ingredients)/i.test(`${normAr} ${lower}`)) {
    if (scriptLang === "ar") {
      return `أكيد يا فندم! دي مكونات **الكيكة اليومية الهشة** 🍰:

**المكونات:**
• 2 كوب دقيق منخول
• 1 كوب سكر
• ½ كوب زيت أو زبدة
• 1 كوب حليب دافي
• 3 بيضات بدرجة حرارة الغرفة
• 1 كيس بيكنج باودر + رشة فانيليا + رشة ملح

**الطريقة:** اضربي البيض والسكر والفانيليا كويس، ضيفي الزيت والحليب، وبعدين الدقيق والبيكنج باودر. صبيها في صينية مدهونة واخبزيها على 180 درجة لمدة 35 دقيقة. تحب نعملها بالشوكولاتة ولا فانيليا؟`;
    }
    return `Here is an easy **Classic Fluffy Cake** recipe 🍰:\n\n**Ingredients:**\n• 2 cups all-purpose flour\n• 1 cup sugar\n• ½ cup oil or melted butter\n• 1 cup milk\n• 3 eggs + 1 tbsp baking powder + 1 tsp vanilla extract\n\nMix wet ingredients, fold in dry ingredients, and bake at 180°C (350°F) for 30–35 minutes. Want a chocolate version?`;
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
      ar: "أهلاً بيك يا فندم! 😊 أنا الحمد لله بخير تمام، إنت عامل إيه؟ قولي تحب نتكلم في إيه أو أساعدك إزاي النهاردة!",
      en: "Hey there! 😊 I'm doing great—how are you doing today? Ask me anything or let me know how I can help!",
      fr: "Bonjour ! 😊 Je vais très bien, et vous ? Dites-moi comment je peux vous aider aujourd'hui !",
      es: "¡Hola! 😊 Estoy muy bien, ¿y tú? Dime en qué te puedo ayudar hoy.",
      de: "Hallo! 😊 Mir geht's super — wie geht es dir heute? Wie kann ich dir helfen?",
      pt: "Olá! 😊 Tudo ótimo por aqui, e com você? Como posso te ajudar hoje?",
      it: "Ciao! 😊 Tutto bene, e tu? Dimmi pure come posso aiutarti oggi!",
      tr: "Merhaba! 😊 Çok iyiyim, sen nasılsın? Bugün sana nasıl yardımcı olabilirim?",
    };
    return greetingPrompt[lang];
  }

  if (intent === "non_shopping") {
    const directAnswer = answerDirectLocalKnowledge(query, scriptLang);
    if (directAnswer) return directAnswer;

    if (scriptLang === "ru") {
      return "Конечно, я здесь и готов помочь! 😊 Напиши подробнее, что именно нужно — перевести, объяснить или ответить на вопрос — и я сразу помогу.";
    }
    if (scriptLang === "zh") {
      return "当然可以，我随时为你解答！😊 请告诉我你想翻译、解释或了解的具体内容。";
    }
    if (scriptLang === "ja") {
      return "もちろんお手伝いします！😊 翻訳したい文や知りたいことをもう少し詳しく教えてください。";
    }
    if (scriptLang === "ko") {
      return "물론이죠, 바로 도와드릴게요! 😊 번역이나 설명이 필요한 내용을 편하게 말씀해 주세요.";
    }
    if (scriptLang === "hi") {
      return "बिल्कुल, मैं मदद के लिए तैयार हूँ! 😊 आप जो अनुवाद, जानकारी या सवाल पूछना चाहते हैं, थोड़ा और विस्तार से लिखें।";
    }

    const cleanTopic = query.replace(/\s+/g, " ").trim().slice(0, 60);
    const nonShoppingPrompt: Record<Language, string> = {
      ar: `أكيد يا فندم! 😊 فهمت إنك بتسأل عن "${cleanTopic}" — قولي تحب أجاوبك عليها باختصار ولا بالتفصيل والخطوات؟`,
      en: `Sure thing! 😊 About "${cleanTopic}"—would you like a quick summary or a detailed step-by-step answer?`,
      fr: `Bien sûr ! 😊 À propos de « ${cleanTopic} », voulez-vous un résumé rapide ou une explication détaillée ?`,
      es: `¡Claro! 😊 Sobre "${cleanTopic}", ¿prefieres un resumen rápido o una explicación paso a paso?`,
      de: `Klar! 😊 Zu „${cleanTopic}“ — möchtest du eine kurze Zusammenfassung oder eine ausführliche Erklärung?`,
      pt: `Claro! 😊 Sobre "${cleanTopic}", prefere um resumo rápido ou uma explicação detalhada?`,
      it: `Certamente! 😊 Riguardo a "${cleanTopic}", preferisci un riassunto veloce o una spiegazione dettagliata?`,
      tr: `Tabii! 😊 "${cleanTopic}" hakkında kısa bir özet mi istersin yoksa adım adım detaylı bir anlatım mı?`,
    };
    return nonShoppingPrompt[lang];
  }

  const productName = extractRequestedProduct(query);
  const prices = LIVE_PRICE_BY_LANG[lang];

  if (!productName) {
    const askShoppingProduct: Record<Language, string> = {
      ar: "أكيد يا فندم! 😊 تحب تشتري منتج إيه بالظبط؟ اكتبلي اسمه وهجبلك أحسن عروضه فوراً.",
      en: "Sure! 😊 What product are you looking to buy? Tell me the item name and I'll find the best deals for you.",
      fr: "Bien sûr ! 😊 Quel produit souhaitez-vous acheter ? Écrivez son nom et je vous montrerai les meilleures options.",
      es: "¡Claro! 😊 ¿Qué producto quieres comprar? Dime el nombre y te muestro las mejores opciones.",
      de: "Gerne! 😊 Welches Produkt möchtest du kaufen? Schreib mir den Namen!",
      pt: "Claro! 😊 Qual produto você quer comprar? Escreva o nome!",
      it: "Certo! 😊 Che prodotto vuoi acquistare? Scrivimi il nome!",
      tr: "Tabii! 😊 Hangi ürünü satın almak istiyorsun? Adını yazman yeterli!",
    };
    return askShoppingProduct[lang];
  }

  const introByLang: Record<Language, string> = {
    ar: `أهلاً بيك يا فندم! 😊 جبتلك أحسن 3 اختيارات لـ **${productName}** على حسب طلبك بالظبط:`,
    en: `Here are the top 3 shopping options for **${productName}** matching your request:`,
    fr: `Voici les 3 meilleures options pour **${productName}** selon votre demande :`,
    es: `Aquí tienes las 3 mejores opciones para **${productName}** según tu búsqueda:`,
    de: `Hier sind die 3 besten Kaufoptionen für **${productName}** passend zu deiner Anfrage:`,
    pt: `Aqui estão as 3 melhores opções para **${productName}** conforme o seu pedido:`,
    it: `Ecco le 3 migliori opzioni per **${productName}** in base alla tua richiesta:`,
    tr: `İsteğine göre **${productName}** için en iyi 3 alışveriş seçeneği:`,
  };

  const outroByLang: Record<Language, string> = {
    ar: `دوس على أي لينك فوق عشان تشوف كل موديلات وأسعار **${productName}** المتاحة دلوقتي. تحب لون معين أو مواصفات محددة؟`,
    en: `Tap any link above to compare live deals and models for **${productName}**. Looking for a specific color or budget?`,
    fr: `Cliquez sur un lien ci-dessus pour voir les offres et modèles de **${productName}**. Vous cherchez une couleur ou un budget précis ?`,
    es: `Toca cualquier enlace arriba para ver modelos y precios de **${productName}**. ¿Buscas un color específico o mejor precio?`,
    de: `Klicke oben auf einen Link, um Angebote für **${productName}** zu vergleichen. Suchst du eine bestimmte Farbe oder einen günstigeren Preis?`,
    pt: `Toque em qualquer link acima para conferir ofertas de **${productName}**. Procura alguma cor específica ou preço mais baixo?`,
    it: `Tocca uno dei link qui sopra per vedere offerte e modelli di **${productName}**. Cerchi un colore specifico o un prezzo più basso?`,
    tr: `**${productName}** fırsatlarını ve modellerini görmek için yukarıdaki bağlantılara tıkla. Belirli bir renk veya daha uygun fiyat ister misin?`,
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
