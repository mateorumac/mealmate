import { format } from 'date-fns';
import { formatDayShort } from '../../utils/dates';
import { useTranslation } from '../../hooks/useTranslation';

interface DaySelectorProps {
  /** ISO (yyyy-MM-dd) dates for the plan's 7 days, in order. */
  dates: string[];
  selected: string;
  onSelect: (date: string) => void;
}

export function DaySelector({ dates, selected, onSelect }: DaySelectorProps) {
  const { locale } = useTranslation();
  const today = format(new Date(), 'yyyy-MM-dd');

  return (
    // grid-cols-7 (not a scrolling flex row): 7 equal-width columns always fill exactly the
    // header's width, so every day is on-screen at once instead of the last one or two needing
    // a horizontal scroll to reach.
    <div className="grid grid-cols-7 gap-1 px-4 pb-1">
      {dates.map((date) => {
        const dateObj = new Date(date);
        const isToday = date === today;
        const isSelected = date === selected;

        return (
          <button
            key={date}
            type="button"
            onClick={() => onSelect(date)}
            className={`relative flex flex-col items-center gap-1 rounded-2xl py-2.5 transition-all ${
              isSelected
                ? 'bg-brand-primary shadow-md shadow-brand-primary/25'
                : 'hover:bg-surface-secondary'
            }`}
          >
            <span
              className={`text-[10px] font-semibold uppercase tracking-wide ${
                isSelected ? 'text-white/75' : 'text-text-tertiary'
              }`}
            >
              {formatDayShort(dateObj, locale)}
            </span>
            <span
              className={`text-base font-bold leading-none ${
                isSelected ? 'text-white' : 'text-text-primary'
              }`}
            >
              {dateObj.getDate()}
            </span>
            {isToday && (
              <span
                className={`absolute bottom-1.5 h-1 w-1 rounded-full ${
                  isSelected ? 'bg-white' : 'bg-brand-primary'
                }`}
                aria-hidden="true"
              />
            )}
          </button>
        );
      })}
    </div>
  );
}
