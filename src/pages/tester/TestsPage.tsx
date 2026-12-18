import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, ClipboardCheck, Clock, ExternalLink } from 'lucide-react';
import { countdownLabel, formatDate } from '@/lib/date';
import { activeTests } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  SectionHeading,
} from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/forms';
import { ProjectCover } from '@/components/brand';

type Filter = 'active' | 'completed' | 'all';

export function TesterTestsPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const [filter, setFilter] = useState<Filter>('active');

  const all = activeTests(db, userId).map((test) => ({
    ...test,
    membership: db.memberships.find((m) => m.id === test.membershipId),
  }));
  const shown = all.filter((test) => {
    if (filter === 'active') return test.membership?.status === 'active';
    if (filter === 'completed') return test.membership?.status === 'completed';
    return true;
  });

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="Tester workspace"
        title="โปรเจกต์ที่ทดสอบ"
        description="ทุกอย่างที่คุณเข้าร่วมแสดงที่นี่ พร้อมกำหนดส่งและความคืบหน้าจริงจากเช็กลิสต์"
      />

      <SegmentedControl
        ariaLabel="ตัวกรองสถานะการทดสอบ"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'active', label: `กำลังทดสอบ (${all.filter((t) => t.membership?.status === 'active').length})` },
          { value: 'completed', label: `จบแล้ว (${all.filter((t) => t.membership?.status === 'completed').length})` },
          { value: 'all', label: `ทั้งหมด (${all.length})` },
        ]}
      />

      {shown.length === 0 ? (
        <EmptyState
          icon={<ClipboardCheck className="h-5 w-5" />}
          title={filter === 'completed' ? 'ยังไม่มีรอบที่จบ' : 'ยังไม่มีโปรเจกต์ที่ทดสอบ'}
          description="เข้าร่วม Open Beta ได้ทันที หรือสมัคร Closed Beta แล้วรอการอนุมัติ"
          action={
            <Link to="/explore">
              <Button variant="primary">หาโปรเจกต์</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {shown.map((test) => {
            const builds = db.builds.filter((b) => b.roundId === test.round.id);
            return (
              <Card key={test.membershipId} className="overflow-hidden">
                <div className="flex flex-col gap-3 p-4 sm:flex-row">
                  <ProjectCover
                    project={test.project}
                    showTitle={false}
                    className="h-24 w-full shrink-0 sm:h-20 sm:w-28"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to={`/projects/${test.project.id}`}
                        className="text-sm font-semibold text-ink hover:text-brand"
                      >
                        {test.project.title}
                      </Link>
                      <Badge tone={test.membership?.status === 'completed' ? 'ok' : 'brand'}>
                        {test.membership?.status === 'completed' ? 'จบรอบแล้ว' : 'กำลังทดสอบ'}
                      </Badge>
                      {test.expired && test.membership?.status === 'active' ? (
                        <Badge tone="warn">เลยกำหนดแล้ว</Badge>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                      {test.round.name} · build ล่าสุด {builds[builds.length - 1]?.version ?? '—'}
                    </p>

                    <div className="mt-2 grid gap-2 text-[0.6875rem] text-ink-3 sm:grid-cols-3">
                      <span className="inline-flex items-center gap-1">
                        <ClipboardCheck className="h-3 w-3" /> เช็กลิสต์ {test.progress.done}/
                        {test.progress.total} ({test.percent}%)
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <CalendarClock className="h-3 w-3" /> ถึง {formatDate(test.round.endsAt)}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />{' '}
                        {test.expired ? 'หมดเขต' : `เหลือ ${countdownLabel(test.round.endsAt)}`}
                      </span>
                    </div>
                    <ProgressBar
                      value={test.percent}
                      className="mt-2"
                      tone={test.percent === 100 ? 'ok' : 'brand'}
                    />
                    <div className="mt-1 flex flex-wrap gap-x-3 text-[0.625rem] text-ink-3">
                      <span>ฟีดแบ็กที่ส่ง: {test.feedbackCount}</span>
                      <span>แบบสอบถาม: {test.survey ? (test.surveyDone ? 'ส่งแล้ว' : 'ยังไม่ส่ง') : 'ไม่มี'}</span>
                      <span>
                        รางวัล: {test.round.rewardXp} XP · {test.round.rewardCredits} cr
                      </span>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col justify-center gap-2">
                    <Link to={`/tester/tests/${test.round.id}`}>
                      <Button variant="primary" size="sm" className="w-full">
                        เข้าหน้าทดสอบ
                      </Button>
                    </Link>
                    <Link to={`/projects/${test.project.id}`}>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="w-full"
                        leftIcon={<ExternalLink className="h-3 w-3" />}
                      >
                        หน้าโปรเจกต์
                      </Button>
                    </Link>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
