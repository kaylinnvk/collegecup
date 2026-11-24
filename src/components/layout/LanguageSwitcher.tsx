import { Languages } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui';
export function LanguageSwitcher() {
  const { i18n } = useTranslation();
  const isZh = i18n.resolvedLanguage?.startsWith('zh');
  return (
    <Button
      variant="ghost"
      aria-label={isZh ? 'Switch to English' : '切换到中文'}
      onClick={() => void i18n.changeLanguage(isZh ? 'en' : 'zh')}
    >
      <Languages aria-hidden="true" /> {isZh ? 'EN' : '中文'}
    </Button>
  );
}
