import { GoogleGenAI } from "@google/genai";

const DEFAULT_VOICE = "Callirrhoe";
const ALLOWED_VOICES = {
  callirrhoe: "Callirrhoe",
  aoede: "Aoede",
  leda: "Leda",
  zephyr: "Zephyr",
  kore: "Kore",
};

const TTS_MODELS = [
  "gemini-3.8-flash-lite-tts",
  "gemini-3.8-flash-tts",
];

const LOCALE_LANGUAGE_NAMES = {
  "ar-EG": "Egyptian Arabic",
  "en-US": "English",
  "fr-FR": "French",
  "de-DE": "German",
  "tr-TR": "Turkish",
  "es-ES": "Spanish",
  "it-IT": "Italian",
  "pt-BR": "Portuguese",
  "nl-NL": "Dutch",
  "pl-PL": "Polish",
  "sv-SE": "Swedish",
  "id-ID": "Indonesian",
  "ru-RU": "Russian",
  "el-GR": "Greek",
  "ja-JP": "Japanese",
  "ko-KR": "Korean",
  "zh-CN": "Chinese",
  "hi-IN": "Hindi",
  "ur-PK": "Urdu",
};

function detectLocaleFromText(text) {
  const clean = text.trim();
  if (!clean) return null;

  if (/[\u067E\u0686\u0698\u06AF\u06BA\u06C1\u06D2\u0679\u0688\u0691]/.test(clean)) return "ur-PK";
  if (/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF]/.test(clean)) return "ar-EG";
  if (/[\u0400-\u04FF]/.test(clean)) return "ru-RU";
  if (/[\u0370-\u03FF]/.test(clean)) return "el-GR";
  if (/[\u3040-\u30FF]/.test(clean)) return "ja-JP";
  if (/[\uAC00-\uD7AF]/.test(clean)) return "ko-KR";
  if (/[\u4E00-\u9FFF]/.test(clean)) return "zh-CN";
  if (/[\u0900-\u097F]/.test(clean)) return "hi-IN";

  const lower = clean.toLowerCase();
  const scores = {
    "tr-TR": 0,
    "de-DE": 0,
    "fr-FR": 0,
    "es-ES": 0,
    "it-IT": 0,
    "pt-BR": 0,
    "nl-NL": 0,
    "pl-PL": 0,
    "sv-SE": 0,
    "id-ID": 0,
  };

  if (/[ğışİ]/.test(clean)) scores["tr-TR"] += 3.5;
  if (/[çöü]/i.test(clean)) scores["tr-TR"] += 0.7;
  if (/ß/.test(clean)) scores["de-DE"] += 3.5;
  if (/[äöü]/i.test(clean)) scores["de-DE"] += 1.4;
  if (/[œæàâèêëîïôùûÿ]/i.test(clean)) scores["fr-FR"] += 2.2;
  if (/[¿¡ñ]/i.test(clean)) scores["es-ES"] += 3.5;
  if (/[áíóú]/i.test(clean)) scores["es-ES"] += 1.2;
  if (/[ãõ]/i.test(clean)) scores["pt-BR"] += 3.0;
  if (/[ąćęłńśźż]/i.test(clean)) scores["pl-PL"] += 3.5;
  if (/å/i.test(clean)) scores["sv-SE"] += 2.5;
  if (/é/i.test(clean)) {
    scores["fr-FR"] += 0.7;
    scores["es-ES"] += 0.5;
    scores["pt-BR"] += 0.4;
  }

  const addMatches = (key, re, weight = 1.4) => {
    const m = lower.match(re);
    if (m) scores[key] += m.length * weight;
  };

  addMatches(
    "tr-TR",
    /\b(merhaba|selam|nasılsın|nasilsin|teşekkür|teşekkürler|tesekkur|lütfen|lutfen|evet|hayır|hayir|ben|sen|biz|siz|bir|bu|şu|çok|cok|iyi|güzel|guzel|günaydın|gunaydin|akşamlar|aksamlar|nasıl|nasil|neden|için|icin|ama|ve|ile|tamam|istiyorum|lazım|yardım|ne|var|yok|harika|görüşürüz)\b/g
  );
  addMatches(
    "de-DE",
    /\b(hallo|guten|morgen|tag|abend|nacht|tschüss|tschuss|danke|bitte|schön|schon|wie|geht|gehts|ich|bin|habe|hast|bist|ist|sind|wir|ihr|sie|du|nicht|und|oder|aber|weil|warum|wann|wo|wer|was|sehr|gut|schlecht|mein|meine|dein|deine|ein|eine|der|die|das|den|dem|mit|für|fur|auf|aus|von|zu|kann|kannst|möchte|mochte|will|deutsch|sprechen|hilfe|gerne|natürlich)\b/g
  );
  addMatches(
    "fr-FR",
    /\b(bonjour|bonsoir|salut|coucou|merci|beaucoup|comment|ça|ca|je|suis|j'ai|c'est|est-ce|tu|es|vous|nous|avec|pour|dans|sur|pas|oui|non|pourquoi|quand|qui|très|tres|bien|mal|mon|ma|mes|ton|ta|une|des|les|du|au|aux|mais|donc|alors|parce|veux|peux|plait|plaît|aujourd'hui|demain|amie|ami|parle|français|francais)\b/g
  );
  addMatches(
    "es-ES",
    /\b(hola|buenos|buenas|días|dias|tardes|noches|gracias|muchas|cómo|como|estás|estas|está|esta|qué|que|tal|por|favor|quiero|puedo|tengo|estoy|eres|soy|somos|con|para|pero|porque|dónde|donde|cuándo|cuando|quién|quien|muy|bien|mal|adiós|adios|sí|si|también|tambien|todo|todos|nada|algo|mi|mis|tu|tus|una|uno|los|las|del|amiga|amigo|español|espanol)\b/g
  );
  addMatches(
    "it-IT",
    /\b(ciao|salve|buongiorno|buonasera|grazie|prego|per|favore|come|stai|sto|bene|male|sono|sei|siamo|con|non|sì|molto|perché|perche|quando|dove|chi|che|cosa|questo|questa|amico|amica|italiano|aiuto)\b/g
  );
  addMatches(
    "pt-BR",
    /\b(olá|ola|oi|tudo|bem|bom|boa|dia|noite|tarde|obrigado|obrigada|por|favor|eu|você|voce|estou|está|esta|não|nao|sim|com|para|muito|porque|como|quando|onde|quem|isso|amigo|amiga|português|portugues|ajuda)\b/g
  );
  addMatches(
    "nl-NL",
    /\b(hallo|hoi|goedemorgen|goedenavond|dank|bedankt|alstublieft|alsjeblieft|hoe|gaat|het|met|jou|ik|ben|jij|wij|goed|niet|ja|nee|voor|maar|waarom|wat|wie|nederlands|hulp)\b/g
  );
  addMatches(
    "pl-PL",
    /\b(cześć|czesc|hej|dzień|dobry|dziękuję|dziekuje|proszę|prosze|jak|się|sie|masz|jestem|dobrze|tak|nie|dlaczego|co|kto|gdzie|bardzo|polski|pomoc)\b/g
  );
  addMatches(
    "sv-SE",
    /\b(hej|hallå|god|morgon|tack|snälla|hur|mår|du|jag|är|bra|inte|ja|nej|för|med|och|varför|vad|vem|var|svenska|hjälp)\b/g
  );
  addMatches(
    "id-ID",
    /\b(halo|hai|selamat|pagi|malam|terima|kasih|apa|kabar|saya|aku|kamu|anda|baik|tidak|ya|tolong|bagaimana|kenapa|apa|siapa|dimana|indonesia)\b/g
  );

  const ranked = Object.entries(scores).sort((a, b) => b[1] - a[1]);
  if (ranked[0][1] >= 1.4 && ranked[0][1] > ranked[1][1]) {
    return ranked[0][0];
  }

  if (/[a-zA-Z]/.test(clean)) return "en-US";
  return null;
}

