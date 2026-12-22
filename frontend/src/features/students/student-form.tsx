import { useState, type FormEvent } from 'react';
import type { SchoolOptions, Student, StudentInput, StudentStatus } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { DateInput } from '@/components/ui/date-input';
import { api, apiAssetUrl } from '@/lib/api';

export function StudentForm({ options, student, busy, error, onSubmit, onCancel }: {
  options: SchoolOptions;
  student?: Student;
  busy?: boolean;
  error?: string;
  onSubmit: (input: StudentInput, status?: StudentStatus) => void;
  onCancel?: () => void;
}) {
  const [dateOfBirth,setDateOfBirth]=useState(student?.date_of_birth??'');
  const [status,setStatus]=useState<StudentStatus>(student?.status??'active');
  const [profilePictureUrl,setProfilePictureUrl]=useState(student?.profile_picture_url??'');
  const [pictureBusy,setPictureBusy]=useState(false);
  const [pictureError,setPictureError]=useState('');
  async function uploadPicture(file:File|undefined){
    if(!file)return;
    setPictureBusy(true);setPictureError('');
    try{const body=new FormData();body.set('file',file);const result=await api<{url:string}>('/students/profile-picture',{method:'POST',body});setProfilePictureUrl(result.url)}
    catch(error){setPictureError(error instanceof Error?error.message:'Profile picture upload failed.')}
    finally{setPictureBusy(false)}
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? '').trim();
    onSubmit({
      firstName: value('firstName'), middleName: value('middleName') || undefined,
      lastName: value('lastName'), suffix: value('suffix') || undefined,
      dateOfBirth: dateOfBirth || undefined,
      sex: value('sex') as StudentInput['sex'], gradeLevelId: value('gradeLevelId'),
      sectionName: value('sectionName'), schoolYearId: value('schoolYearId'),
      guardianName: value('guardianName'), guardianContactNumber: value('guardianContactNumber') || null,
      guardianRelationship: value('guardianRelationship') as StudentInput['guardianRelationship'],
      guardianSmsEnabled: data.get('guardianSmsEnabled') === 'on',
      address: value('address') || undefined, profilePictureUrl: profilePictureUrl || undefined,
    }, student ? status : undefined);
  }
  const activeSchoolYearId = options.schoolYears.find(year => year.is_active)?.id ?? options.schoolYears[0]?.id ?? '';
  return <form onSubmit={submit} className="space-y-5">
    <div className="grid gap-3 sm:grid-cols-2"><Field label="First name" name="firstName" initial={student?.first_name} required/><Field label="Middle name" name="middleName" initial={student?.middle_name ?? ''}/><Field label="Last name" name="lastName" initial={student?.last_name} required/><Field label="Suffix" name="suffix" initial={student?.suffix ?? ''}/><DateInput label="Date of birth" value={dateOfBirth} onChange={setDateOfBirth}/><label className="block text-[11px] font-semibold text-slate-600">Sex<select name="sex" defaultValue={student?.sex ?? 'unspecified'} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink"><option value="unspecified">Prefer not to specify</option><option value="female">Female</option><option value="male">Male</option></select></label>{student&&<label className="block text-[11px] font-semibold text-slate-600">Student status<select value={status} onChange={event=>setStatus(event.target.value as StudentStatus)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink"><option value="active">Active</option><option value="inactive">Inactive</option><option value="graduated">Graduated</option><option value="transferred">Transferred</option><option value="archived">Archived</option></select></label>}</div>
    <div className="border-t border-slate-100 pt-4"><h3 className="mb-3 text-xs font-semibold text-navy">Enrollment</h3><div className="grid gap-3 sm:grid-cols-3"><label className="block text-[11px] font-semibold text-slate-600">Grade level<select name="gradeLevelId" defaultValue={student?.grade_level_id ?? ''} required className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink"><option value="" disabled>Select grade</option>{options.gradeLevels.map(grade=><option key={grade.id} value={grade.id}>{grade.name}</option>)}</select></label><Field label="Section" name="sectionName" initial={student?.section ?? ''} required/><label className="block text-[11px] font-semibold text-slate-600">School year<select name="schoolYearId" defaultValue={student?.school_year_id ?? activeSchoolYearId} required className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink">{options.schoolYears.map(year=><option key={year.id} value={year.id}>{year.name}{year.is_active?' · Current':''}</option>)}</select></label></div></div>
    <div className="border-t border-slate-100 pt-4"><h3 className="mb-3 text-xs font-semibold text-navy">Guardian and contact</h3><div className="grid gap-3 sm:grid-cols-2"><Field label="Guardian name" name="guardianName" initial={student?.guardian_name ?? ''} required/><label className="block text-[11px] font-semibold text-slate-600">Relationship<select name="guardianRelationship" defaultValue={student?.guardian_relationship ?? 'guardian'} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-ink"><option value="mother">Mother</option><option value="father">Father</option><option value="parent">Parent</option><option value="guardian">Guardian</option><option value="other">Other</option></select></label><Field label="Guardian mobile number" name="guardianContactNumber" initial={student?.guardian_contact_number ?? ''} type="tel"/><label className="flex items-center gap-2 self-end rounded-lg border border-slate-200 px-3 py-3 text-xs font-medium text-slate-600"><input type="checkbox" name="guardianSmsEnabled" defaultChecked={student?.guardian_sms_enabled ?? false} className="size-4 accent-[#2457A7]"/>Enable attendance SMS for this guardian</label><Field label="Address" name="address" initial={student?.address ?? ''}/><div className="block text-[11px] font-semibold text-slate-600">Profile picture<input className="mt-1.5 block w-full text-xs font-normal file:mr-3 file:rounded-md file:border-0 file:bg-light-blue file:px-3 file:py-2 file:text-royal" type="file" accept="image/jpeg,image/png,image/webp" disabled={pictureBusy} onChange={event=>void uploadPicture(event.target.files?.[0])}/><div className="mt-2 flex items-center gap-3">{profilePictureUrl&&<img src={apiAssetUrl(profilePictureUrl)??undefined} alt="Student profile preview" className="size-12 rounded-full object-cover"/>}<span className="text-[10px] font-normal text-slate-400">{pictureBusy?'Uploading image…':'JPG, PNG, or WebP · up to 5 MB'}</span>{profilePictureUrl&&<button type="button" onClick={()=>setProfilePictureUrl('')} className="ml-auto text-[10px] font-semibold text-rose-600">Remove</button>}</div>{pictureError&&<span role="alert" className="mt-1 block text-[10px] font-normal text-rose-700">{pictureError}</span>}</div></div><p className="mt-2 text-[10px] text-slate-400">Use a Philippine mobile number such as +639XXXXXXXXX or 09XXXXXXXXX. SMS remains off until explicitly enabled and a provider is configured.</p></div>
    {error && <p role="alert" className="rounded-lg border border-rose-100 bg-rose-50 px-3 py-2 text-xs text-rose-700">{error}</p>}
    <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">{onCancel&&<Button type="button" variant="outline" onClick={onCancel}>Cancel</Button>}<Button disabled={busy||pictureBusy}>{pictureBusy?'Uploading picture…':busy?'Saving…':student?'Save changes':'Register student'}</Button></div>
  </form>;
}
function Field({ label, name, initial, type = 'text', required = false }: { label: string; name: string; initial?: string; type?: string; required?: boolean }) {
  return <label className="block text-[11px] font-semibold text-slate-600">{label}<Input className="mt-1.5 font-normal" name={name} type={type} defaultValue={initial} required={required} maxLength={type === 'url' ? 2048 : 500}/></label>;
}
