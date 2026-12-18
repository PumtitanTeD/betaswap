import { forwardRef, type ComponentPropsWithoutRef, type ReactNode } from 'react';
import { Link, type LinkProps } from 'react-router-dom';
import { Loader2, Star } from 'lucide-react';
import { cn } from '@/lib/cn';
import { initials } from '@/lib/id';
import type { LocalUser } from '@/domain/types';
import { percent } from '@/lib/format';

/* ------------------------------------------------------------------ */
/* Buttons                                                             */
/* ------------------------------------------------------------------ */

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft' | 'link';
type Size = 'sm' | 'md' | 'lg';

const VARIANTS: Record<Variant, string> = {
  primary:
    'bg-brand text-white shadow-sm hover:bg-brand/90 active:bg-brand/95 disabled:bg-brand/50',
  secondary:
    'border border-line bg-surface text-ink hover:bg-surface-3 active:bg-surface-3/80 disabled:text-ink-3',
  ghost: 'text-ink-2 hover:bg-surface-3 hover:text-ink disabled:text-ink-3',
  danger: 'bg-danger text-white hover:bg-danger/90 disabled:bg-danger/50',
  soft: 'bg-brand-soft text-brand-ink hover:bg-brand-soft/70',
  link: 'text-brand hover:underline underline-offset-4 px-0 h-auto',
};

const SIZES: Record<Size, string> = {
  sm: 'h-8 px-3 text-[0.8125rem] gap-1.5 rounded-lg',
  md: 'h-10 px-4 text-sm gap-2 rounded-xl',
  lg: 'h-12 px-5 text-[0.9375rem] gap-2 rounded-xl',
};

export function buttonClasses(
  variant: Variant = 'secondary',
  size: Size = 'md',
  className?: string,
): string {
  return cn(
    'inline-flex select-none items-center justify-center whitespace-nowrap font-medium transition-colors duration-150 disabled:cursor-not-allowed',
    variant !== 'link' && SIZES[size],
    VARIANTS[variant],
    className,
  );
}

export interface ButtonProps extends ComponentPropsWithoutRef<'button'> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = 'secondary', size = 'md', loading, leftIcon, rightIcon, className, children, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={rest.type ?? 'button'}
      className={buttonClasses(variant, size, className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : leftIcon}
      {children}
      {rightIcon}
    </button>
  );
});

export function LinkButton({
  variant = 'secondary',
  size = 'md',
  className,
  children,
  ...rest
}: LinkProps & { variant?: Variant; size?: Size; className?: string; children: ReactNode }) {
  return (
    <Link className={buttonClasses(variant, size, className)} {...rest}>
      {children}
    </Link>
  );
}

export const IconButton = forwardRef<
  HTMLButtonElement,
  ComponentPropsWithoutRef<'button'> & { label: string; size?: 'sm' | 'md' }
>(function IconButton({ label, className, size = 'md', children, ...rest }, ref) {
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink disabled:cursor-not-allowed disabled:opacity-50',
        size === 'sm' ? 'h-7 w-7' : 'h-9 w-9',
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ------------------------------------------------------------------ */
/* Badges                                                              */
/* ------------------------------------------------------------------ */

export type Tone = 'neutral' | 'ok' | 'warn' | 'danger' | 'brand' | 'accent';

const TONE_CLASSES: Record<Tone, string> = {
  neutral: 'bg-surface-3 text-ink-2 border-line',
  ok: 'bg-ok/10 text-ok border-ok/25',
  warn: 'bg-warn/10 text-warn border-warn/25',
  danger: 'bg-danger/10 text-danger border-danger/25',
  brand: 'bg-brand-soft text-brand-ink border-brand/20',
  accent: 'bg-accent/10 text-accent border-accent/25',
};

export function Badge({
  tone = 'neutral',
  children,
  className,
  icon,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
  icon?: ReactNode;
}) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] font-medium leading-5',
        TONE_CLASSES[tone],
        className,
      )}
    >
      {icon}
      {children}
    </span>
  );
}

