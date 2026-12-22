'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { LockKeyhole } from 'lucide-react';
import { AttendanceScanner } from '@/features/attendance/attendance-scanner';
import { formatDate, formatTime } from '@/lib/date-time';

export function PublicScannerHome(){
 const [now,setNow]=useState(new Date());
 useEffect(()=>{const timer=window.setInterval(()=>setNow(new Date()),1000);return()=>window.clearInterval(timer)},[]);
 return <main className="min-h-screen bg-page"><header className="border-b border-slate-200 bg-white"><div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-7 lg:px-9"><div className="flex items-center gap-3"><div className="grid size-11 place-items-center rounded-xl bg-navy text-white"><span className="text-lg font-extrabold tracking-[-.12em]">AL</span></div><div><div className="text-sm font-semibold text-navy">ALCI Connect</div><div className="mt-0.5 text-[10px] font-medium tracking-wide text-slate-500">Asian Learning Center Inc.</div></div></div><div className="flex items-center gap-3"><div className="hidden text-right text-xs text-slate-500 sm:block"><div>{formatDate(now)}</div><div className="mt-0.5 font-semibold text-navy">{formatTime(now)}</div></div><Link href="/login" className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 hover:bg-slate-50"><LockKeyhole className="size-3.5"/>Admin Login</Link></div></div></header><section className="mx-auto max-w-[1440px] px-4 py-7 sm:px-7 sm:py-9 lg:px-9"><div className="mb-6"><p className="text-xs font-semibold uppercase tracking-[.12em] text-royal">Welcome to Asian Learning Center Inc.</p><h1 className="mt-2 text-2xl font-semibold tracking-tight text-navy sm:text-3xl">Student Attendance Scanner</h1><p className="mt-2 text-sm text-slate-500">Please scan your student QR code to record attendance.</p></div><AttendanceScanner/></section></main>
}
