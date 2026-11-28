import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

const toIso = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const fromIso = (value?: string) =>
  value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T12:00:00`) : undefined;

export function DatePicker({
  value,
  onValueChange,
  label,
  locale = 'en-US',
  placeholder = 'Select date',
  disabled = false,
  className,
}: {
  value?: string;
  onValueChange?: (value: string) => void;
  label?: string;
  locale?: string;
  placeholder?: string;
  disabled?: boolean;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const selected = fromIso(value);
  const [month, setMonth] = useState(() => selected ?? new Date());
  const [manual, setManual] = useState(value ?? '');
  const [invalid, setInvalid] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const today = toIso(new Date());
  useEffect(() => {
    const close = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  const dates = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const start = new Date(first);
    start.setDate(first.getDate() - first.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [month]);
  const choose = (date: Date) => {
    const next = toIso(date);
    onValueChange?.(next);
    setManual(next);
    setInvalid(false);
    setMonth(date);
    setOpen(false);
  };
  const commitManual = () => {
    const parsed = fromIso(manual);
    if (!parsed) return setInvalid(Boolean(manual));
    onValueChange?.(toIso(parsed));
    setMonth(parsed);
    setInvalid(false);
  };
  const format = selected?.toLocaleDateString(locale, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  return (
    <div ref={rootRef} className={cn('date-picker', open && 'date-picker--open', className)}>
      {label && <span className="cc-select__label">{label}</span>}
      <button
        type="button"
        className="date-picker__trigger"
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        <span className={cn(!format && 'date-picker__placeholder')}>{format ?? placeholder}</span>
        <CalendarDays aria-hidden="true" />
      </button>
      {open && (
        <div className="date-picker__menu" role="dialog" aria-label={label ?? placeholder}>
          <label className="date-picker__manual">
            Date
            <input
              value={manual}
              onChange={(event) => setManual(event.target.value)}
              onBlur={commitManual}
              placeholder="YYYY-MM-DD"
              aria-invalid={invalid || undefined}
            />
          </label>
          {invalid && <small className="date-picker__error">Use YYYY-MM-DD.</small>}
          <div className="date-picker__header">
            <button
              type="button"
              aria-label="Previous month"
              onClick={() =>
                setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))
              }
            >
              <ChevronLeft />
            </button>
            <strong>{month.toLocaleDateString(locale, { month: 'long', year: 'numeric' })}</strong>
            <button
              type="button"
              aria-label="Next month"
              onClick={() =>
                setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))
              }
            >
              <ChevronRight />
            </button>
          </div>
          <div className="date-picker__weekdays">
            {Array.from({ length: 7 }, (_, index) => (
              <span key={index}>
                {new Date(2023, 0, index + 1).toLocaleDateString(locale, { weekday: 'narrow' })}
              </span>
            ))}
          </div>
          <div className="date-picker__days">
            {dates.map((date) => {
              const dateValue = toIso(date);
              return (
                <button
                  key={dateValue}
                  type="button"
                  className={cn(
                    date.getMonth() !== month.getMonth() && 'is-outside',
                    dateValue === today && 'is-today',
                    dateValue === value && 'is-selected',
                  )}
                  aria-pressed={dateValue === value}
                  onClick={() => choose(date)}
                >
                  {date.getDate()}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
