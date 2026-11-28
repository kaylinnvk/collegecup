import { Check, ChevronDown } from 'lucide-react';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type SelectOption = {
  value: string;
  label: string;
  description?: string;
  leading?: ReactNode;
  disabled?: boolean;
};
export type SelectProps = {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  label?: string;
  disabled?: boolean;
  error?: string;
  className?: string;
};
export function Select({
  options,
  value,
  defaultValue,
  onValueChange,
  placeholder = 'Select an option',
  label,
  disabled = false,
  error,
  className,
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const [internal, setInternal] = useState(defaultValue ?? '');
  const rootRef = useRef<HTMLDivElement>(null);
  const id = useId();
  const selected = options.find((option) => option.value === (value ?? internal));
  const choose = (next: string) => {
    if (value === undefined) setInternal(next);
    onValueChange?.(next);
    setOpen(false);
  };
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const move = (direction: 1 | -1) => {
    const active = options.findIndex((item) => item.value === selected?.value);
    for (let offset = 1; offset <= options.length; offset += 1) {
      const next = options[(active + direction * offset + options.length) % options.length];
      if (next && !next.disabled) {
        choose(next.value);
        break;
      }
    }
  };
  return (
    <div
      ref={rootRef}
      className={cn('cc-select', open && 'cc-select--open', error && 'cc-select--error', className)}
    >
      {label && (
        <label id={`${id}-label`} className="cc-select__label">
          {label}
        </label>
      )}
      <button
        type="button"
        className="cc-select__trigger"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={label ? `${id}-label` : undefined}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={(event) => {
          if (event.key === 'ArrowDown') {
            event.preventDefault();
            move(1);
          }
          if (event.key === 'ArrowUp') {
            event.preventDefault();
            move(-1);
          }
          if (event.key === 'Escape') setOpen(false);
        }}
      >
        <span className={cn(!selected && 'cc-select__placeholder')}>
          {selected?.leading}
          {selected?.label ?? placeholder}
        </span>
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="cc-select__menu" role="listbox" aria-label={label ?? placeholder}>
          {options.map((option) => (
            <button
              key={option.value}
              type="button"
              role="option"
              aria-selected={selected?.value === option.value}
              className={cn('cc-select__option', selected?.value === option.value && 'is-selected')}
              disabled={option.disabled}
              onClick={() => choose(option.value)}
            >
              {option.leading}
              {
                <span>
                  <strong>{option.label}</strong>
                  {option.description && <small>{option.description}</small>}
                </span>
              }
              {selected?.value === option.value && <Check aria-hidden="true" />}
            </button>
          ))}
        </div>
      )}
      {error && <small className="cc-select__error">{error}</small>}
    </div>
  );
}
