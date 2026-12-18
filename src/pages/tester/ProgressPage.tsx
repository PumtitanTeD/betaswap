import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Award, Flame, Lock, Sparkles, Target, TrendingUp, Trophy, Zap } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDate, timeAgo } from '@/lib/date';
import { ACHIEVEMENTS, MISSIONS } from '@/domain/catalog';
import { levelInfo, levelTitle, reputationBand } from '@/domain/leveling';
import { userStats } from '@/domain/rules';
import { leaderboard, missionsFor, reputationBreakdown, findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ProgressBar,
  SectionHeading,
  StatTile,
} from '@/components/ui/primitives';
import { Tabs } from '@/components/ui/tabs';

export function TesterProgressPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const claimMission = useAppStore((state) => state.claimMission);
  const user = findUser(db, userId);

  const stats = useMemo(() => userStats(db, userId), [db, userId]);
  const info = levelInfo(stats.xp);
  const band = reputationBand(stats.reputation);
  const missions = missionsFor(db, userId);
  const reputation = reputationBreakdown(db, userId);
  const rows = leaderboard(db, 8);
  const myRank = rows.find((r) => r.user.id === userId)?.rank ?? '—';
  const xpHistory = [...db.xpLedger]
    .filter((e) => e.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 8);

  if (!user) {
    return <EmptyState icon={<Sparkles className="h-5 w-5" />} title="ไม่พบโปรไฟล์" />;
  }

  const unlocked = new Set(stats.achievements);

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="Tester workspace"
        title="ความก้าวหน้าและชื่อเสียง"
        description="ทุกตัวเลขคำนวณจาก ledger ของกิจกรรมจริง — ไม่มีตัวเลขหลอกในหน้านี้"
      />

      <div className="surface-card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <Avatar user={user} size="lg" />
            <div>
              <p className="flex items-center gap-1.5 text-lg font-semibold text-ink">
                {user.displayName}
                <Badge tone="brand">Lv.{info.level}</Badge>
              </p>
              <p className="text-xs text-ink-3">
                {levelTitle(info.level)} · {info.totalXp} XP · อันดับ #{myRank}
              </p>
            </div>
          </div>
          <div className="min-w-[14rem] flex-1 sm:max-w-xs">
            <div className="flex items-center justify-between text-[0.6875rem] text-ink-3">
              <span>ถึงเลเวล {info.level + 1}</span>
              <span className="tabular-nums">
                {info.xpIntoLevel}/{info.xpForNextLevel}
              </span>
            </div>
            <ProgressBar
              value={info.xpIntoLevel}
              total={Math.max(1, info.xpForNextLevel)}
              className="mt-1.5"
            />
            <p className="mt-1 text-[0.625rem] text-ink-3">
              ต้องการอีก {info.xpToNextLevel} XP · สูตร: 50 × (n−1) × n
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="XP ทั้งหมด" value={stats.xp} icon={<Zap className="h-4 w-4" />} tone="brand" />
        <StatTile label="Credits" value={stats.credits} hint="ใช้ในเครื่อง ไม่แลกเป็นเงิน" icon={<Trophy className="h-4 w-4" />} />
        <StatTile
          label="ชื่อเสียง"
          value={stats.reputation}
          hint={band.label}
          icon={<TrendingUp className="h-4 w-4" />}
          tone={band.tone === 'danger' ? 'warn' : 'ok'}
        />
        <StatTile
          label="Achievements"
          value={`${stats.achievements.length}/${ACHIEVEMENTS.length}`}
          icon={<Award className="h-4 w-4" />}
          tone="warn"
        />
      </div>

      <Tabs
        tabs={[
          {
            id: 'missions',
            label: 'ภารกิจ',
            content: (
              <div className="space-y-3">
                <div className="grid gap-3 md:grid-cols-2">
                  {missions.map((state) => (
                    <Card key={state.mission.code} className="p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink">
                            <Target className="h-3.5 w-3.5 text-brand" />
                            {state.mission.title}
                          </p>
                          <p className="mt-0.5 text-[0.6875rem] leading-5 text-ink-3">
                            {state.mission.description}
                          </p>
                        </div>
                        <Badge tone={state.mission.cadence === 'daily' ? 'neutral' : 'brand'}>
                          {state.mission.cadence === 'daily' ? 'รายวัน' : 'รายสัปดาห์'}
                        </Badge>
                      </div>
                      <div className="mt-2.5">
                        <div className="flex items-center justify-between text-[0.625rem] text-ink-3">
                          <span>
                            {state.progress}/{state.target}
                          </span>
                          <span>
                            +{state.mission.xpReward} XP · +{state.mission.creditReward} cr
                          </span>
                        </div>
                        <ProgressBar
                          value={state.progress}
                          total={state.target}
                          className="mt-1.5"
                          tone={state.complete ? 'ok' : 'brand'}
                        />
                      </div>
                      <div className="mt-3 flex items-center justify-between">
                        <span className="text-[0.625rem] text-ink-3">
                          ช่วงนี้: {state.period.key}
                        </span>
                        {state.claimed ? (
                          <Badge tone="ok">รับแล้ว</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant={state.complete ? 'primary' : 'secondary'}
                            disabled={!state.complete}
                            onClick={() => claimMission(state.mission, state.period.key)}
                          >
                            {state.complete ? 'รับรางวัล' : 'ยังไม่ครบ'}
                          </Button>
                        )}
                      </div>
                    </Card>
                  ))}
                </div>
                <p className="text-[0.6875rem] leading-5 text-ink-3">
                  ภารกิจรีเซ็ตตามเวลาท้องถิ่นของเครื่อง (รายวัน = เที่ยงคืน, รายสัปดาห์ = วันจันทร์) ไม่มีงานเบื้องหลังทำงานตอนปิดเบราว์เซอร์
                </p>
              </div>
            ),
          },
          {
            id: 'achievements',
            label: 'Achievements',
            content: (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {ACHIEVEMENTS.map((achievement) => {
                  const isUnlocked = unlocked.has(achievement.code);
                  const record = db.userAchievements.find(
                    (a) => a.userId === userId && a.code === achievement.code,
                  );
                  return (
                    <Card
                      key={achievement.code}
                      className={cn('p-4', !isUnlocked && 'opacity-80')}
                    >
                      <div className="flex items-start gap-2.5">
                        <span
                          className={cn(
                            'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                            isUnlocked
                              ? achievement.tier === 'gold'
                                ? 'bg-warn/15 text-warn'
                                : achievement.tier === 'silver'
                                  ? 'bg-surface-3 text-ink-2'
                                  : 'bg-accent/10 text-accent'
                              : 'bg-surface-3 text-ink-3',
                          )}
                        >
                          {isUnlocked ? <Award className="h-5 w-5" /> : <Lock className="h-4 w-4" />}
                        </span>
                        <div className="min-w-0">
                          <p className="text-[0.8125rem] font-medium text-ink">{achievement.name}</p>
                          <p className="mt-0.5 text-[0.6875rem] leading-5 text-ink-3">
                            {achievement.description}
                          </p>
                        </div>
                      </div>
                      <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2">
                        <span className="text-[0.625rem] text-ink-3">
                          {isUnlocked
                            ? `ปลดล็อก ${formatDate(record?.unlockedAt)}`
                            : achievement.criteria}
                        </span>
                        <Badge tone={isUnlocked ? 'ok' : 'neutral'}>
                          +{achievement.xpReward} XP
                        </Badge>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ),
          },
          {
            id: 'reputation',
            label: 'ชื่อเสียง',
            content: (
              <div className="grid gap-3 lg:grid-cols-2">
                <Card>
                  <CardHeader
                    title="ชื่อเสียงคำนวณอย่างไร"
                    description="คะแนนมาจากคุณภาพของฟีดแบ็ก ไม่ใช่จำนวนอย่างเดียว"
                  />
                  <div className="space-y-2 p-4 text-xs leading-6 text-ink-2">
                    <p>
                      <strong className="text-ink">ได้คะแนน:</strong> Bug ที่อนุมัติ +8 · รีวิวที่อนุมัติ +6 ·
                      ตอบแบบสอบถาม +2 · จบรอบทดสอบ +10 · โบนัสคุณภาพ +3
                    </p>
                    <p>
                      <strong className="text-ink">เสียคะแนน:</strong> ถูกขอให้แก้ไข −1 · ไม่อนุมัติ −4
                    </p>
                    <div className="mt-2 grid grid-cols-3 gap-2 rounded-lg bg-surface-2 p-2 text-center">
                      <div>
                        <p className="text-base font-semibold text-ok tabular-nums">+{reputation.positive}</p>
                        <p className="text-[0.625rem] text-ink-3">คะแนนบวก</p>
                      </div>
                      <div>
                        <p className="text-base font-semibold text-danger tabular-nums">{reputation.negative}</p>
                        <p className="text-[0.625rem] text-ink-3">คะแนนลบ</p>
                      </div>
                      <div>
                        <p className="text-base font-semibold text-ink tabular-nums">{reputation.total}</p>
                        <p className="text-[0.625rem] text-ink-3">รวม ({band.label})</p>
                      </div>
                    </div>
                    {reputation.total < 10 ? (
                      <p className="text-[0.6875rem] text-warn">
                        ชื่อเสียงต่ำกว่า 10 ทำให้ยังสมัครบางโปรเจกต์ที่กำหนดเงื่อนไขไม่ได้
                      </p>
                    ) : null}
                  </div>
                </Card>
                <Card>
                  <CardHeader title="ประวัติคะแนนชื่อเสียง" description="เรียงล่าสุดก่อน" />
                  {reputation.events.length === 0 ? (
                    <p className="px-4 py-4 text-xs text-ink-3">ยังไม่มีประวัติ</p>
                  ) : (
                    <ul className="max-h-[22rem] divide-y divide-line overflow-y-auto">
                      {reputation.events.slice(0, 12).map((event) => (
                        <li key={event.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                          <div className="min-w-0">
                            <p className="text-[0.6875rem] leading-5 text-ink-2">{event.reason}</p>
                            <p className="text-[0.625rem] text-ink-3">{timeAgo(event.createdAt)}</p>
                          </div>
                          <span
                            className={cn(
                              'shrink-0 text-xs font-semibold tabular-nums',
                              event.delta > 0 ? 'text-ok' : 'text-danger',
                            )}
                          >
                            {event.delta > 0 ? '+' : ''}
                            {event.delta}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>
              </div>
            ),
          },
          {
            id: 'ledger',
            label: 'Ledger',
            content: (
              <Card>
                <CardHeader
                  title="บัญชี XP & Credits ล่าสุด"
                  description="ทุกรายการมีคีย์ถาวร ป้องกันการให้รางวัลซ้ำ"
                />
                {xpHistory.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-ink-3">ยังไม่มีรายการ</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {xpHistory.map((entry) => (
                      <li key={entry.id} className="flex items-start justify-between gap-2 px-4 py-2.5">
                        <div className="min-w-0">
                          <p className="text-[0.6875rem] leading-5 text-ink-2">{entry.reason}</p>
                          <p className="text-[0.625rem] text-ink-3">
                            {timeAgo(entry.createdAt)} · {entry.source} · key: {entry.key}
                          </p>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 text-xs font-semibold tabular-nums',
                            entry.amount > 0 ? 'text-ok' : 'text-danger',
                          )}
                        >
                          {entry.amount > 0 ? '+' : ''}
                          {entry.amount} XP
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            ),
          },
          {
            id: 'rank',
            label: 'อันดับ',
            content: (
              <Card>
                <CardHeader
                  title="กระดานผู้นำ (Top 8)"
                  description="จัดอันดับด้วย XP รวม แล้วใช้ชื่อเสียงเป็นตัวตัดสิน"
                  action={
                    <Link to="/leaderboard" className="text-xs font-medium text-brand hover:underline">
                      ดูทั้งหมด
                    </Link>
                  }
                />
                <ul className="divide-y divide-line">
                  {rows.map((row) => (
                    <li
                      key={row.user.id}
                      className={cn(
                        'flex items-center gap-2.5 px-4 py-2.5',
                        row.user.id === userId && 'bg-brand-soft/40',
                      )}
                    >
                      <span
                        className={cn(
                          'w-5 shrink-0 text-center text-xs font-semibold',
                          row.rank === 1
                            ? 'text-warn'
                            : row.rank === 2
                              ? 'text-ink-2'
                              : row.rank === 3
                                ? 'text-accent'
                                : 'text-ink-3',
                        )}
                      >
                        {row.rank}
                      </span>
                      <Avatar user={row.user} size="xs" />
                      <Link
                        to={`/users/${row.user.handle}`}
                        className="min-w-0 flex-1 truncate text-xs font-medium text-ink hover:text-brand"
                      >
                        {row.user.displayName}
                      </Link>
                      <span className="shrink-0 text-[0.625rem] text-ink-3">
                        Lv.{row.level} · {row.xp} XP
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
            ),
          },
        ]}
      />

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Flame className="h-3.5 w-3.5 text-accent" /> Credits คืออะไร
          </p>
          <p className="mt-1 text-[0.6875rem] leading-5 text-ink-2">
            Credits เป็นรางวัลในระบบสำหรับแสดงความก้าวหน้า ไม่สามารถแลกเป็นเงินหรือซื้อของจริงได้
            และการเผยแพร่โปรเจกต์ไม่ต้องใช้ credits
          </p>
        </Card>
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Sparkles className="h-3.5 w-3.5 text-brand" /> ภารกิจที่ยังไม่ได้ทำ
          </p>
          <p className="mt-1 text-[0.6875rem] leading-5 text-ink-2">
            มี {MISSIONS.length} ภารกิจในระบบ ({MISSIONS.filter((m) => m.cadence === 'daily').length} รายวัน) —
            ความคืบหน้าคำนวณสดทุกครั้งที่เปิดหน้า
          </p>
        </Card>
      </div>
    </div>
  );
}
