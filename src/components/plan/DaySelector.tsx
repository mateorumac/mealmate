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
    <div
      className="flex gap-2 overflow-x-auto px-4 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      style={{
        maskImage: 'linear-gradient(to right, transparent, black 20px, black calc(100% - 20px), transparent)',
        WebkitMaskImage:
          'linear-gradient(to right, transparent, black 20px, black calc(100% - 20px), transparent)',
      }}
    >
      {dates.map((date) => {
        const dateObj = new Date(date);
        const isToday = date === today;
        const isSelected = date === selected;

        return (
          <button
            key={date}
            type="button"
            onClick={() => onSelect(date)}
            className={`relative flex shrink-0 flex-col items-center gap-1 rounded-2xl px-3.5 py-2.5 transition-all ${
              isSelected
                ? 'bg-brand-primary shadow-md shadow-brand-primary/25'
                : 'hover:bg-surface-secondary'
            }`}
          >
            <span
              className={`text-[11px] font-semibold uppercase tracking-wide ${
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
