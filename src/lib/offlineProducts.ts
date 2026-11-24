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
    /\b(merhaba|selam|istiyorum|lazım|fiyat|teşekkür|nasılsın|lütfen|ürün|satın|al|nerede|en\s+iyi)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }
  if (
    /\b(merhaba|selam|istiyorum|fiyatı|fiyat|teşekkürler|teşekkür|nasılsın|lütfen|arıyorum|ürün)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }

  if (
    /[¿¡ñÑ]/.test(clean) ||
    /\b(hola|gracias|por\s+favor|quiero|necesito|busco|cuánto|cuanto|precio|estoy\s+buscando|me\s+gustaría|comprar|dónde|como\s+estás)\b/i.test(
      clean
    )
  ) {
    return "es";
  }

  if (
    /[àâäçéèêëîïôöùûüÿœæ]/i.test(clean) &&
    /\b(bonjour|salut|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|pourquoi|comment|avec|pour|une|acheter)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }
  if (
    /\b(bonjour|salut|bonsoir|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|s'il\s+vous\s+plaît|acheter)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }

  if (
    /[ß]/.test(clean) ||
    /\b(hallo|guten\s+tag|danke|bitte|ich\s+möchte|ich\s+will|ich\s+brauche|ich\s+suche|preis|kaufen|wie\s+viel)\b/i.test(
      clean
    )
  ) {
    return "de";
  }

  if (
    /[ãõ]/i.test(clean) ||
    /\b(olá|ola|obrigado|obrigada|por\s+favor|eu\s+quero|quero\s+comprar|preciso\s+de|procuro|preço|preco|quanto\s+custa)\b/i.test(
      clean
    )
  ) {
    return "pt";
  }

  if (
    /\b(ciao|salve|grazie|per\s+favore|voglio|vorrei|cerco|prezzo|quanto\s+costa|comprare)\b/i.test(
      clean
    )
  ) {
    return "it";
  }

  if (
    /\b(hello|hi|hey|thanks|thank\s+you|please|i\s+want|i\s+need|i\s+would\s+like|looking\s+for|search\s+for|find\s+me|show\s+me|buy|how\s+much|price|best|cheap|recommend|good\s+morning|good\s+evening|where\s+can\s+i)\b/i.test(
      clean
    )
  ) {
    return "en";
  }

  return fallback;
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
  "ايه",
  "كام",
  "بكام",
  "سعر",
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

const LEADING_PHRASE_PATTERNS: RegExp[] = [
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام)\s*[،,!؟.?]*\s*/i,
  /^(?:أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|عامل\s+ايه|عاملة\s+ايه)(?:\s+(?:بيك|يا\s+\S+))?\s*[،,!؟.?]*\s*/i,
  /^(?:bonjour|salut|bonsoir|hola|buenos\s+días|buenas\s+tardes|hallo|guten\s+tag|olá|ola|ciao|salve|merhaba|selam)\s*[،,!؟.?]*\s*/i,
  /^(?:يا\s+)?(?:فيكسا|vexsa)\s*[،,!؟.?]*\s*/i,
  /^(?:لو\s+سمحت|من\s+فضلك|بعد\s+إذنك|بعد\s+اذنك|ممكن|please|s'il\s+vous\s+plaît|por\s+favor|bitte|per\s+favore|lütfen)\s*[،,!؟.?]*\s*/i,
  /^(?:انا\s+)?(?:عايز|عاوز|عايزة|عاوزه|محتاج|محتاجة|محتاجه|نفسي\s+في|بدور\s+على|بتدور\s+على|ابحث\s+عن|ببحث\s+عن|هاتلي|جيبلي|رشحلي|اقترحلي|وريني|شوفلي|ابغى|أبغى|أريد|اريد)(?:\s+(?:اشتري|أشتري|اجيب|أجيب|اشوف|أشوف|سعر|أسعار|اسعار|أفضل|افضل|أحسن|احسن|أرخص|ارخص))?\s+/i,
  /^(?:i\s+(?:want|need|would\s+like)(?:\s+to\s+buy)?|looking\s+for|search\s+for|find\s+me|show\s+me|recommend(?:\s+me)?|buy|get\s+me|price\s+of|how\s+much\s+is)\s+(?:a|an|the|some)?\s*/i,
  /^(?:je\s+(?:veux|cherche|voudrais)|j'ai\s+besoin\s+d[e']|prix\s+d[e'])\s*(?:un|une|des|du|de\s+la|l'|le|la)?\s*/i,
  /^(?:quiero|necesito|estoy\s+buscando|busco|me\s+gustaría|precio\s+de)\s*(?:un|una|unos|unas|el|la|los|las)?\s*/i,
  /^(?:ich\s+(?:möchte|will|brauche|suche)|preis\s+für)\s*(?:ein|eine|einen|der|die|das)?\s*/i,
  /^(?:eu\s+quero|quero|preciso\s+de|procuro|preço\s+de)\s*(?:um|uma|o|a)?\s*/i,
  /^(?:voglio|vorrei|cerco|prezzo\s+di)\s*(?:un|una|uno|il|la|lo)?\s*/i,
  /^(?:عايز|عاوز|عايزة|عاوزه|محتاج|محتاجة|محتاجه)\s+/i,
  /^(?:سعر|أسعار|اسعار|بكام|أفضل|افضل|أحسن|احسن|أرخص|ارخص|نوع|أنواع|انواع|عروض\s+على|عروض)\s+/i,
  /^(?:عشان|عن|على|في)\s+/i,
];

const TRAILING_PHRASE_PATTERNS: RegExp[] = [
  /\s*(?:لو\s+سمحت|من\s+فضلك|بكام|سعره\s+كام|سعرها\s+كام|في\s+مصر|بسرعة|بسرعه|النهاردة|النهارده|please|in\s+egypt|price|istiyorum|arıyorum)\s*[؟?!.]*$/i,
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

export function formatOfflineProductsReply(
  query: string,
  fallbackLang: Language = "ar"
): string {
  const lang = detectMessageLanguage(query, fallbackLang);
  const productName = extractRequestedProduct(query);
  const prices = LIVE_PRICE_BY_LANG[lang];

  if (!productName) {
    const askPrompt: Record<Language, string> = {
      ar: "أهلاً بيك يا فندم في فيكسا! 😊\n\nقولي بتدور على منتج إيه النهاردة؟ اكتبلي اسم المنتج اللي محتاجه (مثلاً: كوتشي، ساعة، شنطة، سماعة، أو أي منتج في بالك) وهجبلك أحسن 3 اختيارات ليه فوراً!",
      en: "Welcome to Vexsa! 😊\n\nWhat product are you looking for today? Tell me the item you want (like shoes, watch, bag, headphones, or anything else) and I'll find the top 3 shopping options for you right away!",
      fr: "Bienvenue sur Vexsa ! 😊\n\nQuel produit recherchez-vous aujourd'hui ? Écrivez le nom du produit que vous voulez et je vous montrerai les 3 meilleures options immédiatement !",
      es: "¡Bienvenido a Vexsa! 😊\n\n¿Qué producto buscas hoy? Escribe el nombre del producto que quieres y te mostraré las 3 mejores opciones al instante.",
      de: "Willkommen bei Vexsa! 😊\n\nWelches Produkt suchst du heute? Schreib mir den Produktnamen und ich zeige dir sofort die 3 besten Kaufoptionen!",
      pt: "Bem-vindo à Vexsa! 😊\n\nQual produto você está procurando hoje? Escreva o nome do produto e eu mostro as 3 melhores opções na hora!",
      it: "Benvenuto su Vexsa! 😊\n\nChe prodotto stai cercando oggi? Scrivimi il nome del prodotto e ti mostro subito le 3 migliori opzioni!",
      tr: "Vexsa'ya hoş geldin! 😊\n\nBugün hangi ürünü arıyorsun? İstediğin ürünün adını yaz, sana hemen en iyi 3 alışveriş seçeneğini getireyim!",
    };
    return askPrompt[lang];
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
