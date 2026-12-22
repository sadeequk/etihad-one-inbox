import Link from 'next/link';
import { dateTime, formatPkr, humanize } from '@/lib/format';
import type { ApprovedRecord, Meta } from '@/lib/types';
import { Card, DeptBadge } from '@/components/ui';

export function RecordCard({ record: r, meta }: { record: ApprovedRecord; meta: Meta | null }) {
  const type = meta?.recordTypes[r.record_type];
  const order = type?.fields.map((f) => f.key) ?? [];
  const rank = (k: string) => (order.includes(k) ? order.indexOf(k) : order.length);
  const label = (k: string) => type?.fields.find((f) => f.key === k)?.label ?? humanize(k);

  const entries = Object.entries(r.data)
    .filter(([, v]) => v !== null && v !== '')
    .sort(([a], [b]) => rank(a) - rank(b));

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center gap-2">
        <DeptBadge department={r.department} />
        <span className="text-sm font-semibold text-slate-900">{type?.label ?? humanize(r.record_type)}</span>
        <span className="font-mono text-xs text-slate-400">#{r.id}</span>
        <span className="ml-auto text-xs text-slate-500">
          Approved by {r.approved_by_name} · {dateTime(r.created_at)}
        </span>
      </div>
      {r.summary && <p className="mt-2 text-sm text-slate-700">{r.summary}</p>}
      <dl className="mt-4 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {entries.map(([k, v]) => (
          <div key={k}>
            <dt className="text-xs text-slate-500">{label(k)}</dt>
            <dd dir="auto" className="text-slate-900">{k.endsWith('_pkr') ? formatPkr(v) : String(v)}</dd>
          </div>
        ))}
      </dl>
      <Link href={`/messages/${r.message_id}`} className="mt-4 inline-block text-xs font-medium text-emerald-700 hover:underline">
        View original message →
      </Link>
    </Card>
  );
}
