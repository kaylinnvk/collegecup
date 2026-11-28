import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function Radio({
  label,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & { label: ReactNode }) {
  return (
    <label className={cn('control control--radio', className)}>
      <input type="radio" {...props} />
      <i aria-hidden="true" />
      <span>{label}</span>
    </label>
  );
}
export function RadioGroup({ label, children }: { label?: string; children: ReactNode }) {
  return (
    <fieldset className="radio-group">
      {label && <legend>{label}</legend>}
      {children}
    </fieldset>
  );
}
