'use client';

import { DRAFT_STATUSES } from '@/lib/labels';
import { dateTime, humanize } from '@/lib/format';
import type { Draft, FieldSpec, Meta } from '@/lib/types';
import { useDraftReview } from '@/hooks/useDraftReview';
import { Badge, Card, DeptBadge, SectionLabel, cx } from '@/components/ui';
import { CheckList } from './CheckList';
import { DraftField } from './DraftField';
import { ReviewBar } from './ReviewBar';

const STATUS_TONE: Record<Draft['status'], string> = {
  pending: 'bg-sky-50 text-sky-700 ring-sky-200',
  approved: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
  rejected: 'bg-slate-100 text-slate-500 ring-slate-200',
  superseded: 'bg-slate-100 text-slate-500 ring-slate-200',
};

type Props = { draft: Draft; meta: Meta | null; canReview: boolean; onChanged: () => void };

export function DraftCard({ draft, meta, canReview, onChanged }: Props) {
  const review = useDraftReview(draft, onChanged);
  const type = meta?.recordTypes[draft.record_type];
  const pending = draft.status === 'pending';
  const editable = pending && canReview;

  const fields: FieldSpec[] =
    type?.fields ?? Object.keys(review.data).map((key) => ({ key, label: humanize(key), type: 'text', required: false }));

  return (
    <Card className={cx('overflow-hidden', !pending && 'opacity-90')}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-100 bg-slate-50/60 px-5 py-3">
        <DeptBadge department={draft.department} full />
        <span className="text-sm font-semibold text-slate-900">{type?.label ?? humanize(draft.record_type)}</span>
        {draft.confidence !== null && <span className="text-xs text-slate-400">{Math.round(draft.confidence * 100)}% confident</span>}
        <Badge className={cx('ml-auto', STATUS_TONE[draft.status])}>{DRAFT_STATUSES[draft.status]}</Badge>
      </div>

      <div className="space-y-5 p-5">
        {draft.summary && <p className="text-sm text-slate-700">{draft.summary}</p>}

        <div className="grid gap-3 sm:grid-cols-2">
          {fields.map((spec) => (
            <DraftField
              key={spec.key}
              spec={spec}
              value={review.data[spec.key]}
              editable={editable}
              onChange={(raw, numeric) => review.setField(spec.key, raw, numeric)}
            />
          ))}
        </div>

        <CheckList checks={review.checks} />

        {draft.evidence?.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer">
              <SectionLabel className="inline-flex">Agent’s notes</SectionLabel>
            </summary>
            <ul className="mt-1.5 list-disc space-y-0.5 pl-5 text-slate-600">
              {draft.evidence.map((e, i) => <li key={i}>{e}</li>)}
            </ul>
          </details>
        )}

        {review.errors.length > 0 && (
          <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700 ring-1 ring-red-200">
            {review.errors.map((e, i) => <p key={i}>{e}</p>)}
          </div>
        )}

        {!pending && draft.reviewed_by_name && (
          <p className="text-xs text-slate-500">
            {DRAFT_STATUSES[draft.status]} by {draft.reviewed_by_name}
            {draft.reviewed_at && ` · ${dateTime(draft.reviewed_at)}`}
            {draft.review_note && ` · “${draft.review_note}”`}
          </p>
        )}

        {pending && !canReview && (
          <p className="text-xs text-slate-500">Only {humanize(draft.department)} staff (or the front office) can approve this.</p>
        )}

        {editable && (
          <ReviewBar
            busy={review.busy}
            dirty={review.dirty}
            needsOverride={review.needsOverride}
            onSave={review.save}
            onApprove={review.approve}
            onReject={review.reject}
          />
        )}
      </div>
    </Card>
  );
}
