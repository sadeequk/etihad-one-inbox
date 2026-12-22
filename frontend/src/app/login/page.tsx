'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { BrandMark } from '@/components/layout/Brand';
import { Button, Card, ErrorText, Input } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { DEPARTMENTS } from '@/lib/labels';
import { session } from '@/lib/session';
import type { DemoAccounts, User } from '@/lib/types';

const HIGHLIGHTS = [
  'Reads WhatsApp text, voice notes, receipts and bank SMS',
  'English, Urdu and Roman Urdu',
  'Checks every draft against plots, dues and dealers',
  'Nothing is saved until the right department approves',
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState<string | null>(null);
  const [demo, setDemo] = useState<DemoAccounts | null>(null);

  useEffect(() => {
    api<DemoAccounts>('auth/demo-users').then(setDemo).catch(() => {});
  }, []);

  async function signIn(userEmail: string, userPassword: string) {
    setPending(userEmail);
    setError('');
    try {
      const res = await api<{ token: string; user: User }>('auth/login', {
        method: 'POST',
        json: { email: userEmail, password: userPassword },
      });
      session.set(res.token, res.user);
      router.replace('/inbox');
    } catch (err) {
      setError(errorMessage(err));
      setPending(null);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-12 text-white lg:flex">
        <div className="pointer-events-none absolute -top-32 -right-32 h-96 w-96 rounded-full bg-emerald-500/20 blur-3xl" />
        <div className="flex items-center gap-3">
          <BrandMark />
          <span className="text-sm font-semibold">Etihad Town</span>
        </div>
        <div>
          <h1 className="text-4xl font-semibold tracking-tight">One inbox for every department.</h1>
          <p className="mt-4 max-w-md text-slate-400">
            Messages come in from everywhere. An AI agent reads each one, looks up the facts and drafts records. Your team approves.
          </p>
          <ul className="mt-8 space-y-3">
            {HIGHLIGHTS.map((h) => (
              <li key={h} className="flex items-center gap-3 text-sm text-slate-300">
                <span className="grid h-5 w-5 place-items-center rounded-full bg-emerald-500/20 text-[10px] text-emerald-300">✓</span>
                {h}
              </li>
            ))}
          </ul>
        </div>
        <p className="text-xs text-slate-500">Demo build · sample data only</p>
      </section>

      <section className="flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md space-y-6">
          <div className="lg:hidden">
            <BrandMark className="h-11 w-11 text-base" />
            <h1 className="mt-4 text-2xl font-semibold tracking-tight">One Inbox</h1>
          </div>

          <Card className="p-6">
            <h2 className="text-lg font-semibold">Sign in</h2>
            <form
              className="mt-4 space-y-3"
              onSubmit={(e) => {
                e.preventDefault();
                void signIn(email, password);
              }}
            >
              <Input type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              <Input type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              <ErrorText>{error}</ErrorText>
              <Button variant="primary" className="w-full" loading={pending === email}>
                Sign in
              </Button>
            </form>
          </Card>

          <div>
            <p className="text-sm font-medium text-slate-900">Or pick a demo account</p>
            <p className="mt-0.5 text-xs text-slate-500">
              One per department
              {demo && (
                <>
                  {' '}· password <code className="rounded bg-slate-200/70 px-1">{demo.password}</code>
                </>
              )}
            </p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {demo?.users.map((u) => (
                <button
                  key={u.email}
                  onClick={() => signIn(u.email, demo.password)}
                  disabled={!!pending}
                  className="rounded-xl bg-white p-3 text-left ring-1 ring-slate-200 transition hover:ring-emerald-400 disabled:opacity-60"
                >
                  <span className="block text-sm font-medium text-slate-900">
                    {u.department ? DEPARTMENTS[u.department]?.label : 'Front office (all)'}
                  </span>
                  <span className="block truncate text-xs text-slate-500">{u.email}</span>
                </button>
              )) ?? <p className="text-sm text-slate-400">Loading…</p>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
