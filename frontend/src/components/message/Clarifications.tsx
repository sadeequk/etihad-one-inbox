import type { Message } from '@/lib/types';
import { Card, SectionLabel } from '@/components/ui';

export function Clarifications({ items }: { items: Message['clarifications'] }) {
  if (!items?.length) return null;
  return (
    <Card className="p-5">
      <SectionLabel>Follow-up answers</SectionLabel>
      <ul className="mt-2 space-y-3">
        {items.map((c, i) => (
          <li key={i} className="text-sm">
            <p dir="auto" className="text-slate-500">Q: {c.question}</p>
            <p dir="auto" className="text-slate-900">A: {c.answer}</p>
            {c.by && <p className="text-xs text-slate-400">— {c.by}</p>}
          </li>
        ))}
      </ul>
    </Card>
  );
}
