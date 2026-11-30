import { useEffect, useState } from 'react';
import { Check, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface InstallPrompt extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

// Browsers may offer installation before the student opens their profile.
let availablePrompt: InstallPrompt | null = null;
window.addEventListener('beforeinstallprompt', (event) => {
  event.preventDefault();
  availablePrompt = event as InstallPrompt;
  window.dispatchEvent(new Event('installavailability'));
});
window.addEventListener('appinstalled', () => {
  availablePrompt = null;
  window.dispatchEvent(new Event('installavailability'));
});

export function PWAInstallPrompt() {
  const platform =
    /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
      ? 'iPhone or iPad'
      : /Android/.test(navigator.userAgent)
        ? 'Android'
        : 'Desktop';
  const guides = {
    'iPhone or iPad': 'In Safari, tap Share, then Add to Home Screen.',
    Android: 'Open your browser menu and choose Install app or Add to Home screen.',
    Desktop: 'Open your browser menu and choose Install app if available.',
  };
  const installed = () =>
    matchMedia('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  const [isInstalled, setInstalled] = useState(installed);
  const [canInstall, setCanInstall] = useState(Boolean(availablePrompt));
  const [instructions, setInstructions] = useState(false);
  useEffect(() => {
    const sync = () => {
      setCanInstall(Boolean(availablePrompt));
      setInstalled(installed());
    };
    window.addEventListener('installavailability', sync);
    return () => window.removeEventListener('installavailability', sync);
  }, []);
  const install = async () => {
    const prompt = availablePrompt;
    if (!prompt) {
      setInstructions(!instructions);
      return;
    }
    availablePrompt = null;
    setCanInstall(false);
    try {
      await prompt.prompt();
      setInstalled((await prompt.userChoice).outcome === 'accepted');
    } catch {
      setInstructions(true);
    }
  };
  return (
    <section className="rounded-xl border bg-card p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Download className="text-foreground" size={20} />
          <h2 className="text-base font-bold">Yuvnix on your home screen</h2>
        </div>
        {isInstalled ? (
          <span className="inline-flex items-center gap-1 text-sm text-success">
            <Check size={14} />
            Installed
          </span>
        ) : (
          <Button
            size="sm"
            variant="outline"
            onClick={install}
            aria-expanded={!canInstall ? instructions : undefined}
          >
            {canInstall ? 'Install app' : 'Install instructions'}
          </Button>
        )}
      </div>
      {instructions && !isInstalled && (
        <div className="mt-4 text-sm leading-relaxed text-muted-foreground">
          <p>{guides[platform]}</p>
          <details className="mt-2">
            <summary className="cursor-pointer py-2">Other devices</summary>
            {Object.entries(guides)
              .filter(([name]) => name !== platform)
              .map(([name, guide]) => (
                <p key={name} className="mb-2">
                  <strong>{name}</strong> · {guide}
                </p>
              ))}
          </details>
        </div>
      )}
    </section>
  );
}
