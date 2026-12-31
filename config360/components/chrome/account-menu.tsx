'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { setSignedIn, useSignedIn } from '@/lib/session';
import { ThemeToggle } from './theme-toggle';

const ITEM = 'flex w-full items-center justify-between rounded-md px-3 py-2 text-left text-copy transition-colors hover:bg-inset hover:text-head';

/** Profile, settings, theme and sign out, behind one control. */
export function AccountMenu() {
  const [open, setOpen] = useState(false);
  const signedIn = useSignedIn();
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => !root.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      root.current?.querySelector('button')?.focus();
    };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', key);
    };
  }, [open]);

  return (
    <div ref={root} className="relative">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex h-9 items-center gap-2 rounded-md border px-3 font-semibold text-head transition-colors hover:border-accent-shape hover:bg-surface"
      >
        Account <span aria-hidden className={`text-muted transition-transform ${open ? 'rotate-180' : ''}`}>▾</span>
      </button>
      {open && (
        <div className="absolute right-0 z-40 mt-2 w-56 rounded-lg border bg-surface p-1">
          {signedIn && <p className="px-3 py-2 text-xs text-muted">Preview account (not a real sign-in)</p>}
          <Link href="/profile" className={ITEM} onClick={() => setOpen(false)}>Profile</Link>
          <Link href="/settings" className={ITEM} onClick={() => setOpen(false)}>Settings</Link>
          <div className="flex items-center justify-between px-3 py-1 text-copy">
            Theme <ThemeToggle />
          </div>
          <div className="my-1 border-t" />
          {signedIn ? (
            <button type="button" className={ITEM} onClick={() => { setSignedIn(false); setOpen(false); }}>Sign out</button>
          ) : (
            <Link href="/login" className={ITEM} onClick={() => setOpen(false)}>Sign in</Link>
          )}
        </div>
      )}
    </div>
  );
}
