import type { Metadata } from 'next';
import { AuthScreen } from '@/components/auth/auth-screen';

export const metadata: Metadata = { title: 'Sign in', robots: { index: false } };

export default function Page() {
  return <AuthScreen mode="login" />;
}
