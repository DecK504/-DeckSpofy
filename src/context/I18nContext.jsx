import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { TRANSLATIONS } from '../i18n/translations';

const I18nContext = createContext(null);
const LANG_STORAGE_KEY = 'deckspofy_lang';

export function I18nProvider({ children }) {
  const [lang, setLangState] = useState(() => {
    const saved = localStorage.getItem(LANG_STORAGE_KEY);
    return saved === 'en' ? 'en' : 'es';
  });

  useEffect(() => {
    document.documentElement.lang = lang;
    localStorage.setItem(LANG_STORAGE_KEY, lang);
  }, [lang]);

  const setLanguage = useCallback((nextLang) => {
    const normalized = nextLang === 'en' ? 'en' : 'es';
    setLangState(normalized);
  }, []);

  const t = useCallback(
    (path) => {
      const parts = path.split('.');
      let cur = TRANSLATIONS[lang] || TRANSLATIONS.es;
      for (const p of parts) {
        if (cur && typeof cur === 'object' && p in cur) {
          cur = cur[p];
        } else {
          // fallback to spanish
          let fb = TRANSLATIONS.es;
          for (const fp of parts) {
            fb = fb?.[fp];
          }
          return typeof fb === 'string' ? fb : path;
        }
      }
      return typeof cur === 'string' ? cur : path;
    },
    [lang]
  );

  return (
    <I18nContext.Provider value={{ lang, setLanguage, t }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error('useI18n must be used within I18nProvider');
  return ctx;
}
