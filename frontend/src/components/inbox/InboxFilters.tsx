import { DEPARTMENTS } from '@/lib/labels';
import { Input, SearchIcon, Select, cx } from '@/components/ui';

export const STATUS_TABS = [
  { key: '', label: 'All' },
  { key: 'review', label: 'To review' },
  { key: 'needs_info', label: 'Needs info' },
  { key: 'processing', label: 'Reading' },
  { key: 'done', label: 'Done' },
  { key: 'failed', label: 'Failed' },
];

type Props = {
  status: string;
  onStatus: (s: string) => void;
  department: string;
  onDepartment: (d: string) => void;
  search: string;
  onSearch: (q: string) => void;
  showDepartments: boolean;
};

export function InboxFilters({ status, onStatus, department, onDepartment, search, onSearch, showDepartments }: Props) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="flex flex-wrap gap-0.5 rounded-xl bg-slate-200/60 p-1">
        {STATUS_TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => onStatus(t.key)}
            className={cx(
              'rounded-lg px-3 py-1.5 text-sm font-medium transition',
              status === t.key ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>
      {showDepartments && (
        <Select className="w-auto!" value={department} onChange={(e) => onDepartment(e.target.value)}>
          <option value="">All departments</option>
          {Object.entries(DEPARTMENTS).map(([key, d]) => (
            <option key={key} value={key}>{d.label}</option>
          ))}
        </Select>
      )}
      <div className="relative w-full sm:ml-auto sm:w-64">
        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <Input className="pl-9" placeholder="Search messages…" value={search} onChange={(e) => onSearch(e.target.value)} />
      </div>
    </div>
  );
}
