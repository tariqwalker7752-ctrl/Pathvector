// Whether the user turned on the optional AI brief. Off until they say otherwise.
const KEY = 've-ai-consent';
const CHANGED = 've-ai-consent-changed';

export function readConsent() {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function subscribeConsent(changed: () => void) {
  window.addEventListener(CHANGED, changed);
  return () => window.removeEventListener(CHANGED, changed);
}

export function setAiConsent(on: boolean) {
  try {
    if (on) localStorage.setItem(KEY, '1');
    else localStorage.removeItem(KEY);
  } catch {
    // Private browsing: the choice cannot be remembered, so the notice shows again.
  }
  window.dispatchEvent(new Event(CHANGED));
}