export function DemoBadge({ className }: { className?: string }) {
  return (
    <span
      title="ข้อมูลตัวอย่างที่สร้างไว้ในเครื่อง (ไม่ใช่ผู้ใช้จริง)"
      className={cn(
        'inline-flex items-center gap-1 rounded-full border border-dashed border-line px-1.5 py-px text-[0.625rem] font-medium uppercase tracking-wide text-ink-3',
        className,
      )}
    >
      DEMO
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Surfaces                                                            */
/* ------------------------------------------------------------------ */

export function Card({
  className,
  children,
  as: As = 'section',
  ...rest
}: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' } & ComponentPropsWithoutRef<'div'>) {
  return (
    <As className={cn('surface-card', className)} {...rest}>
      {children}
    </As>
  );
}

export function CardHeader({
  title,
  description,
  action,
  className,
}: {
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-3 border-b border-line px-5 py-4', className)}>
      <div className="min-w-0">
        <h2 className="truncate text-[0.9375rem] font-semibold text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-xs text-ink-3">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  description,
  action,
}: {
  eyebrow?: string;
  title: ReactNode;
  description?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-ink-3">
            {eyebrow}
          </p>
        ) : null}
        <h1 className="text-xl font-semibold tracking-tight text-ink sm:text-2xl">{title}</h1>
        {description ? <p className="mt-1 max-w-2xl text-sm text-ink-2">{description}</p> : null}
      </div>
      {action}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Avatar                                                              */
/* ------------------------------------------------------------------ */

const AVATAR_SIZES = {
  xs: 'h-6 w-6 text-[0.5625rem]',
  sm: 'h-8 w-8 text-[0.6875rem]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-14 w-14 text-sm',
  xl: 'h-20 w-20 text-lg',
} as const;

export function Avatar({
  user,
  size = 'md',
  className,
  showDemoRing = true,
}: {
  user: LocalUser | undefined;
  size?: keyof typeof AVATAR_SIZES;
  className?: string;
  showDemoRing?: boolean;
}) {
  const name = user?.displayName ?? '?';
  return (
    <span
      className={cn(
        'inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ring-1 ring-inset ring-black/5',
        AVATAR_SIZES[size],
        showDemoRing && user?.isDemo && 'ring-2 ring-offset-2 ring-offset-surface ring-line',
        className,
      )}
      style={{ backgroundColor: user?.avatarColor ?? '#6b7280' }}
      aria-hidden
    >
      {initials(name)}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Progress, stats, stars, empty states                                */
/* ------------------------------------------------------------------ */

export function ProgressBar({
  value,
  total,
  tone = 'brand',
  className,
  label,
}: {
  value: number;
  total?: number;
  tone?: 'brand' | 'ok' | 'warn';
  className?: string;
  label?: string;
}) {
  const pct = total !== undefined ? percent(value, total) : Math.min(100, Math.max(0, value));
  const barTone =
    tone === 'ok' ? 'bg-ok' : tone === 'warn' ? 'bg-warn' : 'bg-brand';
  return (
    <div
      className={cn('h-1.5 w-full overflow-hidden rounded-full bg-surface-3', className)}
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-label={label ?? 'ความคืบหน้า'}
    >
      <div
        className={cn('h-full rounded-full transition-[width] duration-500', barTone)}
        style={{ width: `${pct}%` }}
      />
    </div>
  );
}

export function StatTile({
  label,
  value,
  hint,
  icon,
  tone = 'default',
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: 'default' | 'brand' | 'ok' | 'warn';
}) {
  const toneRing =
    tone === 'brand'
      ? 'bg-brand-soft text-brand-ink'
      : tone === 'ok'
        ? 'bg-ok/10 text-ok'
        : tone === 'warn'
          ? 'bg-warn/10 text-warn'
          : 'bg-surface-3 text-ink-2';
  return (
    <div className="surface-card p-4">
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium text-ink-3">{label}</p>
        {icon ? <span className={cn('rounded-lg p-1.5', toneRing)}>{icon}</span> : null}
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums tracking-tight text-ink">{value}</p>
      {hint ? <p className="mt-1 text-xs text-ink-3">{hint}</p> : null}
    </div>
  );
}

export function Stars({
  rating,
  size = 14,
  className,
}: {
  rating: number;
  size?: number;
  className?: string;
}) {
  return (
    <span className={cn('inline-flex items-center gap-0.5', className)} aria-label={`${rating.toFixed(1)} จาก 5 ดาว`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          width={size}
          height={size}
          className={cn(
            i <= Math.round(rating) ? 'fill-warn text-warn' : 'fill-transparent text-ink-3/50',
          )}
          aria-hidden
        />
      ))}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-surface/60 px-6 py-10 text-center',
        className,
      )}
    >
      {icon ? (
        <span className="mb-3 flex h-11 w-11 items-center justify-center rounded-full bg-surface-3 text-ink-3">
          {icon}
        </span>
      ) : null}
      <p className="text-sm font-medium text-ink">{title}</p>
      {description ? <p className="mt-1 max-w-md text-xs leading-5 text-ink-3">{description}</p> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg bg-surface-3', className)}>
      <div className="absolute inset-0 -translate-x-full animate-[shimmer_1.6s_infinite] bg-gradient-to-r from-transparent via-white/40 to-transparent dark:via-white/10" />
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-t border-line', className)} />;
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded border border-line bg-surface-3 px-1.5 py-0.5 font-mono text-[0.625rem] text-ink-2">
      {children}
    </kbd>
  );
}

/** Small inline "label: value" row used across detail pages. */
export function MetaRow({
  label,
  children,
  className,
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-start justify-between gap-3 py-2 text-sm', className)}>
      <span className="shrink-0 text-ink-3">{label}</span>
      <span className="text-right font-medium text-ink">{children}</span>
    </div>
  );
}
