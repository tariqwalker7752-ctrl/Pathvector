import type { ComponentProps } from 'react';
import { cn } from 'cn';

/** Config lines, evidence and fixes. */
export function CodeBlock({ className, ...props }: ComponentProps<'pre'>) {
  return <pre tabIndex={0} className={cn('overflow-auto rounded-md border bg-inset px-4 py-3 font-mono text-[0.8125rem] leading-[1.7] text-head', className)} {...props} />;
}
