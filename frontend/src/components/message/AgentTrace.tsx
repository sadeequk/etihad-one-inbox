import type { TraceStep } from '@/lib/types';
import { plural } from '@/lib/format';
import { Badge, Card, cx } from '@/components/ui';

const STEP_STYLE: Record<TraceStep['kind'], string> = {
  tool: 'bg-slate-100 text-slate-700 ring-slate-200',
  rejected: 'bg-amber-50 text-amber-800 ring-amber-200',
  submit: 'bg-emerald-50 text-emerald-700 ring-emerald-200',
};

const stepLabel = (t: TraceStep) => (t.kind === 'tool' ? t.name : t.kind === 'rejected' ? 'output rejected' : 'final answer');

export function AgentTrace({ trace }: { trace: TraceStep[] | null }) {
  if (!trace?.length) return null;
  const lookups = trace.filter((t) => t.kind === 'tool').length;

  return (
    <Card className="p-5">
      <details>
        <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-wider text-slate-400">
          What the agent did ({plural(lookups, 'lookup')})
        </summary>
        <ol className="mt-3 space-y-2 border-l border-slate-200 pl-4">
          {trace.map((t, i) => (
            <li key={i} className="text-xs">
              <div className="flex items-center gap-2">
                <Badge className={cx('font-mono', STEP_STYLE[t.kind])}>{stepLabel(t)}</Badge>
                {t.ms !== undefined && <span className="text-slate-400">{t.ms} ms</span>}
              </div>
              {t.kind === 'rejected' && (
                <ul className="mt-1 list-disc pl-5 text-amber-800">
                  {t.issues?.map((issue, j) => <li key={j}>{issue}</li>)}
                </ul>
              )}
              {t.kind === 'tool' && (
                <details className="mt-1">
                  <summary className="cursor-pointer truncate font-mono text-slate-500">{JSON.stringify(t.args)}</summary>
                  <pre className="mt-1 max-h-48 overflow-auto rounded-lg bg-slate-950 p-3 text-[11px] text-slate-200">
                    {JSON.stringify(t.result, null, 2)}
                  </pre>
                </details>
              )}
            </li>
          ))}
        </ol>
      </details>
    </Card>
  );
}
