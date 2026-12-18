import type { Category, Platform, Project } from '@/domain/types';
import { CATEGORY_LABELS, PLATFORM_LABELS } from '@/domain/labels';
import { cn } from '@/lib/cn';
import {
  Blocks,
  Bot,
  Cloud,
  Gamepad2,
  Globe,
  Monitor,
  Smartphone,
  Terminal,
  type LucideIcon,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Logo                                                                */
/* ------------------------------------------------------------------ */

export function LogoMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 32 32"
      fill="none"
      className={cn('h-7 w-7', className)}
      aria-hidden
      role="img"
    >
      <rect width="32" height="32" rx="9" fill="rgb(var(--brand))" />
      <path
        d="M11.5 10.2h7.4a3.1 3.1 0 0 1 0 6.2h-6"
        stroke="white"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <path
        d="M20.5 21.8h-7.4a3.1 3.1 0 0 1 0-6.2h6"
        stroke="white"
        strokeOpacity="0.72"
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      <circle cx="11.6" cy="10.2" r="1.9" fill="white" />
      <circle cx="20.4" cy="21.8" r="1.9" fill="white" fillOpacity="0.72" />
    </svg>
  );
}

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      {compact ? null : (
        <span className="flex flex-col leading-none">
          <span className="text-[0.9375rem] font-semibold tracking-tight text-ink">BetaSwap</span>
          <span className="mt-0.5 text-[0.625rem] font-medium uppercase tracking-[0.12em] text-ink-3">
            Beta marketplace
          </span>
        </span>
      )}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Category icons                                                      */
/* ------------------------------------------------------------------ */

const CATEGORY_ICONS: Record<Category, LucideIcon> = {
  'web-app': Globe,
  'mobile-app': Smartphone,
  game: Gamepad2,
  'desktop-app': Monitor,
  'ai-tool': Bot,
  saas: Cloud,
  'api-tool': Terminal,
  other: Blocks,
};

export function CategoryIcon({
  category,
  className,
}: {
  category: Category;
  className?: string;
}) {
  const Icon = CATEGORY_ICONS[category] ?? Blocks;
  return <Icon className={cn('h-4 w-4', className)} aria-hidden />;
}

export function CategoryChip({ project, className }: { project: Project; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md bg-surface-3/80 px-2 py-1 text-[0.6875rem] font-medium text-ink-2',
        className,
      )}
    >
      <CategoryIcon category={project.category} className="h-3 w-3" />
      {CATEGORY_LABELS[project.category]}
    </span>
  );
}

export function PlatformBadges({
  platforms,
  className,
  max = 4,
}: {
  platforms: Platform[];
  className?: string;
  max?: number;
}) {
  const unique = Array.from(new Set(platforms));
  return (
    <span className={cn('inline-flex flex-wrap items-center gap-1', className)}>
      {unique.slice(0, max).map((platform) => (
        <span
          key={platform}
          className="rounded border border-line bg-surface px-1.5 py-0.5 text-[0.625rem] font-medium text-ink-2"
        >
          {PLATFORM_LABELS[platform] ?? platform}
        </span>
      ))}
      {unique.length > max ? (
        <span className="text-[0.625rem] text-ink-3">+{unique.length - max}</span>
      ) : null}
    </span>
  );
}

/* ------------------------------------------------------------------ */
/* Generated cover art                                                 */
/* ------------------------------------------------------------------ */

function hashString(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash << 5) - hash + input.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash);
}

const PALETTES: [string, string, string][] = [
  ['#4f5bd5', '#8b7bff', '#22d3ee'],
  ['#0f766e', '#14b8a6', '#a3e635'],
  ['#9d174d', '#f472b6', '#fbbf24'],
  ['#1e3a8a', '#3b82f6', '#38bdf8'],
  ['#7c2d12', '#ea580c', '#facc15'],
  ['#4c1d95', '#8b5cf6', '#ec4899'],
  ['#134e4a', '#059669', '#fde68a'],
  ['#312e81', '#6366f1', '#f0abfc'],
];

export function coverPalette(seed: string): [string, string, string] {
  return PALETTES[hashString(seed) % PALETTES.length];
}

/**
 * Cover artwork is generated locally (no network, no broken images): a calm
 * two-tone gradient with an abstract orbital motif that varies per project.
 */
export function ProjectCover({
  project,
  className,
  showTitle = true,
}: {
  project: Project;
  className?: string;
  showTitle?: boolean;
}) {
  const [from, to, accent] = coverPalette(project.id + project.title);
  const seed = hashString(project.id);
  const embedded = project.media.find((m) => m.kind === 'image' && m.embedded);
  const remote = project.media.find(
    (m) => m.kind === 'image' && !m.embedded && m.url.startsWith('https://'),
  );
  const image = embedded?.url ?? remote?.url;

  return (
    <div
      className={cn(
        'relative isolate overflow-hidden rounded-xl bg-surface-3',
        className,
      )}
      style={{
        background: image
          ? undefined
          : `radial-gradient(120% 120% at 12% 8%, ${to} 0%, ${from} 46%, #141826 100%)`,
      }}
    >
      {image ? (
        <img
          src={image}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
          loading="lazy"
        />
      ) : (
        <svg
          className="absolute inset-0 h-full w-full"
          viewBox="0 0 400 200"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden
        >
          <defs>
            <pattern id={`dots-${seed}`} width="18" height="18" patternUnits="userSpaceOnUse">
              <circle cx="1.2" cy="1.2" r="1.2" fill="white" fillOpacity="0.14" />
            </pattern>
          </defs>
          <rect width="400" height="200" fill={`url(#dots-${seed})`} />
          <circle
            cx={60 + (seed % 90)}
            cy={40 + (seed % 40)}
            r={70 + (seed % 40)}
            fill="none"
            stroke={accent}
            strokeOpacity="0.45"
            strokeWidth="1.2"
          />
          <circle
            cx={300 - (seed % 60)}
            cy={150 - (seed % 50)}
            r={40 + (seed % 30)}
            fill="none"
            stroke="white"
            strokeOpacity="0.24"
            strokeWidth="1"
          />
          <path
            d={`M0 ${140 + (seed % 30)} Q 100 ${90 + (seed % 40)} 200 ${130 + (seed % 25)} T 400 ${
              110 + (seed % 30)
            }`}
            fill="none"
            stroke="white"
            strokeOpacity="0.16"
            strokeWidth="1.2"
          />
          <circle cx={310 - (seed % 40)} cy={44 + (seed % 20)} r="4" fill={accent} fillOpacity="0.9" />
        </svg>
      )}

      {/* Subtle bottom fade so text always reads. */}
      <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />

      {showTitle ? (
        <div className="relative flex h-full flex-col justify-end p-4">
          <p className="text-[0.625rem] font-medium uppercase tracking-[0.14em] text-white/70">
            {CATEGORY_LABELS[project.category]}
          </p>
          <p className="mt-1 line-clamp-2 text-lg font-semibold leading-tight text-white drop-shadow-sm">
            {project.title}
          </p>
        </div>
      ) : null}
    </div>
  );
}
