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
    id: "bags",
    intro: "أهلاً بيك يا صديقي! جبتلك شنطة عملية وشيك جداً، وشوف المقارنة بين تيمو وعلي إكسبريس ونون مصر:",
    keywords: [
      "شنطه",
      "شنط",
      "حقيبه",
      "حقائب",
      "باج",
      "باكباك",
      "شنطه ضهر",
      "شنطه يد",
      "شنطه لاب",
      "bag",
      "bags",
      "backpack",
      "handbag",
      "tote",
      "crossbody",
    ],
    products: [
      {
        name: "شنطة ضهر عملية للاب توب والسفر ضد المية",
        description: "خامة متينة وجيوب منظمة وبورت USB خارجي ومريحة للضهر",
        temuPriceEgp: "حوالي 550 جنيه مصري",
        aliExpressPriceEgp: "حوالي 520 جنيه مصري",
        noonPriceEgp: "حوالي 620 جنيه مصري",
      },
      {
        name: "شنطة كروس كاجوال يومية",
        description: "حجمها عملي للموبايل والمحفظة والخروجات اليومية",
        temuPriceEgp: "حوالي 320 جنيه مصري",
        aliExpressPriceEgp: "حوالي 295 جنيه مصري",
        noonPriceEgp: "حوالي 370 جنيه مصري",
      },
      {
        name: "شنطة يد أنيقة للخروجات والشغل",
        description: "تصميم عصري وواسعة من جوه وتناسب كل الاستايلات",
        temuPriceEgp: "حوالي 460 جنيه مصري",
        aliExpressPriceEgp: "حوالي 440 جنيه مصري",
        noonPriceEgp: "حوالي 530 جنيه مصري",
      },
    ],
  },
  {
    id: "headphones",
    intro: "أهلاً بيك! دي مقارنة سريعة لأفضل سماعة راس تقدر تجيبها دلوقتي بين تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 1850 جنيه مصري",
        aliExpressPriceEgp: "حوالي 1790 جنيه مصري",
        noonPriceEgp: "حوالي 2100 جنيه مصري",
      },
      {
        name: "سماعة راس JBL Tune 510",
        description: "بيز قوي وتصميم خفيف ومريح للسفر والمذاكرة والشغل",
        temuPriceEgp: "حوالي 1450 جنيه مصري",
        aliExpressPriceEgp: "حوالي 1390 جنيه مصري",
        noonPriceEgp: "حوالي 1650 جنيه مصري",
      },
      {
        name: "سماعة راس Lenovo",
        description: "سعرها ممتاز وجودة صوت واضحة ومناسبة للألعاب والمكالمات",
        temuPriceEgp: "حوالي 680 جنيه مصري",
        aliExpressPriceEgp: "حوالي 640 جنيه مصري",
        noonPriceEgp: "حوالي 760 جنيه مصري",
      },
    ],
  },
  {
    id: "speaker",
    intro: "أهلاً بيك! دي أفضل سماعة بلوتوث بصوت قوي، وشوف الأسعار في تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 1350 جنيه مصري",
        aliExpressPriceEgp: "حوالي 1290 جنيه مصري",
        noonPriceEgp: "حوالي 1550 جنيه مصري",
      },
      {
        name: "سماعة Anker Soundcore",
        description: "صوت ستيريو صافي وبطارية قوية تكمل معاك ساعات طويلة",
        temuPriceEgp: "حوالي 1150 جنيه مصري",
        aliExpressPriceEgp: "حوالي 1090 جنيه مصري",
        noonPriceEgp: "حوالي 1320 جنيه مصري",
      },
      {
        name: "سماعة بلوتوث محمولة ضد المية",
        description: "عملية جداً للرحلات والبحر وبتشتغل بثبات عن طريق البلوتوث",
        temuPriceEgp: "حوالي 490 جنيه مصري",
        aliExpressPriceEgp: "حوالي 450 جنيه مصري",
        noonPriceEgp: "حوالي 560 جنيه مصري",
      },
    ],
  },
  {
    id: "earbuds",
    intro: "أهلاً بيك يا صديقي! دي أحسن ايربودز مقارنة بين تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 480 جنيه مصري",
        aliExpressPriceEgp: "حوالي 450 جنيه مصري",
        noonPriceEgp: "حوالي 550 جنيه مصري",
      },
      {
        name: "ايربودز لينوفو LP40",
        description: "خفيفة وسعرها اقتصادي جداً وممتازة للمكالمات والأغاني اليومية",
        temuPriceEgp: "حوالي 390 جنيه مصري",
        aliExpressPriceEgp: "حوالي 360 جنيه مصري",
        noonPriceEgp: "حوالي 450 جنيه مصري",
      },
      {
        name: "ايربودز شاومي ريدمي Buds 4",
        description: "صوت متوازن وبطارية قوية واتصال سريع بالموبايل من أول لحظة",
        temuPriceEgp: "حوالي 790 جنيه مصري",
        aliExpressPriceEgp: "حوالي 750 جنيه مصري",
        noonPriceEgp: "حوالي 890 جنيه مصري",
      },
    ],
  },
  {
    id: "smartwatch",
    intro: "أهلاً بيك! جبتلك ساعة ذكية شيك وعملية جداً من تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 1450 جنيه مصري",
        aliExpressPriceEgp: "حوالي 1380 جنيه مصري",
        noonPriceEgp: "حوالي 1620 جنيه مصري",
      },
      {
        name: "ساعة Amazfit Bip 5",
        description: "شاشة كبيرة وواضحة ومكالمات بلوتوث وبطارية تقعد أيام",
        temuPriceEgp: "حوالي 2400 جنيه مصري",
        aliExpressPriceEgp: "حوالي 2290 جنيه مصري",
        noonPriceEgp: "حوالي 2690 جنيه مصري",
      },
      {
        name: "ساعة Haylou Solar",
        description: "شكل كلاسيك شيك ومقاومة للمية ومناسبة للجيم والخروجات",
        temuPriceEgp: "حوالي 1250 جنيه مصري",
        aliExpressPriceEgp: "حوالي 1190 جنيه مصري",
        noonPriceEgp: "حوالي 1390 جنيه مصري",
      },
    ],
  },
  {
    id: "powerbank",
    intro: "أهلاً بيك! مفيش أحلى من باور بانك مضمون ينقذك وقت الطوارئ، شوف المقارنة في تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 980 جنيه مصري",
        aliExpressPriceEgp: "حوالي 920 جنيه مصري",
        noonPriceEgp: "حوالي 1120 جنيه مصري",
      },
      {
        name: "باور بانك Xiaomi 20000",
        description: "سعة ضخمة تشحنلك الموبايل كذا مرة وممتاز للسفر والجامعة",
        temuPriceEgp: "حوالي 1150 جنيه مصري",
        aliExpressPriceEgp: "حوالي 1080 جنيه مصري",
        noonPriceEgp: "حوالي 1290 جنيه مصري",
      },
      {
        name: "باور بانك Baseus سريع",
        description: "بيدعم الشحن السريع وشاشة رقمية توضحلك نسبة البطارية",
        temuPriceEgp: "حوالي 1050 جنيه مصري",
        aliExpressPriceEgp: "حوالي 990 جنيه مصري",
        noonPriceEgp: "حوالي 1180 جنيه مصري",
      },
    ],
  },
  {
    id: "charger",
    intro: "أهلاً بيك! دي أفضل مقارنة لشاحن سريع وآمن على البطارية في تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 650 جنيه مصري",
        aliExpressPriceEgp: "حوالي 610 جنيه مصري",
        noonPriceEgp: "حوالي 740 جنيه مصري",
      },
      {
        name: "كابل Type-C سريع",
        description: "خامة مضفرة متينة ضد القطع وبينقل الشحن والبيانات بأعلى سرعة",
        temuPriceEgp: "حوالي 180 جنيه مصري",
        aliExpressPriceEgp: "حوالي 165 جنيه مصري",
        noonPriceEgp: "حوالي 220 جنيه مصري",
      },
      {
        name: "شاحن لاسلكي 15W",
        description: "حط موبايلك عليه يشحن فوراً من غير دوشة الأسلاك على المكتب",
        temuPriceEgp: "حوالي 340 جنيه مصري",
        aliExpressPriceEgp: "حوالي 310 جنيه مصري",
        noonPriceEgp: "حوالي 395 جنيه مصري",
      },
    ],
  },
  {
    id: "accessories",
    intro: "أهلاً بيك! جبتلك أكتر اكسسوار موبايل مطلوب وبسعر ممتاز في تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 160 جنيه مصري",
        aliExpressPriceEgp: "حوالي 140 جنيه مصري",
        noonPriceEgp: "حوالي 195 جنيه مصري",
      },
      {
        name: "سكرينة زجاج",
        description: "حماية قوية للشاشة ضد الخدوش والكسر من غير ما تأثر على التاتش",
        temuPriceEgp: "حوالي 120 جنيه مصري",
        aliExpressPriceEgp: "حوالي 105 جنيه مصري",
        noonPriceEgp: "حوالي 150 جنيه مصري",
      },
      {
        name: "حامل موبايل للعربية",
        description: "تثبيت قوي وثابت على التابلوه أو الفتحات عشان السواقة والـ GPS",
        temuPriceEgp: "حوالي 240 جنيه مصري",
        aliExpressPriceEgp: "حوالي 220 جنيه مصري",
        noonPriceEgp: "حوالي 280 جنيه مصري",
      },
    ],
  },
  {
    id: "home",
    intro: "أهلاً بيك! لو بتظبط بيتك أو أوضتك، شوف المنتج الذكي ده في تيمو وعلي إكسبريس ونون مصر:",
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
        temuPriceEgp: "حوالي 290 جنيه مصري",
        aliExpressPriceEgp: "حوالي 270 جنيه مصري",
        noonPriceEgp: "حوالي 350 جنيه مصري",
      },
      {
        name: "فيشة ذكية",
        description: "تشغل وتفصل الأجهزة من الموبايل في أي وقت وتنظم استهلاك الكهرباء",
        temuPriceEgp: "حوالي 310 جنيه مصري",
        aliExpressPriceEgp: "حوالي 285 جنيه مصري",
        noonPriceEgp: "حوالي 365 جنيه مصري",
      },
      {
        name: "اضاءة LED للاوضة",
        description: "شريط إضاءة ألوان مبهجة يغير شكل المكتب أو السيت اب في ثواني",
        temuPriceEgp: "حوالي 260 جنيه مصري",
        aliExpressPriceEgp: "حوالي 240 جنيه مصري",
        noonPriceEgp: "حوالي 310 جنيه مصري",
      },
    ],
  },
];

