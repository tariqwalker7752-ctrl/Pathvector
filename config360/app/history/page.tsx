import type { Metadata } from 'next';
import { History } from '@/components/account/history';

export const metadata: Metadata = { title: 'History', robots: { index: false } };

export default function Page() {
  return <History />;
}
