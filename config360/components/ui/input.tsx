import type { ComponentProps } from 'react';
import { cn } from 'cn';

const field = 'h-10 rounded-md border bg-inset px-3 text-sm text-head placeholder:text-muted disabled:opacity-40 aria-invalid:border-crit';

export function Input({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(field, className)} {...props} />;
}

export function Select({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(field, className)} {...props} />;
}
