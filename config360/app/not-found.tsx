import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = { title: 'Page not found' };

export default function NotFound() {
  return (
    <main id="main" className="page flex flex-1 flex-col justify-center py-24">
      <p className="overline-label">404</p>
      <h1 className="mt-3 text-display text-head">No route to this page.</h1>
      <p className="mt-4 text-lede">The address does not match anything in VE.</p>
      <div className="mt-8 flex flex-wrap gap-3">
        <Link href="/analyze" className="inline-flex h-11 items-center rounded-md bg-cyan px-5 font-semibold text-on-cyan">Analyze a file</Link>
        <Link href="/" className="inline-flex h-11 items-center rounded-md border px-5 font-semibold text-head hover:border-accent-shape">VE home</Link>
      </div>
    </main>
  );
}
