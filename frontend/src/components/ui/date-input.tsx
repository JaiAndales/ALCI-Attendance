'use client';
import { useEffect, useState } from 'react';
import { Input } from '@/components/ui/input';
import { formatDate, parseDisplayDate } from '@/lib/date-time';
export function DateInput({label,value,onChange,className}:{label:string;value:string;onChange:(value:string)=>void;className?:string}) {
  const [draft,setDraft]=useState(formatDate(value)); const [invalid,setInvalid]=useState(false);
  useEffect(()=>{setDraft(formatDate(value));setInvalid(false)},[value]);
  return <label className={`block text-[10px] text-slate-500 ${className??''}`}>{label}<Input className="mt-1.5" inputMode="numeric" placeholder="MM-DD-YYYY" aria-invalid={invalid} value={draft} onChange={event=>{const next=event.target.value;setDraft(next);const parsed=parseDisplayDate(next);setInvalid(Boolean(next)&&!parsed);if(parsed)onChange(parsed);else if(!next){setInvalid(false);onChange('');}}} onBlur={()=>{const parsed=parseDisplayDate(draft);if(parsed){setDraft(formatDate(parsed));setInvalid(false)}else if(draft)setInvalid(true)}}/><span className="mt-1 block text-[9px] text-rose-600">{invalid?'Enter a valid date as MM-DD-YYYY.':' '}</span></label>;
}
