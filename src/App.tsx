import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertCircle,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  GraduationCap,
  Loader2,
  Mic,
  MicOff,
  Share2,
  Volume2,
  VolumeX,
  X,
  Zap,
} from "lucide-react";
import { Header } from "./components/Header";
import { HistoryAndSavedView } from "./components/HistoryAndSavedView";
import {
  AUTO_DETECT_LANGUAGE,
  LANGUAGES,
  QUICK_TARGET_CODES,
  SAMPLE_PROMPTS,
  getLanguageByCode,
} from "./data/languages";
import type {
  NavTab,
  ToneOption,
  TranslationRecord,
  TranslationResponse,
} from "./types/translation";
import {
  isSpeechSynthesisSupported,
  isVoiceInputSupported,
  speakText,
  startVoiceDictation,
  stopSpeaking,
} from "./utils/speech";

const STORAGE_RECORDS_KEY = "linguaflow_records_v1";
const STORAGE_THEME_KEY = "linguaflow_theme_v1";
const MAX_CHARS = 5000;

const TONES: Array<{ id: ToneOption; label: string }> = [
  { id: "natural", label: "Natural" },
  { id: "formal", label: "Formal" },
  { id: "casual", label: "Casual" },
  { id: "concise", label: "Concise" },
];

function loadInitialTheme(): "light" | "dark" {
  if (typeof window === "undefined") return "light";
  const stored = window.localStorage.getItem(STORAGE_THEME_KEY);
  if (stored === "dark" || stored === "light") return stored;
  return window.matchMedia?.("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

function loadInitialRecords(): TranslationRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_RECORDS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [theme, setTheme] = useState<"light" | "dark">(loadInitialTheme);
  const [activeTab, setActiveTab] = useState<NavTab>("translate");

  const [sourceCode, setSourceCode] = useState<string>("auto");
  const [targetCode, setTargetCode] = useState<string>("es");
  const [tone, setTone] = useState<ToneOption>("natural");
  const [liveAutoTranslate, setLiveAutoTranslate] = useState<boolean>(true);

  const [sourceText, setSourceText] = useState<string>(
    "Good morning! Could you please help me find the nearest train station? I have a meeting in twenty minutes."
  );
  const [result, setResult] = useState<TranslationResponse | null>(null);
  const [currentRecordId, setCurrentRecordId] = useState<string | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [grammarOpen, setGrammarOpen] = useState<boolean>(false);

  const [copiedTarget, setCopiedTarget] = useState<boolean>(false);
  const [sharedFeedback, setSharedFeedback] = useState<boolean>(false);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [isDictating, setIsDictating] = useState<boolean>(false);
  const [dictationNotice, setDictationNotice] = useState<string | null>(null);

  const [records, setRecords] = useState<TranslationRecord[]>(loadInitialRecords);

  const abortRef = useRef<AbortController | null>(null);
  const stopDictationRef = useRef<(() => void) | null>(null);
  const hasRunInitialRef = useRef<boolean>(false);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === "dark") {
      root.classList.add("dark");
    } else {
      root.classList.remove("dark");
    }
    window.localStorage.setItem(STORAGE_THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_RECORDS_KEY, JSON.stringify(records.slice(0, 100)));
    } catch {
      // Ignore quota errors
    }
  }, [records]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopDictationRef.current?.();
      abortRef.current?.abort();
    };
  }, []);

  const currentSaved = useMemo(() => {
    if (!currentRecordId) return false;
    return records.some((r) => r.id === currentRecordId && r.saved);
  }, [currentRecordId, records]);

  const savedCount = useMemo(() => records.filter((r) => r.saved).length, [records]);

  const runTranslation = useCallback(
    async (
      textToTranslate: string,
      src: string,
      tgt: string,
      selectedTone: ToneOption,
      saveToHistory = true
    ) => {
      const trimmed = textToTranslate.trim();
      if (!trimmed) {
        setResult(null);
        setErrorMessage(null);
        setCurrentRecordId(null);
        return;
      }

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setIsLoading(true);
      setErrorMessage(null);

      try {
        const response = await fetch("/api/translate", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: trimmed,
            sourceLang: src,
            targetLang: tgt,
            tone: selectedTone,
          }),
          signal: controller.signal,
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || "Unable to translate text right now.");
        }

        const data = payload as TranslationResponse;
        setResult(data);

        if (saveToHistory && data.translatedText) {
          const targetMeta = getLanguageByCode(tgt);
          const effectiveSourceCode =
            src === "auto" ? data.detectedSourceCode || "en" : src;
          const effectiveSourceName =
            src === "auto"
              ? data.detectedSourceName || getLanguageByCode(effectiveSourceCode).name
              : getLanguageByCode(src).name;

          const newId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
          setRecords((prev) => {
            const existingIndex = prev.findIndex(
              (item) =>
                item.sourceText === trimmed &&
                item.targetCode === tgt &&
                item.tone === selectedTone
            );
            if (existingIndex !== -1) {
              const existing = prev[existingIndex];
              const updated: TranslationRecord = {
                ...existing,
                translatedText: data.translatedText,
                sourceCode: effectiveSourceCode,
                sourceName: effectiveSourceName,
                phonetic: data.phonetic,
                grammarTitle: data.grammarTitle,
                grammarInsight: data.grammarInsight,
                alternatives: data.alternatives,
                createdAt: Date.now(),
              };
              setCurrentRecordId(existing.id);
              const next = [updated, ...prev.filter((_, i) => i !== existingIndex)];
              return next.slice(0, 100);
            }

            const newRecord: TranslationRecord = {
              id: newId,
              sourceText: trimmed,
              translatedText: data.translatedText,
              sourceCode: effectiveSourceCode,
              sourceName: effectiveSourceName,
              targetCode: tgt,
              targetName: targetMeta.name,
              tone: selectedTone,
              phonetic: data.phonetic,
              grammarTitle: data.grammarTitle,
              grammarInsight: data.grammarInsight,
              alternatives: data.alternatives,
              createdAt: Date.now(),
              saved: false,
            };
            setCurrentRecordId(newId);
            return [newRecord, ...prev].slice(0, 100);
          });
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") {
          return;
        }
        const message =
          err instanceof Error ? err.message : "Translation failed. Please try again.";
        setErrorMessage(message);
      } finally {
        if (abortRef.current === controller) {
          setIsLoading(false);
        }
      }
    },
    []
  );

  // Initial translation on mount for immediate demonstration
  useEffect(() => {
    if (!hasRunInitialRef.current) {
      hasRunInitialRef.current = true;
      runTranslation(sourceText, sourceCode, targetCode, tone, true);
    }
  }, [runTranslation, sourceText, sourceCode, targetCode, tone]);

  // Debounced live auto-translate when typing or changing options
  useEffect(() => {
    if (!liveAutoTranslate) return;
    if (!sourceText.trim()) {
      setResult(null);
      setErrorMessage(null);
      return;
    }

    const timer = window.setTimeout(() => {
      runTranslation(sourceText, sourceCode, targetCode, tone, true);
    }, 650);

    return () => window.clearTimeout(timer);
  }, [sourceText, sourceCode, targetCode, tone, liveAutoTranslate, runTranslation]);

  const handleSwapLanguages = () => {
    const resolvedSource =
      sourceCode === "auto"
        ? result?.detectedSourceCode || "en"
        : sourceCode;

    if (resolvedSource === targetCode) return;

    const previousTarget = targetCode;
    setSourceCode(previousTarget);
    setTargetCode(resolvedSource);

    if (result?.translatedText) {
      setSourceText(result.translatedText);
    }
  };

  const handleClearSource = () => {
    stopSpeaking();
    setSpeakingKey(null);
    setSourceText("");
    setResult(null);
    setErrorMessage(null);
    setCurrentRecordId(null);
  };

  const handleCopyTranslation = async (textToCopy?: string) => {
    const text = textToCopy ?? result?.translatedText ?? "";
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedTarget(true);
      window.setTimeout(() => setCopiedTarget(false), 1800);
    } catch {
      setErrorMessage("Could not access clipboard in this browser context.");
    }
  };

  const handleShareTranslation = async () => {
    if (!result?.translatedText) return;
    const shareText = `${sourceText.trim()}\n\n→ ${result.translatedText}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "LinguaFlow Translation",
          text: shareText,
        });
        return;
      } catch {
        // User cancelled or share unsupported in iframe; fall back to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareText);
      setSharedFeedback(true);
      window.setTimeout(() => setSharedFeedback(false), 1800);
    } catch {
      setErrorMessage("Unable to share or copy translation.");
    }
  };

  const handleSpeak = (key: string, text: string, locale: string) => {
    if (!isSpeechSynthesisSupported()) {
      setErrorMessage("Text-to-speech is not supported in this browser.");
      return;
    }
    if (speakingKey === key) {
      stopSpeaking();
      setSpeakingKey(null);
      return;
    }

    speakText(text, locale, {
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
      onError: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
    });
  };

  const handleToggleDictation = () => {
    if (isDictating) {
      stopDictationRef.current?.();
      stopDictationRef.current = null;
      setIsDictating(false);
      return;
    }

    if (!isVoiceInputSupported()) {
      setDictationNotice("Voice dictation is not supported in this browser.");
      window.setTimeout(() => setDictationNotice(null), 3000);
      return;
    }

    const locale =
      sourceCode === "auto"
        ? getLanguageByCode(result?.detectedSourceCode || "en").speechLocale
        : getLanguageByCode(sourceCode).speechLocale;

    setDictationNotice(null);
    setIsDictating(true);
    const stopFn = startVoiceDictation(locale, {
      onTranscript: (transcript) => {
        if (transcript) {
          setSourceText(transcript.slice(0, MAX_CHARS));
        }
      },
      onError: () => {
        setIsDictating(false);
        setDictationNotice("Microphone access unavailable or dictation interrupted.");
        window.setTimeout(() => setDictationNotice(null), 3000);
      },
      onEnd: () => {
        setIsDictating(false);
        stopDictationRef.current = null;
      },
    });
    stopDictationRef.current = stopFn;
  };

  const handleToggleSaved = (recordId: string) => {
    setRecords((prev) =>
      prev.map((item) => (item.id === recordId ? { ...item, saved: !item.saved } : item))
    );
  };

  const handleDeleteRecord = (recordId: string) => {
    setRecords((prev) => prev.filter((item) => item.id !== recordId));
    if (currentRecordId === recordId) {
      setCurrentRecordId(null);
    }
  };

  const handleOpenInTranslator = (record: TranslationRecord) => {
    setSourceCode(record.sourceCode);
    setTargetCode(record.targetCode);
    setTone(record.tone);
    setSourceText(record.sourceText);
    setResult({
      translatedText: record.translatedText,
      detectedSourceCode: record.sourceCode,
      detectedSourceName: record.sourceName,
      confidence: 99,
      phonetic: record.phonetic,
      grammarTitle: record.grammarTitle,
      grammarInsight: record.grammarInsight,
      alternatives: record.alternatives,
    });
    setCurrentRecordId(record.id);
    setActiveTab("translate");
  };

  const sourceLanguageMeta =
    sourceCode === "auto"
      ? AUTO_DETECT_LANGUAGE
      : getLanguageByCode(sourceCode);
  const targetLanguageMeta = getLanguageByCode(targetCode);

  const resolvedSourceLocale =
    sourceCode === "auto"
      ? getLanguageByCode(result?.detectedSourceCode || "en").speechLocale
      : sourceLanguageMeta.speechLocale;

  const recentTranslations = records.slice(0, 4);

  return (
    <div className="min-h-screen bg-slate-50 pb-20 text-slate-900 md:pb-12 dark:bg-slate-950 dark:text-slate-100">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === "dark" ? "light" : "dark"))}
        historyCount={records.length}
        savedCount={savedCount}
      />

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6 lg:px-8 lg:pt-8">
        {activeTab === "translate" ? (
          <div className="space-y-6">
            {/* Language Selection & Quick Targets Bar */}
            <section
              aria-label="Language Controls"
              className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                {/* Source -> Swap -> Target */}
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3 lg:min-w-[460px]">
                  <label className="block">
                    <span className="sr-only">Source language</span>
                    <select
                      value={sourceCode}
                      onChange={(e) => setSourceCode(e.target.value)}
                      className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-300 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-slate-600"
                    >
                      <option value="auto">
                        {result?.detectedSourceName && sourceText.trim()
                          ? `Auto-detect (${result.detectedSourceName})`
                          : "Auto-detect"}
                      </option>
                      {LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <button
                    type="button"
                    onClick={handleSwapLanguages}
                    aria-label="Swap source and target languages"
                    title="Swap languages"
                    className="flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white"
                  >
                    <ArrowLeftRight className="h-4 w-4" aria-hidden="true" />
                  </button>

                  <label className="block">
                    <span className="sr-only">Target language</span>
                    <select
                      value={targetCode}
                      onChange={(e) => setTargetCode(e.target.value)}
                      className="h-11 w-full cursor-pointer rounded-xl border border-slate-200 bg-slate-50 px-3.5 text-sm font-semibold text-slate-900 transition-colors hover:border-slate-300 focus:border-indigo-600 focus:outline-none dark:border-slate-700 dark:bg-slate-800/80 dark:text-slate-100 dark:hover:border-slate-600"
                    >
                      {LANGUAGES.map((lang) => (
                        <option key={lang.code} value={lang.code}>
                          {lang.name}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                {/* Quick Target Buttons + Live Toggle */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    <span className="mr-1 shrink-0 text-xs font-medium text-slate-500 dark:text-slate-400">
                      Quick:
                    </span>
                    {QUICK_TARGET_CODES.map((code) => {
                      const lang = getLanguageByCode(code);
                      const isActive = targetCode === code;
                      return (
                        <button
                          key={code}
                          type="button"
                          onClick={() => setTargetCode(code)}
                          className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                            isActive
                              ? "bg-indigo-700 text-white"
                              : "bg-slate-100 text-slate-700 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
                          }`}
                        >
                          {lang.name === "Chinese (Simplified)" ? "Chinese" : lang.name}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </section>

            {/* Dual-Pane Translation Workspace */}
            <section aria-label="Translation Editor" className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {/* Source Input Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold tracking-wide text-slate-700 dark:text-slate-300">
                        Source Text
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">
                        {sourceCode === "auto"
                          ? result?.detectedSourceName && sourceText.trim()
                            ? `${result.detectedSourceName} (${result.confidence}% match)`
                            : "Auto-detect"
                          : sourceLanguageMeta.name}
                      </span>
                    </div>

                    {sourceText && (
                      <button
                        type="button"
                        onClick={handleClearSource}
                        aria-label="Clear source text"
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                      </button>
                    )}
                  </div>

                  <textarea
                    value={sourceText}
                    onChange={(e) => setSourceText(e.target.value.slice(0, MAX_CHARS))}
                    onKeyDown={(e) => {
                      if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
                        e.preventDefault();
                        runTranslation(sourceText, sourceCode, targetCode, tone, true);
                      }
                    }}
                    placeholder="Enter or paste text to translate..."
                    rows={6}
                    aria-label="Source text to translate"
                    className="mt-3 w-full resize-none bg-transparent text-lg leading-relaxed text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100 dark:placeholder:text-slate-500"
                  />

                  {!sourceText.trim() && (
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <span className="text-xs text-slate-500 dark:text-slate-400">Try:</span>
                      {SAMPLE_PROMPTS.map((sample) => (
                        <button
                          key={sample.label}
                          type="button"
                          onClick={() => setSourceText(sample.text)}
                          className="min-h-[34px] rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 transition-colors hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
                        >
                          {sample.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {dictationNotice && (
                    <p className="mt-2 text-xs text-amber-700 dark:text-amber-400" role="status">
                      {dictationNotice}
                    </p>
                  )}
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleSpeak("source", sourceText, resolvedSourceLocale)}
                      disabled={!sourceText.trim()}
                      aria-label={
                        speakingKey === "source" ? "Stop speaking source text" : "Listen to source text"
                      }
                      className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        speakingKey === "source"
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      }`}
                    >
                      {speakingKey === "source" ? (
                        <VolumeX className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{speakingKey === "source" ? "Stop" : "Listen"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleToggleDictation}
                      aria-label={isDictating ? "Stop voice dictation" : "Start voice dictation"}
                      className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors ${
                        isDictating
                          ? "bg-red-50 text-red-700 dark:bg-red-950/50 dark:text-red-300"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      }`}
                    >
                      {isDictating ? (
                        <MicOff className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Mic className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{isDictating ? "Listening..." : "Dictate"}</span>
                    </button>
                  </div>

                  <span className="tabular-nums font-mono text-xs text-slate-400 dark:text-slate-500">
                    {sourceText.length.toLocaleString()} / {MAX_CHARS.toLocaleString()}
                  </span>
                </div>
              </div>

              {/* Translated Output Card */}
              <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs sm:p-6 dark:border-slate-800 dark:bg-slate-900">
                <div>
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="font-semibold tracking-wide text-slate-700 dark:text-slate-300">
                        {targetLanguageMeta.name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{tone} register</span>
                    </div>

                    <button
                      type="button"
                      onClick={() => currentRecordId && handleToggleSaved(currentRecordId)}
                      disabled={!currentRecordId || !result?.translatedText}
                      aria-label={currentSaved ? "Remove bookmark" : "Bookmark translation"}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        currentSaved
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      }`}
                    >
                      <Bookmark
                        className={`h-4 w-4 ${currentSaved ? "fill-current" : ""}`}
                        aria-hidden="true"
                      />
                    </button>
                  </div>

                  <div className="mt-3 min-h-[168px]">
                    {isLoading && !result?.translatedText ? (
                      <div className="space-y-3 pt-1" aria-live="polite" aria-label="Translating">
                        <div className="h-5 w-11/12 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-5 w-4/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                        <div className="h-5 w-3/5 animate-pulse rounded bg-slate-200 dark:bg-slate-800" />
                      </div>
                    ) : errorMessage ? (
                      <div
                        role="alert"
                        className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                        <div className="space-y-2">
                          <p>{errorMessage}</p>
                          <button
                            type="button"
                            onClick={() =>
                              runTranslation(sourceText, sourceCode, targetCode, tone, true)
                            }
                            className="text-xs font-semibold underline underline-offset-2 hover:opacity-80"
                          >
                            Try again
                          </button>
                        </div>
                      </div>
                    ) : result?.translatedText ? (
                      <div className="space-y-3" aria-live="polite">
                        <p
                          className={`whitespace-pre-wrap text-lg leading-relaxed text-slate-900 transition-opacity dark:text-slate-100 ${
                            isLoading ? "opacity-60" : "opacity-100"
                          }`}
                        >
                          {result.translatedText}
                        </p>
                        {result.phonetic && (
                          <p className="font-mono text-xs leading-relaxed italic text-slate-500 dark:text-slate-400">
                            {result.phonetic}
                          </p>
                        )}
                      </div>
                    ) : (
                      <p className="pt-1 text-lg text-slate-400 dark:text-slate-500">
                        Translation will appear here
                      </p>
                    )}
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5 dark:border-slate-800">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        handleSpeak(
                          "target",
                          result?.translatedText || "",
                          targetLanguageMeta.speechLocale
                        )
                      }
                      disabled={!result?.translatedText}
                      aria-label={
                        speakingKey === "target" ? "Stop speaking translation" : "Listen to translation"
                      }
                      className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                        speakingKey === "target"
                          ? "bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300"
                          : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                      }`}
                    >
                      {speakingKey === "target" ? (
                        <VolumeX className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Volume2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{speakingKey === "target" ? "Stop" : "Listen"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleShareTranslation}
                      disabled={!result?.translatedText}
                      aria-label="Share translation"
                      className="flex min-h-[40px] items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:cursor-not-allowed disabled:opacity-40 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
                    >
                      {sharedFeedback ? (
                        <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                      ) : (
                        <Share2 className="h-4 w-4" aria-hidden="true" />
                      )}
                      <span>{sharedFeedback ? "Shared" : "Share"}</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyTranslation()}
                    disabled={!result?.translatedText}
                    className="flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
                  >
                    {copiedTarget ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </section>

            {/* Action & Tone Control Strip */}
            <section
              aria-label="Translation Controls"
              className="flex flex-col gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
                  {TONES.map((option) => (
                    <button
                      key={option.id}
                      type="button"
                      onClick={() => setTone(option.id)}
                      className={`min-h-[36px] whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        tone === option.id
                          ? "bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-slate-100"
                          : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200"
                      }`}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={() => setLiveAutoTranslate((prev) => !prev)}
                  aria-pressed={liveAutoTranslate}
                  className="flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
                >
                  <Zap
                    className={`h-3.5 w-3.5 ${
                      liveAutoTranslate
                        ? "text-indigo-600 dark:text-indigo-400"
                        : "text-slate-400"
                    }`}
                    aria-hidden="true"
                  />
                  <span>
                    Live auto-translate {liveAutoTranslate ? "on" : "off"}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => runTranslation(sourceText, sourceCode, targetCode, tone, true)}
                disabled={isLoading || !sourceText.trim()}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 whitespace-nowrap rounded-xl bg-indigo-700 px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-800 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Translating...</span>
                  </>
                ) : (
                  <>
                    <span>Translate Now</span>
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </>
                )}
              </button>
            </section>

            {/* Grammar & Usage Insight */}
            {result?.grammarInsight && (
              <section
                aria-label="Grammar Insight"
                className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
              >
                <button
                  type="button"
                  onClick={() => setGrammarOpen((prev) => !prev)}
                  aria-expanded={grammarOpen}
                  className="flex w-full items-center justify-between gap-4 p-4 text-left transition-colors hover:bg-slate-50/70 sm:px-5 dark:hover:bg-slate-800/40"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300">
                      <GraduationCap className="h-5 w-5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-400">
                        Grammar Insight
                      </p>
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {result.grammarTitle}
                      </p>
                    </div>
                  </div>
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 dark:text-slate-400">
                    {grammarOpen ? (
                      <ChevronUp className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <ChevronDown className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                </button>

                {grammarOpen && (
                  <div className="border-t border-slate-100 px-5 py-4 text-sm leading-relaxed text-slate-600 dark:border-slate-800 dark:text-slate-300">
                    <p>{result.grammarInsight}</p>
                    {result.alternatives.length > 0 && (
                      <div className="mt-3 space-y-1.5">
                        <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                          Alternative phrasings
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {result.alternatives.map((alt) => (
                            <button
                              key={alt}
                              type="button"
                              onClick={() => handleCopyTranslation(alt)}
                              title="Click to copy alternative"
                              className="rounded-lg border border-slate-200 px-3 py-1.5 text-left text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:text-indigo-700 dark:border-slate-700 dark:text-slate-300 dark:hover:border-indigo-700 dark:hover:text-indigo-300"
                            >
                              {alt}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* Recent Translations Preview */}
            {recentTranslations.length > 0 && (
              <section aria-label="Recent Translations" className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                    <Clock className="h-4 w-4 text-slate-500 dark:text-slate-400" aria-hidden="true" />
                    <h2>Recent Translations</h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("history")}
                    className="text-xs font-semibold text-indigo-700 transition-colors hover:text-indigo-800 dark:text-indigo-400 dark:hover:text-indigo-300"
                  >
                    View all
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  {recentTranslations.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleOpenInTranslator(item)}
                      className="group flex items-start justify-between gap-3 rounded-2xl border border-slate-200/90 bg-white p-4 text-left transition-colors hover:border-indigo-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-indigo-700"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono font-medium uppercase text-slate-700 dark:text-slate-300">
                            {item.sourceCode} → {item.targetCode}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="capitalize">{item.tone}</span>
                        </div>
                        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                          {item.sourceText}
                        </p>
                        <p className="truncate text-sm text-slate-500 dark:text-slate-400">
                          {item.translatedText}
                        </p>
                      </div>
                      <ArrowUpRight
                        className="mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-indigo-600 dark:group-hover:text-indigo-400"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </section>
            )}
          </div>
        ) : (
          <HistoryAndSavedView
            mode={activeTab}
            records={records}
            speakingId={speakingKey}
            onSpeak={handleSpeak}
            onToggleSaved={handleToggleSaved}
            onDeleteRecord={handleDeleteRecord}
            onClearAllHistory={() => {
              setRecords((prev) => prev.filter((r) => r.saved));
              setCurrentRecordId(null);
            }}
            onOpenInTranslator={handleOpenInTranslator}
            onBackToTranslate={() => setActiveTab("translate")}
          />
        )}
      </main>
    </div>
  );
}
