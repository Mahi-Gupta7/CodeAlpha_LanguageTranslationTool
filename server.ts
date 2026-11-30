import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

let aiClient: GoogleGenAI | null = null;

function getAiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server.");
  }
  if (!aiClient) {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return aiClient;
}

const VALID_TONES = new Set(["natural", "formal", "casual", "concise"]);

interface TranslateRequestBody {
  text?: string;
  sourceLang?: string;
  targetLang?: string;
  tone?: string;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.post("/api/translate", async (req, res) => {
    try {
      const body = (req.body ?? {}) as TranslateRequestBody;
      const rawText = typeof body.text === "string" ? body.text : "";
      const text = rawText.trim();
      const sourceLang = typeof body.sourceLang === "string" && body.sourceLang.trim() ? body.sourceLang.trim() : "auto";
      const targetLang = typeof body.targetLang === "string" && body.targetLang.trim() ? body.targetLang.trim() : "es";
      const tone = typeof body.tone === "string" && VALID_TONES.has(body.tone) ? body.tone : "natural";

      if (!text) {
        res.status(400).json({ error: "Please enter text to translate." });
        return;
      }
      if (text.length > 5000) {
        res.status(400).json({ error: "Text exceeds the 5,000 character limit." });
        return;
      }

      const ai = getAiClient();

      const sourceInstruction =
        sourceLang === "auto"
          ? "Detect the source language automatically."
          : `The source language code is "${sourceLang}".`;

      const toneInstruction =
        tone === "formal"
          ? "Use a polite, formal, professional register."
          : tone === "casual"
            ? "Use a warm, conversational, everyday register."
            : tone === "concise"
              ? "Keep the translation crisp, direct, and concise while preserving full meaning."
              : "Use a natural, idiomatic register matching the source text's context.";

      const prompt = [
        `Translate the following text into target language "${targetLang}".`,
        sourceInstruction,
        toneInstruction,
        "Preserve formatting, line breaks, and punctuation naturally.",
        "Also provide:",
        "- detectedSourceCode: ISO 639-1 lowercase code (e.g. 'en', 'es', 'fr', 'ja', 'zh').",
        "- detectedSourceName: English name of the detected source language (e.g. 'English').",
        "- confidence: integer 0-100 representing language detection confidence.",
        "- phonetic: brief phonetic pronunciation guide or romanization of the translated text in readable Latin syllables (e.g. 'bwe-nos dee-as...'). Keep it concise.",
        "- grammarTitle: short 3 to 6 word title highlighting a notable grammar or register choice in the translation.",
        "- grammarInsight: 1 to 2 clear sentences explaining why key phrases, verb forms, or register choices were used.",
        "- alternatives: up to 2 short alternative phrasings in the target language when natural.",
        "",
        "Text to translate:",
        text,
      ].join("\n");

      const generateWithRetry = async () => {
        const delays = [400, 1000];
        for (let attempt = 0; attempt <= delays.length; attempt++) {
          try {
            return await ai.models.generateContent({
              model: "gemini-4-hydrogen",
              contents: prompt,
              config: {
                systemInstruction:
                  "You are a precise neural language translator and linguist. Return valid JSON only matching the schema. Never invent unrelated content.",
                thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
                responseMimeType: "application/json",
                responseSchema: {
                  type: Type.OBJECT,
                  properties: {
                    translatedText: {
                      type: Type.STRING,
                      description: "The translated text in the target language.",
                    },
                    detectedSourceCode: {
                      type: Type.STRING,
                      description: "Two-letter ISO 639-1 code of the detected source language.",
                    },
                    detectedSourceName: {
                      type: Type.STRING,
                      description: "Human-readable name of the detected source language.",
                    },
                    confidence: {
                      type: Type.INTEGER,
                      description: "Detection confidence from 0 to 100.",
                    },
                    phonetic: {
                      type: Type.STRING,
                      description: "Readable phonetic guide or transliteration of the translation.",
                    },
                    grammarTitle: {
                      type: Type.STRING,
                      description: "Short 3-6 word summary of grammar or tone choice.",
                    },
                    grammarInsight: {
                      type: Type.STRING,
                      description: "Concise 1-2 sentence grammar or usage explanation.",
                    },
                    alternatives: {
                      type: Type.ARRAY,
                      items: { type: Type.STRING },
                      description: "Up to 2 brief alternative translations.",
                    },
                  },
                  required: [
                    "translatedText",
                    "detectedSourceCode",
                    "detectedSourceName",
                    "confidence",
                    "phonetic",
                    "grammarTitle",
                    "grammarInsight",
                    "alternatives",
                  ],
                },
              },
            });
          } catch (err: unknown) {
            const msg = err instanceof Error ? err.message : "";
            const isTransient =
              msg.includes("503") ||
              msg.includes("UNAVAILABLE") ||
              msg.includes("429") ||
              msg.includes("RESOURCE_EXHAUSTED");
            if (!isTransient || attempt === delays.length) {
              throw err;
            }
            await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
          }
        }
        throw new Error("Translation service unavailable.");
      };

      const response = await generateWithRetry();
      const rawJson = (response.text ?? "{}").trim();
      const parsed = JSON.parse(rawJson);

      res.json({
        translatedText: typeof parsed.translatedText === "string" ? parsed.translatedText : "",
        detectedSourceCode: typeof parsed.detectedSourceCode === "string" ? parsed.detectedSourceCode.toLowerCase() : "en",
        detectedSourceName: typeof parsed.detectedSourceName === "string" ? parsed.detectedSourceName : "Detected",
        confidence: typeof parsed.confidence === "number" ? parsed.confidence : 98,
        phonetic: typeof parsed.phonetic === "string" ? parsed.phonetic : "",
        grammarTitle: typeof parsed.grammarTitle === "string" ? parsed.grammarTitle : "Contextual translation",
        grammarInsight: typeof parsed.grammarInsight === "string" ? parsed.grammarInsight : "",
        alternatives: Array.isArray(parsed.alternatives) ? parsed.alternatives.slice(0, 2) : [],
      });
    } catch (err: unknown) {
      const rawMessage = err instanceof Error ? err.message : "Translation request failed.";
      let friendlyMessage = rawMessage;
      try {
        const parsedError = JSON.parse(rawMessage);
        if (typeof parsedError?.error?.message === "string") {
          friendlyMessage = parsedError.error.message;
        }
      } catch {
        // Keep raw message if not JSON
      }
      const status =
        rawMessage.includes("API_KEY") || rawMessage.includes("PERMISSION_DENIED")
          ? 500
          : rawMessage.includes("RESOURCE_EXHAUSTED") || rawMessage.includes("429")
            ? 429
            : rawMessage.includes("503") || rawMessage.includes("UNAVAILABLE")
              ? 503
              : 500;
      res.status(status).json({ error: friendlyMessage });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`LinguaFlow server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
