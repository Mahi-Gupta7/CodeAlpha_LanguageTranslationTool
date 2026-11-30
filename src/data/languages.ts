import type { LanguageOption } from "../types/translation";

export const AUTO_DETECT_LANGUAGE: LanguageOption = {
  code: "auto",
  name: "Auto-detect",
  nativeName: "Detect language",
  speechLocale: "en-US",
};

export const LANGUAGES: LanguageOption[] = [
  { code: "en", name: "English", nativeName: "English", speechLocale: "en-US" },
  { code: "es", name: "Spanish", nativeName: "Español", speechLocale: "es-ES" },
  { code: "fr", name: "French", nativeName: "Français", speechLocale: "fr-FR" },
  { code: "de", name: "German", nativeName: "Deutsch", speechLocale: "de-DE" },
  { code: "ja", name: "Japanese", nativeName: "日本語", speechLocale: "ja-JP" },
  { code: "it", name: "Italian", nativeName: "Italiano", speechLocale: "it-IT" },
  { code: "pt", name: "Portuguese", nativeName: "Português", speechLocale: "pt-BR" },
  { code: "zh", name: "Chinese (Simplified)", nativeName: "简体中文", speechLocale: "zh-CN" },
  { code: "ko", name: "Korean", nativeName: "한국어", speechLocale: "ko-KR" },
  { code: "ar", name: "Arabic", nativeName: "العربية", speechLocale: "ar-SA" },
  { code: "hi", name: "Hindi", nativeName: "हिन्दी", speechLocale: "hi-IN" },
  { code: "nl", name: "Dutch", nativeName: "Nederlands", speechLocale: "nl-NL" },
  { code: "ru", name: "Russian", nativeName: "Русский", speechLocale: "ru-RU" },
  { code: "tr", name: "Turkish", nativeName: "Türkçe", speechLocale: "tr-TR" },
  { code: "pl", name: "Polish", nativeName: "Polski", speechLocale: "pl-PL" },
  { code: "sv", name: "Swedish", nativeName: "Svenska", speechLocale: "sv-SE" },
  { code: "vi", name: "Vietnamese", nativeName: "Tiếng Việt", speechLocale: "vi-VN" },
  { code: "th", name: "Thai", nativeName: "ไทย", speechLocale: "th-TH" },
  { code: "id", name: "Indonesian", nativeName: "Bahasa Indonesia", speechLocale: "id-ID" },
  { code: "el", name: "Greek", nativeName: "Ελληνικά", speechLocale: "el-GR" },
  { code: "he", name: "Hebrew", nativeName: "עברית", speechLocale: "he-IL" },
  { code: "uk", name: "Ukrainian", nativeName: "Українська", speechLocale: "uk-UA" },
  { code: "da", name: "Danish", nativeName: "Dansk", speechLocale: "da-DK" },
  { code: "fi", name: "Finnish", nativeName: "Suomi", speechLocale: "fi-FI" },
  { code: "cs", name: "Czech", nativeName: "Čeština", speechLocale: "cs-CZ" },
  { code: "ro", name: "Romanian", nativeName: "Română", speechLocale: "ro-RO" },
];

export const QUICK_TARGET_CODES = ["es", "fr", "de", "ja", "it", "zh", "ko", "pt"];

export const SAMPLE_PROMPTS: Array<{ label: string; text: string }> = [
  {
    label: "Train directions",
    text: "Good morning! Could you please help me find the nearest train station? I have a meeting in twenty minutes.",
  },
  {
    label: "Business follow-up",
    text: "Thank you for your prompt assistance today. I will review the proposal and send our feedback tomorrow afternoon.",
  },
  {
    label: "Restaurant request",
    text: "Excuse me, could we see the menu and have a table near the window if one is available?",
  },
];

export function getLanguageByCode(code: string): LanguageOption {
  if (code === "auto") return AUTO_DETECT_LANGUAGE;
  return (
    LANGUAGES.find((lang) => lang.code.toLowerCase() === code.toLowerCase()) ?? {
      code,
      name: code.toUpperCase(),
      nativeName: code.toUpperCase(),
      speechLocale: code,
    }
  );
}
