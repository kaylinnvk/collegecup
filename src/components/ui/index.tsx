import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  type ButtonHTMLAttributes,
  type HTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Link, type LinkProps } from 'react-router-dom';
import { CalendarDays, LoaderCircle, Search, TriangleAlert, X } from 'lucide-react';
import { cn } from '@/lib/cn';
export { Checkbox } from './checkbox';
export { Combobox } from './combobox';
export { DatePicker } from './date-picker';
export { ListSelector } from './list-selector';
export { Radio, RadioGroup } from './radio-group';
export { RadioCard } from './radio-card';
export { SegmentedControl } from './segmented-control';
export { Select, type SelectOption, type SelectProps } from './select';
export { Switch } from './switch';

type ButtonVariant =
  'primary' | 'secondary' | 'ghost' | 'destructive' | 'accent' | 'icon' | 'header-action';
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  loading?: boolean;
};
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', loading = false, children, disabled, ...props }, ref) => (
    <button
      ref={ref}
      className={cn('button', `button--${variant}`, loading && 'button--loading', className)}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <LoaderCircle className="button__spinner" aria-hidden="true" />}
      {children}
    </button>
  ),
);
Button.displayName = 'Button';
export function ButtonLink({
  className,
  variant = 'primary',
  ...props
}: LinkProps & { variant?: ButtonVariant }) {
  return <Link className={cn('button', `button--${variant}`, className)} {...props} />;
}
export const Card = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(
  ({ className, ...props }, ref) => <div ref={ref} className={cn('card', className)} {...props} />,
);
Card.displayName = 'Card';
export function Badge({ className, ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={cn('badge', className)} {...props} />;
}
export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input ref={ref} className={cn('field', className)} {...props} />
  ),
);
Input.displayName = 'Input';
export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement>
>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn('field field--textarea', className)} {...props} />
));
Textarea.displayName = 'Textarea';
export function SearchField({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn('search-field', className)}>
      <Search aria-hidden="true" />
      <input type="search" {...props} />
    </label>
  );
}
export function Tabs({
  items,
  value,
  onChange,
}: {
  items: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <div className="tabs" role="tablist">
      {items.map((item) => (
        <button
          className={cn('tab', value === item.value && 'tab--active')}
          aria-selected={value === item.value}
          role="tab"
          key={item.value}
          onClick={() => onChange(item.value)}
        >
          {item.label}
        </button>
      ))}
    </div>
  );
}
export function Pagination({
  page,
  pages,
  onPageChange,
}: {
  page: number;
  pages: number;
  onPageChange: (page: number) => void;
}) {
  return (
    <nav className="pagination" aria-label="Pagination">
      <Button variant="secondary" onClick={() => onPageChange(page - 1)} disabled={page <= 1}>
        Previous
      </Button>
      <span aria-current="page">
        Page {page} of {pages}
      </span>
      <Button variant="secondary" onClick={() => onPageChange(page + 1)} disabled={page >= pages}>
        Next
      </Button>
    </nav>
  );
}
export function StatusBadge({
  tone = 'neutral',
  children,
  className,
}: {
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'error' | 'live' | 'broadcast';
  children: ReactNode;
  className?: string;
}) {
  return (
    <span className={cn('status-badge', `status-badge--${tone}`, className)}>
      {(tone === 'live' || tone === 'broadcast') && <i aria-hidden="true" />}
      <span className="status-badge__label">{children}</span>
    </span>
  );
}
export function Toast({
  tone = 'success',
  children,
  onDismiss,
}: {
  tone?: 'success' | 'error' | 'info';
  children: ReactNode;
  onDismiss?: () => void;
}) {
  return (
    <div className={cn('toast', `toast--${tone}`)} role={tone === 'error' ? 'alert' : 'status'}>
      <span className="toast__message">{children}</span>
      {onDismiss && (
        <Button
          className="toast__dismiss"
          variant="icon"
          onClick={onDismiss}
          aria-label="Dismiss notification"
        >
          <X />
        </Button>
      )}
    </div>
  );
}
export function Tooltip({ label, children }: { label: string; children: ReactNode }) {
  return (
    <span className="tooltip" data-tooltip={label}>
      {children}
    </span>
  );
}
export function DataTable({
  headers,
  rows,
  variant = 'neutral',
  numericColumns = [],
  highlightFirst = false,
  interactive = false,
}: {
  headers: string[];
  rows: ReactNode[][];
  variant?: 'neutral' | 'sport';
  numericColumns?: number[];
  highlightFirst?: boolean;
  interactive?: boolean;
}) {
  return (
    <div className="data-table-wrap" tabIndex={0}>
      <table
        className={cn(
          'data-table',
          `data-table--${variant}`,
          interactive && 'data-table--interactive',
        )}
      >
        <thead>
          <tr>
            {headers.map((header, index) => (
              <th
                className={numericColumns.includes(index) ? 'data-table__number' : undefined}
                key={header}
                scope="col"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            <tr
              className={highlightFirst && rowIndex === 0 ? 'data-table__row--leader' : undefined}
              key={rowIndex}
            >
              {row.map((cell, cellIndex) => (
                <td
                  className={numericColumns.includes(cellIndex) ? 'data-table__number' : undefined}
                  key={cellIndex}
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Dialog({
  open,
  title,
  description,
  children,
  footer,
  onClose,
  className,
  closeLabel = 'Close',
}: {
  open: boolean;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  className?: string;
  closeLabel?: string;
}) {
  const panelRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = previous;
    };
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
      }
      if (event.key !== 'Tab') return;
      const focusable = panelRef.current?.querySelectorAll<HTMLElement>(
        'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
      );
      if (!focusable?.length) return;
      const first = focusable[0]!;
      const last = focusable[focusable.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previous?.focus();
    };
  }, [onClose, open]);
  if (!open) return null;
  return createPortal(
    <div
      className="overlay"
      role="presentation"
      onMouseDown={(event) => event.currentTarget === event.target && onClose()}
    >
      <section
        ref={panelRef}
        className={cn('dialog', className)}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        tabIndex={-1}
      >
        <button
          ref={closeRef}
          className="dialog__close"
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
        >
          <X aria-hidden="true" />
        </button>
        <h2 className="dialog__title" id={titleId}>
          {title}
        </h2>
        {description && (
          <p className="dialog__description" id={descriptionId}>
            {description}
          </p>
        )}
        {children && <div className="dialog__content">{children}</div>}
        {footer && <footer className="dialog__footer">{footer}</footer>}
      </section>
    </div>,
    document.body,
  );
}
export function Drawer(props: Parameters<typeof Dialog>[0]) {
  return <Dialog {...props} />;
}
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton', className)} aria-hidden="true" />;
}
export function Spinner({ label = 'Loading' }: { label?: string }) {
  return (
    <span className="spinner" role="status">
      <LoaderCircle aria-hidden="true" /> <span className="sr-only">{label}</span>
    </span>
  );
}
export function EmptyState({
  title,
  description,
  action,
  icon = <CalendarDays />,
}: {
  title?: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
}) {
  return (
    <Card className="state state--empty">
      {icon !== null && (
        <div className="state__icon" aria-hidden="true">
          {icon}
        </div>
      )}
      {title && <h2>{title}</h2>}
      {description && <p>{description}</p>}
      {action && <div className="state__action">{action}</div>}
    </Card>
  );
}
export function ErrorState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <Card className="state state--error">
      <TriangleAlert aria-hidden="true" />
      <h2>{title}</h2>
      <p>{description}</p>
      {action}
    </Card>
  );
}
