export const VEXSA_MEMORY_STORAGE_KEY = "vexsa_companion_memory_v1";
const MAX_STORED_MESSAGES = 20;
const MAX_STORED_INTERESTS = 15;

export interface VexsaMemoryMessage {
  role: "user" | "model";
  text: string;
  createdAt: number;
}

export interface VexsaCompanionMemory {
  userName: string | null;
  interests: string[];
  lastMessages: VexsaMemoryMessage[];
  lastUpdatedAt: number;
}

const DEFAULT_MEMORY: VexsaCompanionMemory = {
  userName: null,
  interests: [],
  lastMessages: [],
  lastUpdatedAt: 0,
};

const NON_NAME_WORDS_AR = new Set([
  "تعبان",
  "تعبانة",
  "زعلان",
  "زعلانة",
  "فرحان",
  "فرحانة",
  "سعيد",
  "سعيدة",
  "حزين",
  "حزينة",
  "مبسوط",
  "مبسوطة",
  "مخنوق",
  "مخنوقة",
  "متضايق",
  "متضايقة",
  "قلقان",
  "قلقانة",
  "زهقان",
  "زهقانة",
  "كويس",
  "كويسة",
  "تمام",
  "الحمدلله",
  "عايز",
  "عايزة",
  "عاوز",
  "عاوزة",
  "محتاج",
  "محتاجة",
  "بحب",
  "بكره",
  "رايح",
  "رايحة",
  "جاي",
  "جاية",
  "هنا",
  "بدرس",
  "بشتغل",
  "عندي",
  "معاك",
  "معاكي",
  "فيكسا",
  "مش",
  "جديد",
  "جديدة",
  "راجعت",
  "رجعت",
  "وصلت",
  "اسمي",
]);

const NON_NAME_WORDS_EN = new Set([
  "sad",
  "happy",
  "tired",
  "excited",
  "upset",
  "angry",
  "bored",
  "stressed",
  "fine",
  "good",
  "great",
  "okay",
  "ok",
  "back",
  "here",
  "vexsa",
  "new",
  "looking",
  "trying",
  "feeling",
  "going",
  "hungry",
  "sleepy",
  "lonely",
]);

const INTEREST_KEYWORDS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /(برمجة|كود|تطوير|تطبيق|موقع|coding|programming|software)/i, label: "البرمجة والتقنية" },
  { pattern: /(ميكب|مكياج|بشرة|سكين\s*كير|شعر|تجميل|عناية|skincare|makeup)/i, label: "الجمال والعناية بالبشرة" },
  { pattern: /(لبس|فستان|فساتين|موضة|هدوم|أزياء|شنطة|شوز|fashion|outfit)/i, label: "الموضة واللبس" },
  { pattern: /(طبخ|أكل|اكل|وصفات|حلويات|قهوة|كوفي|cooking|food|coffee)/i, label: "الأكل والطبخ" },
  { pattern: /(كورة|كرة|أهلي|زمالك|رياضة|جيم|تمرين|لياقة|football|gym|fitness)/i, label: "الرياضة والجيم" },
  { pattern: /(سفر|رحلة|مصيف|بلد|سياحة|travel|trip)/i, label: "السفر والرحلات" },
  { pattern: /(فيلم|أفلام|افلام|مسلسل|مسلسلات|سينما|أنمي|انمي|movie|series|anime)/i, label: "الأفلام والمسلسلات" },
  { pattern: /(أغاني|اغاني|موسيقى|غنا|مزيكا|music|songs)/i, label: "الموسيقى والأغاني" },
  { pattern: /(قراءة|كتب|كتاب|رواية|روايات|reading|books)/i, label: "القراءة والكتب" },
  { pattern: /(تصميم|جرافيك|فوتوشوب|رسم|فن|design|art|drawing)/i, label: "التصميم والفن" },
  { pattern: /(شغل|بيزنس|مشروع|تسويق|تجارة|عمل|business|work|marketing)/i, label: "الشغل والبيزنس" },
  { pattern: /(دراسة|مذاكرة|امتحان|امتحانات|جامعة|كلية|مدرسة|study|exam)/i, label: "الدراسة والمذاكرة" },
  { pattern: /(شوبينج|تسوق|عروض|خصومات|نون|تيمو|أمازون|shopping|deals)/i, label: "التسوق والعروض" },
  { pattern: /(ألعاب|العاب|جيمنج|بلايستيشن|gaming|games)/i, label: "الألعاب والجيمنج" },
];

let inMemoryLastMessages: VexsaMemoryMessage[] = [];

