import * as React from 'react';
import { cn } from '@/lib/utils';
export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return <input ref={ref} className={cn('h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-ink placeholder:text-muted shadow-sm shadow-slate-950/[.02] transition focus:border-royal focus:outline-none focus:ring-3 focus:ring-royal/10 disabled:bg-slate-50', className)} {...props}/>;
});
