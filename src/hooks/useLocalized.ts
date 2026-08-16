import { useLanguageStore } from '../stores/useLanguageStore';
import type { LocalizedString } from '../types/common';

export function useLocalized() {
  const locale = useLanguageStore((state) => state.locale);
  const loc = (ls: LocalizedString) => ls[locale];
  return loc;
}