const BEST_SELLERS: OfflineProduct[] = [
  {
    name: "ايربودز برو 2 مع علبة شحن لاسلكي",
    description: "الأكثر طلباً بصوت نقي وعزل ممتاز وعلبة شحن عملية",
    temuPriceEgp: "حوالي 480 جنيه مصري",
    aliExpressPriceEgp: "حوالي 450 جنيه مصري",
    noonPriceEgp: "حوالي 550 جنيه مصري",
  },
  {
    name: "ساعة Xiaomi Smart Band 8",
    description: "الأشهر والأخف لمتابعة الرياضة والإشعارات ببطارية طويلة",
    temuPriceEgp: "حوالي 1450 جنيه مصري",
    aliExpressPriceEgp: "حوالي 1380 جنيه مصري",
    noonPriceEgp: "حوالي 1620 جنيه مصري",
  },
  {
    name: "باور بانك Anker 10000",
    description: "سريع وآمن وحجمه صغير معاك في كل مشوار عشان بطاريتك متفصلش",
    temuPriceEgp: "حوالي 980 جنيه مصري",
    aliExpressPriceEgp: "حوالي 920 جنيه مصري",
    noonPriceEgp: "حوالي 1120 جنيه مصري",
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
  const primary = products[0];
  const intro = matched
    ? matched.intro
    : "أهلاً بيك يا صديقي! ده أكتر منتج ترند ومطلوب حالياً مع مقارنة الأسعار بين تيمو وعلي إكسبريس ونون مصر:";

  return [
    intro,
    "",
    `[TEMU_CARD] ${primary.name} | ${primary.temuPriceEgp} [/TEMU_CARD]`,
    `[ALI_CARD] ${primary.name} | ${primary.aliExpressPriceEgp} [/ALI_CARD]`,
    `[NOON_CARD] ${primary.name} | ${primary.noonPriceEgp} [/NOON_CARD]`,
    "",
    "تحب لون معين ولا سعر أرخص؟",
  ].join("\n");
}
