import type { InputHTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/cn';

export function RadioCard({
  title,
  description,
  leading,
  className,
  ...props
}: InputHTMLAttributes<HTMLInputElement> & {
  title: string;
  description?: string;
  leading?: ReactNode;
}) {
  return (
    <label className={cn('radio-card', className)}>
      <input type="radio" {...props} />
      <span className="radio-card__leading">{leading}</span>
      <span>
        <strong>{title}</strong>
        {description && <small>{description}</small>}
      </span>
      <i aria-hidden="true" />
    </label>
  );
}
