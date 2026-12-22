'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { navigation, logoutItem } from '@/lib/navigation';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { PublicScannerHome } from '@/features/attendance/public-scanner-home';

function Brand() {
  return <Link href="/admin" className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-white text-navy shadow-sm"><span className="text-[17px] font-extrabold tracking-[-.1em]">AL</span></div><div><div className="text-[15px] font-semibold tracking-[-.02em] text-white">ALCI Connect</div><div className="mt-0.5 text-[10px] font-medium tracking-[.07em] text-blue-100/75">SCHOOL MANAGEMENT</div></div></Link>;
}

function NavItems({ onSelect }: { onSelect?: () => void }) {
  const pathname = usePathname();
  return <><div className="mb-2 px-3 text-[10px] font-bold uppercase tracking-[.13em] text-blue-100/50">Workspace</div><nav className="space-y-1" aria-label="Main navigation">{navigation.map(item => { const Icon = item.icon; const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(item.href)); return <Link key={item.href} href={item.href} onClick={onSelect} className={cn('flex items-center gap-3 rounded-lg px-3 py-2.5 text-[13px] font-medium transition-colors', active ? 'bg-white text-navy shadow-sm' : 'text-blue-50/75 hover:bg-white/10 hover:text-white')}><Icon className="size-[17px] shrink-0" strokeWidth={active ? 2.2 : 1.8}/><span>{item.label}</span>{active && <span className="ml-auto size-1.5 rounded-full bg-royal"/>}</Link>; })}</nav></>;
}

export function AppShell({ children }: { children: ReactNode }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [administrator, setAdministrator] = useState<{ username: string; displayName: string; role: 'admin' } | null>(null);
  const [authError, setAuthError] = useState('');
  const pathname = usePathname();
  const router = useRouter();
  const activeTitle = navigation.find(item => item.href === pathname)?.label ?? 'ALCI Connect';
  const LogoutIcon = logoutItem.icon;
  useEffect(() => {
    if (pathname === '/') return;
    let active = true;
    api<{ account?: { username?: string; displayName?: string; role?: string }; administrator?: { username?: string; displayName?: string; role?: string } }>('/auth/me')
      .then(result => {
        const account=result?.account??result?.administrator;
        if (!account) throw new Error('The backend returned an unexpected session response. Restart the backend and try again.');
        if (account.role && account.role!=='admin') { router.replace('/'); return; }
        if (active) setAdministrator({ username: account.username??'', displayName: account.displayName??account.username??'Administrator', role:'admin' });
      })
      .catch(error => {
        if (!active) return;
        if (error.status === 401) router.replace('/login');
        else setAuthError(error.message);
      });
    return () => { active = false; };
  }, [router, pathname]);
  async function logout() {
    try { await api('/auth/logout', { method: 'POST' }); } finally { router.replace('/'); }
  }
  if (pathname === '/') return <PublicScannerHome/>;
  if (authError) return <main className="grid min-h-screen place-items-center bg-page px-5"><div className="max-w-md rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm"><h1 className="text-lg font-semibold text-navy">Can’t connect to ALCI Connect</h1><p className="mt-2 text-sm text-slate-500">{authError}</p><Link className="mt-4 inline-flex text-sm font-semibold text-royal" href="/login">Go to administrator login</Link></div></main>;
  if (!administrator) return <main className="grid min-h-screen place-items-center bg-page"><div className="size-8 animate-spin rounded-full border-2 border-slate-200 border-t-royal" aria-label="Checking administrator session"/></main>;
  return <div className="min-h-screen bg-page">
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[252px] flex-col bg-navy px-4 pb-4 pt-5 lg:flex"><div className="mb-9 px-2"><Brand/></div><NavItems/><div className="mt-auto"><div className="mb-4 rounded-xl border border-white/10 bg-white/[.06] p-3.5"><p className="text-xs font-semibold text-white">Asian Learning Center Inc.</p><p className="mt-1 text-[11px] text-blue-100/55">School workspace</p></div><button onClick={logout} className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-[13px] font-medium text-blue-50/70 hover:bg-white/10 hover:text-white"><LogoutIcon className="size-[17px]"/>{logoutItem.label}</button></div></aside>
    {mobileOpen && <div className="fixed inset-0 z-50 bg-navy lg:hidden"><div className="flex items-center justify-between px-5 pb-5 pt-5"><Brand/><Button variant="ghost" size="icon" aria-label="Close menu" className="text-white hover:bg-white/10 hover:text-white" onClick={() => setMobileOpen(false)}><X className="size-5"/></Button></div><div className="px-4"><NavItems onSelect={() => setMobileOpen(false)}/><button onClick={logout} className="mt-8 flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/75"><LogoutIcon className="size-[17px]"/>Logout</button></div></div>}
    <div className="lg:pl-[252px]"><header className="sticky top-0 z-20 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-7 lg:px-9"><div className="flex items-center gap-3"><Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open menu" onClick={() => setMobileOpen(true)}><Menu className="size-5"/></Button><div className="text-sm font-semibold text-navy">{activeTitle}</div><span className="hidden h-4 w-px bg-slate-200 sm:block"/><span className="hidden text-xs text-slate-400 sm:block">Asian Learning Center Inc.</span></div><div className="flex items-center gap-2"><div className="grid size-8 place-items-center rounded-full bg-light-blue text-[11px] font-bold text-royal">{administrator.displayName.split(/\s+/).map(part=>part[0]).slice(0,2).join('').toUpperCase()}</div><div className="hidden sm:block"><div className="text-xs font-semibold text-slate-700">{administrator.displayName}</div><div className="text-[10px] text-slate-400">Administrator</div></div></div></header><main className="mx-auto max-w-[1440px] px-4 py-6 sm:px-7 sm:py-8 lg:px-9"><div className="mt-1">{children}</div><footer className="mt-10 border-t border-slate-200/70 pt-4 text-[11px] text-slate-400">ALCI Connect <span className="px-1.5">·</span> Administrator workspace</footer></main></div>
  </div>;
}
