type IconProps = { className?: string };

const base = { viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

export const InboxIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg {...base} className={className}><path d="M22 12h-6l-2 3h-4l-2-3H2" /><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" /></svg>
);

export const RecordsIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg {...base} className={className}><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><path d="M14 2v6h6M9 15l2 2 4-4" /></svg>
);

export const InfoIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg {...base} className={className}><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
);

export const LogoutIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg {...base} className={className}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
);

export const ArrowLeftIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg {...base} className={className}><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
);

export const SearchIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg {...base} className={className}><circle cx="11" cy="11" r="8" /><path d="m21 21-4.3-4.3" /></svg>
);

export const ShieldIcon = ({ className = 'h-4 w-4' }: IconProps) => (
  <svg {...base} className={className}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /></svg>
);

export function KindIcon({ kind, className = 'h-4 w-4' }: { kind: string } & IconProps) {
  if (kind === 'voice')
    return (
      <svg {...base} className={className} aria-label="Voice note"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0M12 17v5" /></svg>
    );
  if (kind === 'image')
    return (
      <svg {...base} className={className} aria-label="Image"><rect x="3" y="4" width="18" height="16" rx="2" /><circle cx="9" cy="10" r="2" /><path d="m21 16-5-5-9 9" /></svg>
    );
  return (
    <svg {...base} className={className} aria-label="Text"><path d="M4 5h16v11H8l-4 4z" /></svg>
  );
}
