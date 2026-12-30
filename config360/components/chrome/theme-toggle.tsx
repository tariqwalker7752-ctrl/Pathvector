'use client';

import { useSyncExternalStore } from 'react';
import { Button } from '@/components/ui/button';

const isLight = () => document.documentElement.dataset.theme === 'light';

function subscribe(changed: () => void) {
  const observer = new MutationObserver(changed);
  observer.observe(document.documentElement, { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

export function ThemeToggle() {
  const light = useSyncExternalStore(subscribe, isLight, () => false);

  function toggle() {
    const next = light ? 'dark' : 'light';
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch {
      // Private browsing: the choice lasts for this page only.
    }
  }

  return (
    <Button variant="ghost" size="icon" onClick={toggle} aria-label={light ? 'Switch to dark theme' : 'Switch to light theme'} className="group relative overflow-hidden hover:border-cyan hover:bg-cyan/10 hover:text-cyan">
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden className="transition-transform duration-500 group-hover:rotate-180">
        {light ? (
          <path d="M13.5 9.5A5.8 5.8 0 0 1 6.500 2.5a5.8 5.8 0 1 0 7 7Z" strokeLinejoin="round" />
        ) : (
          <>
            <circle cx="8" cy="8" r="3" />
            <path d="M8 1v1.5M8 13.500V15M1 8h1.500M13.500 8H15M3 3l1 1M12 12l1 1M13 3l-1 1M4 12l-1 1" />
          </>
        )}
      </svg>
    </Button>
  );
}
