'use client';

import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { useSignedIn } from '@/lib/session';

export function Profile() {
  const signedIn = useSignedIn();
  return (
    <main id="main" className="page flex-1 py-10">
      <h1 className="text-h1 text-head">Profile</h1>
      <Card className="mt-6 max-w-lg p-5">
        {signedIn ? (
          <>
            <p className="text-h3 text-head">Preview account</p>
            <p className="mt-2">This is not a real account. Name, email and password will appear here once accounts are built.</p>
          </>
        ) : (
          <>
            <p>You are not signed in. You can analyze files without an account.</p>
            <Link href="/login" className="mt-3 inline-block font-medium text-link underline underline-offset-4">Sign in</Link>
          </>
        )}
      </Card>
    </main>
  );
}
