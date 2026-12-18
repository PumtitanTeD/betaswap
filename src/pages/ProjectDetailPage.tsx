import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flag,
  Lock,
  Megaphone,
  MessageSquare,
  Settings2,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { countdownLabel, formatDate, timeAgo } from '@/lib/date';
import { formatRating } from '@/lib/format';
import {
  ACCESS_SHORT,
  CATEGORY_LABELS,
  PLATFORM_LABELS,
  ROUND_STATUS_LABELS,
  SEVERITY_LABELS,
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_STATUS_TONE,
} from '@/domain/labels';
import { membershipFor, projectRating, roundAvailability, slotsRemaining, userStats } from '@/domain/rules';
import { safeUrl, isSafeMediaUrl } from '@/lib/url';
import type { PostKind } from '@/domain/types';
import { findUser, projectCards, roundsFor } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  DemoBadge,
  EmptyState,
  MetaRow,
  ProgressBar,
  SectionHeading,
  Stars,
} from '@/components/ui/primitives';
import { Field, Select, Textarea } from '@/components/ui/forms';
import { ProjectCover, PlatformBadges, CategoryChip } from '@/components/brand';
import { ProjectCard } from '@/features/projects/ProjectCard';
import { JoinPanel } from '@/features/projects/JoinPanel';
import { ChatThread } from '@/features/messaging/Chat';
import { PostCard } from '@/features/feed/PostCard';
import { ReportDialog } from '@/features/moderation/ReportDialog';
import { NotFoundPage } from '@/pages/NotFoundPage';

type Tab = 'overview' | 'rounds' | 'reviews' | 'discussions' | 'chat' | 'announcements';

const TAB_LABELS: Record<Tab, string> = {
  overview: 'ภาพรวม',
  rounds: 'รอบทดสอบ',
  reviews: 'รีวิว',
  discussions: 'กระดานสนทนา',
  chat: 'แชท',
  announcements: 'ประกาศ',
};

