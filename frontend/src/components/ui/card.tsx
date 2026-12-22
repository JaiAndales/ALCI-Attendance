import * as React from 'react';
import { cn } from '@/lib/utils';
export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('rounded-xl border border-slate-200/80 bg-white shadow-[0_1px_2px_rgba(20,43,74,.03)]', className)} {...props}/>; }
export function CardHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('flex items-start justify-between gap-3 px-5 pb-4 pt-5 sm:px-6', className)} {...props}/>; }
export function CardTitle({ className, ...props }: React.HTMLAttributes<HTMLHeadingElement>) { return <h2 className={cn('text-[15px] font-semibold tracking-[-.01em] text-ink', className)} {...props}/>; }
export function CardContent({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) { return <div className={cn('px-5 pb-5 sm:px-6 sm:pb-6', className)} {...props}/>; }
