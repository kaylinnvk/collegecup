import { Check } from 'lucide-react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Checkbox({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn('control control--check', className)}>
      <input type="checkbox" {...props} />
      <i aria-hidden="true">
        <Check />
      </i>
      <span>{label}</span>
    </label>
  );
}
