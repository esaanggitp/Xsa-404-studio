import React from 'react';
import { Monitor, Moon, Sun } from 'lucide-react';
import { ThemeMode, UiLanguage, useAppPreferences } from '../contexts/AppPreferencesContext';

interface PreferencesControlsProps {
  compact?: boolean;
}

export const PreferencesControls: React.FC<PreferencesControlsProps> = ({ compact = false }) => {
  const { uiLang, setUiLang, themeMode, setThemeMode, t } = useAppPreferences();

  const themeOptions: { value: ThemeMode; label: string; icon: React.ReactNode }[] = [
    { value: 'light', label: t.common.themeLight, icon: <Sun className="w-3.5 h-3.5" /> },
    { value: 'dark', label: t.common.themeDark, icon: <Moon className="w-3.5 h-3.5" /> },
    { value: 'system', label: t.common.themeSystem, icon: <Monitor className="w-3.5 h-3.5" /> },
  ];

  const langOptions: { value: UiLanguage; label: string }[] = [
    { value: 'id', label: t.common.langId },
    { value: 'en', label: t.common.langEn },
  ];

  return (
    <div className="flex items-center gap-2 shrink-0">
      {/* Language Switcher (ID / EN) */}
      <div
        role="group"
        aria-label={t.common.languageLabel}
        className="flex items-center p-0.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-neutral-100 dark:bg-[#141821]"
      >
        {langOptions.map((opt) => {
          const active = uiLang === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => setUiLang(opt.value)}
              className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-[#E5A93C] text-[#0B0E14] shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {opt.label}
            </button>
          );
        })}
      </div>

      {/* Theme Mode Switcher (Light / Dark / System) */}
      <div
        role="group"
        aria-label={t.common.themeLabel}
        className="flex items-center p-0.5 rounded-lg border border-neutral-300 dark:border-white/10 bg-neutral-100 dark:bg-[#141821]"
      >
        {themeOptions.map((opt) => {
          const active = themeMode === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              title={opt.label}
              aria-label={`${t.common.themeLabel}: ${opt.label}`}
              onClick={() => setThemeMode(opt.value)}
              className={`flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white text-neutral-900 shadow-xs dark:bg-[#0B0E14] dark:text-[#E5A93C]'
                  : 'text-neutral-600 hover:text-neutral-950 dark:text-neutral-400 dark:hover:text-white'
              }`}
            >
              {opt.icon}
              {!compact && <span>{opt.label}</span>}
            </button>
          );
        })}
      </div>
    </div>
  );
};
