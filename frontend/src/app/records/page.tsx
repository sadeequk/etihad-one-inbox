'use client';

import { useEffect, useState } from 'react';
import { AppShell } from '@/components/layout/AppShell';
import { PageHeader } from '@/components/layout/PageHeader';
import { RecordCard } from '@/components/records/RecordCard';
import { Card, EmptyState, ErrorText, Select } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { DEPARTMENTS } from '@/lib/labels';
import { isAdmin } from '@/lib/permissions';
import type { ApprovedRecord, Meta, User } from '@/lib/types';

export default function RecordsPage() {
  return <AppShell>{({ user, meta }) => <Records user={user} meta={meta} />}</AppShell>;
}

function Records({ user, meta }: { user: User; meta: Meta | null }) {
  const [rows, setRows] = useState<ApprovedRecord[] | null>(null);
  const [department, setDepartment] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const qs = department ? `?department=${department}` : '';
    api<ApprovedRecord[]>(`records${qs}`)
      .then((r) => {
        setRows(r);
        setError('');
      })
      .catch((err) => setError(errorMessage(err)));
  }, [department]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approved records"
        description="Saved only after a staff member approved the agent’s draft. Each one links back to the message it came from."
        actions={
          isAdmin(user) && (
            <Select className="w-auto!" value={department} onChange={(e) => setDepartment(e.target.value)}>
              <option value="">All departments</option>
              {Object.entries(DEPARTMENTS).map(([key, d]) => (
                <option key={key} value={key}>{d.label}</option>
              ))}
            </Select>
          )
        }
      />

      <ErrorText>{error}</ErrorText>
      {rows === null && !error && <p className="text-sm text-slate-400">Loading…</p>}
      {rows?.length === 0 && (
        <Card>
          <EmptyState title="No approved records yet" hint="Approve a draft in the inbox and it will show here." />
        </Card>
      )}

      <div className="space-y-3">
        {rows?.map((r) => <RecordCard key={r.id} record={r} meta={meta} />)}
      </div>
    </div>
  );
}
