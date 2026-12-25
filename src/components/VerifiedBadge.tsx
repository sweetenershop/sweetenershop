import { Check } from 'lucide-react';

interface VerifiedBadgeProps {
  kind?: 'creator' | 'verified';
  size?: 'xs' | 'sm' | 'md';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<VerifiedBadgeProps['size']>, { box: string; icon: string }> = {
  xs: { box: 'w-3.5 h-3.5', icon: 'w-2 h-2' },
  sm: { box: 'w-4 h-4', icon: 'w-2.5 h-2.5' },
  md: { box: 'w-[18px] h-[18px]', icon: 'w-3 h-3' },
};

export function VerifiedBadge({
  kind = 'verified',
  size = 'sm',
  className = '',
}: VerifiedBadgeProps) {
  const { box, icon } = SIZE_CLASSES[size];
  const label =
    kind === 'creator'
      ? 'verified creator profile (@sweetenershop)'
      : 'verified account (over 1,000 followers)';

  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className={`verified-badge inline-flex items-center justify-center rounded-full shrink-0 align-middle transition-colors ${box} ${className}`}
    >
      <Check className={`${icon} stroke-[3]`} aria-hidden="true" />
    </span>
  );
}
