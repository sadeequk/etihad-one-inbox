import { useState } from 'react';
import { Button, Input } from '@/components/ui';

type Props = {
  busy: string | null;
  dirty: boolean;
  needsOverride: boolean;
  onSave: () => void;
  onApprove: (overrideReason?: string) => void;
  onReject: (note?: string) => void;
};

export function ReviewBar({ busy, dirty, needsOverride, onSave, onApprove, onReject }: Props) {
  const [overrideReason, setOverrideReason] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const [rejectNote, setRejectNote] = useState('');
  const locked = Boolean(busy);

  return (
    <div className="space-y-3 border-t border-slate-100 pt-4">
      {needsOverride && (
        <Input
          placeholder="Reason for approving despite the failed check (required)"
          value={overrideReason}
          onChange={(e) => setOverrideReason(e.target.value)}
        />
      )}
      {rejecting && <Input placeholder="Why reject? (optional)" value={rejectNote} onChange={(e) => setRejectNote(e.target.value)} />}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="success"
          onClick={() => onApprove(overrideReason)}
          loading={busy === 'approve'}
          disabled={locked || (needsOverride && !overrideReason.trim())}
        >
          {needsOverride ? 'Approve anyway' : 'Approve & save record'}
        </Button>
        {dirty && (
          <Button onClick={onSave} loading={busy === 'save'} disabled={locked}>
            Save edits & re-check
          </Button>
        )}
        {rejecting ? (
          <Button variant="danger" onClick={() => onReject(rejectNote)} loading={busy === 'reject'} disabled={locked}>
            Confirm reject
          </Button>
        ) : (
          <Button variant="ghost" onClick={() => setRejecting(true)} disabled={locked}>
            Reject
          </Button>
        )}
      </div>
    </div>
  );
}
