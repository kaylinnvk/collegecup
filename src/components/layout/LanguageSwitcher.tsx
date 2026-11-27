import { useTranslation } from 'react-i18next';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage?.startsWith('zh');
  return (
    <button
      type="button"
      className="language-switcher"
      aria-label={isZh ? 'Switch to English' : '切换到中文'}
      onClick={() => void i18n.changeLanguage(isZh ? 'en' : 'zh')}
    >
      <span className={isZh ? 'language-switcher__option is-active' : 'language-switcher__option'}>
        中
      </span>
      <span className="language-switcher__separator" aria-hidden="true">
        /
      </span>
      <span className={!isZh ? 'language-switcher__option is-active' : 'language-switcher__option'}>
        EN
      </span>
    </button>
  );
}