export function loadVexsaMemory(): VexsaCompanionMemory {
  if (typeof window === "undefined") {
    return { ...DEFAULT_MEMORY };
  }
  try {
    const raw = localStorage.getItem(VEXSA_MEMORY_STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_MEMORY,
        lastMessages: inMemoryLastMessages.slice(-MAX_STORED_MESSAGES),
      };
    }
    const parsed = JSON.parse(raw) as Partial<VexsaCompanionMemory>;
    const userName =
      typeof parsed.userName === "string" && parsed.userName.trim().length > 0
        ? parsed.userName.trim().slice(0, 40)
        : null;
    const interests = Array.isArray(parsed.interests)
      ? parsed.interests
          .filter((item): item is string => typeof item === "string" && item.trim().length > 0)
          .map((item) => item.trim().slice(0, 60))
          .slice(-MAX_STORED_INTERESTS)
      : [];
    const lastUpdatedAt = typeof parsed.lastUpdatedAt === "number" ? parsed.lastUpdatedAt : 0;

    // Strip any legacy messages previously saved in localStorage
    if ("lastMessages" in parsed) {
      try {
        localStorage.setItem(
          VEXSA_MEMORY_STORAGE_KEY,
          JSON.stringify({ userName, interests, lastUpdatedAt })
        );
      } catch {
        // Ignore storage quota errors
      }
    }

    return {
      userName,
      interests,
      lastMessages: inMemoryLastMessages.slice(-MAX_STORED_MESSAGES),
      lastUpdatedAt,
    };
  } catch {
    return {
      ...DEFAULT_MEMORY,
      lastMessages: inMemoryLastMessages.slice(-MAX_STORED_MESSAGES),
    };
  }
}

export function saveVexsaMemory(memory: VexsaCompanionMemory): void {
  inMemoryLastMessages = memory.lastMessages
    .filter((m) => m.text.trim().length > 0)
    .slice(-MAX_STORED_MESSAGES);
  if (typeof window === "undefined") return;
  try {
    const metadataOnly = {
      userName: memory.userName?.trim() ? memory.userName.trim().slice(0, 40) : null,
      interests: Array.from(
        new Set(memory.interests.map((s) => s.trim()).filter(Boolean))
      ).slice(-MAX_STORED_INTERESTS),
      lastUpdatedAt: Date.now(),
    };
    localStorage.setItem(VEXSA_MEMORY_STORAGE_KEY, JSON.stringify(metadataOnly));
  } catch {
    // Ignore storage quota errors
  }
}

