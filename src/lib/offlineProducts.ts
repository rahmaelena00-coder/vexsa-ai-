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

export type OfflineIntent = "greeting" | "non_shopping" | "shopping" | "ambiguous";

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
    /\b(merhaba|selam|istiyorum|lazım|fiyat|teşekkür|nasılsın|lütfen|ürün|satın|al|nerede|en\s+iyi|çevir|açıkla|anlat|yardım)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }
  if (
    /\b(merhaba|selam|istiyorum|fiyatı|fiyat|teşekkürler|teşekkür|nasılsın|lütfen|arıyorum|ürün|çevir|açıkla|yardım)\b/i.test(
      clean
    )
  ) {
    return "tr";
  }

  if (
    /[¿¡ñÑ]/.test(clean) ||
    /\b(hola|gracias|por\s+favor|quiero|necesito|busco|cuánto|cuanto|precio|estoy\s+buscando|me\s+gustaría|comprar|dónde|como\s+estás|traduce|traducir|explica|ayuda|cuéntame)\b/i.test(
      clean
    )
  ) {
    return "es";
  }

  if (
    /[àâäçéèêëîïôöùûüÿœæ]/i.test(clean) &&
    /\b(bonjour|salut|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|pourquoi|comment|avec|pour|une|acheter|traduis|traduire|explique|raconte|aide)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }
  if (
    /\b(bonjour|salut|bonsoir|merci|je\s+veux|je\s+cherche|j'ai\s+besoin|combien|prix|s'il\s+vous\s+plaît|acheter|traduis|traduire|explique|aide)\b/i.test(
      clean
    )
  ) {
    return "fr";
  }

  if (
    /[ß]/.test(clean) ||
    /\b(hallo|guten\s+tag|danke|bitte|ich\s+möchte|ich\s+will|ich\s+brauche|ich\s+suche|preis|kaufen|wie\s+viel|übersetze|erkläre|hilfe)\b/i.test(
      clean
    )
  ) {
    return "de";
  }

  if (
    /[ãõ]/i.test(clean) ||
    /\b(olá|ola|obrigado|obrigada|por\s+favor|eu\s+quero|quero\s+comprar|preciso\s+de|procuro|preço|preco|quanto\s+custa|traduz|traduzir|explica|ajuda)\b/i.test(
      clean
    )
  ) {
    return "pt";
  }

  if (
    /\b(ciao|salve|grazie|per\s+favore|voglio|vorrei|cerco|prezzo|quanto\s+costa|comprare|traduci|spiega|aiuto)\b/i.test(
      clean
    )
  ) {
    return "it";
  }

  if (
    /\b(hello|hi|hey|thanks|thank\s+you|please|i\s+want|i\s+need|i\s+would\s+like|looking\s+for|search\s+for|find\s+me|show\s+me|buy|how\s+much|price|best|cheap|recommend|good\s+morning|good\s+evening|where\s+can\s+i|translate|explain|meaning|what\s+does|help|tell\s+me|how\s+are\s+you|story)\b/i.test(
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
  "هات",
  "هاتلي",
  "فين",
  "ايه",
  "كام",
  "بكام",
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
  /(?:عايز\s+اشتري|عاوز\s+اشتري|عايزة\s+اشتري|عاوزة\s+اشتري|عايز\s+اجيب|عاوز\s+اجيب|محتاج\s+اشتري|محتاجه\s+اشتري|اشتري|أشتري|شراء|هاتلي|هات|جيبلي|وريني|شوفلي|فين\s+(?:الاقي|ألاقي|ابيع|يتباع|اجيب|أجيب|اشتري|أشتري)?|بكام|بكم|كام\s+سعر|سعر|أسعار|اسعار|لينك|رابط|ابحث\s+عن|دور\s+على|دورلي\s+على|بدور\s+على|بتدور\s+على|عروض|عرض\s+على|أرخص|ارخص|خصم|كوبون|نون|تيمو|علي\s+إكسبريس|علي\s+اكسبريس)|\b(?:buy|purchase|shop(?:\s+for)?|order|price|how\s+much(?:\s+is|\s+are|\s+does)?|cost|link(?:\s+for|\s+to)?|where\s+(?:to|can\s+i)\s+buy|find\s+me|search\s+for|deals?\s+on|cheapest|noon|temu|aliexpress|acheter|prix|combien|lien|comprar|precio|cuánto|enlace|kaufen|preis|wie\s+viel|preço|prezzo|comprare|satın\s+al|fiyat|ne\s+kadar)\b/i;

const CLEAR_NON_SHOPPING_PATTERN =
  /(?:ترجم(?:لي|ه|ها|هاش)?|الترجمة|ترجمة|يعني\s+ايه|معنى|معني|اشرح(?:لي)?|فهمني|وضحلي|احكي(?:لي)?|حكاية|قصة|ساعدني|مساعدة|ازيك|ازيكم|عامل\s+ايه|عاملة\s+ايه|اخبارك|أخبارك|صباح\s+الخير|مساء\s+الخير|اكتب(?:لي)?|لخص(?:لي)?|برمجة|كود|مذاكرة|امتحان|واجب|حل\s+السؤال|نكتة|اديني\s+نصيحة|نصيحة)|\b(?:translate|translation|what\s+does\b.*\bmean|meaning\s+of|define|explain|clarify|tell\s+me\s+(?:a\s+)?story|help\s+me|how\s+are\s+you|summarize|summary|write\s+(?:me\s+)?(?:a|an)|code|homework|joke|advice|traduis|traduire|traduction|explique|raconte|aide[- ]moi|traduce|traducir|explica|ayúdame|ayuda|cuéntame|übersetze|erkläre|hilf\s+mir|traduz|traduzir|explica|me\s+ajuda|traduci|spiega|aiutami|çevir|açıkla|anlat|yardım\s+et)\b/i;

const GREETING_ONLY_PATTERN =
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام|أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|عامل\s+ايه|عاملة\s+ايه|اخبارك|أخبارك|شكرا+|شكراً|تسلم|تمام|ماشي|اوكي|فيكسا|يا\s+فيكسا|hi+|hello+|hey+|good\s+morning|good\s+evening|how\s+are\s+you|thanks|thank\s+you|ok|okay|vexsa|bonjour|salut|bonsoir|merci|hola|gracias|buenos\s+días|hallo|guten\s+tag|danke|olá|ola|obrigado|ciao|salve|grazie|merhaba|selam|teşekkür(?:ler)?)(?:\s+(?:بيك|يا\s+فيكسا|vexsa|my\s+friend|bro|there))?[؟?!.,،\s]*$/i;

export function classifyOfflineIntent(query: string): OfflineIntent {
  const clean = query.replace(/\s+/g, " ").trim();
  if (!clean) return "greeting";

  if (GREETING_ONLY_PATTERN.test(clean)) {
    return "greeting";
  }

  const hasShopping = CLEAR_SHOPPING_PATTERN.test(clean);
  const hasNonShopping = CLEAR_NON_SHOPPING_PATTERN.test(clean);

  if (hasNonShopping && !hasShopping) {
    return "non_shopping";
  }

  if (hasShopping) {
    return "shopping";
  }

  // Questions or conversational sentences without shopping keywords are general chat, not shopping
  const wordCount = clean.split(/\s+/).filter(Boolean).length;
  if (
    /[؟?]/.test(clean) ||
    wordCount >= 4 ||
    /^(?:ليه|إزاي|ازاي|متى|امتى|مين|ايه\s+هو|ايه\s+هي|ما\s+هو|ما\s+هي|كيف|لماذا|هل|ممكن\s+تقولي|قولي)\b/i.test(
      clean
    ) ||
    /^(?:why|how\s+do|how\s+to|what\s+is|who\s+is|when\s+did|can\s+you|could\s+you|do\s+you)\b/i.test(
      clean
    )
  ) {
    return "non_shopping";
  }

  return "ambiguous";
}

const LEADING_PHRASE_PATTERNS: RegExp[] = [
  /^(?:السلام\s+عليكم(?:\s+ورحمة\s+الله(?:\s+وبركاته)?)?|وعليكم\s+السلام)\s*[،,!؟.?]*\s*/i,
  /^(?:أهلا+|اهلا+|أهلاً|مرحبا+|هاي|هلو|صباح\s+الخير|مساء\s+الخير|ازيك(?:م)?|عامل\s+ايه|عاملة\s+ايه)(?:\s+(?:بيك|يا\s+\S+))?\s*[،,!؟.?]*\s*/i,
  /^(?:bonjour|salut|bonsoir|hola|buenos\s+días|buenas\s+tardes|hallo|guten\s+tag|olá|ola|ciao|salve|merhaba|selam)\s*[،,!؟.?]*\s*/i,
  /^(?:يا\s+)?(?:فيكسا|vexsa)\s*[،,!؟.?]*\s*/i,
  /^(?:لو\s+سمحت|من\s+فضلك|بعد\s+إذنك|بعد\s+اذنك|ممكن|please|s'il\s+vous\s+plaît|por\s+favor|bitte|per\s+favore|lütfen)\s*[،,!؟.?]*\s*/i,
  /^(?:انا\s+)?(?:عايز|عاوز|عايزة|عاوزه|محتاج|محتاجة|محتاجه|نفسي\s+في|بدور\s+على|بتدور\s+على|ابحث\s+عن|ببحث\s+عن|دورلي\s+على|دور\s+على|هاتلي|هات|جيبلي|رشحلي|اقترحلي|وريني|شوفلي|فين\s+(?:الاقي|ألاقي|اجيب|أجيب|اشتري|أشتري)?|ابغى|أبغى|أريد|اريد)(?:\s+(?:اشتري|أشتري|اجيب|أجيب|اشوف|أشوف|سعر|أسعار|اسعار|أفضل|افضل|أحسن|احسن|أرخص|ارخص|لينك|رابط))?\s+/i,
  /^(?:i\s+(?:want|need|would\s+like)(?:\s+to\s+(?:buy|order|find|shop\s+for))?|looking\s+(?:for|to\s+buy)|search\s+for|find\s+me|show\s+me|recommend(?:\s+me)?|buy|order|purchase|get\s+me|where\s+(?:to|can\s+i)\s+buy|link\s+(?:for|to)|price\s+of|how\s+much\s+(?:is|are))\s+(?:a|an|the|some)?\s*/i,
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

export function formatOfflineProductsReply(
  query: string,
  fallbackLang: Language = "ar"
): string {
  const lang = detectMessageLanguage(query, fallbackLang);
  const intent = classifyOfflineIntent(query);

  if (intent === "greeting") {
    const greetingPrompt: Record<Language, string> = {
      ar: "أهلاً بيك يا فندم في فيكسا! 😊 الحمد لله بخير، منورنا!\n\nتقدر تسألني أي سؤال، تترجم أو تفهم أي حاجة، أو تقولي عايز تشتري منتج إيه وهجبلك أحسن عروضه فوراً.",
      en: "Hey there, welcome to Vexsa! 😊 I'm doing great—how can I help you today?\n\nYou can ask me to translate or explain anything, chat normally, or tell me what product you want to buy!",
      fr: "Bonjour et bienvenue sur Vexsa ! 😊 Comment puis-je vous aider aujourd'hui ?\n\nVous pouvez me demander de traduire, d'expliquer, de discuter ou de chercher un produit à acheter !",
      es: "¡Hola y bienvenido a Vexsa! 😊 ¿Cómo puedo ayudarte hoy?\n\nPuedes pedirme que traduzca, explique algo, charlemos o buscar un producto para comprar.",
      de: "Hallo und willkommen bei Vexsa! 😊 Wie kann ich dir heute helfen?\n\nIch kann für dich übersetzen, Dinge erklären, chatten oder Produkte zum Kaufen heraussuchen!",
      pt: "Olá e bem-vindo à Vexsa! 😊 Como posso ajudar hoje?\n\nPosso traduzir, explicar algo, conversar ou procurar um produto para você comprar!",
      it: "Ciao e benvenuto su Vexsa! 😊 Come posso aiutarti oggi?\n\nPosso tradurre, spiegare qualcosa, fare due chiacchiere o cercare un prodotto da acquistare!",
      tr: "Merhaba, Vexsa'ya hoş geldin! 😊 Bugün sana nasıl yardımcı olabilirim?\n\nÇeviri yapabilir, bir konuyu açıklayabilir, sohbet edebilir veya satın almak istediğin ürünleri arayabilirim!",
    };
    return greetingPrompt[lang];
  }

  if (intent === "non_shopping") {
    const nonShoppingPrompt: Record<Language, string> = {
      ar: "أكيد يا فندم تحت أمرك! 😊 اكتبلي النص أو الجملة أو الموضوع اللي حابب أترجمهولك أو أشرحهولك بالتفصيل وأنا معاك حالاً.",
      en: "Of course! 😊 Go ahead and share the exact text, word, or topic you want me to translate, explain, or help you with.",
      fr: "Bien sûr ! 😊 Envoyez-moi le texte ou le sujet que vous voulez que je traduise ou explique.",
      es: "¡Por supuesto! 😊 Escríbeme el texto o tema que quieres que traduzca o te explique.",
      de: "Natürlich! 😊 Schick mir einfach den Text oder das Thema, das ich übersetzen oder erklären soll.",
      pt: "Claro! 😊 Pode mandar o texto ou assunto que você quer que eu traduza ou explique.",
      it: "Certamente! 😊 Scrivimi il testo o l'argomento che vuoi che traduca o ti spieghi.",
      tr: "Tabii ki! 😊 Çevirmemi veya açıklamamı istediğin metni ya da konuyu yazman yeterli.",
    };
    return nonShoppingPrompt[lang];
  }

  if (intent === "ambiguous") {
    const ambiguousPrompt: Record<Language, string> = {
      ar: "تقصد تشتري ده ولا أترجمهولك؟",
      en: "Did you mean to buy this, or do you want me to translate or explain it?",
      fr: "Voulez-vous acheter cet article ou souhaitez-vous que je le traduise ou l'explique ?",
      es: "¿Quieres comprar esto o quieres que lo traduzca o te lo explique?",
      de: "Möchtest du das kaufen oder soll ich es für dich übersetzen oder erklären?",
      pt: "Você quer comprar isso ou quer que eu traduza ou explique?",
      it: "Vuoi comprare questo articolo oppure vuoi che lo traduca o te lo spieghi?",
      tr: "Bunu satın almak mı istiyorsun, yoksa çevirmemi veya açıklamamı mı istersin?",
    };
    return ambiguousPrompt[lang];
  }

  // intent === "shopping"
  const productName = extractRequestedProduct(query);
  const prices = LIVE_PRICE_BY_LANG[lang];

  if (!productName) {
    const askShoppingProduct: Record<Language, string> = {
      ar: "أهلاً بيك يا فندم! 😊 تحب تشتري منتج إيه النهاردة؟ اكتبلي اسمه (مثلاً: كوتشي، ساعة، شنطة، سماعة) وهجبلك أحسن 3 اختيارات ليه فوراً!",
      en: "Sure! 😊 What product are you looking to buy today? Tell me the item name and I'll find the top 3 shopping options for you right away!",
      fr: "Avec plaisir ! 😊 Quel produit souhaitez-vous acheter aujourd'hui ? Écrivez son nom et je vous montrerai les 3 meilleures options !",
      es: "¡Claro! 😊 ¿Qué producto quieres comprar hoy? Escribe el nombre y te mostraré las 3 mejores opciones al instante.",
      de: "Gerne! 😊 Welches Produkt möchtest du heute kaufen? Schreib mir den Namen und ich zeige dir sofort die 3 besten Optionen!",
      pt: "Claro! 😊 Qual produto você quer comprar hoje? Escreva o nome e eu mostro as 3 melhores opções na hora!",
      it: "Certo! 😊 Che prodotto vuoi acquistare oggi? Scrivimi il nome e ti mostro subito le 3 migliori opzioni!",
      tr: "Memnuniyetle! 😊 Bugün hangi ürünü satın almak istiyorsun? Adını yaz, sana hemen en iyi 3 seçeneği getireyim!",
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
