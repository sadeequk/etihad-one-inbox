import Link from 'next/link';
import { CHANNELS } from '@/lib/labels';
import { dateTime, humanize } from '@/lib/format';
import type { Message } from '@/lib/types';
import { ArrowLeftIcon, Button, StatusBadge } from '@/components/ui';

export function BackLink() {
  return (
    <Link href="/inbox" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900">
      <ArrowLeftIcon /> Inbox
    </Link>
  );
}

type Props = {
  message: Message;
  busy: string | null;
  canClose: boolean;
  onReprocess: () => void;
  onClose: () => void;
};

export function MessageHeader({ message: m, busy, canClose, onReprocess, onClose }: Props) {
  const meta = [
    CHANNELS[m.channel] ?? m.channel,
    m.sender_name && m.sender_phone,
    dateTime(m.created_at),
    m.language && humanize(m.language),
  ].filter(Boolean);
  const actionable = m.status !== 'processing' && m.status !== 'done';

  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{m.sender_name || m.sender_phone || 'Unknown sender'}</h1>
        <p className="mt-1 text-sm text-slate-500">{meta.join(' · ')}</p>
      </div>
      <div className="flex items-center gap-2">
        <StatusBadge status={m.status} />
        {actionable && (
          <>
            <Button variant="ghost" onClick={onReprocess} loading={busy === 'reprocess'} disabled={!!busy}>
              Read again
            </Button>
            {canClose && (
              <Button variant="ghost" onClick={onClose} loading={busy === 'close'} disabled={!!busy}>
                Close
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
