'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { DEPARTMENTS } from '@/lib/labels';
import type { Meta, User } from '@/lib/types';
import { LogoutIcon, cx } from '@/components/ui';
import { BrandMark } from './Brand';
import { NAV } from './nav';

type Props = { user: User; meta: Meta | null; onSignOut: () => void };

export function Sidebar({ user, meta, onSignOut }: Props) {
  const pathname = usePathname();
  const role = user.role === 'admin' ? 'Front office · all departments' : DEPARTMENTS[user.department ?? '']?.label;

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col bg-slate-950 px-3 py-5 text-slate-300 md:flex">
      <Link href="/inbox" className="flex items-center gap-3 px-2">
        <BrandMark />
        <span className="leading-tight">
          <span className="block text-sm font-semibold text-white">One Inbox</span>
          <span className="block text-xs text-slate-400">Etihad Town</span>
        </span>
      </Link>

      <nav className="mt-8 space-y-0.5">
        {NAV.map(({ href, label, Icon }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={cx(
                'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors',
                active ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100',
              )}
            >
              <Icon className={cx('h-4 w-4', active && 'text-emerald-400')} />
              {label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-3">
        {meta && !meta.aiConfigured && (
          <p className="rounded-lg bg-amber-400/10 p-2.5 text-xs text-amber-300 ring-1 ring-amber-400/30">
            No AI key on the server. Messages can be sent but won&apos;t be processed.
          </p>
        )}
        {meta && (
          <p className="px-3 text-[11px] text-slate-500">
            Model <span className="font-mono text-slate-400">{meta.model}</span>
          </p>
        )}
        <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-emerald-500/20 text-xs font-semibold text-emerald-300">
            {user.name.slice(0, 1).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-white">{user.name}</p>
            <p className="truncate text-xs text-slate-400">{role}</p>
          </div>
          <button onClick={onSignOut} title="Switch user" className="rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white">
            <LogoutIcon />
          </button>
        </div>
      </div>
    </aside>
  );
}

export function MobileNav({ onSignOut }: { onSignOut: () => void }) {
  const pathname = usePathname();
  return (
    <header className="sticky top-0 z-10 flex items-center justify-between bg-slate-950 px-4 py-3 text-white md:hidden">
      <BrandMark className="h-8 w-8 text-xs" />
      <nav className="flex gap-1">
        {NAV.map(({ href, label, Icon }) => (
          <Link
            key={href}
            href={href}
            title={label}
            className={cx('rounded-lg p-2', pathname.startsWith(href) ? 'bg-white/10 text-emerald-300' : 'text-slate-400')}
          >
            <Icon />
          </Link>
        ))}
        <button onClick={onSignOut} title="Switch user" className="rounded-lg p-2 text-slate-400">
          <LogoutIcon />
        </button>
      </nav>
    </header>
  );
}
