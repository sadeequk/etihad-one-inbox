import { cx } from '@/components/ui';

/** One element per line so Urdu-script lines read right-to-left and Roman Urdu lines left-to-right. */
export function TextLines({ text, className }: { text: string; className?: string }) {
  return (
    <div className={cx('space-y-1 text-sm text-slate-800', className)}>
      {text.split('\n').map((line, i) => (
        <p key={i} dir="auto" className="urdu">
          {line || '\u00a0'}
        </p>
      ))}
    </div>
  );
}
