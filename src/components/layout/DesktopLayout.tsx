import { CalendarDays, Compass, ShoppingCart, User, Utensils } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import { useTranslation } from '../../hooks/useTranslation';

export function DesktopLayout() {
  const { t } = useTranslation();
  const location = useLocation();
  const mainRef = useRef<HTMLElement>(null);
  const isFixedScreen = location.pathname === '/app/plan' || location.pathname === '/app/discover';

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
    <div className="flex h-svh overflow-hidden">
      <aside className="flex w-60 shrink-0 flex-col border-r border-border bg-surface">
        <div className="flex items-center gap-2 px-6 py-6">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-primary text-white">
            <Utensils size={18} />
          </div>
          <span className="text-lg font-bold text-text-primary">{t.app.name}</span>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {tabs.map(({ to, label, Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-brand-primary-light text-brand-primary'
                    : 'text-text-secondary hover:bg-surface-secondary'
                }`
              }
            >
              <Icon size={20} />
              {label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <main
        ref={mainRef}
        className={`min-h-0 flex-1 ${isFixedScreen ? 'overflow-hidden' : 'overflow-y-auto'}`}
      >
        <Outlet />
      </main>
    </div>
  );
}
