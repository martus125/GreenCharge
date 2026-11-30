import { createContext, useCallback, useContext } from 'react';
import { polish } from './pl';

export type Language = 'en' | 'pl';

export function translate(
  language: Language,
  text: string,
  values?: Record<string, string | number>,
) {
  const message = language === 'pl' && Object.hasOwn(polish, text) ? polish[text] : text;
  return values
    ? message.replace(/\{(\w+)\}/g, (placeholder, key: string) =>
        String(values[key] ?? placeholder),
      )
    : message;
}

export function localizeError(language: Language, message: string) {
  if (language === 'en') return message;
  const translated = translate(language, message);
  return translated === message
    ? translate(language, 'Request failed. Please try again.')
    : translated;
}

export function hourUnit(language: Language, count: number) {
  if (language === 'en') return count === 1 ? 'hour' : 'hours';
  const plural = new Intl.PluralRules('pl').select(count);
  return plural === 'one' ? 'godzina' : plural === 'few' ? 'godziny' : 'godzin';
}

export function formatNumber(language: Language, value: number, digits?: number) {
  return new Intl.NumberFormat(language === 'pl' ? 'pl-PL' : 'en-GB', {
    minimumFractionDigits: digits ?? 0,
    maximumFractionDigits: digits ?? 2,
    useGrouping: false,
  }).format(value);
}

export const LanguageContext = createContext<{ language: Language; toggleLanguage: () => void }>({
  language: 'en',
  toggleLanguage: () => {},
});

export function useLanguage() {
  const { language, toggleLanguage } = useContext(LanguageContext);
  return {
    language,
    locale: language === 'pl' ? 'pl-PL' : 'en-GB',
    toggleLanguage,
    t: useCallback(
      (text: string, values?: Record<string, string | number>) => translate(language, text, values),
      [language],
    ),
  };
}
