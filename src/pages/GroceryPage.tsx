import { ChevronDown, Share2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Toast } from '../components/ui/Toast';
import { allRecipes } from '../data/allRecipes';
import {
  aggregateGroceries,
  formatMeasurements,
  type GroceryItem as AggregatedItem,
} from '../engine/groceryAggregator';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { useGroceryStore } from '../stores/useGroceryStore';
import { usePlanStore } from '../stores/usePlanStore';
import { formatDate } from '../utils/format';
import { generateGroceryText, type GroceryItem as ShareItem } from '../utils/sharing';
import type { GroceryCategory } from '../types/common';

const CATEGORY_ORDER: GroceryCategory[] = [
  'produce',
  'dairy',
  'meat',
  'seafood',
  'bakery',
  'pantry',
  'spices',
  'oils',
  'frozen',
  'beverages',
];

export function GroceryPage() {
  const { t, locale } = useTranslation();
  const navigate = useNavigate();
  const account = useAccountStore((state) => state.getActiveAccount());
  const plan = usePlanStore((state) => state.getActivePlan());
  const checkedItems = useGroceryStore((state) => state.checkedItems);
  const toggleItem = useGroceryStore((state) => state.toggleItem);

  const [collapsed, setCollapsed] = useState<Partial<Record<GroceryCategory, boolean>>>({});
  const [toastVisible, setToastVisible] = useState(false);

  const groceryList = useMemo(() => {
    if (!plan || !account) return {};
    return aggregateGroceries(plan, allRecipes, account.settings.numberOfPeople, locale);
  }, [plan, account, locale]);

  const planId = plan?.id;
  const keyFor = (item: AggregatedItem) => `${planId}:${item.key}`;

  const boughtItems = useMemo(() => {
    const all: AggregatedItem[] = CATEGORY_ORDER.flatMap((category) => groceryList[category] ?? []);
    return all.filter((item) => checkedItems[`${planId}:${item.key}`]);
  }, [groceryList, checkedItems, planId]);

  const toggleCategory = (category: GroceryCategory) => {
    setCollapsed((prev) => ({ ...prev, [category]: !prev[category] }));
  };

  const handleShare = async () => {
    const shareItems: ShareItem[] = CATEGORY_ORDER.flatMap((category) =>
      (groceryList[category] ?? []).map((item) => ({
        name: item.name,
        measurements: item.measurements,
        category: item.category,
        bought: Boolean(checkedItems[keyFor(item)]),
      })),
    );
    const text = generateGroceryText(shareItems, locale);
    try {
      await navigator.clipboard.writeText(text);
      setToastVisible(true);
      setTimeout(() => setToastVisible(false), 2000);
    } catch {
      // Clipboard access can fail (permissions, insecure context) — silently no-op.
    }
  };

  if (!account || !plan) {
    return (
      <div className="flex min-h-svh flex-col items-center justify-center gap-4 px-6 text-center">
        <span className="text-4xl">🛒</span>
        <p className="text-text-secondary">{t.grocery.noPlan}</p>
        <Button onClick={() => navigate('/swipe-intro')}>{t.grocery.noPlanCta}</Button>
      </div>
    );
  }

  const totalItems = CATEGORY_ORDER.reduce((sum, category) => sum + (groceryList[category]?.length ?? 0), 0);

  return (
    <div className="flex min-h-svh flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between border-b border-border bg-surface px-4 py-3">
        <div>
          <h1 className="text-lg font-bold text-text-primary">{t.grocery.title}</h1>
          <p className="text-xs text-text-secondary">
            {t.grocery.weekOf} {formatDate(plan.weekStartDate, locale)}
          </p>
        </div>
        <button
          type="button"
          onClick={handleShare}
          aria-label={t.grocery.share}
          className="flex h-11 w-11 items-center justify-center rounded-full border border-border text-text-primary transition-colors hover:bg-surface-secondary"
        >
          <Share2 size={18} />
        </button>
      </header>

      <div className="flex flex-col gap-3 px-4 pt-4">
        {totalItems === 0 ? (
          <p className="py-16 text-center text-sm text-text-secondary">{t.common.noResults}</p>
        ) : (
          CATEGORY_ORDER.map((category) => {
            const items = groceryList[category];
            if (!items || items.length === 0) return null;
            const isCollapsed = collapsed[category];

            return (
              <div key={category} className="overflow-hidden rounded-2xl bg-surface shadow-sm">
                <button
                  type="button"
                  onClick={() => toggleCategory(category)}
                  className="flex w-full items-center justify-between px-4 py-3"
                >
                  <span className="text-sm font-bold text-text-primary">
                    {t.grocery.categories[category]}{' '}
                    <span className="font-normal text-text-tertiary">({items.length})</span>
                  </span>
                  <ChevronDown
                    size={18}
                    className={`text-text-tertiary transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
                  />
                </button>

                <AnimatePresence initial={false}>
                  {!isCollapsed && (
                    <motion.div
                      key="items"
                      initial={{ height: 0, opacity: 0, scale: 0.95, y: -4 }}
                      animate={{ height: 'auto', opacity: 1, scale: 1, y: 0 }}
                      exit={{ height: 0, opacity: 0, scale: 0.95, y: -4 }}
                      transition={{ duration: 0.15, ease: [0.32, 0.72, 0, 1] }}
                      className="origin-top overflow-hidden"
                    >
                      <div className="flex flex-col gap-0.5 px-2 pb-2">
                        {items.map((item) => {
                          const itemKey = keyFor(item);
                          const checked = Boolean(checkedItems[itemKey]);
                          return (
                            <label
                              key={item.key}
                              className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 hover:bg-surface-secondary"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleItem(itemKey)}
                                className="h-5 w-5 shrink-0 accent-brand-primary"
                              />
                              <span
                                className={`flex-1 text-sm ${
                                  checked ? 'text-text-tertiary line-through' : 'text-text-primary'
                                }`}
                              >
                                {item.name[locale]}
                              </span>
                              <span
                                className={`shrink-0 text-xs ${
                                  checked ? 'text-text-tertiary line-through' : 'text-text-secondary'
                                }`}
                              >
                                {formatMeasurements(item.measurements)}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })
        )}
      </div>

      {boughtItems.length > 0 && (
        <div className="mt-2 px-4">
          <h2 className="mb-2 text-sm font-bold text-text-secondary">
            {t.grocery.bought} ({boughtItems.length})
          </h2>
          <div className="flex flex-col gap-1 rounded-2xl bg-surface p-3 shadow-sm">
            {boughtItems.map((item) => (
              <div key={item.key} className="flex items-center justify-between text-sm">
                <span className="text-text-tertiary line-through">{item.name[locale]}</span>
                <span className="text-text-tertiary line-through">
                  {formatMeasurements(item.measurements)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      <Toast message={t.grocery.shareSuccess} visible={toastVisible} />
    </div>
  );
}
