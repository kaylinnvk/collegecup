import { Check, ChevronDown, Search, X } from 'lucide-react';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';
import type { SelectOption } from './select';

export function Combobox({
  options,
  value,
  onValueChange,
  placeholder = 'Search options',
  label,
  className,
}: {
  options: SelectOption[];
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  label?: string;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const rootRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const id = useId();
  const selected = options.find((option) => option.value === value);
  const filtered = useMemo(
    () =>
      options.filter((option) =>
        `${option.label} ${option.description ?? ''}`
          .toLocaleLowerCase()
          .includes(query.toLocaleLowerCase()),
      ),
    [options, query],
  );
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  useEffect(() => {
    if (open) requestAnimationFrame(() => searchRef.current?.focus());
  }, [open]);
  const choose = (next: string) => {
    onValueChange?.(next);
    setQuery('');
    setOpen(false);
  };
  return (
    <div ref={rootRef} className={cn('combobox', open && 'combobox--open', className)}>
      {label && (
        <label id={`${id}-label`} className="cc-select__label">
          {label}
        </label>
      )}
      <button
        type="button"
        className="combobox__trigger"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={label ? `${id}-label` : undefined}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={cn(!selected && 'combobox__placeholder')}>
          {selected?.leading}
          {selected?.label ?? placeholder}
        </span>
        {selected && (
          <X
            aria-label="Clear selection"
            onClick={(event) => {
              event.stopPropagation();
              onValueChange?.('');
            }}
          />
        )}
        <ChevronDown aria-hidden="true" />
      </button>
      {open && (
        <div className="combobox__menu">
          <label className="combobox__search">
            <Search aria-hidden="true" />
            <input
              ref={searchRef}
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search options"
              aria-label="Search options"
            />
          </label>
          <div role="listbox" aria-label={label ?? placeholder}>
            {filtered.length ? (
              filtered.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  role="option"
                  aria-selected={selected?.value === option.value}
                  className={cn(
                    'combobox__option',
                    selected?.value === option.value && 'is-selected',
                  )}
                  disabled={option.disabled}
                  onClick={() => choose(option.value)}
                >
                  {option.leading}
                  <span>
                    <strong>{option.label}</strong>
                    {option.description && <small>{option.description}</small>}
                  </span>
                  {selected?.value === option.value && <Check aria-hidden="true" />}
                </button>
              ))
            ) : (
              <p className="combobox__empty">No matching options.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
