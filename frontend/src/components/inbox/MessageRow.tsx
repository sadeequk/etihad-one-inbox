import Link from 'next/link';
import { CHANNELS } from '@/lib/labels';
import { timeAgo } from '@/lib/format';
import type { MessageListItem } from '@/lib/types';
import { Badge, DeptBadge, KindIcon, StatusBadge } from '@/components/ui';

const KIND_TINT: Record<string, string> = {
  voice: 'bg-violet-50 text-violet-600',
  image: 'bg-sky-50 text-sky-600',
  text: 'bg-emerald-50 text-emerald-600',
};

export function MessageRow({ message: m, pending }: { message: MessageListItem; pending: number }) {
  const sender = m.sender_name || m.sender_phone || 'Unknown sender';
  const preview = m.summary || m.preview || (m.kind === 'voice' ? 'Voice note' : 'Image');

  return (
    <Link href={`/messages/${m.id}`} className="group flex gap-4 px-5 py-4 transition hover:bg-slate-50/80">
      <div className={`mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-xl ${KIND_TINT[m.kind] ?? KIND_TINT.text}`}>
        <KindIcon kind={m.kind} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="truncate text-sm font-semibold text-slate-900 group-hover:text-emerald-800">{sender}</span>
          <span className="text-xs text-slate-400">
            {CHANNELS[m.channel] ?? m.channel} · {timeAgo(m.created_at)}
          </span>
          {m.injection_flag && <Badge className="bg-red-50 text-red-700 ring-red-200">⚠ Suspicious instructions</Badge>}
        </div>
        <p dir="auto" className="mt-0.5 truncate text-sm text-slate-600">{preview}</p>
        {m.status === 'needs_info' && m.follow_up_question && (
          <p dir="auto" className="mt-1 truncate text-xs text-amber-700">Asked: {m.follow_up_question}</p>
        )}
        {m.drafts.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1">
            {m.drafts.map((d) => (
              <DeptBadge key={d.id} department={d.department} />
            ))}
          </div>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1.5">
        <StatusBadge status={m.status} />
        {pending > 0 && <span className="text-xs font-medium text-sky-700">{pending} to approve</span>}
      </div>
    </Link>
  );
}
