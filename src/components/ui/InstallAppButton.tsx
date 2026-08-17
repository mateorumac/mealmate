import { Download, Share } from 'lucide-react';
import { useState } from 'react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useTranslation } from '../../hooks/useTranslation';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';

/**
 * "Add to home screen" affordance for first-time visitors. Renders nothing once the app is
 * already installed. Where the browser supports it, tapping triggers the native install prompt;
 * elsewhere (iOS Safari, most in-app browsers) it opens manual steps instead, since those
 * platforms never expose a programmatic install API.
 */
export function InstallAppButton() {
  const { t } = useTranslation();
  const { isInstalled, canPromptNatively, platform, promptInstall } = usePwaInstall();
  const [showInstructions, setShowInstructions] = useState(false);

  if (isInstalled) return null;

  const handleClick = async () => {
    if (canPromptNatively) {
      await promptInstall();
      return;
    }
    setShowInstructions(true);
  };

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="mx-auto mt-5 inline-flex items-center gap-2 rounded-full border border-brand-forest/20 bg-surface/70 px-4 py-2 text-sm font-medium text-brand-forest backdrop-blur-sm transition-colors hover:bg-surface active:bg-surface"
      >
        <Download size={16} strokeWidth={2.5} />
        {t.welcome.installApp}
      </button>

      <BottomSheet
        isOpen={showInstructions}
        onClose={() => setShowInstructions(false)}
        title={t.welcome.installInstructionsTitle}
      >
        <div className="flex flex-col gap-4">
          <div className="flex items-start gap-3 rounded-xl bg-surface-secondary p-4">
            {platform === 'ios' && (
              <Share size={20} className="mt-0.5 shrink-0 text-brand-forest" />
            )}
            <p className="text-sm leading-relaxed text-text-secondary">
              {platform === 'ios'
                ? t.welcome.installInstructionsIos
                : t.welcome.installInstructionsGeneric}
            </p>
          </div>
          <Button variant="forest" fullWidth onClick={() => setShowInstructions(false)}>
            {t.common.close}
          </Button>
        </div>
      </BottomSheet>
    </>
  );
}
