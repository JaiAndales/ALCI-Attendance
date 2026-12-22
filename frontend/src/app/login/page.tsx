'use client';

import { useState, type FormEvent } from 'react';
import { ArrowLeft, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useNotice } from '@/hooks/use-notice';
import { api } from '@/lib/api';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const [visible, setVisible] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { notice, showNotice } = useNotice();
  const router = useRouter();
  async function submitLogin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    const form = new FormData(event.currentTarget);
    try {
      const result=await api<{account?:{role?:string};administrator?:{id?:string}}>('/auth/login', { method: 'POST', body: JSON.stringify({ username: form.get('username'), password: form.get('password') }) });
      // Accept the previous admin-only response shape during a backend restart/update.
      if (!result || (!result.account && !result.administrator)) {
        showNotice('The backend returned an unexpected login response. Restart the backend and try again.');
        return;
      }
      router.replace('/admin');
    } catch (error) {
      showNotice(error instanceof Error ? error.message : 'Sign in failed.');
    } finally { setSubmitting(false); }
  }
  return <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#F5F7FA] px-4 py-10"><div className="pointer-events-none absolute -left-32 -top-40 size-[430px] rounded-full bg-blue-100/50 blur-3xl"/><div className="pointer-events-none absolute -bottom-48 -right-32 size-[480px] rounded-full bg-slate-200/50 blur-3xl"/><div className="relative grid w-full max-w-[920px] overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_24px_80px_rgba(20,43,74,.10)] md:min-h-[590px] md:grid-cols-[.95fr_1.05fr]">
    <section className="relative hidden flex-col justify-between overflow-hidden bg-navy p-10 text-white md:flex"><div className="absolute -right-28 -top-28 size-80 rounded-full border border-white/[.08]"/><div className="absolute -bottom-48 -left-32 size-[430px] rounded-full border border-white/[.08]"/><div className="relative flex items-center gap-3"><div className="grid size-11 place-items-center rounded-xl bg-white text-navy"><span className="text-lg font-extrabold tracking-[-.12em]">AL</span></div><div><div className="text-base font-semibold tracking-tight">ALCI Connect</div><div className="mt-0.5 text-[10px] font-medium tracking-[.12em] text-blue-100/70">SCHOOL MANAGEMENT</div></div></div><div className="relative max-w-sm"><div className="mb-4 grid size-11 place-items-center rounded-xl border border-white/15 bg-white/[.07]"><ShieldCheck className="size-5 text-blue-100"/></div><h1 className="text-[30px] font-semibold leading-[1.2] tracking-[-.04em]">A connected school day starts here.</h1><p className="mt-3 text-sm leading-6 text-blue-100/70">A school workspace for attendance visibility and day-to-day coordination.</p><div className="mt-7 h-px w-12 bg-blue-200/40"/><div className="mt-4 text-xs font-medium text-blue-100/70">Asian Learning Center Inc.</div></div><div className="relative text-[10px] text-blue-100/50">ALCI Connect <span className="px-1">·</span> Phase 1 preview</div></section>
    <section className="flex flex-col justify-center px-6 py-10 sm:px-12 md:px-14"><div className="mb-9 inline-flex w-fit items-center gap-1.5 text-xs font-medium text-slate-400"><LockKeyhole className="size-3.5"/>Administrator access</div><div className="mb-7 md:hidden"><div className="flex items-center gap-3"><div className="grid size-10 place-items-center rounded-xl bg-navy text-white"><span className="text-[16px] font-extrabold tracking-[-.12em]">AL</span></div><div><div className="text-sm font-semibold text-navy">ALCI Connect</div><div className="text-[10px] text-slate-400">Asian Learning Center Inc.</div></div></div></div><div className="mb-7"><div className="text-xs font-semibold uppercase tracking-[.12em] text-royal">Welcome back</div><h2 className="mt-2 text-[27px] font-semibold tracking-[-.04em] text-navy">Sign in to your account</h2><p className="mt-1.5 text-sm text-slate-500">Enter your school account details to continue.</p></div><form onSubmit={submitLogin} className="space-y-4"><label className="block text-xs font-semibold text-slate-700">Email or username<div className="relative mt-1.5"><Mail className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"/><Input className="pl-9" name="username" autoComplete="username" placeholder="Enter your email or username" required/></div></label><label className="block text-xs font-semibold text-slate-700">Password<div className="relative mt-1.5"><LockKeyhole className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"/><Input className="pl-9 pr-11" name="password" type={visible?'text':'password'} autoComplete="current-password" placeholder="Enter your password" required/><button type="button" onClick={()=>setVisible(!visible)} aria-label={visible?'Hide password':'Show password'} className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-md text-slate-400 hover:bg-slate-50 hover:text-slate-600">{visible?<EyeOff className="size-4"/>:<Eye className="size-4"/>}</button></div></label><div className="flex items-center justify-between pt-0.5"><span/><button type="button" onClick={()=>showNotice('Password recovery is not configured yet. Contact the school system administrator.')} className="text-xs font-medium text-royal hover:underline">Forgot password?</button></div><Button type="submit" className="mt-2 w-full" disabled={submitting}>{submitting?'Signing in…':'Sign in'}</Button>{notice&&<p role="status" className="rounded-lg border border-amber-100 bg-amber-50 px-3 py-2.5 text-xs leading-5 text-amber-800">{notice}</p>}</form><div className="mt-7 border-t border-slate-100 pt-5 text-center text-[10px] leading-5 text-slate-400">Administrator access for Asian Learning Center Inc.</div></section>
  </div></main>;
}
