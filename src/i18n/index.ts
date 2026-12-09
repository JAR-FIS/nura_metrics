import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import type { SupportedLocale } from '@shared/format';
import en from './locales/en';
import id from './locales/id';

export const LANGUAGE_STORAGE_KEY = 'nura-metrics-lang';

function readInitialLanguage(): SupportedLocale {
  if (typeof window === 'undefined') return 'id';
  try {
    const stored = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
    if (stored === 'en' || stored === 'id') {
      return stored;
    }
  } catch {
    // Ignore storage read errors
  }
  return 'id';
}

const initialLanguage = readInitialLanguage();

void i18n.use(initReactI18next).init({
  resources: {
    id: { translation: id },
    en: { translation: en },
  },
  lng: initialLanguage,
  fallbackLng: 'id',
  interpolation: {
    escapeValue: false,
  },
});

export function setAppLanguage(lang: SupportedLocale): void {
  void i18n.changeLanguage(lang);
  if (typeof document !== 'undefined') {
    document.documentElement.lang = lang;
  }
  try {
    window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang);
  } catch {
    // Ignore storage write errors
  }
}

export default i18n;
