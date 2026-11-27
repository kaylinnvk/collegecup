import { useTranslation } from 'react-i18next';

export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage?.startsWith('zh');
  return (
    <div className="language-switcher" role="group" aria-label="Language">
      <button
        type="button"
        className={isZh ? 'language-switcher__option is-active' : 'language-switcher__option'}
        aria-pressed={isZh}
        onClick={() => void i18n.changeLanguage('zh')}
      >
        中
      </button>
      <span className="language-switcher__separator" aria-hidden="true">
        /
      </span>
      <button
        type="button"
        className={!isZh ? 'language-switcher__option is-active' : 'language-switcher__option'}
        aria-pressed={!isZh}
        onClick={() => void i18n.changeLanguage('en')}
      >
        EN
      </button>
    </div>
  );
}
