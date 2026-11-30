export type ToneOption = "natural" | "formal" | "casual" | "concise";

export type NavTab = "translate" | "history" | "saved";

export interface LanguageOption {
  code: string;
  name: string;
  nativeName: string;
  speechLocale: string;
}

export interface TranslationResponse {
  translatedText: string;
  detectedSourceCode: string;
  detectedSourceName: string;
  confidence: number;
  phonetic: string;
  grammarTitle: string;
  grammarInsight: string;
  alternatives: string[];
}

export interface TranslationRecord {
  id: string;
  sourceText: string;
  translatedText: string;
  sourceCode: string;
  sourceName: string;
  targetCode: string;
  targetName: string;
  tone: ToneOption;
  phonetic: string;
  grammarTitle: string;
  grammarInsight: string;
  alternatives: string[];
  createdAt: number;
  saved: boolean;
}
