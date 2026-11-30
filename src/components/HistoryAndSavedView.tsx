import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Bookmark,
  Check,
  Clock,
  Copy,
  Search,
  Trash2,
  Volume2,
  VolumeX,
} from "lucide-react";
import { getLanguageByCode } from "../data/languages";
import type { TranslationRecord } from "../types/translation";

interface HistoryAndSavedViewProps {
  mode: "history" | "saved";
  records: TranslationRecord[];
  speakingId: string | null;
  onSpeak: (id: string, text: string, locale: string) => void;
  onToggleSaved: (id: string) => void;
  onDeleteRecord: (id: string) => void;
  onClearAllHistory: () => void;
  onOpenInTranslator: (record: TranslationRecord) => void;
  onBackToTranslate: () => void;
}

function formatRelativeTime(timestamp: number): string {
  const diffSeconds = Math.max(0, Math.floor((Date.now() - timestamp) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

export function HistoryAndSavedView({
  mode,
  records,
  speakingId,
  onSpeak,
  onToggleSaved,
  onDeleteRecord,
  onClearAllHistory,
  onOpenInTranslator,
  onBackToTranslate,
}: HistoryAndSavedViewProps) {
  const [query, setQuery] = useState("");
  const [targetFilter, setTargetFilter] = useState("all");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);

  const visibleBase = useMemo(
    () => (mode === "saved" ? records.filter((r) => r.saved) : records),
    [mode, records]
  );

  const targetLanguagesInList = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of visibleBase) {
      map.set(item.targetCode, item.targetName);
    }
    return Array.from(map.entries());
  }, [visibleBase]);

  const filteredRecords = useMemo(() => {
    const q = query.trim().toLowerCase();
    return visibleBase.filter((item) => {
      if (targetFilter !== "all" && item.targetCode !== targetFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.sourceText.toLowerCase().includes(q) ||
        item.translatedText.toLowerCase().includes(q) ||
        item.sourceName.toLowerCase().includes(q) ||
        item.targetName.toLowerCase().includes(q)
      );
    });
  }, [visibleBase, query, targetFilter]);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <section className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            {mode === "saved" ? "Saved Phrases" : "Translation History"}
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {mode === "saved"
              ? "Your bookmarked translations for quick reuse and audio playback."
              : "Recent translations stored locally in your browser."}
          </p>
        </div>

        {mode === "history" && visibleBase.length > 0 && (
          <div className="flex items-center gap-2">
            {confirmClear ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    onClearAllHistory();
                    setConfirmClear(false);
                  }}
                  className="min-h-[40px] whitespace-nowrap rounded-lg bg-red-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-red-700"
                >
                  Confirm Clear All
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmClear(false)}
                  className="min-h-[40px] whitespace-nowrap rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Cancel
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear History</span>
              </button>
            )}
          </div>
        )}
      </div>

      {/* Filter & Search Bar */}
      {visibleBase.length > 0 && (
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${mode === "saved" ? "saved phrases" : "history"}...`}
              className="h-11 w-full rounded-xl border border-slate-200 bg-white pr-4 pl-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-600 focus:outline-none dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          {targetLanguagesInList.length > 1 && (
            <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
              <button
                type="button"
                onClick={() => setTargetFilter("all")}
                className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  targetFilter === "all"
                    ? "bg-indigo-700 text-white"
                    : "border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                }`}
              >
                All Languages
              </button>
              {targetLanguagesInList.map(([code, name]) => (
                <button
                  key={code}
                  type="button"
                  onClick={() => setTargetFilter(code)}
                  className={`min-h-[40px] shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    targetFilter === code
                      ? "bg-indigo-700 text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
                  }`}
                >
                  {name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Empty State */}
      {filteredRecords.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center dark:border-slate-800 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400">
            {mode === "saved" ? (
              <Bookmark className="h-5 w-5" aria-hidden="true" />
            ) : (
              <Clock className="h-5 w-5" aria-hidden="true" />
            )}
          </div>
          <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-slate-100">
            {visibleBase.length === 0
              ? mode === "saved"
                ? "No saved phrases yet"
                : "No translation history yet"
              : "No matching translations"}
          </h2>
          <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
            {visibleBase.length === 0
              ? mode === "saved"
                ? "Bookmark translations in the workspace to keep important phrases handy."
                : "Your completed translations will appear here automatically."
              : "Try clearing your search query or switching the language filter."}
          </p>
          {visibleBase.length === 0 && (
            <button
              type="button"
              onClick={onBackToTranslate}
              className="mt-5 inline-flex min-h-[42px] items-center justify-center rounded-xl bg-indigo-700 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-800"
            >
              Start Translating
            </button>
          )}
        </div>
      ) : (
        <div className="divide-y divide-slate-200 overflow-hidden rounded-2xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
          {filteredRecords.map((item) => {
            const targetLang = getLanguageByCode(item.targetCode);
            const isSpeaking = speakingId === item.id;
            const isCopied = copiedId === item.id;

            return (
              <article
                key={item.id}
                className="flex flex-col gap-4 p-5 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-start sm:justify-between dark:hover:bg-slate-800/40"
              >
                <div className="min-w-0 flex-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono font-medium uppercase text-slate-700 dark:text-slate-300">
                      {item.sourceCode} → {item.targetCode}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {item.sourceName} to {item.targetName}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{item.tone}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatRelativeTime(item.createdAt)}</span>
                  </div>

                  <p className="text-sm text-slate-600 dark:text-slate-300">{item.sourceText}</p>
                  <p className="text-base font-medium text-slate-900 dark:text-slate-100">
                    {item.translatedText}
                  </p>
                  {item.phonetic && (
                    <p className="font-mono text-xs italic text-slate-500 dark:text-slate-400">
                      {item.phonetic}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onSpeak(item.id, item.translatedText, targetLang.speechLocale)}
                    aria-label={isSpeaking ? "Stop pronunciation" : "Listen to translation"}
                    className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                      isSpeaking
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                    }`}
                  >
                    {isSpeaking ? (
                      <VolumeX className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Volume2 className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => handleCopy(item.id, item.translatedText)}
                    aria-label="Copy translation"
                    className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                  >
                    {isCopied ? (
                      <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                    ) : (
                      <Copy className="h-4 w-4" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleSaved(item.id)}
                    aria-label={item.saved ? "Remove from saved" : "Save phrase"}
                    className={`flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                      item.saved
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700 dark:border-indigo-500 dark:bg-indigo-950/60 dark:text-indigo-300"
                        : "border-slate-200 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-slate-800"
                    }`}
                  >
                    <Bookmark
                      className={`h-4 w-4 ${item.saved ? "fill-current" : ""}`}
                      aria-hidden="true"
                    />
                  </button>

                  <button
                    type="button"
                    onClick={() => onOpenInTranslator(item)}
                    aria-label="Open in translator"
                    className="flex h-10 items-center gap-1 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                  >
                    <span>Open</span>
                    <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>

                  {mode === "history" && (
                    <button
                      type="button"
                      onClick={() => onDeleteRecord(item.id)}
                      aria-label="Delete translation"
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-500 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:text-slate-400 dark:hover:border-red-900 dark:hover:bg-red-950/40 dark:hover:text-red-400"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
