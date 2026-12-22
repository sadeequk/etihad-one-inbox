import { useState } from 'react';
import { Button, Card, Input } from '@/components/ui';

type Props = { question: string; busy: boolean; onAnswer: (answer: string) => Promise<boolean> };

export function FollowUpForm({ question, busy, onAnswer }: Props) {
  const [answer, setAnswer] = useState('');

  return (
    <Card className="border-l-4 border-amber-400 p-5">
      <p className="text-[11px] font-semibold uppercase tracking-wider text-amber-700">The agent needs more information</p>
      <p dir="auto" className="urdu mt-1 text-sm font-medium text-slate-900">{question}</p>
      <p className="mt-1 text-xs text-slate-500">Ask the sender, then type their answer. The agent will read the message again with it.</p>
      <form
        className="mt-3 flex gap-2"
        onSubmit={async (e) => {
          e.preventDefault();
          if (answer.trim() && (await onAnswer(answer))) setAnswer('');
        }}
      >
        <Input dir="auto" placeholder="Sender’s answer…" value={answer} onChange={(e) => setAnswer(e.target.value)} />
        <Button variant="primary" type="submit" loading={busy} disabled={!answer.trim() || busy}>
          Send
        </Button>
      </form>
    </Card>
  );
}
