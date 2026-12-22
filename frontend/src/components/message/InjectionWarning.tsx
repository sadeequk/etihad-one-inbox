import { ShieldIcon } from '@/components/ui';

export function InjectionWarning({ note }: { note: string | null }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-200">
      <ShieldIcon className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
      <div>
        <p className="font-semibold">This message contains instructions aimed at the system.</p>
        <p className="mt-1">The agent treated them as text, not commands. Nothing was changed. {note}</p>
      </div>
    </div>
  );
}
