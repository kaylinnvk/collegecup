import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Switch({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn('control control--switch', className)}>
      <input type="checkbox" role="switch" {...props} />
      <span className="switch__track" aria-hidden="true">
        <span />
      </span>
      <span>{label}</span>
    </label>
  );
}
