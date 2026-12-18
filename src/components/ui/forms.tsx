import {
  Children,
  cloneElement,
  forwardRef,
  isValidElement,
  useId,
  type ComponentPropsWithoutRef,
  type ReactElement,
  type ReactNode,
  type TextareaHTMLAttributes,
} from 'react';
import { X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { Button } from './primitives';

/* ------------------------------------------------------------------ */
/* Field wrapper                                                       */
/* ------------------------------------------------------------------ */

export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  children,
  className,
  description,
}: {
  label?: ReactNode;
  hint?: ReactNode;
  error?: string | null;
  required?: boolean;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
  description?: ReactNode;
}) {
  const labelId = useId();
  const items = Children.toArray(children);

  /**
   * When a Field wraps exactly one control we attach `aria-labelledby` to it so
   * screen readers and test locators resolve the visible label. Explicit
   * `htmlFor` still wins for callers that manage ids themselves.
   */
  const linked =
    !htmlFor && items.length === 1 && isValidElement(items[0])
      ? cloneElement(items[0] as ReactElement<{ 'aria-labelledby'?: string }>, {
          'aria-labelledby': labelId,
        })
      : children;

  return (
    <div className={cn('space-y-1.5', className)}>
      {label ? (
        <label
          id={labelId}
          htmlFor={htmlFor}
          className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink"
        >
          {label}
          {required ? (
            <span className="text-danger" aria-hidden>
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {description ? <p className="text-xs leading-5 text-ink-3">{description}</p> : null}
      {linked}
      {error ? (
        <p className="text-xs font-medium text-danger" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

const CONTROL =
  'w-full rounded-xl border bg-surface px-3 text-sm text-ink placeholder:text-ink-3/80 transition-colors focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand/20 disabled:cursor-not-allowed disabled:bg-surface-3 disabled:text-ink-3';

export const Input = forwardRef<HTMLInputElement, ComponentPropsWithoutRef<'input'> & { invalid?: boolean }>(
  function Input({ className, invalid, ...rest }, ref) {
    return (
      <input
        ref={ref}
        className={cn(CONTROL, 'h-10', invalid ? 'border-danger' : 'border-line', className)}
        aria-invalid={invalid || undefined}
        {...rest}
      />
    );
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean }
>(function Textarea({ className, invalid, rows = 4, ...rest }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(CONTROL, 'py-2 leading-6', invalid ? 'border-danger' : 'border-line', className)}
      aria-invalid={invalid || undefined}
      {...rest}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  ComponentPropsWithoutRef<'select'> & { invalid?: boolean }
>(function Select({ className, invalid, children, ...rest }, ref) {
  return (
    <select
      ref={ref}
      className={cn(CONTROL, 'h-10 pr-8', invalid ? 'border-danger' : 'border-line', className)}
      aria-invalid={invalid || undefined}
      {...rest}
    >
      {children}
    </select>
  );
});

export function Checkbox({
  checked,
  onChange,
  label,
  description,
  disabled,
  className,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn('flex items-start gap-2.5', className)}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border-line text-brand accent-[rgb(var(--brand))] focus:ring-brand/30"
      />
      <div className="text-sm leading-5">
        <label htmlFor={id} className={cn('cursor-pointer font-medium text-ink', disabled && 'text-ink-3')}>
          {label}
        </label>
        {description ? <p className="mt-0.5 text-xs leading-5 text-ink-3">{description}</p> : null}
      </div>
    </div>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (value: boolean) => void;
  label: string;
  disabled?: boolean;
  id?: string;
}) {
  const autoId = useId();
  const switchId = id ?? autoId;
  return (
    <div className="flex items-center gap-2.5">
      <button
        type="button"
        role="switch"
        id={switchId}
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          'relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors disabled:opacity-50',
          checked ? 'bg-brand' : 'bg-surface-3 ring-1 ring-inset ring-line',
        )}
      >
        <span
          className={cn(
            'inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform',
            checked ? 'translate-x-4' : 'translate-x-0.5',
          )}
        />
      </button>
      <label htmlFor={switchId} className="cursor-pointer text-[0.8125rem] font-medium text-ink">
        {label}
      </label>
    </div>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className,
  ariaLabel,
}: {
  options: { value: T; label: ReactNode; icon?: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
  ariaLabel?: string;
}) {
  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        'inline-flex flex-wrap items-center gap-1 rounded-xl border border-line bg-surface-2 p-1',
        className,
      )}
    >
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex items-center gap-1.5 rounded-lg font-medium transition-colors',
              size === 'sm' ? 'h-7 px-2.5 text-xs' : 'h-8 px-3 text-[0.8125rem]',
              active
                ? 'bg-surface text-ink shadow-sm ring-1 ring-line'
                : 'text-ink-2 hover:text-ink',
            )}
          >
            {option.icon}
            {option.label}
          </button>
        );
      })}
    </div>
  );
}

