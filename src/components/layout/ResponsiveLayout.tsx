import { useMediaQuery } from '../../hooks/useMediaQuery';
import { DesktopLayout } from './DesktopLayout';
import { MobileLayout } from './MobileLayout';

/** Renders the mobile tab-bar layout below 1024px and the desktop sidebar layout above it. */
export function ResponsiveLayout() {
  const isDesktop = useMediaQuery('(min-width: 1024px)');
  return isDesktop ? <DesktopLayout /> : <MobileLayout />;
}
