import { SAMPLES, type Sample } from '@/lib/samples';
import { Select } from '@/components/ui';

const GROUPS = [...new Set(SAMPLES.map((s) => s.group))];

export function SamplePicker({ onPick }: { onPick: (sample: Sample) => void }) {
  return (
    <Select
      className="w-auto! py-1.5 text-xs"
      value=""
      onChange={(e) => {
        const sample = SAMPLES[Number(e.target.value)];
        if (sample) onPick(sample);
      }}
    >
      <option value="">Load a sample message…</option>
      {GROUPS.map((group) => (
        <optgroup key={group} label={group}>
          {SAMPLES.map((s, i) => (s.group === group ? <option key={i} value={i}>{s.label}</option> : null))}
        </optgroup>
      ))}
    </Select>
  );
}
