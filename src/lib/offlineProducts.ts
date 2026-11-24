export interface OfflineProduct {
  name: string;
  description: string;
}

interface OfflineCategory {
  id: string;
  intro: string;
  keywords: string[];
  products: OfflineProduct[];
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

const OFFLINE_CATEGORIES: OfflineCategory[] = [
  {
    id: "headphones",
    intro: "أكيد! دي أفضل ترشيحات سماعات الراس اللي تقدر تعتمد عليها حالياً:",
    keywords: [
      "سماعه راس",
      "سماعات راس",
      "سماعه الراس",
      "هيدفون",
      "هيد فون",
      "headphone",
      "headphones",
      "over ear",
      "q20i",
      "tune 510",
    ],
    products: [
      {
        name: "سماعة راس Anker Q20i",
        description: "عزل ضوضاء ممتاز وبطارية تعيش معاك طول اليوم وصوت نقي جداً",
      },
      {
        name: "سماعة راس JBL Tune 510",
        description: "بيز قوي وتصميم خفيف ومريح للسفر والمذاكرة والشغل",
      },
      {
        name: "سماعة راس Lenovo",
        description: "سعرها ممتاز وجودة صوت واضحة ومناسبة للألعاب والمكالمات",
      },
    ],
  },
  {
    id: "speaker",
    intro: "أحلى ترشيحات سماعات بلوتوث وسبيكر بصوت قوي وشكل شيك:",
    keywords: [
      "سماعه بلوتوث",
      "سماعات بلوتوث",
      "سبيكر",
      "اسبيكر",
      "مكبر صوت",
      "speaker",
      "jbl go",
      "soundcore",
      "محموله",
    ],
    products: [
      {
        name: "سماعة JBL Go 3 صغيرة",
        description: "حجمها صغير تتحط في الجيب وصوتها مفاجئ ومضادة للمية",
      },
      {
        name: "سماعة Anker Soundcore",
        description: "صوت ستيريو صافي وبطارية قوية تكمل معاك ساعات طويلة",
      },
      {
        name: "سماعة بلوتوث محمولة ضد المية",
        description: "عملية جداً للرحلات والبحر وبتشتغل بثبات عن طريق البلوتوث",
      },
    ],
  },
  {
    id: "earbuds",
    intro: "دي أفضل ترشيحات ايربودز وسماعات أذن عملية وبأسعار ممتازة:",
    keywords: [
      "ايربودز",
      "ايربود",
      "اربودز",
      "سماعه اذن",
      "سماعات اذن",
      "سماعه لاسلكيه",
      "سماعات لاسلكيه",
      "سماعه",
      "سماعات",
      "سماعه بلوتوث للاذن",
      "airpods",
      "earbuds",
      "buds",
      "lp40",
      "ريدمي",
    ],
    products: [
      {
        name: "ايربودز برو 2 مع علبة شحن لاسلكي",
        description: "عزل صوت حلو وثبات في الأذن وشحن لاسلكي سريع ومريح",
      },
      {
        name: "ايربودز لينوفو LP40",
        description: "خفيفة وسعرها اقتصادي جداً وممتازة للمكالمات والأغاني اليومية",
      },
      {
        name: "ايربودز شاومي ريدمي Buds 4",
        description: "صوت متوازن وبطارية قوية واتصال سريع بالموبايل من أول لحظة",
      },
    ],
  },
  {
    id: "smartwatch",
    intro: "دي ترشيحات ساعات ذكية شيك وعملية جداً للاستخدام اليومي والرياضة:",
    keywords: [
      "ساعه ذكيه",
      "ساعات ذكيه",
      "ساعه سمارت",
      "سمارت واتش",
      "ساعه",
      "ساعات",
      "smartwatch",
      "smart watch",
      "watch",
      "smart band",
      "باند",
      "band 8",
      "amazfit",
      "haylou",
    ],
    products: [
      {
        name: "ساعة Xiaomi Smart Band 8",
        description: "شاشة ناعمة وتصميم رفيع وتابع بيها خطواتك ونبضك طول اليوم",
      },
      {
        name: "ساعة Amazfit Bip 5",
        description: "شاشة كبيرة وواضحة ومكالمات بلوتوث وبطارية تقعد أيام",
      },
      {
        name: "ساعة Haylou Solar",
        description: "شكل كلاسيك شيك ومقاومة للمية ومناسبة للجيم والخروجات",
      },
    ],
  },
  {
    id: "powerbank",
    intro: "مفيش أحلى من باور بانك مضمون ينقذك وقت الطوارئ، ودول أفضل 3 اختيارات:",
    keywords: [
      "باور بانك",
      "باوربانك",
      "باور",
      "بنك طاقه",
      "بطاريه خارجيه",
      "شاحن متنقل",
      "power bank",
      "powerbank",
      "10000",
      "20000",
      "baseus",
    ],
    products: [
      {
        name: "باور بانك Anker 10000",
        description: "حجمه مناسب للجيب وشحن آمن وسريع وموثوق جداً لموبايلك",
      },
      {
        name: "باور بانك Xiaomi 20000",
        description: "سعة ضخمة تشحنلك الموبايل كذا مرة وممتاز للسفر والجامعة",
      },
      {
        name: "باور بانك Baseus سريع",
        description: "بيدعم الشحن السريع وشاشة رقمية توضحلك نسبة البطارية",
      },
    ],
  },
  {
    id: "charger",
    intro: "دي أفضل ترشيحات شواحن وكابلات أصلية وسريعة ومش بتسخن الموبايل:",
    keywords: [
      "شاحن",
      "شواحن",
      "شحن",
      "كابل",
      "كبل",
      "وصله",
      "سلك",
      "راس شاحن",
      "ادابتر",
      "charger",
      "cable",
      "type-c",
      "type c",
      "usb",
      "gan",
      "65w",
      "15w",
      "لاسلكي",
    ],
    products: [
      {
        name: "شاحن سريع 65W GaN",
        description: "يشحن الموبايل واللاب توب بسرعة رهيبة وبحجم صغير ومش بيسخن",
      },
      {
        name: "كابل Type-C سريع",
        description: "خامة مضفرة متينة ضد القطع وبينقل الشحن والبيانات بأعلى سرعة",
      },
      {
        name: "شاحن لاسلكي 15W",
        description: "حط موبايلك عليه يشحن فوراً من غير دوشة الأسلاك على المكتب",
      },
    ],
  },
  {
    id: "accessories",
    intro: "دي شوية اكسسوارات موبايل مهمة تحمي جهازك وتخلي استخدامه أسهل:",
    keywords: [
      "كفر",
      "كفرات",
      "جراب",
      "جرابات",
      "سكرين",
      "اسكرين",
      "سكرينه",
      "اسكرينه",
      "حامل",
      "اكسسوار",
      "موبايل",
      "تليفون",
      "هاتف",
      "عربيه",
      "سياره",
      "case",
      "cover",
      "screen",
      "holder",
    ],
    products: [
      {
        name: "كفر شفاف ضد الصدمات",
        description: "يحافظ على شكل الموبايل ويحميه من الوقعات بزوايا مقوية",
      },
      {
        name: "سكرينة زجاج",
        description: "حماية قوية للشاشة ضد الخدوش والكسر من غير ما تأثر على التاتش",
      },
      {
        name: "حامل موبايل للعربية",
        description: "تثبيت قوي وثابت على التابلوه أو الفتحات عشان السواقة والـ GPS",
      },
    ],
  },
  {
    id: "home",
    intro: "لو بتظبط بيتك أو أوضتك، دي حاجات ذكية ولطيفة جداً للبيت:",
    keywords: [
      "بيت",
      "منزل",
      "لمب",
      "فيش",
      "اضاء",
      "نور",
      "اوض",
      "غرف",
      "ديكور",
      "مكتب",
      "ذكيه",
      "سيت اب",
      "led",
      "ليد",
      "home",
      "lamp",
      "plug",
    ],
    products: [
      {
        name: "لمبة LED ذكية",
        description: "تتحكم في ألوانها وإضاءتها من الموبايل وتدي جو رايق للأوضة",
      },
      {
        name: "فيشة ذكية",
        description: "تشغل وتفصل الأجهزة من الموبايل في أي وقت وتنظم استهلاك الكهرباء",
      },
      {
        name: "اضاءة LED للاوضة",
        description: "شريط إضاءة ألوان مبهجة يغير شكل المكتب أو السيت اب في ثواني",
      },
    ],
  },
];

const BEST_SELLERS: OfflineProduct[] = [
  {
    name: "ايربودز برو 2 مع علبة شحن لاسلكي",
    description: "الأكثر طلباً بصوت نقي وعزل ممتاز وعلبة شحن عملية",
  },
  {
    name: "ساعة Xiaomi Smart Band 8",
    description: "الأشهر والأخف لمتابعة الرياضة والإشعارات ببطارية طويلة",
  },
  {
    name: "باور بانك Anker 10000",
    description: "سريع وآمن وحجمه صغير معاك في كل مشوار عشان بطاريتك متفصلش",
  },
];

const STOP_WORDS = new Set([
  "من",
  "في",
  "علي",
  "على",
  "الي",
  "إلى",
  "عن",
  "مع",
  "هل",
  "ما",
  "هذا",
  "هذه",
  "عايز",
  "عاوزه",
  "محتاج",
  "محتاجه",
  "ابغى",
  "اريد",
  "ممكن",
  "افضل",
  "احسن",
  "ارخص",
  "سعر",
  "اسعار",
  "ايه",
  "ازاي",
  "ليش",
  "ليه",
  "مرحبا",
  "اهلا",
  "السلام",
  "عليكم",
  "صباح",
  "مساء",
  "الخير",
  "شكرا",
  "حبيبي",
  "صديقي",
  "the",
  "for",
  "and",
  "with",
  "what",
  "best",
  "good",
  "buy",
  "want",
  "need",
  "hello",
  "hey",
  "hi",
  "please",
]);

function matchOfflineCategory(query: string): OfflineCategory | null {
  const normalizedQuery = normalizeArabicText(query);
  if (!normalizedQuery) return null;

  for (const category of OFFLINE_CATEGORIES) {
    for (const rawKw of category.keywords) {
      const kw = normalizeArabicText(rawKw);
      if (kw && normalizedQuery.includes(kw)) {
        return category;
      }
    }
  }

  const tokens = normalizedQuery
    .split(" ")
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t));
  for (const category of OFFLINE_CATEGORIES) {
    for (const rawKw of category.keywords) {
      const kw = normalizeArabicText(rawKw);
      if (!kw || kw.length < 3) continue;
      const kwWords = kw.split(" ").filter((w) => w.length >= 3);
      if (
        tokens.some(
          (token) =>
            token.includes(kw) ||
            kwWords.some((w) => w.startsWith(token) || token.startsWith(w))
        )
      ) {
        return category;
      }
    }
  }

  return null;
}

export function getOfflineProducts(query: string): OfflineProduct[] {
  const matched = matchOfflineCategory(query);
  return matched ? matched.products : BEST_SELLERS;
}

export function formatOfflineProductsReply(query: string): string {
  const matched = matchOfflineCategory(query);
  const products = matched ? matched.products : BEST_SELLERS;
  const intro = matched
    ? matched.intro
    : "أهلاً بيك يا صديقي! دي أكتر 3 منتجات مبيعاً وترند تقدر تطلبهم دلوقتي بأحسن سعر:";

  const lines = products.map(
    (product) => `[BUY] ${product.name} - ${product.description} [/BUY]`
  );

  return `${intro}\n\n${lines.join("\n\n")}`;
}
