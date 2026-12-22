'use client';

import { useEffect, useState } from 'react';
import { Activity, ArrowRight, ArrowUpRight, Clock3, UsersRound } from 'lucide-react';
import Link from 'next/link';
import { api, type Student } from '@/lib/api';
import { formatDate } from '@/lib/date-time';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { PageHeading } from '@/components/page-heading';

type DashboardData = {
  students: { total: number; active: number; inactive: number; graduated: number; transferred: number; archived: number };
  attendanceRecords: number;
  liveAttendance: { attendanceDate: string; activeStudents: number; timedIn: number; timedOut: number; incomplete: number; notScanned: number };
  recentRegistrations: Student[];
  attendanceByDay: Array<{ day: string; total: number; present: number; absent: number; incomplete: number }>;
  todayAttendance: { present: number; absent: number; inside: number; incomplete: number };
};
const number = (value: number) => new Intl.NumberFormat().format(value);
const studentName = (student: Student) => [student.first_name, student.middle_name, student.last_name, student.suffix].filter(Boolean).join(' ');

export function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let active=true;
    const refresh=()=>{void api<DashboardData>('/dashboard/stats').then(value=>{if(active){setData(value);setError('');}}).catch(err=>{if(active)setError(err.message);});};
    refresh(); const timer=window.setInterval(refresh,15000);
    return()=>{active=false;window.clearInterval(timer);};
  }, []);
  const metrics = data ? [
    { label: 'Active students', value: data.liveAttendance.activeStudents, icon: UsersRound, hint: 'Active school year', tone: 'blue' },
    { label: 'Timed in today', value: data.liveAttendance.timedIn, icon: ArrowUpRight, hint: 'Asia/Manila school day', tone: 'green' },
    { label: 'Timed out today', value: data.liveAttendance.timedOut, icon: Clock3, hint: 'Completed time-out scans', tone: 'navy' },
    { label: 'Incomplete attendance', value: data.liveAttendance.incomplete, icon: Clock3, hint: 'Time-in without time-out', tone: 'amber' },
    { label: 'Not yet scanned', value: data.liveAttendance.notScanned, icon: UsersRound, hint: 'No attendance record today', tone: 'rose' },
    { label: 'Attendance records', value: data.attendanceRecords, icon: Activity, hint: 'Saved records in database', tone: 'purple' },
  ] : [];
  const maxTotal = Math.max(1, ...(data?.attendanceByDay.map(day=>day.total) ?? [0]));
  return <><PageHeading title="Dashboard" description="Database-backed student and attendance overview for Asian Learning Center Inc."/>
    {error&&<div role="alert" className="mb-4 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</div>}
    <section className="mb-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">{metrics.map(metric=>{const Icon=metric.icon;return <Card key={metric.label} className="p-4"><div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-500">{metric.label}</span><span className={`grid size-8 place-items-center rounded-lg ${metric.tone==='green'?'bg-emerald-50 text-emerald-700':metric.tone==='amber'?'bg-amber-50 text-amber-700':metric.tone==='rose'?'bg-rose-50 text-rose-700':metric.tone==='purple'?'bg-violet-50 text-violet-700':metric.tone==='navy'?'bg-slate-100 text-navy':'bg-blue-50 text-royal'}`}><Icon className="size-4" strokeWidth={1.8}/></span></div><div className="mt-4 text-[26px] font-semibold leading-none tracking-[-.04em] text-navy">{number(metric.value)}</div><div className="mt-2.5 text-[10px] text-slate-400">{metric.hint}</div></Card>;})}</section>
    <div className="grid gap-5 xl:grid-cols-[1.4fr_1fr]"><Card><CardHeader><div><CardTitle>Attendance overview</CardTitle><p className="mt-1 text-xs text-slate-400">Saved attendance records · last 7 days</p></div><Badge tone="blue">Live data</Badge></CardHeader><CardContent>{data?<><div className="mb-5 flex items-center gap-4 text-[10px] text-slate-500"><span className="flex items-center gap-1.5"><i className="size-2 rounded-sm bg-royal"/>Records</span><span className="ml-auto text-[10px] text-slate-400">Days without records show zero</span></div><div className="grid h-[190px] grid-cols-7 items-end gap-3 border-b border-slate-100 sm:gap-5">{data.attendanceByDay.map(day=><div key={day.day} className="flex h-full flex-col items-center justify-end gap-2"><div className="flex h-[150px] w-full max-w-10 flex-col justify-end overflow-hidden rounded-t-md bg-slate-100"><div className="w-full rounded-t-sm bg-royal transition-[height]" style={{height:`${day.total?Math.max(4,day.total/maxTotal*100):0}%`}} title={`${day.total} records`}/></div><span className="pb-2 text-[10px] text-slate-400">{formatDate(day.day)}</span></div>)}</div><div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-3"><div><div className="text-xs font-semibold text-slate-700">Records today</div><div className="mt-0.5 text-[10px] text-slate-400">From attendance_records in Neon</div></div><div className="text-lg font-semibold tracking-tight text-navy">{number(data.attendanceByDay.at(-1)?.total??0)}</div></div></>:<LoadingOrEmpty error={error}/>}</CardContent></Card>
      <Card><CardHeader><div><CardTitle>Student status</CardTitle><p className="mt-1 text-xs text-slate-400">Current database totals</p></div><UsersRound className="size-4 text-royal"/></CardHeader><CardContent>{data?<><div className="space-y-3">{[
        ['Active',data.students.active,'bg-royal'],['Inactive',data.students.inactive,'bg-slate-300'],['Graduated',data.students.graduated,'bg-emerald-500'],['Transferred',data.students.transferred,'bg-amber-400'],['Archived',data.students.archived,'bg-rose-400'],
      ].map(([label,count,color])=><div key={label as string}><div className="mb-1.5 flex items-center justify-between text-[11px]"><span className="flex items-center gap-2 text-slate-500"><i className={`size-2 rounded-sm ${color}`}/>{label}</span><span className="font-semibold text-slate-700">{number(count as number)}</span></div><div className="h-1.5 rounded-full bg-slate-100"><div className={`h-full rounded-full ${color}`} style={{width:`${data.students.total?Math.min(100,(count as number)/data.students.total*100):0}%`}}/></div></div>)}</div><div className="mt-5 border-t border-slate-100 pt-4"><div className="flex items-center justify-between"><span className="text-xs font-medium text-slate-600">Attendance records total</span><Badge tone="blue">{number(data.attendanceRecords)}</Badge></div></div></>:<LoadingOrEmpty error={error}/>}</CardContent></Card></div>
    <Card className="mt-5"><CardHeader className="items-center"><div><CardTitle>Recent student registrations</CardTitle><p className="mt-1 text-xs text-slate-400">Newest student profiles saved to the database</p></div><Link href="/students" className="inline-flex items-center gap-1 text-xs font-semibold text-royal hover:text-navy">View students<ArrowRight className="size-3.5"/></Link></CardHeader><div className="overflow-x-auto"><table className="w-full min-w-[620px] border-collapse text-left"><thead><tr className="border-y border-slate-100 bg-slate-50/70">{['Student','Grade & section','School year','Registered','Status'].map(label=><th key={label} className="px-5 py-3 text-[10px] font-bold uppercase tracking-[.08em] text-slate-400">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{data?.recentRegistrations.map(student=><tr key={student.id} className="hover:bg-slate-50/60"><td className="px-5 py-3"><Link href={`/students/${student.id}`} className="text-xs font-semibold text-slate-700 hover:text-royal">{studentName(student)}</Link><div className="mt-0.5 font-mono text-[10px] text-slate-400">{student.student_code}</div></td><td className="px-5 py-3 text-xs text-slate-500">{student.grade_level} · {student.section}</td><td className="px-5 py-3 text-xs text-slate-500">{student.school_year}</td><td className="px-5 py-3 text-xs text-slate-600">{formatDate(student.created_at)}</td><td className="px-5 py-3"><Badge tone={student.status==='active'?'green':'gray'}>{student.status}</Badge></td></tr>)}{data&&data.recentRegistrations.length===0&&<tr><td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-400">No student profiles have been registered yet.</td></tr>}{!data&&!error&&<tr><td colSpan={5} className="px-5 py-10 text-center text-xs text-slate-400">Loading database records…</td></tr>}</tbody></table></div></Card>
  </>;
}
function LoadingOrEmpty({error}:{error:string}) { return <div className="grid h-44 place-items-center text-xs text-slate-400">{error?'Database data is not available.':'Loading database records…'}</div>; }
