import { useTranslation } from 'react-i18next';
import type { Names } from './sportsRead';

const CAMPUS_TIME_ZONE = 'Asia/Shanghai';

/** Language-aware labels and campus-time dates shared by the public pages. */
export function usePublicCopy() {
  const { t, i18n } = useTranslation('public');
  const language = i18n.resolvedLanguage ?? 'en';
  const isChinese = language.startsWith('zh');
  const label = (names: Names) => (isChinese ? names.zh : names.en);

  const dateTime = (value: string | null) =>
    value
      ? new Intl.DateTimeFormat(language, {
          dateStyle: 'medium',
          timeStyle: 'short',
          timeZone: CAMPUS_TIME_ZONE,
        }).format(new Date(value))
      : undefined;

  const dateRange = (start: string | null, end: string | null) => {
    const format = new Intl.DateTimeFormat(language, {
      dateStyle: 'medium',
      timeZone: CAMPUS_TIME_ZONE,
    });
    if (start && end) return format.formatRange(new Date(start), new Date(end));
    const only = start ?? end;
    return only ? format.format(new Date(only)) : t('events.datesTbc');
  };

  return { t, label, dateTime, dateRange };
}
