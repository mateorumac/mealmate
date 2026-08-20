import type { ReactNode } from 'react';
import { Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ResponsiveLayout } from './components/layout/ResponsiveLayout';
import { DiscoverPage } from './pages/DiscoverPage';
import { GroceryPage } from './pages/GroceryPage';
import { MemberOnboardingPage } from './pages/MemberOnboardingPage';
import { OnboardingPage } from './pages/OnboardingPage';
import { PlanPage } from './pages/PlanPage';
import { ProfilePage } from './pages/ProfilePage';
import { RecipeDetailPage } from './pages/RecipeDetailPage';
import { SwipeOnboardingPage } from './pages/SwipeOnboardingPage';
import { WelcomePage } from './pages/WelcomePage';
import { useAccountStore } from './stores/useAccountStore';

/** Guards `/app/*`: sends signed-out visitors to the welcome page and un-onboarded accounts to onboarding. */
function RequireAccount({ children }: { children: ReactNode }) {
  const activeEmail = useAccountStore((state) => state.activeEmail);
  const account = useAccountStore((state) => state.getActiveAccount());

  if (!activeEmail) return <Navigate to="/" replace />;

  const hasOnboardedProfile = account?.profiles.some((profile) => profile.name.trim() !== '');
  if (!hasOnboardedProfile) return <Navigate to="/onboarding" replace />;

  return <>{children}</>;
}

/** Guards `/`: a device that's already logged in (login persists across sessions) skips the
 * welcome screen and lands straight back where `RequireAccount` would otherwise send it. */
function RedirectIfLoggedIn({ children }: { children: ReactNode }) {
  const activeEmail = useAccountStore((state) => state.activeEmail);
  const account = useAccountStore((state) => state.getActiveAccount());

  if (activeEmail) {
    const hasOnboardedProfile = account?.profiles.some((profile) => profile.name.trim() !== '');
    return <Navigate to={hasOnboardedProfile ? '/app/plan' : '/onboarding'} replace />;
  }

  return <>{children}</>;
}

function App() {
  const location = useLocation();
  // When a link opens the recipe modal, it stashes the page it was opened from as
  // `backgroundLocation` (see MealCard/WeeklyPlanDesktop/DiscoverPage). Rendering the main
  // Routes against that background location keeps the real page mounted underneath the modal,
  // so closing it reveals the app instantly instead of a blank screen while the next route mounts.
  const backgroundLocation = (location.state as { backgroundLocation?: typeof location } | null)
    ?.backgroundLocation;

  return (
    <>
      <Routes location={backgroundLocation ?? location}>
        <Route
          path="/"
          element={
            <RedirectIfLoggedIn>
              <WelcomePage />
            </RedirectIfLoggedIn>
          }
        />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/onboarding/member" element={<MemberOnboardingPage />} />
        <Route path="/swipe-intro" element={<SwipeOnboardingPage />} />
        {!backgroundLocation && <Route path="/recipe/:id" element={<RecipeDetailPage />} />}

        <Route
          path="/app"
          element={
            <RequireAccount>
              <ResponsiveLayout />
            </RequireAccount>
          }
        >
          <Route index element={<Navigate to="plan" replace />} />
          <Route path="plan" element={<PlanPage />} />
          <Route path="discover" element={<DiscoverPage />} />
          <Route path="grocery" element={<GroceryPage />} />
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      {backgroundLocation && (
        <Routes>
          <Route path="/recipe/:id" element={<RecipeDetailPage />} />
        </Routes>
      )}
    </>
  );
}

export default App;
