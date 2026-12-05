import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { SUPPORTED_LANGUAGES, type LanguageOption, type LocaleCode } from '../i18n/types';
import { en, type TranslationDict, type TranslationKey } from '../i18n/en';
import { kn } from '../i18n/kn';
import { hi } from '../i18n/hi';
import { ta } from '../i18n/ta';
import { te } from '../i18n/te';
import { mr } from '../i18n/mr';

const STORAGE_KEY = 'trustchain_lang';

const DICTIONARIES: Record<LocaleCode, TranslationDict> = {
  en,
  kn,
  hi,
  ta,
  te,
  mr,
};

function isLocaleCode(value: string | null): value is LocaleCode {
  return value === 'en' || value === 'kn' || value === 'hi' || value === 'ta' || value === 'te' || value === 'mr';
}

function getInitialLocale(): LocaleCode {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (isLocaleCode(saved)) return saved;
  } catch {
    // Ignore storage errors
  }
  return 'en';
}

export type TranslationVars = Record<string, string | number | undefined | null>;

interface LanguageContextValue {
  locale: LocaleCode;
  languageOption: LanguageOption;
  intlLocale: string;
  setLocale: (locale: LocaleCode) => void;
  t: (key: TranslationKey, vars?: TranslationVars) => string;
  formatINR: (value: number | null | undefined, suffix?: string) => string;
  formatDate: (value: string | Date | null | undefined, withTime?: boolean) => string;
  formatNumber: (value: number | null | undefined, maximumFractionDigits?: number) => string;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

function interpolate(template: string, vars?: TranslationVars): string {
  if (!vars) return template;
  return template.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, name: string) => {
    const val = vars[name];
    return val === undefined || val === null ? '' : String(val);
  });
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [locale, setLocaleState] = useState<LocaleCode>(getInitialLocale);

  const languageOption = useMemo(
    () => SUPPORTED_LANGUAGES.find((item) => item.code === locale) ?? SUPPORTED_LANGUAGES[0],
    [locale]
  );

  const intlLocale = languageOption.intlLocale;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, locale);
    } catch {
      // Ignore storage errors
    }
    document.documentElement.setAttribute('lang', locale);
  }, [locale]);

  const setLocale = useCallback((next: LocaleCode) => {
    setLocaleState(next);
  }, []);

  const t = useCallback(
    (key: TranslationKey, vars?: TranslationVars): string => {
      const dict = DICTIONARIES[locale] ?? en;
      const raw = dict[key] || en[key] || String(key);
      return interpolate(raw, vars);
    },
    [locale]
  );

  const formatINR = useCallback(
    (value: number | null | undefined, suffix = ''): string => {
      if (value === null || value === undefined || Number.isNaN(value)) {
        return '—';
      }
      const rounded = Math.round(value);
      let formatted: string;
      try {
        formatted = new Intl.NumberFormat(intlLocale, {
          style: 'currency',
          currency: 'INR',
          maximumFractionDigits: 0,
        }).format(rounded);
      } catch {
        formatted = new Intl.NumberFormat('en-IN', {
          style: 'currency',
          currency: 'INR',
          maximumFractionDigits: 0,
        }).format(rounded);
      }
      return suffix ? `${formatted}${suffix}` : formatted;
    },
    [intlLocale]
  );

  const formatNumber = useCallback(
    (value: number | null | undefined, maximumFractionDigits = 0): string => {
      if (value === null || value === undefined || Number.isNaN(value)) {
        return '—';
      }
      try {
        return new Intl.NumberFormat(intlLocale, { maximumFractionDigits }).format(value);
      } catch {
        return new Intl.NumberFormat('en-IN', { maximumFractionDigits }).format(value);
      }
    },
    [intlLocale]
  );

  const formatDate = useCallback(
    (value: string | Date | null | undefined, withTime = false): string => {
      if (!value) return '—';
      const parsed = value instanceof Date ? value : new Date(value);
      if (Number.isNaN(parsed.getTime())) {
        return String(value);
      }
      try {
        const options: Intl.DateTimeFormatOptions = withTime
          ? { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }
          : { day: '2-digit', month: 'short', year: 'numeric' };
        return new Intl.DateTimeFormat(intlLocale, options).format(parsed);
      } catch {
        return parsed.toLocaleDateString('en-IN');
      }
    },
    [intlLocale]
  );

  const value = useMemo<LanguageContextValue>(
    () => ({
      locale,
      languageOption,
      intlLocale,
      setLocale,
      t,
      formatINR,
      formatDate,
      formatNumber,
    }),
    [locale, languageOption, intlLocale, setLocale, t, formatINR, formatDate, formatNumber]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useI18n(): LanguageContextValue {
  const ctx = useContext(LanguageContext);
  if (!ctx) {
    throw new Error('useI18n must be used within a LanguageProvider');
  }
  return ctx;
}
