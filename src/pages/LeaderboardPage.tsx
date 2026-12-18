import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Medal, Trophy } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatNumber } from '@/lib/format';
import { levelTitle } from '@/domain/leveling';
import { leaderboard } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Avatar, Badge, Card, SectionHeading } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/forms';

type Sort = 'xp' | 'reputation' | 'bugs';

export function LeaderboardPage() {
  const db = useAppStore((state) => state.db);
  const [sort, setSort] = useState<Sort>('xp');
  const [scope, setScope] = useState<'all' | 'tester' | 'developer'>('all');
  const rows = leaderboard(db, 50);

  const filtered = useMemo(() => {
    let list = rows;
    if (scope === 'tester') list = list.filter((row) => row.user.roles.includes('tester'));
    if (scope === 'developer') list = list.filter((row) => row.user.roles.includes('developer'));
    if (sort === 'reputation') return [...list].sort((a, b) => b.reputation - a.reputation);
    if (sort === 'bugs') return [...list].sort((a, b) => b.acceptedBugs - a.acceptedBugs);
    return list;
  }, [rows, scope, sort]);

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="ชุมชน"
        title="กระดานผู้นำ"
        description="จัดอันดับจาก XP ที่ได้จากกิจกรรมจริง — การอนุมัติฟีดแบ็ก การจบรอบ และภารกิจ"
      />

      <div className="surface-card flex flex-wrap items-center gap-2 p-3">
        <SegmentedControl
          ariaLabel="ขอบเขตผู้อันดับ"
          size="sm"
          value={scope}
          onChange={setScope}
          options={[
            { value: 'all', label: 'ทั้งหมด' },
            { value: 'tester', label: 'นักทดสอบ' },
            { value: 'developer', label: 'นักพัฒนา' },
          ]}
        />
        <SegmentedControl
          ariaLabel="เกณฑ์การจัดอันดับ"
          size="sm"
          value={sort}
          onChange={setSort}
          options={[
            { value: 'xp', label: 'XP' },
            { value: 'reputation', label: 'ชื่อเสียง' },
            { value: 'bugs', label: 'Bug ที่ผ่าน' },
          ]}
        />
        <span className="ml-auto text-[0.6875rem] text-ink-3">{filtered.length} โปรไฟล์</span>
      </div>

      <Card className="overflow-hidden">
        <div className="hidden grid-cols-[3rem_minmax(0,1fr)_5rem_5rem_5rem_6rem] gap-2 border-b border-line bg-surface-2 px-4 py-2 text-[0.625rem] font-medium uppercase tracking-wide text-ink-3 sm:grid">
          <span>อันดับ</span>
          <span>โปรไฟล์</span>
          <span className="text-right">XP</span>
          <span className="text-right">ชื่อเสียง</span>
          <span className="text-right">Bug ผ่าน</span>
          <span className="text-right">จบรอบ</span>
        </div>
        <ul className="divide-y divide-line">
          {filtered.map((row, index) => (
            <li
              key={row.user.id}
              className={cn(
                'grid grid-cols-[2rem_minmax(0,1fr)_auto] items-center gap-2 px-3 py-2.5 sm:grid-cols-[3rem_minmax(0,1fr)_5rem_5rem_5rem_6rem] sm:px-4',
                index < 3 && 'bg-surface-2/40',
              )}
            >
              <span className="flex items-center justify-center">
                {row.rank === 1 ? (
                  <Crown className="h-4 w-4 text-warn" />
                ) : row.rank === 2 ? (
                  <Medal className="h-4 w-4 text-ink-2" />
                ) : row.rank === 3 ? (
                  <Medal className="h-4 w-4 text-accent" />
                ) : (
                  <span className="text-xs text-ink-3 tabular-nums">{row.rank}</span>
                )}
              </span>
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar user={row.user} size="sm" />
                <div className="min-w-0">
                  <Link
                    to={`/users/${row.user.handle}`}
                    className="block truncate text-[0.8125rem] font-medium text-ink hover:text-brand"
                  >
                    {row.user.displayName}
                  </Link>
                  <p className="truncate text-[0.625rem] text-ink-3">
                    Lv.{row.level} · {levelTitle(row.level)} · @{row.user.handle}
                  </p>
                </div>
              </div>
              <span className="text-right text-xs font-medium text-ink tabular-nums">
                {formatNumber(row.xp)}
              </span>
              <span className="hidden text-right text-xs text-ink-2 tabular-nums sm:block">
                {row.reputation}
              </span>
              <span className="hidden text-right text-xs text-ink-2 tabular-nums sm:block">
                {row.acceptedBugs}
              </span>
              <span className="hidden text-right text-xs text-ink-2 tabular-nums sm:block">
                {row.completedTests}
              </span>
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-3 sm:grid-cols-2">
        <Card className="p-4">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
            <Trophy className="h-3.5 w-3.5 text-warn" /> สูตรเลเวล
          </p>
          <p className="mt-1 text-[0.6875rem] leading-5 text-ink-2">
            XP ที่ต้องสะสมเพื่อถึงเลเวล n = 50 × (n−1) × n เช่น เลเวล 2 ใช้ 100 XP, เลเวล 5 ใช้ 1,000 XP
            — คำนวณจาก ledger จริงทุกครั้ง ไม่มีค่าที่บันทึกซ้ำ
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-semibold text-ink">คะแนนมาจากไหน</p>
          <p className="mt-1 text-[0.6875rem] leading-5 text-ink-2">
            Bug ที่อนุมัติ +50 XP · รีวิวที่อนุมัติ +30 XP · จบรอบ +80–120 XP · ตอบแบบสอบถาม +15 XP ·
            ภารกิจประจำวัน/สัปดาห์ และ Achievement ให้โบนัสเพิ่ม
          </p>
        </Card>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {rows.slice(0, 3).map((row) => (
          <Link key={row.user.id} to={`/users/${row.user.handle}`}>
            <Badge tone="neutral">#{row.rank} {row.user.displayName}</Badge>
          </Link>
        ))}
      </div>
    </div>
  );
}
