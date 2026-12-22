'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { Composer } from '@/components/inbox/Composer';
import { InboxFilters } from '@/components/inbox/InboxFilters';
import { InboxStats } from '@/components/inbox/InboxStats';
import { MessageRow } from '@/components/inbox/MessageRow';
import { Card, EmptyState, ErrorText } from '@/components/ui';
import { useDebounced } from '@/hooks/useDebounced';
import { usePolling } from '@/hooks/usePolling';
import { api, errorMessage } from '@/lib/api';
import { DEPARTMENTS } from '@/lib/labels';
import { isAdmin } from '@/lib/permissions';
import type { MessageListItem, User } from '@/lib/types';

export default function InboxPage() {
  return <AppShell>{({ user }) => <Inbox user={user} />}</AppShell>;
}

function Inbox({ user }: { user: User }) {
  const admin = isAdmin(user);
  const [items, setItems] = useState<MessageListItem[] | null>(null);
  const [status, setStatus] = useState('');
  const [department, setDepartment] = useState('');
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const q = useDebounced(search.trim());

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (status) params.set('status', status);
    if (department) params.set('department', department);
    if (q) params.set('q', q);
    try {
      setItems(await api<MessageListItem[]>(`messages?${params}`));
      setError('');
    } catch (err) {
      setError(errorMessage(err));
    }
  }, [status, department, q]);

  useEffect(() => {
    const id = setTimeout(load, 0);
    return () => clearTimeout(id);
  }, [load]);
  usePolling(load, Boolean(items?.some((m) => m.status === 'processing')));

  const pendingFor = (m: MessageListItem) =>
    m.drafts.filter((d) => d.status === 'pending' && (admin || d.department === user.department)).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inbox"
        description={
          admin
            ? 'Every incoming message. The agent reads it, looks things up and drafts records for each department.'
            : `Messages with drafts for ${DEPARTMENTS[user.department ?? '']?.label}. Nothing is saved until you approve it.`
        }
      />

      {items && !status && !q && <InboxStats items={items} />}
      {admin && <Composer onSent={() => void load()} />}

      <InboxFilters
        status={status}
        onStatus={setStatus}
        department={department}
        onDepartment={setDepartment}
        search={search}
        onSearch={setSearch}
        showDepartments={admin}
      />

      <ErrorText>{error}</ErrorText>

      <Card className="divide-y divide-slate-100 overflow-hidden">
        {items === null && <p className="p-6 text-sm text-slate-400">Loading…</p>}
        {items?.length === 0 && (
          <EmptyState
            title="No messages here"
            hint={admin ? 'Send one above, or load a sample message.' : 'New drafts for your department will show up here.'}
          />
        )}
        {items?.map((m) => <MessageRow key={m.id} message={m} pending={pendingFor(m)} />)}
      </Card>
    </div>
  );
}
