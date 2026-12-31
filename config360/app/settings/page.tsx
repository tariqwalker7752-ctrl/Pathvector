import type { Metadata } from 'next';
import { Settings } from '@/components/account/settings';

export const metadata: Metadata = { title: 'Settings', robots: { index: false } };

export default function Page() {
  return <Settings />;
}
