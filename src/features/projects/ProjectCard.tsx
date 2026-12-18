import { Link } from 'react-router-dom';
import { CalendarClock, Users, Star } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatRating } from '@/lib/format';
import { countdownLabel } from '@/lib/date';
import { ACCESS_SHORT, CATEGORY_LABELS } from '@/domain/labels';
import type { RoundAvailability } from '@/domain/rules';
import type { ProjectCardData } from '@/store/selectors';
import { Badge, DemoBadge, Stars } from '@/components/ui/primitives';
import { PlatformBadges, ProjectCover } from '@/components/brand';

const AVAILABILITY_LABEL: Record<RoundAvailability['state'], { label: string; tone: 'ok' | 'warn' | 'neutral' | 'danger' }> = {
  accepting: { label: 'เปิดรับ', tone: 'ok' },
  full: { label: 'เต็มแล้ว', tone: 'warn' },
  upcoming: { label: 'เร็ว ๆ นี้', tone: 'neutral' },
  expired: { label: 'หมดเขต', tone: 'neutral' },
  closed: { label: 'ปิดรับ', tone: 'neutral' },
  paused: { label: 'พักรับ', tone: 'warn' },
  archived: { label: 'เก็บถาวร', tone: 'danger' },
  draft: { label: 'ฉบับร่าง', tone: 'neutral' },
};

export function ProjectCard({
  data,
  compact = false,
  className,
}: {
  data: ProjectCardData;
  compact?: boolean;
  className?: string;
}) {
  const { project, openRound, availability } = data;
  const availabilityInfo = availability ? AVAILABILITY_LABEL[availability.state] : null;

  return (
    <article
      className={cn(
        'group surface-card flex flex-col overflow-hidden transition-shadow hover:shadow-pop',
        className,
      )}
    >
      <Link to={`/projects/${project.id}`} className="block focus-visible:outline-none">
        <ProjectCover
          project={project}
          showTitle={false}
          className={cn('w-full', compact ? 'h-28' : 'h-36', 'rounded-none rounded-t-2xl')}
        />
      </Link>

      <div className="flex flex-1 flex-col p-3.5">
        <div className="mb-1 flex flex-wrap items-center gap-1.5">
          <Badge tone="neutral">{CATEGORY_LABELS[project.category]}</Badge>
          <Badge tone={project.access === 'open' ? 'ok' : 'brand'}>
            {ACCESS_SHORT[project.access]}
          </Badge>
          {availabilityInfo ? (
            <Badge tone={availabilityInfo.tone}>{availabilityInfo.label}</Badge>
          ) : null}
          {data.demo ? <DemoBadge /> : null}
        </div>

        <h3 className="text-[0.9375rem] font-semibold leading-snug text-ink">
          <Link to={`/projects/${project.id}`} className="hover:text-brand">
            {project.title}
          </Link>
        </h3>
        <p className="mt-1 line-clamp-2 text-xs leading-5 text-ink-2">{project.tagline}</p>

        <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem] text-ink-3">
          <span className="inline-flex items-center gap-1">
            <Star className="h-3 w-3" aria-hidden />
            {data.ratingCount > 0 ? (
              <>
                <span className="font-medium text-ink-2">{formatRating(data.rating)}</span>(
                {data.ratingCount})
              </>
            ) : (
              'ยังไม่มีรีวิว'
            )}
          </span>
          <span className="inline-flex items-center gap-1">
            <Users className="h-3 w-3" aria-hidden />
            {data.testerCount} ผู้ทดสอบ
          </span>
          {openRound ? (
            <span className="inline-flex items-center gap-1">
              <CalendarClock className="h-3 w-3" aria-hidden />
              {countdownLabel(openRound.endsAt)}
            </span>
          ) : null}
        </div>

        <div className="mt-2.5 flex items-center justify-between gap-2">
          <PlatformBadges platforms={project.platforms} max={3} />
          <Stars rating={data.rating} size={11} className="shrink-0" />
        </div>

        {openRound ? (
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-line pt-2.5 text-[0.6875rem]">
            <span className="truncate text-ink-3">
              รอบที่ {openRound.number} · {openRound.name}
            </span>
            <span
              className={cn(
                'shrink-0 font-medium',
                data.slotsLeft === 0 ? 'text-warn' : 'text-ok',
              )}
            >
              {data.slotsLeft === 0
                ? 'เต็ม'
                : `เหลือ ${data.slotsLeft}/${openRound.slots}`}
            </span>
          </div>
        ) : null}

        {data.hasJoined || data.hasPending ? (
          <div className="mt-2">
            <Badge tone={data.hasJoined ? 'ok' : 'warn'}>
              {data.hasJoined ? 'คุณเข้าร่วมแล้ว' : 'รอผลใบสมัคร'}
            </Badge>
          </div>
        ) : null}
      </div>
    </article>
  );
}
