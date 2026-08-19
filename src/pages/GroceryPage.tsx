import { ChevronDown, RotateCcw, Share2 } from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { SectionLabel } from '../components/ui/SectionLabel';
import { Toast } from '../components/ui/Toast';
import {
  aggregateGroceries,
  formatMeasurements,
  type GroceryItem as AggregatedItem,
} from '../engine/groceryAggregator';
import { useMergedRecipes } from '../hooks/useMergedRecipes';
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
  const clearChecks = useGroceryStore((state) => state.clearChecks);
  const { recipes: allRecipes } = useMergedRecipes();

  const [collapsed, setCollapsed] = useState<Partial<Record<GroceryCategory, boolean>>>({});
  const [toastVisible, setToastVisible] = useState(false);

  const groceryList = useMemo(() => {
    if (!plan || !account) return {};
    return aggregateGroceries(plan, allRecipes, account.settings.numberOfPeople, locale);
  }, [plan, account, locale, allRecipes]);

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

  const handleClearChecks = () => {
    if (!planId) return;
    clearChecks(planId);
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
  const checkedCount = boughtItems.length;

  return (
    <div className="relative flex min-h-svh flex-col pb-10">
      {/* Calms the app-wide decorative background (see base.css) behind this page's content —
          the illustration is tuned for the welcome screen's near-empty canvas and reads as too
          busy once dense grocery cards sit on top of it. */}
      <div className="absolute inset-0 -z-10 bg-surface-secondary/75" />

      <header className="sticky top-0 z-10 rounded-b-[28px] bg-surface/85 pb-4 shadow-[0_16px_32px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl">
        <div className="flex items-center justify-between gap-3 px-4 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <div>
            <h1 className="font-cursive text-3xl text-text-primary">{t.grocery.title}</h1>
            <p className="mt-0.5 text-xs font-medium text-text-secondary">
              {t.grocery.weekOf} {formatDate(plan.weekStartDate, locale)}
            </p>
          </div>
          <button
            type="button"
            onClick={handleShare}
            aria-label={t.grocery.share}
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-text-primary shadow-sm ring-1 ring-border/70 transition-shadow hover:shadow-md"
          >
            <Share2 size={18} />
          </button>
        </div>
      </header>

      <div className="mx-auto flex w-full max-w-md flex-col gap-4 px-4 pt-6">
        {totalItems === 0 ? (
          <p className="py-16 text-center text-sm text-text-secondary">{t.common.noResults}</p>
        ) : (
          <>
            <div className="rounded-2xl bg-surface p-4 shadow-sm">
              <div className="flex items-baseline justify-between gap-3">
                <span className="text-sm font-medium text-text-secondary">
                  <span className="font-bold text-text-primary">{checkedCount}</span> / {totalItems}{' '}
                  {t.grocery.items}
                </span>
                {checkedCount > 0 && (
                  <button
                    type="button"
                    onClick={handleClearChecks}
                    className="flex shrink-0 items-center gap-1 text-xs font-semibold text-text-tertiary transition-colors hover:text-text-primary"
                  >
                    <RotateCcw size={12} />
                    {t.grocery.clearChecked}
                  </button>
                )}
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full border border-brand-primary bg-surface-secondary">
                <div
                  className="h-full rounded-full bg-brand-primary transition-all duration-300"
                  style={{ width: `${totalItems === 0 ? 0 : (checkedCount / totalItems) * 100}%` }}
                />
              </div>
            </div>

            <div className="flex flex-col gap-3">
              {CATEGORY_ORDER.map((category) => {
                const items = groceryList[category];
                if (!items || items.length === 0) return null;
                const isCollapsed = collapsed[category];
                const checkedInCategory = items.filter((item) => checkedItems[keyFor(item)]).length;

                return (
                  <div
                    key={category}
                    className="overflow-hidden rounded-2xl border-2 border-transparent bg-surface shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => toggleCategory(category)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3"
                      aria-expanded={!isCollapsed}
                    >
                      <span className="text-sm font-bold text-text-primary">
                        {t.grocery.categories[category]}{' '}
                        <span className="font-normal text-text-tertiary">
                          ({checkedInCategory}/{items.length})
                        </span>
                      </span>
                      <ChevronDown
                        size={18}
                        className={`shrink-0 text-text-tertiary transition-transform ${isCollapsed ? '-rotate-90' : ''}`}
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
                          <div className="flex flex-col gap-0.5 border-t border-border px-2 py-2">
                            {items.map((item) => {
                              const itemKey = keyFor(item);
                              const checked = Boolean(checkedItems[itemKey]);
                              return (
                                <label
                                  key={item.key}
                                  className="flex min-h-11 items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-surface-secondary"
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleItem(itemKey)}
                                    className="h-5 w-5 shrink-0 accent-brand-primary"
                                  />
                                  <span
                                    className={`flex-1 truncate text-sm ${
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
                                    {formatMeasurements(item.measurements, locale)}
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
              })}
            </div>
          </>
        )}

        {boughtItems.length > 0 && (
          <section className="flex flex-col gap-3">
            <SectionLabel>
              {t.grocery.bought} ({boughtItems.length})
            </SectionLabel>
            <div className="flex flex-col divide-y divide-border rounded-2xl bg-surface px-3 shadow-sm">
              {boughtItems.map((item) => (
                <div key={item.key} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                  <span className="truncate text-text-tertiary line-through">{item.name[locale]}</span>
                  <span className="shrink-0 text-xs text-text-tertiary line-through">
                    {formatMeasurements(item.measurements, locale)}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      <Toast message={t.grocery.shareSuccess} visible={toastVisible} />
    </div>
  );
}
