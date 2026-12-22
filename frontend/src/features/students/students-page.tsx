'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { Download, FileSpreadsheet, Plus, Search, UploadCloud, X } from 'lucide-react';
import { api, API_BASE, type SchoolOptions, type Student, type StudentInput, type StudentStatus } from '@/lib/api';
import { PageHeading } from '@/components/page-heading';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { StudentForm } from './student-form';

type ListResponse = { data: Student[]; pagination: { page: number; pageSize: number; total: number } };
type ImportRow = { rowNumber: number; studentCode?: string; input?: StudentInput; errors: string[]; duplicate: boolean };
type PreviewResponse = { totalRecords: number; validRecords: number; duplicateRecords: number; rows: ImportRow[] };
const statusTone: Record<StudentStatus, 'green'|'gray'|'blue'|'amber'|'red'> = { active: 'green', inactive: 'gray', graduated: 'blue', transferred: 'amber', archived: 'red' };
const fullName = (student: Student) => [student.first_name, student.middle_name, student.last_name, student.suffix].filter(Boolean).join(' ');

export function StudentsPage() {
  const router = useRouter();
  const [students, setStudents] = useState<Student[]>([]);
  const [options, setOptions] = useState<SchoolOptions | null>(null);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [gradeLevelId, setGradeLevelId] = useState('');
  const [sectionId, setSectionId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [formBusy, setFormBusy] = useState(false);
  const [formError, setFormError] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<PreviewResponse | null>(null);
  const [importBusy, setImportBusy] = useState(false);
  const [importSummary, setImportSummary] = useState('');

  async function loadStudents() {
    setBusy(true); setError('');
    try {
      const params = new URLSearchParams({ page: String(page), pageSize: '100' });
      if (search.trim()) params.set('search', search.trim());
      if (gradeLevelId) params.set('gradeLevelId', gradeLevelId);
      if (sectionId) params.set('sectionId', sectionId);
      if (status) params.set('status', status);
      const result = await api<ListResponse>(`/students?${params}`);
      setStudents(result.data); setTotal(result.pagination.total);
    } catch (err) { setError(err instanceof Error ? err.message : 'Unable to load students.'); }
    finally { setBusy(false); }
  }
  useEffect(() => { void api<SchoolOptions>('/dashboard/options').then(setOptions).catch(err => setError(err.message)); }, []);
  useEffect(() => { const timer = setTimeout(() => { void loadStudents(); }, 250); return () => clearTimeout(timer); }, [search, gradeLevelId, sectionId, status, page]);

  const filteredSections = useMemo(() => options?.sections.filter(section => !gradeLevelId || section.grade_level_id === gradeLevelId) ?? [], [options, gradeLevelId]);
  async function createStudent(input: StudentInput) {
    setFormBusy(true); setFormError('');
    try {
      const created = await api<Student>('/students', { method: 'POST', body: JSON.stringify(input) });
      setShowCreate(false); router.push(`/students/${created.id}`);
    } catch (err) { setFormError(err instanceof Error ? err.message : 'Could not register student.'); }
    finally { setFormBusy(false); }
  }
  async function downloadTemplate() {
    try {
      const response = await fetch(`${API_BASE}/import/template`, { credentials: 'include' });
      if (!response.ok) throw new Error('Could not download the import template.');
      const url = URL.createObjectURL(await response.blob()); const anchor = document.createElement('a');
      anchor.href = url; anchor.download = 'alci-student-import-template.xlsx'; anchor.click(); URL.revokeObjectURL(url);
    } catch (err) { setError(err instanceof Error ? err.message : 'Could not download template.'); }
  }
  async function previewFile() {
    if (!file) return;
    setImportBusy(true); setImportSummary('');
    try {
      const body = new FormData(); body.set('mode', 'preview'); body.set('file', file);
      setPreview(await api<PreviewResponse>('/import/students', { method: 'POST', body }));
    } catch (err) { setImportSummary(err instanceof Error ? err.message : 'Could not preview this file.'); }
    finally { setImportBusy(false); }
  }
  async function confirmImport() {
    if (!preview) return;
    setImportBusy(true);
    try {
      const result = await api<{totalRecords:number;successfullyImported:number;failedRecords:number;duplicateRecords:number}>('/import/students', {
        method: 'POST', body: JSON.stringify({ mode: 'confirm', rows: preview.rows.map(row => ({ input: row.input ?? {}, studentCode: row.studentCode })) }),
      });
      setImportSummary(`Imported ${result.successfullyImported} of ${result.totalRecords}. ${result.duplicateRecords} duplicate and ${result.failedRecords} invalid records were skipped.`);
      setPreview(null); setFile(null); await loadStudents();
    } catch (err) { setImportSummary(err instanceof Error ? err.message : 'Import could not be saved.'); }
    finally { setImportBusy(false); }
  }

  return <><PageHeading title="Students" description="Manage student records across every grade level." action={<div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setShowImport(true)}><UploadCloud className="size-4"/>Import</Button><Button onClick={() => { setFormError(''); setShowCreate(true); }}><Plus className="size-4"/>Add student</Button></div>}/>
    <Card><CardHeader><div><CardTitle>Student directory</CardTitle><p className="mt-1 text-xs text-slate-400">{total.toLocaleString()} registered students</p></div></CardHeader>
      <CardContent className="pb-4"><div className="grid gap-2 sm:grid-cols-[minmax(200px,1fr)_180px_180px_160px]"><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"/><Input className="pl-9" value={search} onChange={event=>{setSearch(event.target.value);setPage(1);}} placeholder="Search name or Student ID" aria-label="Search students"/></div><select value={gradeLevelId} onChange={event=>{setGradeLevelId(event.target.value);setSectionId('');setPage(1);}} aria-label="Filter by grade level" className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600"><option value="">All grade levels</option>{options?.gradeLevels.map(grade=><option key={grade.id} value={grade.id}>{grade.name}</option>)}</select><select value={sectionId} onChange={event=>{setSectionId(event.target.value);setPage(1);}} aria-label="Filter by section" className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600"><option value="">All sections</option>{filteredSections.map(section=><option key={section.id} value={section.id}>{section.name}</option>)}</select><select value={status} onChange={event=>{setStatus(event.target.value);setPage(1);}} aria-label="Filter by status" className="h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600"><option value="">All statuses</option>{(['active','inactive','graduated','transferred','archived'] as const).map(value=><option key={value} value={value}>{value[0].toUpperCase()+value.slice(1)}</option>)}</select></div></CardContent>
      {error&&<p role="alert" className="mx-5 mb-4 rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left"><thead><tr className="border-y border-slate-100 bg-slate-50/70">{['Student','Student ID','Grade level','Section','School year','Guardian mobile','Status'].map(label=><th key={label} className="px-4 py-3 text-[10px] font-bold uppercase tracking-[.08em] text-slate-400 first:pl-6">{label}</th>)}</tr></thead><tbody className="divide-y divide-slate-100">{students.map(student=><tr key={student.id} className="hover:bg-slate-50/60"><td className="px-4 py-3.5 pl-6"><Link href={`/students/${student.id}`} className="text-xs font-semibold text-slate-800 hover:text-royal">{fullName(student)}</Link></td><td className="px-4 py-3.5 font-mono text-[11px] text-slate-500">{student.student_code}</td><td className="px-4 py-3.5 text-xs text-slate-600">{student.grade_level}</td><td className="px-4 py-3.5 text-xs text-slate-600">{student.section}</td><td className="px-4 py-3.5 text-xs text-slate-600">{student.school_year}</td><td className="px-4 py-3.5"><Badge tone={student.guardian_contact_number?'green':'gray'}>{student.guardian_contact_number?(student.guardian_sms_enabled?'SMS enabled':'Number registered'):'No number'}</Badge></td><td className="px-4 py-3.5"><Badge tone={statusTone[student.status]}>{student.status[0].toUpperCase()+student.status.slice(1)}</Badge></td></tr>)}{!busy&&students.length===0&&<tr><td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-400">No students found. Add a student or adjust the search and filters.</td></tr>}{busy&&<tr><td colSpan={7} className="px-6 py-10 text-center text-xs text-slate-400">Loading students…</td></tr>}</tbody></table></div>
      <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-[11px] text-slate-400"><span>Showing {total?((page-1)*100+1):0}–{Math.min(page*100,total)} of {total}</span><div className="flex gap-2"><Button variant="outline" size="sm" disabled={page===1||busy} onClick={()=>setPage(current=>current-1)}>Previous</Button><Button variant="outline" size="sm" disabled={page*100>=total||busy} onClick={()=>setPage(current=>current+1)}>Next</Button></div></div>
    </Card>
    {showCreate&&options&&<Dialog title="Register student" onClose={()=>setShowCreate(false)}><StudentForm options={options} busy={formBusy} error={formError} onSubmit={createStudent} onCancel={()=>setShowCreate(false)}/></Dialog>}
    {showImport&&<Dialog title="Import students" onClose={()=>{setShowImport(false);setPreview(null);setImportSummary('');setFile(null);}}><div className="space-y-4"><p className="text-xs leading-5 text-slate-500">Download the workbook template, fill in student and guardian details, then preview the file before saving valid rows.</p><Button variant="outline" size="sm" onClick={downloadTemplate}><Download className="size-4"/>Download Excel template</Button><label className="flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 px-4 py-7 text-center hover:border-royal/50"><FileSpreadsheet className="size-6 text-slate-400"/><span className="mt-2 text-xs font-semibold text-slate-600">Choose .xlsx or .csv</span><span className="mt-1 text-[10px] text-slate-400">Up to 8 MB and 1,000 records</span><input className="sr-only" type="file" accept=".xlsx,.csv" onChange={event=>{setFile(event.target.files?.[0]??null);setPreview(null);}}/></label>{file&&<div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs text-slate-600">{file.name}<button type="button" aria-label="Remove file" onClick={()=>{setFile(null);setPreview(null);}}><X className="size-4"/></button></div>}{file&&<Button variant="outline" size="sm" disabled={importBusy} onClick={previewFile}>{importBusy?'Checking…':'Preview records'}</Button>}{importSummary&&<p role="status" className="rounded-lg bg-blue-50 p-3 text-xs text-blue-800">{importSummary}</p>}{preview&&<><div className="grid grid-cols-3 gap-2 text-center">{[['Total',preview.totalRecords],['Valid',preview.validRecords],['Duplicate',preview.duplicateRecords]].map(([label,value])=><div key={label} className="rounded-lg bg-slate-50 p-2"><div className="text-[10px] text-slate-400">{label}</div><div className="text-sm font-semibold text-navy">{value}</div></div>)}</div><div className="max-h-56 overflow-auto rounded-lg border border-slate-100"><table className="w-full text-left text-[10px]"><thead className="sticky top-0 bg-slate-50"><tr><th className="p-2">Row</th><th className="p-2">Student</th><th className="p-2">Result</th></tr></thead><tbody>{preview.rows.map(row=><tr key={row.rowNumber} className="border-t border-slate-100"><td className="p-2">{row.rowNumber}</td><td className="p-2">{row.input?[row.input.firstName,row.input.lastName].join(' '):'Invalid row'}</td><td className="p-2 text-rose-700">{row.errors.join('; ')||'Ready'}</td></tr>)}</tbody></table></div><Button disabled={importBusy||preview.validRecords===0} onClick={confirmImport}>{importBusy?'Saving…':`Confirm import ${preview.validRecords} valid records`}</Button></>}</div></Dialog>}
  </>;
}

function Dialog({ title, children, onClose }: { title: string; children: ReactNode; onClose: () => void }) {
  return <div className="fixed inset-0 z-50 grid place-items-center bg-navy/40 p-4" onMouseDown={event=>{if(event.target===event.currentTarget)onClose();}}><section role="dialog" aria-modal="true" aria-label={title} className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-7"><div className="mb-5 flex items-center justify-between"><h2 className="text-lg font-semibold tracking-tight text-navy">{title}</h2><button aria-label="Close dialog" onClick={onClose} className="grid size-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100"><X className="size-4"/></button></div>{children}</section></div>;
}
