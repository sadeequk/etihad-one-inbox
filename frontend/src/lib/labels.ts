export const DEPARTMENTS: Record<string, { label: string; short: string; color: string }> = {
  sales: { label: 'Sales', short: 'Sales', color: 'bg-blue-50 text-blue-700 ring-blue-200' },
  finance: { label: 'Finance', short: 'Finance', color: 'bg-emerald-50 text-emerald-700 ring-emerald-200' },
  recovery: { label: 'Recovery', short: 'Recovery', color: 'bg-amber-50 text-amber-800 ring-amber-200' },
  customer_service: { label: 'Customer Service & Complaints', short: 'Complaints', color: 'bg-rose-50 text-rose-700 ring-rose-200' },
  marketing: { label: 'Marketing & Leads', short: 'Leads', color: 'bg-violet-50 text-violet-700 ring-violet-200' },
  file_transfer: { label: 'File Transfer & Possession', short: 'Transfers', color: 'bg-cyan-50 text-cyan-800 ring-cyan-200' },
};

export const STATUSES: Record<string, { label: string; color: string }> = {
  processing: { label: 'Reading…', color: 'bg-slate-100 text-slate-600 ring-slate-200' },
  needs_info: { label: 'Needs info', color: 'bg-amber-100 text-amber-800 ring-amber-300' },
  review: { label: 'To review', color: 'bg-sky-100 text-sky-800 ring-sky-300' },
  done: { label: 'Done', color: 'bg-emerald-100 text-emerald-800 ring-emerald-300' },
  failed: { label: 'Failed', color: 'bg-red-100 text-red-700 ring-red-300' },
};

export const DRAFT_STATUSES: Record<string, string> = {
  pending: 'Waiting for review',
  approved: 'Approved',
  rejected: 'Rejected',
  superseded: 'Replaced',
};

export const CHANNELS: Record<string, string> = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
  walk_in: 'Walk-in',
  phone: 'Phone call',
};
