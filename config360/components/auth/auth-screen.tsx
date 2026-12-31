'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { setSignedIn } from '@/lib/session';

const FACTS = ['Your config file is read in your browser.', 'Findings quote the lines behind them.', 'The AI brief stays off until you turn it on.'];

/** Login and sign-up screens. A preview: the account backend is not built, so nothing typed is kept. */
export function AuthScreen({ mode }: { mode: 'login' | 'signup' }) {
  const router = useRouter();
  const signup = mode === 'signup';

  return (
    <main id="main" className="grid flex-1 grid-cols-1 lg:grid-cols-2">
      <aside className="rule-grid hidden flex-col justify-center border-r bg-inset px-12 lg:flex">
        <p className="overline-label">VE · Virtual Edition</p>
        <p className="mt-4 max-w-[14ch] text-display text-head">Keep track of what you fixed.</p>
        <ul className="mt-8 space-y-3">
          {FACTS.map((fact) => (
            <li key={fact} className="flex gap-3">
              <span aria-hidden className="mt-2 h-0.5 w-4 shrink-0 bg-accent-shape" />
              {fact}
            </li>
          ))}
        </ul>
      </aside>
      <div className="flex items-center justify-center px-6 py-16">
        <form
          className="w-full max-w-sm space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            e.currentTarget.reset();
            setSignedIn(true);
            router.push('/analyze');
          }}
        >
          <h1 className="text-h1 text-head">{signup ? 'Create your account' : 'Sign in'}</h1>
          <p className="rounded-md border border-med bg-surface p-3 text-xs text-med-text">Preview only. Accounts are not live yet, so use made-up details. Nothing you type is sent or saved.</p>
          {signup && (
            <label className="block text-xs text-muted">
              Name
              <Input className="mt-1 w-full" autoComplete="off" required />
            </label>
          )}
          <label className="block text-xs text-muted">
            Email
            <Input className="mt-1 w-full" type="email" autoComplete="off" required />
          </label>
          <label className="block text-xs text-muted">
            Password
            <Input className="mt-1 w-full" type="password" autoComplete="off" minLength={8} required />
          </label>
          <Button type="submit" size="lg" className="w-full">{signup ? 'Create preview account' : 'Sign in to preview'}</Button>
          <p className="text-center text-xs">
            {signup ? 'Already have an account?' : 'No account yet?'}{' '}
            <Link href={signup ? '/login' : '/signup'} className="font-medium text-link underline underline-offset-4">{signup ? 'Sign in' : 'Create one'}</Link>
          </p>
          <p className="text-center text-xs">
            <Link href="/analyze" className="text-muted underline underline-offset-4">Continue without an account</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