function resolveTargetLocale(rawLang, text) {
  const detected = detectLocaleFromText(text);
  if (detected) return detected;

  const hint = typeof rawLang === "string" ? rawLang.trim().replace(/_/g, "-") : "";
  if (hint && hint.toLowerCase() !== "auto") {
    const lower = hint.toLowerCase();
    const match = Object.keys(LOCALE_LANGUAGE_NAMES).find(
      (k) => k.toLowerCase() === lower || k.toLowerCase().startsWith(`${lower.split("-")[0]}-`)
    );
    if (match) return match;
    if (/^[a-z]{2,3}(?:-[a-z0-9]{2,4})?$/i.test(hint)) return hint;
  }

  return "ar-EG";
}

function sanitizeText(rawText) {
  return String(rawText || "")
    .replace(/\[\/?(?:BUY|TEMU_CARD|ALI_CARD|NOON_CARD)\]/gi, " ")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/[#*_~>]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 3000);
}

function parseBody(body) {
  if (!body) return {};
  if (typeof body === "string") {
    try {
      return JSON.parse(body);
    } catch {
      return {};
    }
  }
  return typeof body === "object" ? body : {};
}

export default async function handler(req, res) {
  if (req.method === "OPTIONS") {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    res.setHeader("Allow", "POST, OPTIONS");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return res.status(500).json({
      error: "GEMINI_API_KEY environment variable is not configured on Vercel.",
    });
  }

  const body = parseBody(req.body);
  const text = sanitizeText(body.text);
  const rawLang = typeof body.lang === "string"
    ? body.lang
    : typeof body.language === "string"
      ? body.language
      : "";
  const requestedVoice = typeof body.voice === "string" ? body.voice.trim() : "";
  const voiceName = ALLOWED_VOICES[requestedVoice.toLowerCase()] || DEFAULT_VOICE;

  if (!text) {
    return res.status(400).json({ error: "Missing text for speech synthesis." });
  }

  const lang = resolveTargetLocale(rawLang, text);
  const langName = LOCALE_LANGUAGE_NAMES[lang] || lang;
  const style =
    lang === "ar-EG"
      ? `Speak this exact Egyptian Arabic (${lang}) text verbatim using Gemini TTS voice ${voiceName}. Do NOT translate, paraphrase, or switch languages. Natural, warm, cheerful, friendly tone.`
      : `Speak this exact ${langName} (${lang}) text verbatim using Gemini TTS voice ${voiceName}. Do NOT translate, paraphrase, or switch languages. Natural, warm, cheerful, friendly tone.`;

  const ai = new GoogleGenAI({
    apiKey,
    apiVersion: "v1beta",
    httpOptions: {
      timeout: 15000,
      retryOptions: { attempts: 1 },
      headers: { "User-Agent": "VexsaAI-Vercel" },
    },
  });

  let lastError = "Gemini TTS synthesis failed.";
  let lastStatus = 502;

  for (const model of TTS_MODELS) {
    try {
      const interaction = await ai.interactions.create(
        {
          model,
          input: [
            {
              type: "text",
              text,
              annotations: [
                {
                  type: "speech_metadata",
                  style,
                },
              ],
            },
          ],
          response_format: { type: "audio" },
          generation_config: {
            speech_config: [
              {
                language: lang,
                voice: voiceName,
              },
            ],
          },
          store: false,
        },
        { maxRetries: 0, timeout: 15000 }
      );

      const audio = interaction?.output_audio;
      if (audio?.data) {
        const audioBuffer = Buffer.from(audio.data, "base64");
        if (audioBuffer.length > 0) {
          res.setHeader("Content-Type", audio.mime_type || "audio/wav");
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          res.setHeader("Pragma", "no-cache");
          res.setHeader("X-TTS-Cache", "disabled");
          res.setHeader("X-TTS-Provider", "gemini");
          res.setHeader("X-TTS-Model", model);
          res.setHeader("X-TTS-Voice", voiceName);
          res.setHeader("X-TTS-Lang", lang);
          return res.status(200).send(audioBuffer);
        }
      }

      lastError = `Gemini TTS (${model}) returned an empty audio response for voice ${voiceName}.`;
      lastStatus = 502;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err || "Gemini TTS synthesis failed.");
      const rawStatus = err?.status;
      lastError = msg;
      if (typeof rawStatus === "number" && rawStatus >= 400 && rawStatus < 600) {
        lastStatus = rawStatus;
      } else if (/429|resource_exhausted|quota/i.test(msg)) {
        lastStatus = 429;
      } else if (/401|403|api_key_invalid|permission_denied/i.test(msg)) {
        lastStatus = 403;
      } else if (/404|not_found/i.test(msg)) {
        lastStatus = 404;
      } else {
        lastStatus = 502;
      }
      console.error(`[Vexsa Vercel TTS Error] model=${model} voice=${voiceName} lang=${lang} status=${lastStatus}:`, msg);
      if (lastStatus === 403) {
        break;
      }
    }
  }

  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  return res.status(lastStatus).json({
    error: lastError,
    voice: voiceName,
    lang,
  });
}
