import { Info } from 'lucide-react';

export function DemoNotice() {
  return <div className="flex items-start gap-2.5 rounded-lg border border-blue-100 bg-blue-50/80 px-3.5 py-3 text-xs leading-5 text-blue-800"><Info className="mt-0.5 size-4 shrink-0"/><p><span className="font-semibold">UI preview · Sample data only.</span> These examples are illustrative and are not connected to school records or attendance processing.</p></div>;
}
