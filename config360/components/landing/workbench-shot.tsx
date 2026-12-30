'use client';

import Image from 'next/image';
import { useEffect, useState } from 'react';

/** Swaps the workbench screenshot to match the site's current theme. */
export function WorkbenchShot() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  useEffect(() => {
    const read = () => setTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
    read();
    const obs = new MutationObserver(read);
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => obs.disconnect();
  }, []);
  return (
    <Image
      src={`/shots/workbench-${theme}.png`}
      alt="The workbench with the sample analyzed"
      width={1280}
      height={800}
      className="mx-auto block w-full max-w-[1480px] border-y"
      loading="lazy"
      unoptimized
    />
  );
}
