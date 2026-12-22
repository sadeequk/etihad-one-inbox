export function formatPkr(n: unknown) {
  const v = Number(n);
  if (!Number.isFinite(v)) return String(n ?? '');
  const fmt = (x: number) => x.toLocaleString('en-PK', { maximumFractionDigits: 2 });
  if (v >= 10_000_000) return `Rs ${fmt(v / 10_000_000)} crore`;
  if (v >= 100_000) return `Rs ${fmt(v / 100_000)} lac`;
  return `Rs ${v.toLocaleString('en-PK')}`;
}

export function timeAgo(iso: string) {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return 'just now';
  if (s < 3600) return `${Math.floor(s / 60)} min ago`;
  if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
}

export const dateTime = (iso: string) => new Date(iso).toLocaleString('en-GB');

export const humanize = (s: string) => s.replace(/_/g, ' ').replace(/^\w/, (c) => c.toUpperCase());

export const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;
