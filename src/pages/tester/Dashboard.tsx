import { Link } from 'react-router-dom';
import {
  ArrowRight,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Compass,
  Inbox,
  Sparkles,
  Star,
  Target,
  Trophy,
  Zap,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { countdownLabel, formatDate, timeAgo } from '@/lib/date';
import { levelInfo, levelTitle, reputationBand } from '@/domain/leveling';
import { userStats } from '@/domain/rules';
import {
  leaderboard,
  missionsFor,
  projectCards,
  recommendations,
  activeTests,
  testerPendingItems,
  unreadNotificationCount,
  findUser,
} from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ProgressBar,
  StatTile,
} from '@/components/ui/primitives';
import { ProjectCard } from '@/features/projects/ProjectCard';
import { ProjectCover } from '@/components/brand';

export function TesterDashboardPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const setRole = useAppStore((state) => state.setRole);
  const claimMission = useAppStore((state) => state.claimMission);
  const user = findUser(db, userId);

  if (!user) {
    return (
      <EmptyState
        icon={<Inbox className="h-5 w-5" />}
        title="ไม่พบโปรไฟล์"
        description="เลือกโปรไฟล์จากตัวสลับโปรไฟล์ที่มุมล่างซ้าย"
      />
    );
  }

  const stats = userStats(db, user.id);
  const info = levelInfo(stats.xp);
  const band = reputationBand(stats.reputation);
  const tests = activeTests(db, user.id).filter((t) => !t.expired || t.feedbackCount === 0);
  const { applications, invitations } = testerPendingItems(db, user.id);
  const missions = missionsFor(db, user.id).filter((m) => !m.claimed);
  const recs = recommendations(db, user.id).slice(0, 2);
  const cards = projectCards(db, user.id);
  const rows = leaderboard(db, 10);
  const myRank = rows.find((row) => row.user.id === user.id)?.rank ?? '—';
  const unread = unreadNotificationCount(db, user.id);
  const recentDecisions = [...db.bugReports, ...db.reviews]
    .filter((item) => ('authorId' in item ? item.authorId : '') === user.id && item.decision)
    .sort((a, b) => Date.parse(b.decision!.decidedAt) - Date.parse(a.decision!.decidedAt))
    .slice(0, 3);

  return (
    <div className="space-y-4">
      <div className="surface-card relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-soft via-surface to-surface" />
        <div className="relative flex flex-wrap items-start justify-between gap-4 p-5">
          <div className="flex items-start gap-3">
            <Avatar user={user} size="lg" />
            <div>
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-ink-3">
                Tester mode · local profile
              </p>
              <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-ink">
                สวัสดี {user.displayName}
              </h1>
              <p className="mt-1 max-w-xl text-xs leading-5 text-ink-2">
                {user.headline} · เลเวล {info.level} ({levelTitle(info.level)}) · ชื่อเสียง{' '}
                {stats.reputation} ({band.label})
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone="brand">{stats.xp} XP</Badge>
                <Badge tone="neutral">{stats.credits} credits</Badge>
                <Badge tone="ok">
                  {stats.acceptedBugs} bug ผ่าน · {stats.acceptedReviews} รีวิวผ่าน
                </Badge>
                {unread > 0 ? (
                  <Link to="/notifications">
                    <Badge tone="danger">{unread} แจ้งเตือนใหม่</Badge>
                  </Link>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/explore">
              <Button variant="primary" leftIcon={<Compass className="h-4 w-4" />}>
                หาโปรเจกต์ใหม่
              </Button>
            </Link>
            <Button
              variant="secondary"
              onClick={() => setRole('developer')}
              leftIcon={<Zap className="h-4 w-4" />}
            >
              สลับเป็น Developer
            </Button>
          </div>
        </div>
        <div className="relative border-t border-line/70 bg-surface/50 px-5 py-3">
          <div className="flex items-center justify-between text-[0.6875rem] text-ink-3">
            <span>
              ความคืบหน้าระดับ {info.level} → {info.level + 1}
            </span>
            <span className="tabular-nums">
              {info.xpIntoLevel}/{info.xpForNextLevel} XP
            </span>
          </div>
          <ProgressBar
            value={info.xpIntoLevel}
            total={Math.max(1, info.xpForNextLevel)}
            className="mt-1.5"
            label="ระดับ"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="โปรเจกต์ที่กำลังทดสอบ"
          value={tests.filter((t) => !t.expired).length}
          hint={`${tests.length} รอบทั้งหมด`}
          icon={<ClipboardCheck className="h-4 w-4" />}
          tone="brand"
        />
        <StatTile
          label="รอตอบคำเชิญ"
          value={invitations.length}
          hint={applications.length > 0 ? `${applications.length} ใบสมัครรอผล` : 'ไม่มีใบสมัครรอผล'}
          icon={<Inbox className="h-4 w-4" />}
        />
        <StatTile
          label="Bug ที่ได้รับอนุมัติ"
          value={stats.acceptedBugs}
          hint={`${stats.acceptedReviews} รีวิวได้รับอนุมัติ`}
          icon={<Bug className="h-4 w-4" />}
          tone="ok"
        />
        <StatTile
          label="อันดับกระดานผู้นำ"
          value={`#${myRank}`}
          hint={`${stats.reputation} คะแนนชื่อเสียง`}
          icon={<Trophy className="h-4 w-4" />}
          tone="warn"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader
              title="โปรเจกต์ที่กำลังทดสอบ"
              description="เรียงตามกำหนดส่ง · คลิกเพื่อเข้าหน้าทดสอบ"
              action={
                <Link to="/tester/tests" className="text-xs font-medium text-brand hover:underline">
                  ดูทั้งหมด
                </Link>
              }
            />
            {tests.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<ClipboardCheck className="h-5 w-5" />}
                  title="ยังไม่ได้เข้าร่วมรอบทดสอบ"
                  description="เลือกโปรเจกต์ในแคตตาล็อกและกดเข้าร่วม — Open Beta เข้าได้ทันที"
                  action={
                    <Link to="/explore">
                      <Button variant="primary">ไปที่แคตตาล็อก</Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {tests.slice(0, 4).map((test) => (
                  <li key={test.membershipId} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <ProjectCover
                      project={test.project}
                      showTitle={false}
                      className="h-12 w-16 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <Link
                        to={`/tester/tests/${test.round.id}`}
                        className="text-[0.8125rem] font-medium text-ink hover:text-brand"
                      >
                        {test.project.title}
                      </Link>
                      <p className="text-[0.6875rem] text-ink-3">
                        {test.round.name} · {test.progress.done}/{test.progress.total} เช็กลิสต์ ·{' '}
                        {test.feedbackCount} ฟีดแบ็ก
                      </p>
                      <ProgressBar value={test.percent} className="mt-1.5" />
                    </div>
                    <div className="shrink-0 text-right">
                      <Badge tone={test.expired ? 'neutral' : 'warn'}>
                        <Clock className="mr-0.5 h-3 w-3" />
                        {test.expired ? 'หมดเขต' : countdownLabel(test.round.endsAt)}
                      </Badge>
                      <p className="mt-1 text-[0.625rem] text-ink-3">
                        ถึง {formatDate(test.round.endsAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="ภารกิจที่รับรางวัลได้"
              description="คำนวณจากกิจกรรมจริงในช่วงเวลาท้องถิ่นนี้"
              action={
                <Link to="/tester/progress" className="text-xs font-medium text-brand hover:underline">
                  ดูทั้งหมด
                </Link>
              }
            />
            <ul className="divide-y divide-line">
              {missions.length === 0 ? (
                <li className="px-4 py-4 text-xs text-ink-3">
                  รับรางวัลภารกิจทั้งหมดของช่วงนี้แล้ว 🎉
                </li>
              ) : null}
              {missions.slice(0, 4).map((state) => (
                <li key={state.mission.code} className="flex items-center gap-3 px-4 py-3">
                  <span
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                      state.complete ? 'bg-ok/10 text-ok' : 'bg-surface-3 text-ink-3',
                    )}
                  >
                    <Target className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-[0.8125rem] font-medium text-ink">{state.mission.title}</p>
                    <p className="text-[0.6875rem] text-ink-3">
                      {state.progress}/{state.target} · {state.mission.cadence === 'daily' ? 'รายวัน' : 'รายสัปดาห์'} ·{' '}
                      +{state.mission.xpReward} XP
                    </p>
                    <ProgressBar
                      value={state.progress}
                      total={state.target}
                      className="mt-1.5"
                      tone={state.complete ? 'ok' : 'brand'}
                    />
                  </div>
                  <Button
                    size="sm"
                    variant={state.complete ? 'primary' : 'secondary'}
                    disabled={!state.complete}
                    onClick={() => claimMission(state.mission, state.period.key)}
                  >
                    {state.complete ? 'รับรางวัล' : 'ยังไม่ครบ'}
                  </Button>
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="ผลตรวจล่าสุด" description="การตัดสินของนักพัฒนาที่มีต่อฟีดแบ็กของคุณ" />
            {recentDecisions.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-3">ยังไม่มีการตัดสินฟีดแบ็ก</p>
            ) : (
              <ul className="divide-y divide-line">
                {recentDecisions.map((item) => {
                  const decision = item.decision!;
                  return (
                    <li key={item.id} className="flex items-start gap-2.5 px-4 py-3">
                      <span
                        className={cn(
                          'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full',
                          decision.status === 'accepted'
                            ? 'bg-ok/10 text-ok'
                            : decision.status === 'needs-revision'
                              ? 'bg-warn/10 text-warn'
                              : 'bg-danger/10 text-danger',
                        )}
                      >
                        {decision.status === 'accepted' ? (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        ) : (
                          <Star className="h-3.5 w-3.5" />
                        )}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link to={`/feedback/${item.id}`} className="text-[0.8125rem] font-medium text-ink hover:text-brand">
                          {item.title}
                        </Link>
                        <p className="text-[0.6875rem] text-ink-3">
                          {decision.status === 'accepted'
                            ? 'อนุมัติ'
                            : decision.status === 'needs-revision'
                              ? 'ขอให้แก้ไข'
                              : 'ไม่อนุมัติ'}{' '}
                          · {timeAgo(decision.decidedAt)}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-3">
          <Card>
            <CardHeader title="แนะนำสำหรับคุณ" description="จับคู่จากความสนใจและอุปกรณ์" />
            <div className="space-y-2 p-3">
              {recs.length === 0 ? (
                <p className="px-1 py-2 text-xs text-ink-3">
                  ยังไม่มีโปรเจกต์ที่ตรงกับโปรไฟล์ — เพิ่มความสนใจได้ที่หน้าตั้งค่า
                </p>
              ) : null}
              {recs.map((rec) => {
                const card = cards.find((c) => c.project.id === rec.project.id);
                return card ? <ProjectCard key={card.project.id} data={card} compact /> : null;
              })}
            </div>
          </Card>

          <Card>
            <CardHeader title="สรุปความก้าวหน้า" />
            <div className="space-y-2 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-ink-3">XP ทั้งหมด</span>
                <span className="font-medium text-ink tabular-nums">{stats.xp}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-3">Credits (ใช้ในเครื่อง)</span>
                <span className="font-medium text-ink tabular-nums">{stats.credits}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-3">Achievements</span>
                <span className="font-medium text-ink tabular-nums">{stats.achievements.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-3">จบรอบแล้ว</span>
                <span className="font-medium text-ink tabular-nums">{stats.completedTests}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-ink-3">ข้อความที่ส่ง</span>
                <span className="font-medium text-ink tabular-nums">{stats.messagesSent}</span>
              </div>
              <Link
                to="/tester/progress"
                className="mt-1 flex items-center justify-center gap-1 rounded-lg bg-surface-2 py-1.5 text-[0.6875rem] font-medium text-brand hover:bg-surface-3"
              >
                <Sparkles className="h-3 w-3" /> ดูรายละเอียดความก้าวหน้า
                <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