export function ProjectDetailPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const db = useAppStore((state) => state.db);
  const viewerId = useAppStore((state) => state.settings.activePersonaId);
  const follow = useAppStore((state) => state.follow);
  const createPost = useAppStore((state) => state.createPost);
  const pushToast = useAppStore((state) => state.pushToast);
  const readConversation = useAppStore((state) => state.readConversation);

  const project = db.projects.find((p) => p.id === projectId);
  const viewer = findUser(db, viewerId);
  const rounds = useMemo(() => (project ? roundsFor(db, project.id) : []), [db, project]);
  const [reportOpen, setReportOpen] = useState(false);
  const [postBody, setPostBody] = useState('');
  const [postKind, setPostKind] = useState<PostKind>('question');

  const requestedRoundId = searchParams.get('round');
  const activeRound =
    rounds.find((r) => r.id === requestedRoundId) ??
    rounds.find((r) => roundAvailability(db, project!, r).state === 'accepting') ??
    rounds[rounds.length - 1];

  const tabParam = (searchParams.get('tab') as Tab | null) ?? 'overview';
  const tab: Tab = TAB_LABELS[tabParam] ? tabParam : 'overview';

  const owner = findUser(db, project?.ownerId);
  const isOwner = !!project && project.ownerId === viewerId;
  const isMember = !!activeRound && !!viewer && !!membershipFor(db, viewer.id, activeRound.id);
  const canSeeChat = isOwner || isMember;
  const rating = project ? projectRating(db, project.id) : { average: 0, count: 0 };
  const followed = db.follows.some(
    (f) => f.userId === viewerId && f.targetType === 'project' && f.targetId === project?.id,
  );

  useEffect(() => {
    if (!project) return;
    if (tab === 'chat' && activeRound) {
      const conversation = db.conversations.find(
        (c) => c.projectId === project.id && c.roundId === activeRound.id,
      );
      if (conversation && canSeeChat) readConversation(conversation.id);
    }
  }, [tab, project, activeRound, db.conversations, canSeeChat, readConversation]);

  if (!project || !viewer) return <NotFoundPage />;

  const hasProjectAccess =
    isOwner ||
    db.team.some((t) => t.projectId === project.id && t.userId === viewerId) ||
    db.memberships.some(
      (m) => m.projectId === project.id && m.userId === viewerId && m.status !== 'removed',
    );

  const setTab = (next: Tab) => {
    const params = new URLSearchParams(searchParams);
    params.set('tab', next);
    setSearchParams(params, { replace: true });
  };

  const setRound = (roundId: string) => {
    const params = new URLSearchParams(searchParams);
    params.set('round', roundId);
    setSearchParams(params, { replace: true });
  };

  const projectPosts = db.posts
    .filter((p) => p.projectId === project.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const announcements = db.announcements
    .filter((a) => a.projectId === project.id)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const reviews = db.reviews
    .filter((r) => r.projectId === project.id && r.status !== 'rejected')
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const bugs = db.bugReports.filter((b) => b.projectId === project.id && b.status === 'accepted');
  const related = projectCards(db, viewerId)
    .filter(
      (card) =>
        card.project.id !== project.id &&
        card.project.status === 'published' &&
        (card.project.category === project.category ||
          card.project.tags.some((tag) => project.tags.includes(tag))),
    )
    .slice(0, 3);

  const team = db.team
    .filter((t) => t.projectId === project.id)
    .map((t) => ({ member: t, user: findUser(db, t.userId) }));

  const website = safeUrl(project.links.website);
  const earlyAccess = safeUrl(project.links.earlyAccess);
  const download = safeUrl(project.links.download);

  const stats = userStats(db, viewer.id);

  return (
    <div className="space-y-4">
      <button
        type="button"
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> ย้อนกลับ
      </button>

      <div className="surface-card overflow-hidden">
        <ProjectCover project={project} showTitle={false} className="h-36 w-full rounded-none sm:h-48" />
        <div className="px-4 pb-4 sm:px-5">
          <div className="-mt-8 flex flex-wrap items-end justify-between gap-3 sm:-mt-10">
            <div className="flex items-end gap-3">
              <div className="relative z-10 flex h-16 w-16 items-center justify-center rounded-2xl border-4 border-surface bg-surface text-2xl font-semibold text-ink shadow-card sm:h-20 sm:w-20">
                {project.title.slice(0, 1).toUpperCase()}
              </div>
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <CategoryChip project={project} />
                  <Badge tone={project.access === 'open' ? 'ok' : 'brand'}>
                    {ACCESS_SHORT[project.access]}
                  </Badge>
                  {project.status !== 'published' ? (
                    <Badge tone="warn">{project.status === 'draft' ? 'ฉบับร่าง' : 'ไม่เปิดรับ'}</Badge>
                  ) : null}
                  {owner?.isDemo ? <DemoBadge /> : null}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 pb-1">
              <Button
                size="sm"
                variant={followed ? 'soft' : 'secondary'}
                onClick={() => follow('project', project.id)}
                leftIcon={<Bell className="h-3.5 w-3.5" />}
              >
                {followed ? 'ติดตามอยู่' : 'ติดตาม'}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(window.location.href);
                    pushToast('success', 'คัดลอกลิงก์แล้ว');
                  } catch {
                    pushToast('error', 'คัดลอกลิงก์ไม่สำเร็จ', 'เบราว์เซอร์ไม่อนุญาตให้เข้าถึง clipboard');
                  }
                }}
                leftIcon={<Copy className="h-3.5 w-3.5" />}
              >
                แชร์
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setReportOpen(true)}
                leftIcon={<Flag className="h-3.5 w-3.5" />}
              >
                รายงาน
              </Button>
              {isOwner ? (
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => navigate(`/developer/projects/${project.id}`)}
                  leftIcon={<Settings2 className="h-3.5 w-3.5" />}
                >
                  จัดการโปรเจกต์
                </Button>
              ) : null}
            </div>
          </div>

          <h1 className="mt-4 text-2xl font-semibold tracking-tight text-ink">{project.title}</h1>
          <p className="mt-1 max-w-2xl text-sm leading-6 text-ink-2">{project.tagline}</p>

          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-3">
            <Link
              to={`/users/${owner?.handle ?? ''}`}
              className="inline-flex items-center gap-1.5 hover:text-ink"
            >
              <Avatar user={owner} size="xs" /> {owner?.displayName}
            </Link>
            <span className="inline-flex items-center gap-1">
              <Stars rating={rating.average} size={12} />
              {rating.count > 0 ? `${formatRating(rating.average)} (${rating.count} รีวิว)` : 'ยังไม่มีรีวิว'}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              {new Set(
                db.memberships
                  .filter((m) => m.projectId === project.id && m.status !== 'removed')
                  .map((m) => m.userId),
              ).size}{' '}
              ผู้ทดสอบ
            </span>
            <span className="inline-flex items-center gap-1">
              <MessageSquare className="h-3.5 w-3.5" /> {projectPosts.length} กระทู้
            </span>
            <PlatformBadges platforms={project.platforms} />
          </div>
        </div>
      </div>

      {/* Mobile keeps the join CTA above the fold (the rail is below the content). */}
      {!isOwner && activeRound ? (
        <div className="lg:hidden">
          <Card className="p-4">
            <JoinPanel project={project} round={activeRound} user={viewer} />
          </Card>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-1 border-b border-line pb-px">
        {(Object.keys(TAB_LABELS) as Tab[]).map((key) => {
          if (key === 'chat' && !canSeeChat) return null;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cn(
                'shrink-0 border-b-2 px-3 py-2 text-[0.8125rem] font-medium transition-colors',
                tab === key
                  ? 'border-brand text-brand'
                  : 'border-transparent text-ink-3 hover:text-ink',
              )}
            >
              {TAB_LABELS[key]}
              {key === 'announcements' && announcements.length > 0 ? (
                <span className="ml-1 text-[0.625rem] text-ink-3">({announcements.length})</span>
              ) : null}
            </button>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          {tab === 'overview' ? (
            <>
              <Card>
                <CardHeader title="เกี่ยวกับโปรเจกต์" description={CATEGORY_LABELS[project.category]} />
                <div className="space-y-3 p-5">
                  <p className="whitespace-pre-line text-[0.875rem] leading-7 text-ink-2">
                    {project.description}
                  </p>

                  <div className="flex flex-wrap gap-1.5">
                    {project.tags.map((tag) => (
                      <span
                        key={tag}
                        className="rounded-md bg-surface-3 px-2 py-1 text-xs text-ink-2"
                      >
                        #{tag}
                      </span>
                    ))}
                  </div>

                  {project.media.length > 0 ? (
                    <div className="border-t border-line pt-3">
                      <p className="mb-2 text-xs font-medium text-ink">สื่อประกอบ</p>
                      <div className="flex flex-wrap gap-2">
                        {project.media.map((item) => {
                          if (item.kind === 'image' && isSafeMediaUrl(item.url)) {
                            return (
                              <a
                                key={item.id}
                                href={item.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="block overflow-hidden rounded-lg border border-line"
                              >
                                <img
                                  src={item.url}
                                  alt={item.caption || 'ภาพประกอบโปรเจกต์'}
                                  className="h-24 w-36 object-cover"
                                  loading="lazy"
                                />
                              </a>
                            );
                          }
                          const safe = safeUrl(item.url);
                          if (!safe) return null;
                          return (
                            <a
                              key={item.id}
                              href={safe.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-xs text-ink-2 hover:bg-surface-3"
                            >
                              <ExternalLink className="h-3 w-3" />
                              {item.caption || item.url}
                            </a>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}

                  {(website || download || earlyAccess) && (
                    <div className="flex flex-wrap gap-2 border-t border-line pt-3">
                      {website ? (
                        <a
                          href={website.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink-2 hover:bg-surface-3"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> เว็บไซต์
                        </a>
                      ) : null}
                      {download ? (
                        <a
                          href={download.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink-2 hover:bg-surface-3"
                        >
                          <ExternalLink className="h-3.5 w-3.5" /> ดาวน์โหลด
                        </a>
                      ) : null}
                      {earlyAccess ? (
                        hasProjectAccess ? (
                          <a
                            href={earlyAccess.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line px-3 text-xs font-medium text-ink-2 hover:bg-surface-3"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" /> Early access
                          </a>
                        ) : (
                          <span
                            title="ลิงก์ Early access แสดงเฉพาะเจ้าของ ทีม และผู้ทดสอบที่เข้าร่วมแล้ว"
                            className="inline-flex h-9 cursor-not-allowed items-center gap-1.5 rounded-lg border border-dashed border-line px-3 text-xs font-medium text-ink-3"
                          >
                            <Lock className="h-3.5 w-3.5" /> Early access (ผู้ทดสอบเท่านั้น)
                          </span>
                        )
                      ) : null}
                    </div>
                  )}
                </div>
              </Card>

              {activeRound ? (
                <Card>
                  <CardHeader
                    title="สิ่งที่ต้องทำในรอบนี้"
                    description={`${activeRound.name} · ปิดรับ ${countdownLabel(activeRound.endsAt)}`}
                  />
                  <div className="space-y-3 p-5">
                    <p className="whitespace-pre-line text-sm leading-6 text-ink-2">
                      {activeRound.instructions}
                    </p>
                    {db.testCases.filter((tc) => tc.roundId === activeRound.id).length > 0 ? (
                      <div className="rounded-xl border border-line bg-surface-2 p-3">
                        <p className="mb-2 text-xs font-medium text-ink">
                          เช็กลิสต์ทดสอบ ({db.testCases.filter((t) => t.roundId === activeRound.id).length} ข้อ)
                        </p>
                        <ul className="space-y-1.5">
                          {db.testCases
                            .filter((tc) => tc.roundId === activeRound.id)
                            .sort((a, b) => a.order - b.order)
                            .map((testCase) => (
                              <li key={testCase.id} className="flex items-start gap-2 text-xs text-ink-2">
                                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand/60" />
                                <span>
                                  {testCase.title}
                                  {testCase.required ? (
                                    <span className="ml-1 text-[0.625rem] text-danger">จำเป็น</span>
                                  ) : null}
                                  {testCase.description ? (
                                    <span className="block text-[0.6875rem] text-ink-3">
                                      {testCase.description}
                                    </span>
                                  ) : null}
                                </span>
                              </li>
                            ))}
                        </ul>
                      </div>
                    ) : null}
                  </div>
                </Card>
              ) : null}

              <Card>
                <CardHeader title="ทีมโปรเจกต์" description="ผู้ดูแลที่ตอบคำถามในชุมชน" />
                <ul className="divide-y divide-line">
                  {team.map(({ member, user }) => (
                    <li key={member.id} className="flex items-center gap-3 px-5 py-3">
                      <Avatar user={user} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink">
                          {user?.displayName}
                          {user?.isDemo ? <DemoBadge /> : null}
                        </p>
                        <p className="text-[0.6875rem] text-ink-3">{user?.headline}</p>
                      </div>
                      <Badge tone="neutral">{member.role}</Badge>
                    </li>
                  ))}
                </ul>
              </Card>

              {related.length > 0 ? (
                <section>
                  <SectionHeading title="โปรเจกต์ที่ใกล้เคียง" />
                  <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                    {related.map((card) => (
                      <ProjectCard key={card.project.id} data={card} compact />
                    ))}
                  </div>
                </section>
              ) : null}
            </>
          ) : null}

          {tab === 'rounds' ? (
            <div className="space-y-3">
              {rounds.length === 0 ? (
                <EmptyState
                  icon={<CalendarClock className="h-5 w-5" />}
                  title="ยังไม่มีรอบทดสอบ"
                  description="เจ้าของโปรเจกต์ยังไม่ได้สร้างรอบทดสอบ"
                />
              ) : null}
              {rounds.map((round) => {
                const availability = roundAvailability(db, project, round);
                const left = slotsRemaining(db, round);
                const members = db.memberships.filter(
                  (m) => m.roundId === round.id && m.status !== 'removed',
                );
                const builds = db.builds.filter((b) => b.roundId === round.id);
                return (
                  <Card
                    key={round.id}
                    className={cn(activeRound?.id === round.id && 'ring-1 ring-brand/30')}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2 border-b border-line px-5 py-3.5">
                      <div className="min-w-0">
                        <p className="text-[0.8125rem] font-semibold text-ink">{round.name}</p>
                        <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                          {formatDate(round.startsAt)} – {formatDate(round.endsAt)} ·{' '}
                          {round.access === 'open' ? 'Open Beta' : 'Closed Beta'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Badge
                          tone={
                            availability.state === 'accepting'
                              ? 'ok'
                              : availability.state === 'full'
                                ? 'warn'
                                : 'neutral'
                          }
                        >
                          {ROUND_STATUS_LABELS[round.status]}
                        </Badge>
                        <Button size="sm" variant="ghost" onClick={() => setRound(round.id)}>
                          เลือกดู
                        </Button>
                      </div>
                    </div>
                    <div className="space-y-3 p-5">
                      <div className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                        <div className="rounded-lg bg-surface-2 p-2.5">
                          <p className="text-ink-3">ที่นั่ง</p>
                          <p className="mt-0.5 font-medium text-ink">
                            {members.length}/{round.slots}
                            {left === 0 ? ' (เต็ม)' : ''}
                          </p>
                        </div>
                        <div className="rounded-lg bg-surface-2 p-2.5">
                          <p className="text-ink-3">เวลาเหลือ</p>
                          <p className="mt-0.5 font-medium text-ink">{countdownLabel(round.endsAt)}</p>
                        </div>
                        <div className="rounded-lg bg-surface-2 p-2.5">
                          <p className="text-ink-3">รางวัล</p>
                          <p className="mt-0.5 font-medium text-ink">
                            {round.rewardXp} XP · {round.rewardCredits} cr
                          </p>
                        </div>
                        <div className="rounded-lg bg-surface-2 p-2.5">
                          <p className="text-ink-3">Build ล่าสุด</p>
                          <p className="mt-0.5 font-medium text-ink">
                            {builds[builds.length - 1]?.version ?? '—'}
                          </p>
                        </div>
                      </div>
                      <p className="whitespace-pre-line text-xs leading-6 text-ink-2">
                        {round.instructions}
                      </p>
                      <div className="rounded-lg bg-surface-2 p-2.5 text-[0.6875rem] leading-5 text-ink-3">
                        <p>
                          <strong className="text-ink-2">เงื่อนไข:</strong> เลเวล ≥{' '}
                          {round.eligibility.minLevel} · ชื่อเสียง ≥{' '}
                          {round.eligibility.minReputation}
                          {round.eligibility.requiredPlatforms.length > 0
                            ? ` · ต้องมี ${round.eligibility.requiredPlatforms
                                .map((p) => PLATFORM_LABELS[p])
                                .join(', ')}`
                            : ''}
                          {round.ndaRequired ? ' · ต้องยอมรับ NDA' : ''}
                        </p>
                      </div>
                      <JoinPanel project={project} round={round} user={viewer} />
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : null}

          {tab === 'reviews' ? (
            <>
              <Card>
                <CardHeader
                  title="รีวิวจากผู้ทดสอบ"
                  description="รีวิวที่ถูกปฏิเสธจะไม่แสดง · คะแนนเฉลี่ยคำนวณจากรีวิวที่ส่งแล้ว"
                />
                <div className="flex flex-wrap items-center gap-4 border-b border-line px-5 py-4">
                  <div className="text-center">
                    <p className="text-3xl font-semibold text-ink">{formatRating(rating.average)}</p>
                    <Stars rating={rating.average} />
                    <p className="mt-0.5 text-[0.6875rem] text-ink-3">{rating.count} รีวิว</p>
                  </div>
                  <div className="min-w-[10rem] flex-1 space-y-1">
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = reviews.filter((r) => Math.round(r.rating) === star).length;
                      return (
                        <div key={star} className="flex items-center gap-2 text-[0.6875rem] text-ink-3">
                          <span className="w-6">{star}★</span>
                          <ProgressBar value={count} total={Math.max(1, reviews.length)} className="h-1" />
                          <span className="w-4 text-right">{count}</span>
                        </div>
                      );
                    })}
                  </div>
                </div>
                <ul className="divide-y divide-line">
                  {reviews.length === 0 ? (
                    <li className="px-5 py-6 text-center text-xs text-ink-3">ยังไม่มีรีวิว</li>
                  ) : null}
                  {reviews.map((review) => {
                    const author = findUser(db, review.authorId);
                    return (
                      <li key={review.id} className="px-5 py-4">
                        <div className="flex items-start gap-2.5">
                          <Avatar user={author} size="sm" />
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="text-[0.8125rem] font-medium text-ink">
                                {author?.displayName}
                              </span>
                              {author?.isDemo ? <DemoBadge /> : null}
                              <Stars rating={review.rating} size={11} />
                              <span className="text-[0.6875rem] text-ink-3">
                                {timeAgo(review.createdAt)}
                              </span>
                              <Badge tone={FEEDBACK_STATUS_TONE[review.status]}>
                                {FEEDBACK_STATUS_LABELS[review.status]}
                              </Badge>
                            </div>
                            <p className="mt-1 text-[0.8125rem] font-medium text-ink">{review.title}</p>
                            <p className="mt-0.5 whitespace-pre-line text-xs leading-5 text-ink-2">
                              {review.body}
                            </p>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </Card>

              {bugs.length > 0 ? (
                <Card>
                  <CardHeader
                    title="บั๊กที่นักพัฒนายืนยันแล้ว"
                    description="แสดงเฉพาะ Bug ที่ได้รับอนุมัติ — เป็นข้อมูลสาธารณะของโปรเจกต์"
                  />
                  <ul className="divide-y divide-line">
                    {bugs.slice(0, 5).map((bug) => (
                      <li key={bug.id} className="px-5 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium text-ink">{bug.title}</p>
                          <Badge tone="danger">{SEVERITY_LABELS[bug.severity]}</Badge>
                        </div>
                        <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-5 text-ink-3">
                          {bug.description}
                        </p>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
            </>
          ) : null}

          {tab === 'discussions' ? (
            <>
              {isOwner || isMember ? (
                <Card>
                  <CardHeader title="เปิดกระทู้ใหม่" description="ถาม-ตอบเกี่ยวกับโปรเจกต์นี้" />
                  <div className="space-y-3 p-5">
                    <Field label="ประเภทกระทู้">
                      <Select
                        value={postKind}
                        onChange={(event) => setPostKind(event.target.value as PostKind)}
                      >
                        <option value="question">คำถาม</option>
                        <option value="discussion">แลกเปลี่ยน</option>
                        <option value="update">อัปเดต</option>
                        <option value="milestone">Milestone</option>
                      </Select>
                    </Field>
                    <Field label="เนื้อหา" required>
                      <Textarea
                        rows={3}
                        value={postBody}
                        onChange={(event) => setPostBody(event.target.value)}
                        placeholder="พิมพ์คำถามหรือข้อสังเกต…"
                        maxLength={2000}
                      />
                    </Field>
                    <div className="flex justify-end">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={postBody.trim().length < 10}
                        onClick={() => {
                          const result = createPost({
                            projectId: project.id,
                            roundId: activeRound?.id ?? null,
                            kind: postKind,
                            body: postBody,
                          });
                          if (result.ok) setPostBody('');
                        }}
                      >
                        โพสต์
                      </Button>
                    </div>
                  </div>
                </Card>
              ) : null}

              {projectPosts.length === 0 ? (
                <EmptyState
                  icon={<MessageSquare className="h-5 w-5" />}
                  title="ยังไม่มีกระทู้"
                  description="ผู้ทดสอบสามารถเปิดคำถามเกี่ยวกับโปรเจกต์นี้ได้"
                />
              ) : (
                projectPosts.map((post) => <PostCard key={post.id} post={post} />)
              )}
            </>
          ) : null}

          {tab === 'chat' && canSeeChat ? (
            <Card className="overflow-hidden">
              {(() => {
                const conversation = db.conversations.find(
                  (c) => c.projectId === project.id && c.roundId === activeRound?.id,
                );
                if (!conversation) {
                  return (
                    <EmptyState
                      icon={<MessageSquare className="h-5 w-5" />}
                      title="ยังไม่มีห้องแชทของรอบนี้"
                      description="ห้องแชทจะถูกสร้างเมื่อมีผู้ทดสอบเข้าร่วมรอบนี้"
                    />
                  );
                }
                return <ChatThread conversationId={conversation.id} />;
              })()}
            </Card>
          ) : null}

          {tab === 'announcements' ? (
            <>
              {announcements.length === 0 ? (
                <EmptyState
                  icon={<Megaphone className="h-5 w-5" />}
                  title="ยังไม่มีประกาศ"
                  description="นักพัฒนาจะประกาศความคืบหน้าและ Build ใหม่ที่นี่"
                />
              ) : (
                announcements.map((announcement) => (
                  <Card key={announcement.id}>
                    <div className="flex items-start gap-3 p-5">
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-soft text-brand-ink">
                        <Megaphone className="h-4 w-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <p className="text-sm font-semibold text-ink">{announcement.title}</p>
                          {announcement.pinned ? <Badge tone="accent">ปักหมุด</Badge> : null}
                        </div>
                        <p className="mt-1 whitespace-pre-line text-xs leading-6 text-ink-2">
                          {announcement.body}
                        </p>
                        <p className="mt-2 text-[0.625rem] text-ink-3">
                          {timeAgo(announcement.createdAt)} ·{' '}
                          {findUser(db, announcement.authorId)?.displayName}
                        </p>
                      </div>
                    </div>
                  </Card>
                ))
              )}
            </>
          ) : null}
        </div>

        {/* Right rail */}
        <aside className="space-y-3 lg:sticky lg:top-[4.5rem] lg:self-start">
          {isOwner ? (
            <Card className="p-4">
              <p className="text-sm font-semibold text-ink">คุณคือเจ้าของโปรเจกต์นี้</p>
              <p className="mt-1 text-xs leading-5 text-ink-3">
                จัดการผู้สมัคร รอบทดสอบ และฟีดแบ็กได้จากหน้าจัดการ
              </p>
              <Button
                variant="primary"
                className="mt-3 w-full"
                onClick={() => navigate(`/developer/projects/${project.id}`)}
              >
                ไปหน้าจัดการ
              </Button>
            </Card>
          ) : activeRound ? (
            <Card className="hidden p-4 lg:block">
              <JoinPanel project={project} round={activeRound} user={viewer} />
            </Card>
          ) : null}

          <Card className="p-1">
            <div className="px-4 pb-2 pt-3">
              <h2 className="text-[0.8125rem] font-semibold text-ink">ข้อมูลรอบที่เลือก</h2>
            </div>
            <div className="divide-y divide-line px-4 pb-3 text-sm">
              {activeRound ? (
                <>
                  <MetaRow label="รอบ">{activeRound.name}</MetaRow>
                  <MetaRow label="ที่นั่ง">
                    <span className="tabular-nums">
                      {db.memberships.filter((m) => m.roundId === activeRound.id && m.status !== 'removed').length}
                      /{activeRound.slots}
                    </span>
                  </MetaRow>
                  <MetaRow label="หมดเขต">{formatDate(activeRound.endsAt)}</MetaRow>
                  <MetaRow label="เหลือเวลา">{countdownLabel(activeRound.endsAt)}</MetaRow>
                  <MetaRow label="รางวัลเมื่อจบ">
                    {activeRound.rewardXp} XP · {activeRound.rewardCredits} cr
                  </MetaRow>
                  <MetaRow label="NDA">
                    {activeRound.ndaRequired ? (
                      <span className="text-warn">ต้องยอมรับ</span>
                    ) : (
                      'ไม่ต้อง'
                    )}
                  </MetaRow>
                  <MetaRow label="เลเวลขั้นต่ำ">
                    {stats.level >= activeRound.eligibility.minLevel ? (
                      <span className="text-ok">ผ่าน (Lv.{stats.level})</span>
                    ) : (
                      <span className="text-danger">
                        ต้อง Lv.{activeRound.eligibility.minLevel}
                      </span>
                    )}
                  </MetaRow>
                  <MetaRow label="ชื่อเสียงขั้นต่ำ">
                    {stats.reputation >= activeRound.eligibility.minReputation ? (
                      <span className="text-ok">ผ่าน ({stats.reputation})</span>
                    ) : (
                      <span className="text-danger">
                        ต้อง {activeRound.eligibility.minReputation}
                      </span>
                    )}
                  </MetaRow>
                  <MetaRow label="แพลตฟอร์ม">
                    <PlatformBadges platforms={project.platforms} max={3} className="justify-end" />
                  </MetaRow>
                </>
              ) : (
                <p className="px-0 py-3 text-xs text-ink-3">ยังไม่มีรอบทดสอบ</p>
              )}
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2.5">
              <Avatar user={owner} size="md" />
              <div className="min-w-0 flex-1">
                <Link
                  to={`/users/${owner?.handle ?? ''}`}
                  className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink hover:text-brand"
                >
                  {owner?.displayName}
                  {owner?.isDemo ? <DemoBadge /> : null}
                </Link>
                <p className="truncate text-[0.6875rem] text-ink-3">{owner?.headline}</p>
              </div>
            </div>
            <p className="mt-2 line-clamp-3 text-xs leading-5 text-ink-2">{owner?.bio}</p>
            <div className="mt-3 flex gap-2">
              <Button
                size="sm"
                variant="secondary"
                className="flex-1"
                onClick={() => {
                  if (owner) navigate(`/messages?to=${owner.id}`);
                }}
              >
                ส่งข้อความ
              </Button>
              <Link
                to={`/users/${owner?.handle ?? ''}`}
                className="inline-flex h-8 flex-1 items-center justify-center rounded-lg border border-line text-[0.8125rem] font-medium text-ink hover:bg-surface-3"
              >
                ดูโปรไฟล์
              </Link>
            </div>
          </Card>

          <Card className="p-4">
            <p className="flex items-center gap-1.5 text-xs font-medium text-ink">
              <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
              ความน่าเชื่อถือของข้อมูล
            </p>
            <p className="mt-1.5 text-[0.6875rem] leading-5 text-ink-3">
              หน้านี้เป็นข้อมูลจำลองในเครื่อง (localStorage) ไม่ใช่ตลาดที่เปิดใช้งานจริงบนอินเทอร์เน็ต
              และไม่มีการตรวจสอบสิทธิ์จากเซิร์ฟเวอร์
            </p>
          </Card>
        </aside>
      </div>

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="project"
        targetId={project.id}
        targetLabel={`โปรเจกต์ ${project.title}`}
      />
    </div>
  );
}

