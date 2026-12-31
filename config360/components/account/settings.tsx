'use client';

import { useAiConsent } from '@/components/analysis/ai-brief';
import { ThemeToggle } from '@/components/chrome/theme-toggle';
import { Card } from '@/components/ui/card';
import { setAiConsent } from '@/lib/consent';

export function Settings() {
  const consent = useAiConsent();
  return (
    <main id="main" className="page flex-1 py-10">
      <h1 className="text-h1 text-head">Settings</h1>
      <div className="mt-6 max-w-lg space-y-4">
        <Card className="flex items-center justify-between gap-4 p-5">
          <div>
            <h2 className="text-h3 text-head">Theme</h2>
            <p>Dark or light, remembered in this browser.</p>
          </div>
          <ThemeToggle />
        </Card>
        <Card className="p-5">
          <h2 className="text-h3 text-head">AI brief</h2>
          <p className="mt-1">Your config file never leaves your browser. The optional AI brief sends only the masked findings, if you enable it.</p>
          <label className="mt-3 flex cursor-pointer items-start gap-3 text-head">
            <input type="checkbox" className="mt-1 size-4" checked={consent} onChange={(e) => setAiConsent(e.target.checked)} />
            Send findings and the relevant masked config lines to an AI service (Groq) when I ask for an explanation
          </label>
        </Card>
      </div>
    </main>
  );
}
