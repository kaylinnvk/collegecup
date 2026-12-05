import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import enCommon from './locales/en/common.json';
import enChampionship from './locales/en/championship.json';
import enEvents from './locales/en/events.json';
import enPublic from './locales/en/public.json';
import enStudent from './locales/en/student.json';
import zhCommon from './locales/zh/common.json';
import zhChampionship from './locales/zh/championship.json';
import zhEvents from './locales/zh/events.json';
import zhPublic from './locales/zh/public.json';
import zhStudent from './locales/zh/student.json';

const initialLanguage = localStorage.getItem('college-cup-language') ?? 'en';

void i18n
  .use(initReactI18next)
  .init({
    resources: {
      en: {
        common: enCommon,
        championship: enChampionship,
        events: enEvents,
        public: enPublic,
        student: enStudent,
      },
      zh: {
        common: zhCommon,
        championship: zhChampionship,
        events: zhEvents,
        public: zhPublic,
        student: zhStudent,
      },
    },
    lng: initialLanguage,
    fallbackLng: 'en',
    defaultNS: 'common',
    interpolation: { escapeValue: false },
  })
  .then(() => {
    document.documentElement.lang = i18n.resolvedLanguage ?? initialLanguage;
  });
i18n.on('languageChanged', (language) => {
  localStorage.setItem('college-cup-language', language);
  document.documentElement.lang = language;
});
export default i18n;
