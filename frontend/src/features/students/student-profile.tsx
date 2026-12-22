'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { ArrowLeft, Download, Pencil, Printer, QrCode, RefreshCw, UserRound } from 'lucide-react';
import { api, apiAssetUrl, type SchoolOptions, type Student, type StudentInput, type StudentStatus } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { StudentForm } from './student-form';
import { DataTable } from '@/components/data-table';
import { formatDate, formatTime } from '@/lib/date-time';

export function StudentProfilePage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = params.id;
  const [student, setStudent] = useState<Student | null>(null);
  const [options, setOptions] = useState<SchoolOptions | null>(null);
  const [qrData, setQrData] = useState('');
  const [qrBusy, setQrBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try {
      const profile = await api<Student>(`/students/${encodeURIComponent(id)}`);
      setStudent(profile);
      const qr = await api<{token:string;generation:number}>(`/students/${encodeURIComponent(id)}/qr`);
      setQrData(await QRCode.toDataURL(qr.token, { width: 260, margin: 2, color: { dark: '#142B4A', light: '#FFFFFF' } }));
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not load this student.'); }
  }, [id]);
  useEffect(() => { void load(); void api<SchoolOptions>('/dashboard/options').then(setOptions).catch(()=>undefined); }, [load]);

  async function save(input: StudentInput, nextStatus?: StudentStatus) {
    setBusy(true); setError('');
    try { await api(`/students/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify(input) }); if(nextStatus&&student&&nextStatus!==student.status) await api(`/students/${encodeURIComponent(id)}/status`,{method:'PATCH',body:JSON.stringify({status:nextStatus})}); setEditing(false); await load(); }
    catch (err) { setError(err instanceof Error ? err.message : 'Student changes could not be saved.'); }
    finally { setBusy(false); }
  }
  async function regenerateQr() {
    setQrBusy(true); setError('');
    try {
      const qr = await api<{token:string;generation:number}>(`/students/${encodeURIComponent(id)}/qr/regenerate`, { method: 'POST' });
      setQrData(await QRCode.toDataURL(qr.token, { width: 260, margin: 2, color: { dark: '#142B4A', light: '#FFFFFF' } }));
    } catch (err) { setError(err instanceof Error ? err.message : 'QR code could not be regenerated.'); }
    finally { setQrBusy(false); }
  }
  if (!student && !error) return <div className="py-20 text-center text-sm text-slate-400">Loading student profile…</div>;
  if (!student) return <div><Link href="/students" className="inline-flex items-center gap-2 text-sm text-royal"><ArrowLeft className="size-4"/>Back to students</Link><p role="alert" className="mt-4 text-sm text-rose-700">{error}</p></div>;
  const name = [student.first_name, student.middle_name, student.last_name, student.suffix].filter(Boolean).join(' ');
  return <><div className="mb-6"><Link href="/students" className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-slate-500 hover:text-royal"><ArrowLeft className="size-3.5"/>Student directory</Link><div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="text-[26px] font-semibold tracking-[-.04em] text-navy">{name}</h1><p className="mt-1 text-xs text-slate-500">{student.student_code} · {student.grade_level} · {student.section} · {student.school_year}</p></div><div className="flex gap-2"><Button variant="outline" onClick={()=>setEditing(!editing)}><Pencil className="size-4"/>{editing?'Close edit':'Edit profile'}</Button></div></div></div>
    {error&&<p role="alert" className="mb-4 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
    {editing&&options&&<Card className="mb-5"><CardHeader><CardTitle>Edit student profile</CardTitle></CardHeader><CardContent><StudentForm student={student} options={options} busy={busy} error={error} onSubmit={save} onCancel={()=>setEditing(false)}/></CardContent></Card>}
    <div className="grid gap-5 xl:grid-cols-[1.25fr_.75fr]"><div className="space-y-5"><Card><CardHeader><div className="flex items-center gap-3"><span className="grid size-9 place-items-center rounded-lg bg-light-blue text-royal"><UserRound className="size-4.5"/></span><CardTitle>Student information</CardTitle></div></CardHeader><CardContent><div className="grid gap-x-5 gap-y-5 sm:grid-cols-2"><Info label="Student ID" value={student.student_code}/><Info label="Date of birth" value={student.date_of_birth?formatDate(student.date_of_birth):'Not provided'}/><Info label="Sex" value={student.sex==='unspecified'?'Not specified':student.sex}/><Info label="Grade level" value={student.grade_level}/><Info label="Section" value={student.section}/><Info label="School year" value={student.school_year}/><Info label="Home address" value={student.address||'Not provided'} wide/></div></CardContent></Card><Card><CardHeader><CardTitle>Guardian contact</CardTitle></CardHeader><CardContent className="grid gap-5 sm:grid-cols-2"><Info label="Guardian name" value={student.guardian_name||'Not provided'}/><Info label="Relationship" value={student.guardian_relationship||'Not specified'}/><Info label="Mobile number" value={student.guardian_contact_number||'No number registered'}/><Info label="Attendance SMS" value={student.guardian_sms_enabled?'Enabled':'Disabled'}/></CardContent></Card></div>
      <Card className="h-fit"><CardHeader><div><CardTitle>Student QR code</CardTitle><p className="mt-1 text-xs text-slate-400">Opaque secure token · no student details encoded</p></div><QrCode className="size-4 text-royal"/></CardHeader><CardContent><div className="grid min-h-[285px] place-items-center rounded-xl border border-slate-100 bg-slate-50/70">{qrData?<img src={qrData} alt={`QR code for ${student.student_code}`} className="size-[250px]"/>:<div className="text-xs text-slate-400">Generating secure QR…</div>}</div><div className="mt-4 grid grid-cols-2 gap-2"><Button variant="outline" size="sm" disabled={!qrData} onClick={()=>{const link=document.createElement('a');link.href=qrData;link.download=`${student.student_code}-qr.png`;link.click();}}><Download className="size-3.5"/>Download</Button><Button variant="outline" size="sm" disabled={!qrData} onClick={()=>window.print()}><Printer className="size-3.5"/>Print</Button></div><div className="student-qr-printable"><div className="text-sm font-bold tracking-wide">ALCI CONNECT</div><h1>{name}</h1><p>Student ID: {student.student_code}</p>{qrData&&<img src={qrData} alt="Student QR code"/>}</div><Button variant="soft" size="sm" className="mt-2 w-full" disabled={qrBusy} onClick={regenerateQr}><RefreshCw className="size-3.5"/>{qrBusy?'Regenerating…':'Regenerate QR code'}</Button><p className="mt-3 text-[10px] leading-4 text-slate-400">Regeneration invalidates the previously issued QR token.</p></CardContent></Card></div>
    <StudentAttendanceHistory studentId={id}/>
  </>;
}
function StudentAttendanceHistory({studentId}:{studentId:string}) {
  const [rows,setRows]=useState<Array<{attendance_date:string;time_in:string|null;time_out:string|null;status:string}>>([]); const [error,setError]=useState('');
  useEffect(()=>{let active=true;api<typeof rows>(`/attendance/student/${encodeURIComponent(studentId)}`).then(value=>{if(active){setRows(value);setError('');}}).catch(err=>{if(active)setError(err.message);});return()=>{active=false;};},[studentId]);
  const time=formatTime;
  return <Card className="mt-5"><CardHeader><div><CardTitle>Attendance history</CardTitle><p className="mt-1 text-xs text-slate-400">Saved school-day records · Asia/Manila</p></div></CardHeader>{error?<p role="alert" className="mx-5 mb-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{error}</p>:<DataTable columns={['Date','Time in','Time out','Status']} rows={rows.map(row=>[formatDate(row.attendance_date),time(row.time_in),time(row.time_out),row.status])}/ >}{!error&&rows.length===0&&<p className="px-5 pb-5 text-center text-xs text-slate-400">No attendance records found.</p>}</Card>;
}
function Info({label,value,wide=false}:{label:string;value:string;wide?:boolean}) { return <div className={wide?'sm:col-span-2':''}><div className="text-[10px] font-semibold uppercase tracking-[.07em] text-slate-400">{label}</div><div className="mt-1 text-sm text-slate-700">{value}</div></div>; }
