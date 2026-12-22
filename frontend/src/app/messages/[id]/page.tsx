import { Suspense } from 'react';
import { MessageView } from './MessageView';

export default function MessagePage() {
  return (
    <Suspense fallback={<p className="p-8 text-sm text-slate-400">Loading…</p>}>
      <MessageView />
    </Suspense>
  );
}
