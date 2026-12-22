import type { MessageListItem } from '@/lib/types';
import { cx } from '@/components/ui';

const TILES = [
  { key: 'review', label: 'To review', accent: 'text-sky-700' },
  { key: 'needs_info', label: 'Needs info', accent: 'text-amber-700' },
  { key: 'processing', label: 'Reading', accent: 'text-slate-700' },
  { key: 'done', label: 'Done', accent: 'text-emerald-700' },
] as const;

export function InboxStats({ items }: { items: MessageListItem[] }) {
  const count = (status: string) => items.filter((m) => m.status === status).length;
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {TILES.map((t) => (
        <div key={t.key} className="rounded-2xl bg-white px-4 py-3 ring-1 ring-slate-200/80">
          <p className="text-xs font-medium text-slate-500">{t.label}</p>
          <p className={cx('mt-1 text-2xl font-semibold tabular-nums', t.accent)}>{count(t.key)}</p>
        </div>
      ))}
    </div>
  );
}
