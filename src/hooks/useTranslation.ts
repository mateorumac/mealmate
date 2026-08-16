import { useLanguageStore } from '../stores/useLanguageStore';
import { translations } from '../i18n/translations';

export function useTranslation() {
  const locale = useLanguageStore((state) => state.locale);
  return { t: translations[locale], locale };
}
