'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { api } from '@/lib/api';
import { session } from '@/lib/session';
import type { Meta, User } from '@/lib/types';
import { useSessionUser } from '@/hooks/useSessionUser';
import { MobileNav, Sidebar } from './Sidebar';

type ShellContext = { user: User; meta: Meta | null };

export function AppShell({ children }: { children: (ctx: ShellContext) => ReactNode }) {
  const router = useRouter();
  const user = useSessionUser();
  const [meta, setMeta] = useState<Meta | null>(null);

  useEffect(() => {
    if (user === null || (user && !session.token())) router.replace('/login');
  }, [user, router]);

  useEffect(() => {
    if (user) api<Meta>('meta').then(setMeta).catch(() => {});
  }, [user]);

  const signOut = () => {
    session.clear();
    router.replace('/login');
  };

  if (!user) return null;

  return (
    <div className="flex min-h-screen">
      <Sidebar user={user} meta={meta} onSignOut={signOut} />
      <div className="flex min-w-0 flex-1 flex-col">
        <MobileNav onSignOut={signOut} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 md:px-10">{children({ user, meta })}</main>
      </div>
    </div>
  );
}
