import type { Check } from '@/lib/types';
import { SectionLabel, cx } from '@/components/ui';

const LEVEL: Record<Check['level'], { icon: string; className: string }> = {
  ok: { icon: '✓', className: 'bg-emerald-100 text-emerald-700' },
  warn: { icon: '!', className: 'bg-amber-100 text-amber-700' },
  error: { icon: '✕', className: 'bg-red-100 text-red-700' },
};

export function CheckList({ checks }: { checks: Check[] }) {
  if (!checks.length) return null;
  return (
    <div>
      <SectionLabel>Checked against the database</SectionLabel>
      <ul className="mt-2 space-y-1.5">
        {checks.map((c, i) => (
          <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
            <span className={cx('mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full text-[10px] font-bold', LEVEL[c.level].className)}>
              {LEVEL[c.level].icon}
            </span>
            <span>{c.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
