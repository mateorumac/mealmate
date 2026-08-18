import { motion, useReducedMotion } from 'framer-motion';
import { Mail } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import homeBgImage from '../assets/bg-images/home-bg-image.png';
import loginScreenLogo from '../assets/login-screen-logo.png';
import { Button } from '../components/ui/Button';
import { InstallAppButton } from '../components/ui/InstallAppButton';
import { Input } from '../components/ui/Input';
import { LanguageSwitcher } from '../components/ui/LanguageSwitcher';
import { useTranslation } from '../hooks/useTranslation';
import { useAccountStore } from '../stores/useAccountStore';
import { EASE_OUT, fadeRiseItem as itemVariants, popIn as logoVariants, staggerContainer as contentVariants } from '../utils/motion';

export function WelcomePage() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const login = useAccountStore((state) => state.login);
  const [email, setEmail] = useState('');
  const shouldAnimate = !useReducedMotion();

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
      className="relative flex min-h-svh flex-col items-center justify-center px-6 py-12"
      style={{
        backgroundImage: `url(${homeBgImage})`,
        backgroundSize: 'cover',
        // Centered rather than top-anchored: the art is sized for common phone aspect ratios,
        // but on anything shorter/taller "cover" still trims some height off one edge — centering
        // splits that trim between the top and bottom corners instead of ever erasing one of them.
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      <motion.div
        className="absolute right-4 top-[calc(1rem+env(safe-area-inset-top))]"
        initial={shouldAnimate ? { opacity: 0, y: -10 } : false}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: EASE_OUT, delay: 0.25 }}
      >
        <LanguageSwitcher tone="forest" />
      </motion.div>

      <motion.div
        className="flex w-full max-w-sm flex-col items-center text-center"
        variants={contentVariants}
        initial={shouldAnimate ? 'hidden' : false}
        animate="show"
      >
        <motion.img
          src={loginScreenLogo}
          alt={t.app.name}
          className="h-auto w-48 select-none sm:w-56"
          draggable={false}
          variants={logoVariants}
        />
        <motion.p className="mt-5 text-lg font-semibold text-text-primary" variants={itemVariants}>
          {t.app.tagline}
        </motion.p>

        <motion.form
          onSubmit={handleSubmit}
          className="mt-10 flex w-full flex-col gap-4"
          variants={itemVariants}
        >
          <Input
            type="email"
            label={t.welcome.enterEmail}
            placeholder={t.welcome.emailPlaceholder}
            icon={<Mail size={18} />}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            required
          />
          <Button type="submit" variant="forest" size="lg" fullWidth>
            {t.welcome.getStarted}
          </Button>
        </motion.form>

        <motion.div variants={itemVariants}>
          <InstallAppButton />
        </motion.div>
      </motion.div>
    </div>
  );
}
