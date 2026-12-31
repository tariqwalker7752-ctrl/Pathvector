import type { Metadata } from 'next';
import { Profile } from '@/components/account/profile';

export const metadata: Metadata = { title: 'Profile', robots: { index: false } };

export default function Page() {
  return <Profile />;
}
