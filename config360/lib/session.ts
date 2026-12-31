'use client';

// Stand-in for the account backend, which is a separate track. It remembers only that the
// preview sign-in was used. Nothing typed into the forms is stored or sent.
import { useSyncExternalStore } from 'react';

const KEY = 've-preview-session';
const CHANGED = 've-session';

const read = () => {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
};

function subscribe(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  window.addEventListener('storage', changed);
  return () => {
    window.removeEventListener(CHANGED, changed);
    window.removeEventListener('storage', changed);
  };
}

export const useSignedIn = () => useSyncExternalStore(subscribe, read, () => false);

export function setSignedIn(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: the preview session is not remembered.
  }
  window.dispatchEvent(new Event(CHANGED));
}