function cleanCandidateName(raw: string): string | null {
  const cleaned = raw
    .replace(/[.,!؟،:;"'()\[\]{}]/g, " ")
    .trim()
    .split(/\s+/)[0]
    ?.trim();
  if (!cleaned || cleaned.length < 2 || cleaned.length > 24) return null;
  if (/^\d+$/.test(cleaned)) return null;
  if (/^(فيكسا|vexsa)$/i.test(cleaned)) return null;
  if (NON_NAME_WORDS_AR.has(cleaned) || NON_NAME_WORDS_EN.has(cleaned.toLowerCase())) {
    return null;
  }
  return cleaned;
}

export function extractNameFromUserMessage(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;

  const explicitArPatterns = [
    /(?:^|\s)(?:أنا|انا)\s+اسمي\s+([\u0600-\u06FFa-zA-Z]{2,24})/i,
    /(?:^|\s)اسمي\s+(?:هو\s+|هي\s+)?([\u0600-\u06FFa-zA-Z]{2,24})/i,
    /(?:^|\s)(?:ناديني|قوليلي|سميني)\s+(?:يا\s+)?([\u0600-\u06FFa-zA-Z]{2,24})/i,
  ];
  for (const regex of explicitArPatterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) {
      const candidate = cleanCandidateName(match[1]);
      if (candidate) return candidate;
    }
  }

  const explicitEnPatterns = [
    /\bmy\s+name\s+is\s+([a-zA-Z\u0600-\u06FF]{2,24})/i,
    /\bcall\s+me\s+([a-zA-Z\u0600-\u06FF]{2,24})/i,
    /^(?:i\s*am|i'm)\s+([a-zA-Z\u0600-\u06FF]{2,24})(?:[.!,]?$|\s+(?:and|nice|from)\b)/i,
  ];
  for (const regex of explicitEnPatterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) {
      const candidate = cleanCandidateName(match[1]);
      if (candidate) return candidate;
    }
  }

  const otherLangPatterns = [
    /\b(?:benim\s+ad[ıi]m|ad[ıi]m)\s+([a-zA-ZçğıöşüÇĞİÖŞÜ]{2,24})/i,
    /\b(?:je\s+m'appelle|moi\s+c'est)\s+([a-zA-ZÀ-ÿ]{2,24})/i,
    /\b(?:me\s+llamo|mi\s+nombre\s+es)\s+([a-zA-ZÀ-ÿ]{2,24})/i,
    /\b(?:ich\s+heiße|ich\s+heisse|mein\s+name\s+ist)\s+([a-zA-ZÀ-ÿß]{2,24})/i,
    /\b(?:mi\s+chiamo|il\s+mio\s+nome\s+è)\s+([a-zA-ZÀ-ÿ]{2,24})/i,
    /\b(?:meu\s+nome\s+é|me\s+chamo)\s+([a-zA-ZÀ-ÿ]{2,24})/i,
  ];
  for (const regex of otherLangPatterns) {
    const match = trimmed.match(regex);
    if (match?.[1]) {
      const candidate = cleanCandidateName(match[1]);
      if (candidate) return candidate;
    }
  }

  // Short self-intro like "أنا سارة" or "انا أحمد يا فيكسا"
  const shortIntroMatch = trimmed.match(
    /^(?:أهلاً|اهلا|أهلا|هاي|سلام|ازيك|صباح الخير|مساء الخير)?[\s،,!]*(?:أنا|انا)\s+([\u0600-\u06FFa-zA-Z]{2,20})(?:\s+يا\s+فيكسا)?[.!؟\s]*$/i
  );
  if (shortIntroMatch?.[1]) {
    const candidate = cleanCandidateName(shortIntroMatch[1]);
    if (candidate) return candidate;
  }

  return null;
}

export function extractInterestsFromUserMessage(text: string): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  const found = new Set<string>();

  for (const item of INTEREST_KEYWORDS) {
    if (item.pattern.test(trimmed)) {
      found.add(item.label);
    }
  }

  const phraseMatches = [
    ...trimmed.matchAll(/(?:بحب|بهتم\s+بـ?|هوايتي|بشتغل\s+في|بدرس)\s+([^\n.،,!?؟]{2,28})/gi),
    ...trimmed.matchAll(/\b(?:i\s+love|i\s+like|my\s+hobby\s+is|interested\s+in)\s+([^\n.,!?]{2,28})/gi),
  ];
  for (const m of phraseMatches) {
    const phrase = (m[1] ?? "").trim();
    if (
      phrase.length >= 2 &&
      phrase.length <= 28 &&
      !/^(إنك|انك|أنت|انتي|انت|ده|دي|كده|أوي|جداً|قوي|you|it|that|this)$/i.test(phrase)
    ) {
      found.add(phrase);
    }
  }

  return Array.from(found);
}

export function recordVexsaMemoryTurn(params: {
  userText: string;
  assistantText?: string;
}): VexsaCompanionMemory {
  const current = loadVexsaMemory();
  const cleanUser = params.userText.trim();
  const cleanAssistant = (params.assistantText ?? "").trim();

  const detectedName = cleanUser ? extractNameFromUserMessage(cleanUser) : null;
  const userName = detectedName || current.userName;

  const detectedInterests = cleanUser ? extractInterestsFromUserMessage(cleanUser) : [];
  const interests = Array.from(
    new Set([...current.interests, ...detectedInterests])
  ).slice(-MAX_STORED_INTERESTS);

  const nextMessages = [...current.lastMessages];
  const now = Date.now();
  if (cleanUser) {
    const last = nextMessages[nextMessages.length - 1];
    if (!(last?.role === "user" && last.text === cleanUser)) {
      nextMessages.push({ role: "user", text: cleanUser.slice(0, 600), createdAt: now });
    }
  }
  if (cleanAssistant) {
    const last = nextMessages[nextMessages.length - 1];
    if (last?.role === "model") {
      // Update latest assistant entry if streaming completed cleanly
      nextMessages[nextMessages.length - 1] = {
        role: "model",
        text: cleanAssistant.slice(0, 600),
        createdAt: now,
      };
    } else {
      nextMessages.push({
        role: "model",
        text: cleanAssistant.slice(0, 600),
        createdAt: now + 1,
      });
    }
  }

  const updated: VexsaCompanionMemory = {
    userName,
    interests,
    lastMessages: nextMessages.slice(-MAX_STORED_MESSAGES),
    lastUpdatedAt: now,
  };
  saveVexsaMemory(updated);
  return updated;
}
