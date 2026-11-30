import { Bookmark, Clock, Languages, Moon, Sun } from "lucide-react";
import type { NavTab } from "../types/translation";

interface HeaderProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  theme: "light" | "dark";
  onToggleTheme: () => void;
  historyCount: number;
  savedCount: number;
}

export function Header({
  activeTab,
  onTabChange,
  theme,
  onToggleTheme,
  historyCount,
  savedCount,
}: HeaderProps) {
  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90">
        <div className="mx-auto flex h-12 max-w-6xl items-center justify-between gap-8 px-4 sm:h-16 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            type="button"
            onClick={() => onTabChange("translate")}
            className="flex shrink-0 items-center gap-2.5 whitespace-nowrap text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-700 text-white">
              <Languages className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100">
              LinguaFlow
            </span>
          </button>

          {/* Zone 2: Primary Nav Links (Desktop) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden items-center gap-7 md:flex"
          >
            <button
              type="button"
              onClick={() => onTabChange("translate")}
              className={`relative whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                activeTab === "translate"
                  ? "text-indigo-700 dark:text-indigo-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              Translate
              {activeTab === "translate" && (
                <span className="absolute right-0 -bottom-[21px] left-0 h-0.5 bg-indigo-700 dark:bg-indigo-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange("history")}
              className={`relative flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                activeTab === "history"
                  ? "text-indigo-700 dark:text-indigo-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              <span>History</span>
              {historyCount > 0 && (
                <span className="tabular-nums text-xs text-slate-400 dark:text-slate-500">
                  {historyCount}
                </span>
              )}
              {activeTab === "history" && (
                <span className="absolute right-0 -bottom-[21px] left-0 h-0.5 bg-indigo-700 dark:bg-indigo-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => onTabChange("saved")}
              className={`relative flex items-center gap-1.5 whitespace-nowrap shrink-0 py-1 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 ${
                activeTab === "saved"
                  ? "text-indigo-700 dark:text-indigo-400"
                  : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
              }`}
            >
              <span>Saved</span>
              {savedCount > 0 && (
                <span className="tabular-nums text-xs text-slate-400 dark:text-slate-500">
                  {savedCount}
                </span>
              )}
              {activeTab === "saved" && (
                <span className="absolute right-0 -bottom-[21px] left-0 h-0.5 bg-indigo-700 dark:bg-indigo-400" />
              )}
            </button>
          </nav>

          {/* Zone 3: Single Primary Utility Action */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              className="flex min-h-[40px] items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              {theme === "dark" ? (
                <>
                  <Sun className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed right-0 bottom-0 left-0 z-40 grid h-14 grid-cols-3 border-t border-slate-200 bg-white/95 backdrop-blur-md md:hidden dark:border-slate-800 dark:bg-slate-900/95"
      >
        <button
          type="button"
          onClick={() => onTabChange("translate")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeTab === "translate"
              ? "text-indigo-700 dark:text-indigo-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Languages className="h-4 w-4" aria-hidden="true" />
          <span>Translate</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange("history")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeTab === "history"
              ? "text-indigo-700 dark:text-indigo-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Clock className="h-4 w-4" aria-hidden="true" />
          <span>History</span>
        </button>

        <button
          type="button"
          onClick={() => onTabChange("saved")}
          className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium transition-colors ${
            activeTab === "saved"
              ? "text-indigo-700 dark:text-indigo-400"
              : "text-slate-500 dark:text-slate-400"
          }`}
        >
          <Bookmark className="h-4 w-4" aria-hidden="true" />
          <span>Saved</span>
        </button>
      </nav>
    </>
  );
}