export function TagInput({
  value,
  onChange,
  placeholder,
  max = 8,
  suggestions = [],
  id,
}: {
  value: string[];
  onChange: (value: string[]) => void;
  placeholder?: string;
  max?: number;
  suggestions?: string[];
  id?: string;
}) {
  const inputId = useId();
  const handleAdd = (raw: string) => {
    const tag = raw.trim();
    if (!tag) return;
    if (value.length >= max) return;
    if (value.some((v) => v.toLowerCase() === tag.toLowerCase())) return;
    onChange([...value, tag]);
  };
  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-line bg-surface px-2 py-1.5 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
        {value.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 rounded-md bg-surface-3 px-2 py-1 text-xs text-ink-2"
          >
            {tag}
            <button
              type="button"
              aria-label={`ลบ ${tag}`}
              onClick={() => onChange(value.filter((v) => v !== tag))}
              className="text-ink-3 hover:text-danger"
            >
              <X className="h-3 w-3" />
            </button>
          </span>
        ))}
        <input
          id={id ?? inputId}
          className="h-7 min-w-[8rem] flex-1 bg-transparent px-1 text-sm text-ink outline-none placeholder:text-ink-3"
          placeholder={value.length >= max ? `เพิ่มได้สูงสุด ${max} แท็ก` : placeholder}
          disabled={value.length >= max}
          onKeyDown={(event) => {
            if (event.key === 'Enter' || event.key === ',') {
              event.preventDefault();
              handleAdd(event.currentTarget.value);
              event.currentTarget.value = '';
            } else if (event.key === 'Backspace' && event.currentTarget.value === '' && value.length > 0) {
              onChange(value.slice(0, -1));
            }
          }}
        />
      </div>
      {suggestions.length > 0 && value.length < max ? (
        <div className="flex flex-wrap gap-1.5">
          {suggestions
            .filter((s) => !value.some((v) => v.toLowerCase() === s.toLowerCase()))
            .slice(0, 6)
            .map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => handleAdd(s)}
                className="rounded-full border border-dashed border-line px-2 py-0.5 text-xs text-ink-3 transition-colors hover:border-brand hover:text-brand"
              >
                + {s}
              </button>
            ))}
        </div>
      ) : null}
    </div>
  );
}

export function StarsInput({
  value,
  onChange,
  label = 'คะแนน',
}: {
  value: number;
  onChange: (value: number) => void;
  label?: string;
}) {
  return (
    <div className="flex items-center gap-2" role="radiogroup" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => (
        <button
          key={star}
          type="button"
          role="radio"
          aria-checked={value === star}
          aria-label={`${star} ดาว`}
          onClick={() => onChange(star)}
          className={cn(
            'text-2xl leading-none transition-transform hover:scale-110',
            star <= value ? 'text-warn' : 'text-ink-3/40 hover:text-warn/60',
          )}
        >
          ★
        </button>
      ))}
      <span className="ml-1 text-xs text-ink-3">{value > 0 ? `${value} / 5` : 'ยังไม่ให้คะแนน'}</span>
    </div>
  );
}

/** Inline form-level error banner. */
export function FormAlert({
  tone = 'danger',
  title,
  children,
}: {
  tone?: 'danger' | 'warn' | 'ok' | 'info';
  title?: string;
  children: ReactNode;
}) {
  const classes =
    tone === 'danger'
      ? 'border-danger/30 bg-danger/5 text-danger'
      : tone === 'warn'
        ? 'border-warn/30 bg-warn/5 text-warn'
        : tone === 'ok'
          ? 'border-ok/30 bg-ok/5 text-ok'
          : 'border-brand/25 bg-brand-soft text-brand-ink';
  return (
    <div className={cn('rounded-xl border px-3 py-2 text-xs leading-5', classes)}>
      {title ? <p className="font-semibold">{title}</p> : null}
      {children}
    </div>
  );
}

export function FormFooter({
  onCancel,
  cancelLabel = 'ยกเลิก',
  submitLabel = 'บันทึก',
  submitType = 'submit',
  loading,
  disabled,
  extra,
}: {
  onCancel?: () => void;
  cancelLabel?: string;
  submitLabel?: string;
  submitType?: 'submit' | 'button';
  loading?: boolean;
  disabled?: boolean;
  extra?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2 border-t border-line pt-4">
      {extra}
      {onCancel ? (
        <Button variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </Button>
      ) : null}
      <Button type={submitType} variant="primary" loading={loading} disabled={disabled}>
        {submitLabel}
      </Button>
    </div>
  );
}
