import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type SegmentedItem = { value: string; label: string; icon?: ReactNode; disabled?: boolean };
export function SegmentedControl({
  items,
  value,
  onValueChange,
  fullWidth = false,
  ariaLabel,
}: {
  items: SegmentedItem[];
  value: string;
  onValueChange: (value: string) => void;
  fullWidth?: boolean;
  ariaLabel: string;
}) {
  return (
    <div
      className={cn('segmented-control', fullWidth && 'segmented-control--full')}
      role="radiogroup"
      aria-label={ariaLabel}
    >
      {items.map((item) => (
        <button
          key={item.value}
          type="button"
          role="radio"
          aria-checked={item.value === value}
          disabled={item.disabled}
          className={cn(item.value === value && 'is-selected')}
          onClick={() => onValueChange(item.value)}
        >
          {item.icon}
          {item.label}
        </button>
      ))}
    </div>
  );
}
