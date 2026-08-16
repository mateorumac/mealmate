import { Utensils } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import homeBgImage from '../assets/bg-images/home-bg-image.png';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';

export function WelcomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const login = useAccountStore((state) => state.login);
  const [email, setEmail] = useState('');

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const trimmed = email.trim();
    if (!trimmed) return;

    login(trimmed);

    const account = useAccountStore.getState().getActiveAccount();
    const hasOnboardedProfile = account?.profiles.some((profile) => profile.name.trim() !== '');
    navigate(hasOnboardedProfile ? '/app/plan' : '/onboarding');
  };

  return (
    <div
      className="relative flex min-h-svh flex-col items-center justify-center px-6"
      style={{
        backgroundImage: `url(${homeBgImage})`,
        backgroundSize: 'cover',
        backgroundPosition: 'top center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      <div className="absolute right-4 top-4">
        <LanguageSwitcher />
      </div>

      <div className="flex w-full max-w-sm flex-col items-center text-center">
        <div className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-brand-primary text-white shadow-sm">
          <Utensils size={30} />
        </div>

        <h1 className="text-4xl font-bold text-text-primary">{t.app.name}</h1>
        <p className="mt-2 text-base text-text-secondary">{t.app.tagline}</p>

        <form onSubmit={handleSubmit} className="mt-8 flex w-full flex-col gap-4">
          <Input
            type="email"
            label={t.welcome.enterEmail}
            placeholder={t.welcome.emailPlaceholder}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
          <Button type="submit" size="lg" fullWidth>
            {t.welcome.getStarted}
          </Button>
        </form>
      </div>
    </div>
  );
}
