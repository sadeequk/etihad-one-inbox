import { humanize } from '@/lib/format';
import type { Message } from '@/lib/types';
import { Card, SectionLabel } from '@/components/ui';
import { TextLines } from './TextLines';

const HIDDEN_KEYS = new Set(['transcript', 'extracted_text']);
const isFilled = (v: unknown) => v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);

export function Extraction({ message: m }: { message: Message }) {
  if (!m.extracted_text) return null;
  const details = Object.entries(m.extraction ?? {}).filter(([k, v]) => !HIDDEN_KEYS.has(k) && isFilled(v));

  return (
    <Card className="p-5">
      <SectionLabel>{m.kind === 'voice' ? 'Transcript' : 'Text read from the image'}</SectionLabel>
      <TextLines text={m.extracted_text} className="mt-2" />
      {details.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer text-xs font-medium text-slate-500">Details</summary>
          <dl className="mt-2 space-y-1">
            {details.map(([k, v]) => (
              <div key={k} className="grid grid-cols-3 gap-2">
                <dt className="text-xs text-slate-500">{humanize(k)}</dt>
                <dd dir="auto" className="urdu col-span-2 text-slate-800">{Array.isArray(v) ? v.join('; ') : String(v)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </Card>
  );
}
