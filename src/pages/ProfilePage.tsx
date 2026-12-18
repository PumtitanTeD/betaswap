import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, Flag, MessageSquare, Star, UserPlus, UserCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/date';
import { ACHIEVEMENTS } from '@/domain/catalog';
import { levelInfo, levelTitle, reputationBand } from '@/domain/leveling';
import { userStats } from '@/domain/rules';
import { safeUrl } from '@/lib/url';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  DemoBadge,
  ProgressBar,
  Stars,
} from '@/components/ui/primitives';
import { ProjectCover } from '@/components/brand';
import { ReportDialog } from '@/features/moderation/ReportDialog';
import { NotFoundPage } from '@/pages/NotFoundPage';

export function ProfilePage() {
  const { handle } = useParams<{ handle: string }>();
  const db = useAppStore((state) => state.db);
  const viewerId = useAppStore((state) => state.settings.activePersonaId);
  const follow = useAppStore((state) => state.follow);
  const navigate = useNavigate();
  const [reportOpen, setReportOpen] = useState(false);

  const user = db.users.find((u) => u.handle.toLowerCase() === (handle ?? '').toLowerCase());
  if (!user) return <NotFoundPage />;

  const stats = userStats(db, user.id);
  const info = levelInfo(stats.xp);
  const band = reputationBand(stats.reputation);
  const isSelf = user.id === viewerId;
  const following = db.follows.some(
    (f) => f.userId === viewerId && f.targetType === 'user' && f.targetId === user.id,
  );
  const projects = db.projects.filter((p) => p.ownerId === user.id && p.status !== 'draft');
  const joined = db.memberships
    .filter((m) => m.userId === user.id && m.status !== 'removed')
    .map((m) => ({
      membership: m,
      project: db.projects.find((p) => p.id === m.projectId),
    }))
    .filter((row) => !!row.project)
    .slice(0, 4);
  const reviews = db.reviews
    .filter((r) => r.authorId === user.id && r.status !== 'rejected')
    .slice(0, 3);
  const followers = db.follows.filter((f) => f.targetType === 'user' && f.targetId === user.id).length;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <Card className="overflow-hidden">
        <div className="h-20 bg-gradient-to-r from-brand-soft via-surface-3 to-surface" />
        <div className="px-4 pb-4 sm:px-5">
          <div className="-mt-8 flex flex-wrap items-end justify-between gap-3">
            <div className="flex items-end gap-3">
              <Avatar user={user} size="xl" className="border-4 border-surface" />
              <div className="pb-1">
                <p className="flex flex-wrap items-center gap-1.5 text-lg font-semibold text-ink">
                  {user.displayName}
                  {user.isDemo ? <DemoBadge /> : null}
                </p>
                <p className="text-xs text-ink-3">@{user.handle}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2 pb-1">
              {isSelf ? (
                <Link to="/settings">
                  <Button size="sm" variant="secondary">แก้ไขโปรไฟล์</Button>
                </Link>
              ) : (
                <>
                  <Button
                    size="sm"
                    variant={following ? 'soft' : 'secondary'}
                    onClick={() => follow('user', user.id)}
                    leftIcon={following ? <UserCheck className="h-3.5 w-3.5" /> : <UserPlus className="h-3.5 w-3.5" />}
                  >
                    {following ? 'ติดตามอยู่' : 'ติดตาม'}
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => navigate(`/messages?to=${user.id}`)}>
                    <MessageSquare className="mr-1 h-3.5 w-3.5" /> ส่งข้อความ
                  </Button>
                </>
              )}
              <Button size="sm" variant="ghost" onClick={() => setReportOpen(true)} leftIcon={<Flag className="h-3.5 w-3.5" />}>
                รายงาน
              </Button>
            </div>
          </div>

          <p className="mt-3 text-sm text-ink-2">{user.headline}</p>
          <p className="mt-1 max-w-2xl whitespace-pre-line text-xs leading-6 text-ink-2">{user.bio}</p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">Lv.{info.level} · {levelTitle(info.level)}</Badge>
            <Badge tone="neutral">{stats.xp} XP</Badge>
            <Badge tone="neutral">{stats.reputation} ชื่อเสียง · {band.label}</Badge>
            <Badge tone="ok">{stats.completedTests} รอบที่จบ</Badge>
            <Badge tone="neutral">{followers} ผู้ติดตาม</Badge>
            {user.location ? <Badge tone="neutral">{user.location}</Badge> : null}
            <span className="text-[0.625rem] text-ink-3">เข้าร่วม {formatDate(user.joinedAt)}</span>
          </div>

          <div className="mt-3 max-w-md">
            <div className="flex justify-between text-[0.625rem] text-ink-3">
              <span>ความคืบหน้าระดับ</span>
              <span>{info.xpIntoLevel}/{info.xpForNextLevel}</span>
            </div>
            <ProgressBar value={info.xpIntoLevel} total={Math.max(1, info.xpForNextLevel)} className="mt-1" />
          </div>
        </div>
      </Card>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_18rem]">
        <div className="min-w-0 space-y-3">
          <Card>
            <CardHeader title="ทักษะ & ความสนใจ" />
            <div className="flex flex-wrap gap-1.5 p-4">
              {user.skills.length === 0 && user.interests.length === 0 ? (
                <p className="text-xs text-ink-3">ยังไม่ได้ระบุ</p>
              ) : null}
              {user.skills.map((skill) => (
                <span key={skill} className="rounded-md bg-brand-soft px-2 py-1 text-xs text-brand-ink">
                  {skill}
                </span>
              ))}
              {user.interests.map((interest) => (
                <span key={interest} className="rounded-md bg-surface-3 px-2 py-1 text-xs text-ink-2">
                  {interest}
                </span>
              ))}
            </div>
          </Card>

          {projects.length > 0 ? (
            <Card>
              <CardHeader title="โปรเจกต์ที่ดูแล" description={`${projects.length} โปรเจกต์`} />
              <ul className="divide-y divide-line">
                {projects.map((project) => (
                  <li key={project.id} className="flex items-center gap-2.5 px-4 py-2.5">
                    <ProjectCover project={project} showTitle={false} className="h-9 w-14 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Link to={`/projects/${project.id}`} className="text-[0.8125rem] font-medium text-ink hover:text-brand">
                        {project.title}
                      </Link>
                      <p className="truncate text-[0.625rem] text-ink-3">{project.tagline}</p>
                    </div>
                    <Badge tone={project.status === 'published' ? 'ok' : 'neutral'}>{project.status}</Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {joined.length > 0 ? (
            <Card>
              <CardHeader title="ประวัติการทดสอบ" description="รอบที่เข้าร่วมล่าสุด" />
              <ul className="divide-y divide-line">
                {joined.map(({ membership, project }) => (
                  <li key={membership.id} className="flex items-center gap-2 px-4 py-2.5">
                    <div className="min-w-0 flex-1">
                      <Link to={`/projects/${project!.id}`} className="text-[0.8125rem] font-medium text-ink hover:text-brand">
                        {project!.title}
                      </Link>
                      <p className="text-[0.625rem] text-ink-3">
                        {db.rounds.find((r) => r.id === membership.roundId)?.name} · เข้าร่วม {formatDate(membership.joinedAt)}
                      </p>
                    </div>
                    <Badge tone={membership.status === 'completed' ? 'ok' : 'brand'}>
                      {membership.status === 'completed' ? 'จบรอบ' : 'กำลังทดสอบ'}
                    </Badge>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {reviews.length > 0 ? (
            <Card>
              <CardHeader title="รีวิวที่เขียน" />
              <ul className="divide-y divide-line">
                {reviews.map((review) => (
                  <li key={review.id} className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <Stars rating={review.rating} size={11} />
                      <Link to={`/feedback/${review.id}`} className="text-[0.8125rem] font-medium text-ink hover:text-brand">
                        {review.title}
                      </Link>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-5 text-ink-3">{review.body}</p>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>

        <aside className="space-y-3">
          <Card>
            <CardHeader title="Achievements" description={`${stats.achievements.length}/${ACHIEVEMENTS.length}`} />
            <ul className="space-y-1.5 p-3">
              {ACHIEVEMENTS.map((achievement) => {
                const unlocked = stats.achievements.includes(achievement.code);
                return (
                  <li
                    key={achievement.code}
                    className={cn(
                      'flex items-center gap-2 rounded-lg px-2 py-1.5 text-[0.6875rem]',
                      unlocked ? 'bg-surface-3 text-ink' : 'text-ink-3 opacity-70',
                    )}
                  >
                    <Award className={cn('h-3.5 w-3.5 shrink-0', unlocked ? 'text-warn' : 'text-ink-3')} />
                    <span className="min-w-0 flex-1 truncate">{achievement.name}</span>
                    {unlocked ? <span className="text-[0.5625rem] text-ok">ปลดล็อก</span> : null}
                  </li>
                );
              })}
            </ul>
          </Card>

          <Card>
            <CardHeader title="อุปกรณ์ที่ใช้ทดสอบ" />
            <ul className="space-y-1.5 p-3 text-[0.6875rem]">
              {user.devices.length === 0 ? (
                <li className="text-ink-3">ยังไม่ระบุอุปกรณ์</li>
              ) : null}
              {user.devices.map((device) => (
                <li key={device.id} className="flex items-center justify-between gap-2 rounded-lg bg-surface-2 px-2 py-1.5">
                  <span className="truncate text-ink-2">{device.label}</span>
                  <Badge tone="neutral">{device.platform}</Badge>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="ลิงก์" />
            <div className="p-3 text-xs">
              {user.links.length === 0 ? (
                <p className="text-ink-3">ไม่มีลิงก์</p>
              ) : (
                <ul className="space-y-1">
                  {user.links.map((link) => {
                    const safe = safeUrl(link.url);
                    if (!safe) return null;
                    return (
                      <li key={link.url}>
                        <a
                          href={safe.href}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-brand hover:underline"
                        >
                          {link.label}
                        </a>
                      </li>
                    );
                  })}
                </ul>
              )}
              <div className="mt-2 flex items-center gap-1 border-t border-line pt-2 text-[0.625rem] text-ink-3">
                <Star className="h-3 w-3" />
                {stats.acceptedBugs} bug ผ่าน · {stats.acceptedReviews} รีวิวผ่าน
              </div>
            </div>
          </Card>
        </aside>
      </div>

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="profile"
        targetId={user.id}
        targetLabel={`โปรไฟล์ @${user.handle}`}
      />
    </div>
  );
}
