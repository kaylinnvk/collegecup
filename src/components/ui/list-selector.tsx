import { Check } from 'lucide-react';
import type { SelectOption } from './select';
import { cn } from '@/lib/cn';

export function ListSelector({
  options,
  value,
  onValueChange,
  multiple = false,
  density = 'comfortable',
  orientation = 'vertical',
}: {
  options: SelectOption[];
  value: string | string[];
  onValueChange: (value: string | string[]) => void;
  multiple?: boolean;
  density?: 'compact' | 'comfortable';
  orientation?: 'vertical' | 'horizontal';
}) {
  const selected = Array.isArray(value) ? value : [value];
  const toggle = (next: string) => {
    if (!multiple) return onValueChange(next);
    onValueChange(
      selected.includes(next) ? selected.filter((item) => item !== next) : [...selected, next],
    );
  };
  return (
    <div
      className={cn('list-selector', `list-selector--${density}`, `list-selector--${orientation}`)}
      role={multiple ? 'group' : 'radiogroup'}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          role={multiple ? 'checkbox' : 'radio'}
          aria-checked={selected.includes(option.value)}
          className={cn('list-selector__option', selected.includes(option.value) && 'is-selected')}
          disabled={option.disabled}
          onClick={() => toggle(option.value)}
        >
          {option.leading}
          <span>
            <strong>{option.label}</strong>
            {option.description && <small>{option.description}</small>}
          </span>
          <i aria-hidden="true">{selected.includes(option.value) && <Check />}</i>
        </button>
      ))}
    </div>
  );
}
