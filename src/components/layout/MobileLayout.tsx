import { CalendarDays, Compass, ShoppingCart, User } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation';

export function MobileLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const isFixedScreen = location.pathname === '/app/plan' || location.pathname === '/app/discover';
  const isGroceryScreen = location.pathname === '/app/grocery';

  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: 0, left: 0 });
  }, [location.pathname]);

  const tabs = [
    { to: '/app/plan', label: t.nav.plan, Icon: CalendarDays },
    { to: '/app/discover', label: t.nav.discover, Icon: Compass },
    { to: '/app/grocery', label: t.nav.grocery, Icon: ShoppingCart },
    { to: '/app/profile', label: t.nav.profile, Icon: User },
  ];

  return (
    <div className="flex h-svh flex-col overflow-hidden">
      <main
        ref={mainRef}
        className={`min-h-0 flex-1 ${
          isGroceryScreen
            ? 'pb-[calc(6.25rem+env(safe-area-inset-bottom))]'
            : 'pb-[calc(4.75rem+env(safe-area-inset-bottom))]'
        } ${isFixedScreen ? 'overflow-hidden' : 'overflow-y-auto'}`}
      >
        <Outlet />
      </main>
      <nav className="fixed inset-x-0 bottom-0 z-40 rounded-t-[28px] bg-surface/85 px-3 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2 shadow-[0_-16px_32px_-20px_rgba(15,23,42,0.35)] backdrop-blur-xl">
        <div className="flex items-stretch justify-between gap-1">
          {tabs.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl py-2 text-xs font-semibold transition-all ${
                  isActive
                    ? 'bg-brand-primary text-white shadow-md shadow-brand-primary/25'
                    : 'text-text-tertiary hover:bg-surface-secondary'
                }`
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
