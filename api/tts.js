import { GoogleGenAI } from "@google/genai";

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
    return res.status(500).json({ error: "GEMINI_API_KEY environment variable is not configured on Vercel." });
  }

  const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
  const lang = typeof req.body?.lang === "string" ? req.body.lang.trim() : "ar-EG";
  const ALLOWED_VOICES = {
    puck: "Puck",
    kore: "Kore",
    aoede: "Aoede",
    leda: "Leda",
    zephyr: "Zephyr",
    callirrhoe: "Callirrhoe",
  };
  const requestedVoice = typeof req.body?.voice === "string" ? req.body.voice.trim() : "";
  const voiceName = ALLOWED_VOICES[requestedVoice.toLowerCase()] || "Puck";

  if (!text) {
    return res.status(400).json({ error: "Missing text for speech synthesis." });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      apiVersion: "v1beta",
      httpOptions: {
        headers: { "User-Agent": "VexsaAI-Vercel" },
      },
    });

    const style = `Speak in natural style matching language ${lang} using Gemini TTS voice ${voiceName}. Warm, sweet, gentle tone.`;

    const response = await ai.models.generateContent({
      model: "gemini-3.8-flash-lite-tts",
      contents: [
        {
          role: "user",
          parts: [
            {
              text,
              speechMetadata: {
                style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ["AUDIO"],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName,
            },
          },
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    let base64Audio = null;
    let mimeType = "audio/wav";

    for (const part of parts) {
      if (part?.inlineData?.data) {
        base64Audio = part.inlineData.data;
        if (part.inlineData.mimeType) {
          mimeType = part.inlineData.mimeType;
        }
        break;
      }
    }

    if (!base64Audio) {
      return res.status(502).json({ error: "Gemini TTS returned an empty audio response." });
    }

    const audioBuffer = Buffer.from(base64Audio, "base64");

    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.setHeader("X-TTS-Provider", "gemini");
    res.setHeader("X-TTS-Voice", voiceName);
    res.setHeader("X-TTS-Lang", lang);
    return res.status(200).send(audioBuffer);
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Gemini TTS synthesis failed.";
    console.error("[Vexsa Vercel TTS Error]:", err);
    return res.status(500).json({ error: msg });
  }
}
