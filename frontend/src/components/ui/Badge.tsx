import type { ReactNode } from 'react';
import { DEPARTMENTS, STATUSES } from '@/lib/labels';
import { cx } from './cx';
import { Spinner } from './Spinner';

export function Badge({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <span className={cx('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset', className)}>
      {children}
    </span>
  );
}

export function DeptBadge({ department, full }: { department: string; full?: boolean }) {
  const d = DEPARTMENTS[department];
  return <Badge className={d?.color ?? 'bg-slate-100 text-slate-700 ring-slate-200'}>{full ? d?.label : (d?.short ?? department)}</Badge>;
}

export function StatusBadge({ status }: { status: string }) {
  const s = STATUSES[status];
  return (
    <Badge className={s?.color}>
      {status === 'processing' && <Spinner className="h-3 w-3" />}
      {s?.label ?? status}
    </Badge>
  );
}
