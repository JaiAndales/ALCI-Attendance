'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { AlertCircle, Camera, CameraOff, CheckCircle2, Clock3, RefreshCw, ScanLine, Volume2, VolumeX } from 'lucide-react';
import { api, apiAssetUrl } from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatDate, formatTime } from '@/lib/date-time';

type CameraDevice = { id: string; label: string };
type ScanResult = {
  ok: boolean;
  code: string;
  message: string;
  action?: 'TIME-IN' | 'TIME-OUT';
  student?: {
    id: string; student_code: string; first_name: string; middle_name: string | null;
    last_name: string; suffix: string | null; profile_picture_url: string | null;
    grade_level: string; section: string;
  };
  attendance?: { id: string; attendance_date: string; time_in: string | null; time_out: string | null; status: string };
};
type Scanner = import('html5-qrcode').Html5Qrcode;

const dateLabel = formatDate;
const timeLabel = formatTime;

export function AttendanceScanner() {
  const elementId = `alci-camera-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const scannerRef = useRef<Scanner | null>(null);
  const runningRef = useRef(false);
  const processingRef = useRef(false);
  const lastTokenRef = useRef<{ token: string; at: number } | null>(null);
  const mountedRef = useRef(true);
  const [cameras, setCameras] = useState<CameraDevice[]>([]);
  const [selectedCamera, setSelectedCamera] = useState('');
  const [running, setRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [cameraNotice, setCameraNotice] = useState('Camera is off. Start the scanner when ready.');
  const [result, setResult] = useState<ScanResult | null>(null);
  const [scannedQrImage, setScannedQrImage] = useState('');
  const [soundEnabled, setSoundEnabled] = useState(true);

  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    if (scanner && runningRef.current) {
      try { await scanner.stop(); } catch { /* Camera may already have stopped after a device error. */ }
    }
    runningRef.current = false;
    if (mountedRef.current) setRunning(false);
  }, []);

  const playTone = useCallback((success: boolean) => {
    if (!soundEnabled) return;
    try {
      const AudioContextClass = window.AudioContext;
      const context = new AudioContextClass();
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.frequency.value = success ? 880 : 260;
      gain.gain.value = 0.06;
      oscillator.connect(gain); gain.connect(context.destination);
      oscillator.start(); oscillator.stop(context.currentTime + (success ? 0.12 : 0.2));
      oscillator.onended = () => { void context.close(); };
    } catch { /* Audio is optional and may be blocked by browser policy. */ }
  }, [soundEnabled]);

  const handleDecoded = useCallback(async (token: string) => {
    const prior = lastTokenRef.current;
    if (processingRef.current || (prior?.token === token && performance.now() - prior.at < 6000)) return;
    processingRef.current = true;
    lastTokenRef.current = { token, at: performance.now() };
    setBusy(true);
    setResult(null);
    setScannedQrImage('');
    try {
      const qrImage = await QRCode.toDataURL(token, { width: 120, margin: 1, color: { dark: '#142B4A', light: '#FFFFFF' } });
      const response = await api<ScanResult>('/attendance/scan', { method: 'POST', body: JSON.stringify({ token }) });
      if (mountedRef.current) {
        setResult(response);
        setScannedQrImage(response.student ? qrImage : '');
        playTone(response.ok);
      }
    } catch (error) {
      if (mountedRef.current) {
        const message = error instanceof Error ? error.message : 'The QR scan could not be verified.';
        setResult({ ok: false, code: 'request_failed', message: message.toUpperCase() });
        playTone(false);
      }
    } finally {
      processingRef.current = false;
      if (mountedRef.current) setBusy(false);
    }
  }, [playTone]);

  const startCamera = useCallback(async (cameraId?: string) => {
    if (!window.isSecureContext) {
      setCameraError('Camera access requires HTTPS, or localhost during development.');
      setCameraNotice('Open this page on a secure HTTPS address to use the camera.');
      return;
    }
    setCameraError('');
    setCameraNotice('Requesting camera access…');
    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      const available = await Html5Qrcode.getCameras();
      if (!available.length) {
        setCameras([]); setSelectedCamera('');
        setCameraError('No camera was found. Connect a webcam and choose Restart camera.');
        setCameraNotice('No camera is available.');
        return;
      }
      const devices = available.map((camera, index) => ({ id: camera.id, label: camera.label || `Camera ${index + 1}` }));
      setCameras(devices);
      const deviceId = cameraId || selectedCamera || devices[0].id;
      setSelectedCamera(deviceId);
      let scanner = scannerRef.current;
      if (!scanner) {
        scanner = new Html5Qrcode(elementId, { verbose: false });
        scannerRef.current = scanner;
      }
      await scanner.start({ deviceId: { exact: deviceId } }, { fps: 10, qrbox: { width: 280, height: 280 }, aspectRatio: 1 }, decoded => { void handleDecoded(decoded); }, () => undefined);
      runningRef.current = true;
      setRunning(true);
      setCameraNotice('Camera is live. Hold a student QR code inside the scan frame.');
      setCameraError('');
    } catch (error) {
      const text = error instanceof DOMException ? `${error.name} ${error.message}`.toLowerCase() : error instanceof Error ? error.message.toLowerCase() : '';
      const denied = text.includes('notallowed') || text.includes('permission') || text.includes('denied');
      setCameraError(denied ? 'Camera permission was denied. Allow camera access in your browser settings, then restart.' : 'Could not start the selected camera. Check that it is available and not being used by another app.');
      setCameraNotice('Camera is off.');
      runningRef.current = false;
      setRunning(false);
    }
  }, [elementId, handleDecoded, selectedCamera]);

  useEffect(() => () => {
    const scanner = scannerRef.current;
    if (scanner && runningRef.current) void scanner.stop().catch(() => undefined);
    runningRef.current = false;
  }, []);

  async function toggleCamera() {
    if (running) {
      await stopCamera();
      setCameraNotice('Camera is off.');
    } else {
      await startCamera();
    }
  }
  async function restartCamera() {
    await stopCamera();
    await startCamera(selectedCamera || undefined);
  }
  async function changeCamera(cameraId: string) {
    setSelectedCamera(cameraId);
    if (runningRef.current) {
      await stopCamera();
      await startCamera(cameraId);
    }
  }

  const student = result?.student;
  const name = student ? [student.first_name, student.middle_name, student.last_name, student.suffix].filter(Boolean).join(' ') : '';
  const borderTone = result?.ok ? 'border-emerald-200 bg-emerald-50' : result?.code === 'already_timed_in' ? 'border-amber-200 bg-amber-50' : result ? 'border-rose-200 bg-rose-50' : 'border-slate-200 bg-white';

  return <>
    <div className="grid gap-5 xl:grid-cols-[1.2fr_.8fr]">
      <Card>
        <CardHeader>
          <div><CardTitle>Camera preview</CardTitle><p className="mt-1 text-xs text-slate-400">Scan one student code at a time. Camera stays ready for the next student.</p></div>
          <Badge tone={running ? 'green' : 'gray'}>{running ? 'Camera active' : 'Ready to scan'}</Badge>
        </CardHeader>
        <CardContent>
          <div id={elementId} className="min-h-[300px] overflow-hidden rounded-xl bg-slate-950 [&_video]:w-full [&_video]:object-cover [&_video]:max-h-[520px] [&_canvas]:hidden" aria-label="Live attendance QR camera" />
          {!running && <div className="pointer-events-none -mt-[300px] grid h-[300px] place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50/95 text-center">
            <div className="px-5"><div className="mx-auto mb-3 grid size-14 place-items-center rounded-2xl border border-blue-100 bg-white text-royal shadow-sm">{cameraError ? <CameraOff className="size-6"/> : <ScanLine className="size-6"/>}</div><p className="text-sm font-semibold text-slate-700">{cameraError ? 'Camera unavailable' : 'Attendance scanner is ready'}</p><p className="mx-auto mt-1.5 max-w-sm text-xs leading-5 text-slate-500">{cameraError || cameraNotice}</p></div>
          </div>}
          {cameraError && <p role="alert" className="mt-3 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900"><AlertCircle className="mt-0.5 size-4 shrink-0"/>{cameraError}</p>}
          {busy && <p role="status" className="mt-3 flex items-center gap-2 rounded-lg border border-blue-100 bg-light-blue px-3 py-2 text-xs font-medium text-royal"><span className="size-3 animate-spin rounded-full border-2 border-royal/25 border-t-royal"/>Verifying secure student QR…</p>}
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-center">
            <Button onClick={() => void toggleCamera()}>{running ? <CameraOff className="size-4"/> : <Camera className="size-4"/>}{running ? 'Stop camera' : 'Start camera'}</Button>
            <Button variant="outline" onClick={() => void restartCamera()}><RefreshCw className="size-4"/>Restart camera</Button>
            <select aria-label="Select camera" value={selectedCamera} onChange={event => void changeCamera(event.target.value)} className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-600" disabled={!cameras.length}>
              {!cameras.length && <option value="">Camera selection appears after permission</option>}
              {cameras.map(camera => <option key={camera.id} value={camera.id}>{camera.label}</option>)}
            </select>
            <button type="button" onClick={() => setSoundEnabled(value => !value)} aria-pressed={soundEnabled} className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-slate-200 px-3 text-xs font-medium text-slate-600 hover:bg-slate-50">{soundEnabled ? <Volume2 className="size-4"/> : <VolumeX className="size-4"/>}Sound {soundEnabled ? 'on' : 'off'}</button>
          </div>
          <p className="mt-3 text-[10px] leading-4 text-slate-400">{cameraNotice} Keep this page open and allow browser camera access. HTTPS is required outside localhost.</p>
        </CardContent>
      </Card>
      <Card className="h-fit">
        <CardHeader><div><CardTitle>Latest scan result</CardTitle><p className="mt-1 text-xs text-slate-400">Student details returned by the attendance API</p></div><Clock3 className="size-4 text-royal"/></CardHeader>
        <CardContent>
          {!result ? <div className="grid min-h-[275px] place-items-center rounded-xl border border-slate-100 bg-slate-50 text-center"><div><ScanLine className="mx-auto size-8 text-slate-300"/><p className="mt-3 text-sm font-medium text-slate-500">Waiting for a student QR code</p><p className="mt-1 text-xs text-slate-400">Start camera to record attendance.</p></div></div> : <div className={`rounded-xl border p-4 ${borderTone}`}>
            <div className="flex items-center gap-3">{result.ok ? <CheckCircle2 className="size-7 shrink-0 text-emerald-700"/> : <AlertCircle className="size-7 shrink-0 text-rose-700"/>}<div><div className={`text-sm font-bold tracking-wide ${result.ok ? 'text-emerald-800' : 'text-rose-800'}`}>{result.message}</div>{result.action && <div className="mt-1 text-[11px] font-semibold text-slate-500">SUCCESSFUL {result.action}</div>}</div></div>
            {student && result.attendance && <div className="mt-5 border-t border-current/10 pt-4">
              <div className="mb-4 flex items-center gap-3"><Avatar src={apiAssetUrl(student.profile_picture_url)} name={name}/><div className="min-w-0"><div className="truncate text-base font-semibold text-navy">{name}</div><div className="mt-0.5 font-mono text-xs text-slate-500">{student.student_code}</div></div></div>
              <div className="grid grid-cols-[1fr_auto] gap-x-4"><div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs"><Info label="Grade" value={student.grade_level}/><Info label="Section" value={student.section}/><Info label="Date" value={dateLabel(result.attendance.attendance_date)}/><Info label={result.action === 'TIME-OUT' ? 'Time-out' : 'Time-in'} value={timeLabel(result.action === 'TIME-OUT' ? result.attendance.time_out : result.attendance.time_in)}/><Info label="Attendance status" value={result.attendance.status}/></div>{scannedQrImage&&<img src={scannedQrImage} alt="Scanned student QR code" className="size-20 rounded-md bg-white p-1"/>}</div>
            </div>}
          </div>}
          <div className="mt-4 flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2.5 text-[10px] text-slate-500"><span>School timezone</span><span className="font-semibold text-slate-700">Asia/Manila · {dateLabel(result?.attendance?.attendance_date)}</span></div>
        </CardContent>
      </Card>
    </div>
  </>;
}

function Info({ label, value }: { label: string; value: string }) { return <div><div className="text-[9px] font-semibold uppercase tracking-wide text-slate-400">{label}</div><div className="mt-1 text-xs font-medium text-slate-700">{value}</div></div>; }
function Avatar({ src, name }: { src: string | null; name: string }) { const [failed, setFailed] = useState(false); return src && !failed ? <img src={src} alt="" onError={() => setFailed(true)} className="size-12 shrink-0 rounded-full object-cover"/> : <span aria-hidden="true" className="grid size-12 shrink-0 place-items-center rounded-full bg-light-blue text-sm font-semibold text-royal">{name.split(/\s+/).slice(0, 2).map(part => part[0]).join('').toUpperCase()}</span>; }
