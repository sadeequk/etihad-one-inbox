import { formatPkr, humanize } from '@/lib/format';
import type { FieldSpec } from '@/lib/types';
import { Input, Select, Textarea, cx } from '@/components/ui';

type Props = {
  spec: FieldSpec;
  value: unknown;
  editable: boolean;
  onChange: (raw: string, numeric: boolean) => void;
};

export function DraftField({ spec, value, editable, onChange }: Props) {
  const str = value === undefined || value === null ? '' : String(value);
  const missing = spec.required && str === '';
  const invalid = missing && 'ring-red-300';
  const showPkr = spec.type === 'number' && spec.key.endsWith('_pkr') && str;

  return (
    <label className={cx('block', spec.type === 'longtext' && 'sm:col-span-2')}>
      <span className="flex items-center justify-between text-xs font-medium text-slate-500">
        <span>
          {spec.label}
          {spec.required && <span className="text-red-500"> *</span>}
        </span>
        {showPkr && <span className="font-normal text-slate-400">{formatPkr(value)}</span>}
      </span>
      {!editable ? (
        <p className={cx('mt-1 min-h-5 text-sm', str ? 'text-slate-900' : 'text-slate-300')}>{str || '—'}</p>
      ) : spec.type === 'enum' ? (
        <Select className={cx('mt-1', invalid)} value={str} onChange={(e) => onChange(e.target.value, false)}>
          <option value="">—</option>
          {spec.options?.map((o) => (
            <option key={o} value={o}>{humanize(o)}</option>
          ))}
        </Select>
      ) : spec.type === 'longtext' ? (
        <Textarea dir="auto" className={cx('urdu mt-1 min-h-16', invalid)} value={str} onChange={(e) => onChange(e.target.value, false)} />
      ) : (
        <Input
          className={cx('mt-1', invalid)}
          type={spec.type === 'date' ? 'date' : 'text'}
          inputMode={spec.type === 'number' ? 'numeric' : undefined}
          placeholder={spec.hint}
          value={str}
          onChange={(e) => onChange(e.target.value, spec.type === 'number')}
        />
      )}
    </label>
  );
}
