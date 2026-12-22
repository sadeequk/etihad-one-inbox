import { mediaUrl } from '@/lib/api';
import type { Message } from '@/lib/types';
import { Card, KindIcon, SectionLabel } from '@/components/ui';
import { TextLines } from './TextLines';

export function OriginalMessage({ message: m }: { message: Message }) {
  const src = m.has_media ? mediaUrl(m.id) : null;
  return (
    <Card className="p-5">
      <SectionLabel>
        <KindIcon kind={m.kind} className="h-3.5 w-3.5" /> Original message
      </SectionLabel>
      {src && m.kind === 'voice' && <audio className="mt-3 w-full" controls src={src} />}
      {src && m.kind === 'image' && (
        <a href={src} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img className="mt-3 w-full rounded-xl ring-1 ring-slate-200" src={src} alt={m.media_name ?? 'Attached image'} />
        </a>
      )}
      {m.body && <TextLines text={m.body} className="mt-3" />}
      {!m.body && !src && <p className="mt-3 text-sm text-slate-400">(empty)</p>}
    </Card>
  );
}
