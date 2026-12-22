'use client';

import { useParams } from 'next/navigation';
import { AppShell } from '@/components/layout/AppShell';
import { DraftCard } from '@/components/drafts/DraftCard';
import { AgentTrace } from '@/components/message/AgentTrace';
import { Clarifications } from '@/components/message/Clarifications';
import { Extraction } from '@/components/message/Extraction';
import { FollowUpForm } from '@/components/message/FollowUpForm';
import { InjectionWarning } from '@/components/message/InjectionWarning';
import { BackLink, MessageHeader } from '@/components/message/MessageHeader';
import { OriginalMessage } from '@/components/message/OriginalMessage';
import { Card, ErrorText, SectionLabel, Spinner } from '@/components/ui';
import { useMessage } from '@/hooks/useMessage';
import { humanize, plural } from '@/lib/format';
import { canReview, isAdmin } from '@/lib/permissions';
import type { Meta, User } from '@/lib/types';

export function MessageView() {
  return <AppShell>{({ user, meta }) => <MessageDetail user={user} meta={meta} />}</AppShell>;
}

function MessageDetail({ user, meta }: { user: User; meta: Meta | null }) {
  const { id } = useParams<{ id: string }>();
  const { message: m, error, busy, revision, run, refresh } = useMessage(Number(id));

  if (!m) {
    return (
      <div className="space-y-4">
        <BackLink />
        {error ? <ErrorText>{error}</ErrorText> : <p className="text-sm text-slate-400">Loading…</p>}
      </div>
    );
  }

  const admin = isAdmin(user);
  const processing = m.status === 'processing';
  const mine = admin ? m.drafts : m.drafts.filter((d) => d.department === user.department);
  const others = admin ? [] : m.drafts.filter((d) => d.department !== user.department);
  const nothingDrafted = !processing && m.drafts.length === 0 && !['failed', 'needs_info'].includes(m.status);

  return (
    <div className="space-y-6">
      <BackLink />
      <MessageHeader
        message={m}
        busy={busy}
        canClose={admin}
        onReprocess={() => void run('reprocess')}
        onClose={() => void run('close')}
      />
      <ErrorText>{error}</ErrorText>
      {m.injection_flag && <InjectionWarning note={m.injection_note} />}

      <div className="grid gap-6 lg:grid-cols-5">
        <div className="space-y-4 lg:col-span-2">
          <OriginalMessage message={m} />
          <Extraction message={m} />
          <Clarifications items={m.clarifications} />
          <AgentTrace trace={m.trace} />
        </div>

        <div className="space-y-4 lg:col-span-3">
          {processing && (
            <Card className="flex items-center gap-3 p-5 text-sm text-slate-600">
              <Spinner className="h-5 w-5 text-emerald-600" /> The agent is reading this message and looking things up…
            </Card>
          )}

          {m.status === 'failed' && (
            <Card className="p-5 text-sm">
              <p className="font-medium text-red-700">The agent could not finish this message.</p>
              {m.error && <p className="mt-1 text-slate-600">{m.error}</p>}
            </Card>
          )}

          {m.summary && !processing && (
            <Card className="bg-gradient-to-br from-emerald-50/60 to-white p-5">
              <SectionLabel className="text-emerald-700">Agent’s summary</SectionLabel>
              <p className="mt-1 text-sm text-slate-800">{m.summary}</p>
            </Card>
          )}

          {m.status === 'needs_info' && m.follow_up_question && (
            <FollowUpForm question={m.follow_up_question} busy={busy === 'answer'} onAnswer={(answer) => run('answer', { answer })} />
          )}

          {!processing &&
            mine.map((d) => (
              <DraftCard
                key={`${d.id}-${d.status}-${revision}`}
                draft={d}
                meta={meta}
                canReview={canReview(user, d.department)}
                onChanged={refresh}
              />
            ))}

          {!processing && others.length > 0 && (
            <p className="text-xs text-slate-500">
              Also has {plural(others.length, 'draft')} for other departments ({others.map((d) => humanize(d.department)).join(', ')}).
            </p>
          )}

          {nothingDrafted && <Card className="p-6 text-center text-sm text-slate-500">No records were drafted from this message.</Card>}
        </div>
      </div>
    </div>
  );
}
