import { cx } from '@/components/ui';

export function BrandMark({ className = 'h-9 w-9 text-sm' }: { className?: string }) {
  return (
    <span className={cx('grid place-items-center rounded-xl bg-gradient-to-br from-emerald-500 to-teal-700 font-bold text-white shadow-sm', className)}>
      ET
    </span>
  );
}
