import { useLayoutEffect, useState, type ReactNode } from 'react';
import { LanguageContext, type Language } from './language';

const storageKey = 'greencharge-language';

function readLanguage(): Language {
  try {
    return localStorage.getItem(storageKey) === 'pl' ? 'pl' : 'en';
  } catch {
    return 'en';
  }
}

export default function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState(readLanguage);

  useLayoutEffect(() => {
    document.documentElement.lang = language;
    document.title =
      language === 'pl' ? 'GreenCharge | Planer ładowania EV' : 'GreenCharge | Smart EV Charging';
  }, [language]);

  function toggleLanguage() {
    const next = language === 'pl' ? 'en' : 'pl';
    setLanguage(next);
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      // The language still applies to the current page.
    }
  }

  return (
    <LanguageContext.Provider value={{ language, toggleLanguage }}>
      {children}
    </LanguageContext.Provider>
  );
}
