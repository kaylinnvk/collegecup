import { useCallback, useState, type FormEvent, type ReactNode } from 'react';
import {
  Button,
  Card,
  Dialog,
  EmptyState,
  Input,
  Select,
  Spinner,
  StatusBadge,
  Textarea,
} from '@/components/ui';
import { AccountError } from '../pages/AccountPages';
import {
  useSportsCopy,
  useSportsMutation,
  textValue,
  campusInstant,
  saveRequest,
} from './sportsUi';

export function SportsQueryState({
  pending,
  error,
  empty,
  retry,
  children,
}: {
  pending: boolean;
  error: unknown;
  empty?: boolean;
  retry?: () => void;
  children?: ReactNode;
}) {
  const { t } = useSportsCopy();
  if (pending) return <Spinner label={t('loading')} />;
  if (error)
    return (
      <Card className="grid gap-3">
        <h2>{t('loadFailed')}</h2>
        <AccountError error={error} />
        {retry && <Button onClick={retry}>{t('retry')}</Button>}
      </Card>
    );
  if (empty) return <EmptyState title={t('empty')} />;
  return children;
}
export function SportsStatus({ value }: { value: string }) {
  const { t } = useSportsCopy();
  return (
    <StatusBadge
      tone={
        value === 'published' || value === 'completed'
          ? 'success'
          : value === 'live'
            ? 'live'
            : value === 'cancelled'
              ? 'error'
              : 'neutral'
      }
    >
      {t('status.' + value)}
    </StatusBadge>
  );
}
export function Choice({
  label,
  options,
  value,
  onChange,
  disabled,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  return (
    <Select
      label={label}
      placeholder={label}
      options={options}
      value={value}
      onValueChange={onChange}
      disabled={disabled}
    />
  );
}
export function PageMore({ more, busy, load }: { more: boolean; busy: boolean; load: () => void }) {
  const { t } = useSportsCopy();
  return (
    more && (
      <Button variant="secondary" loading={busy} onClick={load}>
        {t('more')}
      </Button>
    )
  );
}
export function TextField({
  name,
  label,
  value,
  required,
  type = 'text',
  maxLength,
  disabled,
}: {
  name: string;
  label: string;
  value?: string | number;
  required?: boolean;
  type?: string;
  maxLength?: number;
  disabled?: boolean;
}) {
  return (
    <label className="grid min-w-0 gap-2">
      {label}
      <Input
        name={name}
        type={type}
        defaultValue={value}
        required={required}
        maxLength={maxLength}
        disabled={disabled}
      />
    </label>
  );
}
export function BilingualFields({
  name,
  label,
  value,
  required,
  multiline,
}: {
  name: string;
  label: string;
  value?: { en: string; zh: string };
  required?: boolean;
  multiline?: boolean;
}) {
  const { t } = useSportsCopy();
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {(['en', 'zh'] as const).map((language) => {
        const field = {
          name: name + language,
          defaultValue: value?.[language],
          required,
          maxLength: multiline ? 2000 : 120,
        };
        return (
          <label className="grid min-w-0 gap-2" key={language}>
            {label} · {t(language)}
            {multiline ? <Textarea {...field} rows={3} /> : <Input {...field} />}
          </label>
        );
      })}
    </div>
  );
}

export interface ConfirmAction {
  label: string;
  reason?: boolean;
  schedule?: boolean;
  destructive?: boolean;
  run: (reason: string, schedule: string | null, requestId: string) => Promise<unknown>;
}
export function SportsConfirmation({
  action,
  onClose,
}: {
  action: ConfirmAction;
  onClose: () => void;
}) {
  const { t } = useSportsCopy();
  const mutation = useSportsMutation(onClose);
  const [receipt, setReceipt] = useState<{ id: string; values: string }>();
  const close = useCallback(() => {
    if (!mutation.isPending) onClose();
  }, [mutation.isPending, onClose]);
  function confirm(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const reason = textValue(data, 'reason');
    const schedule = campusInstant(textValue(data, 'schedule'));
    const values = JSON.stringify({ reason, schedule });
    const id = receipt?.values === values ? receipt.id : saveRequest();
    setReceipt({ id, values });
    mutation.mutate(() => action.run(reason, schedule, id));
  }
  return (
    <Dialog open title={action.label} onClose={close}>
      <form className="grid gap-4" onSubmit={confirm}>
        {action.reason && (
          <label className="grid gap-2">
            {t('reason')}
            <Textarea name="reason" required maxLength={300} />
          </label>
        )}
        {action.schedule && (
          <TextField name="schedule" label={t('scheduledAt')} type="datetime-local" required />
        )}
        {mutation.isError && <AccountError error={mutation.error} />}
        <div className="flex flex-wrap gap-3">
          <Button
            type="submit"
            variant={action.destructive ? 'destructive' : 'primary'}
            loading={mutation.isPending}
          >
            {t('confirm')}
          </Button>
          <Button type="button" variant="secondary" onClick={close}>
            {t('dismiss')}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
