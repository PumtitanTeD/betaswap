import { useEffect, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  ExternalLink,
  Megaphone,
  MessageSquare,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { countdownLabel, formatDate, formatDateTime, timeAgo } from '@/lib/date';
import { percent } from '@/lib/format';
import {
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_STATUS_TONE,
  SEVERITY_LABELS,
  SEVERITY_TONE,
} from '@/domain/labels';
import { roundTestCaseProgress } from '@/domain/rules';
import { findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Badge,
  Button,
  Card,
  CardHeader,
  EmptyState,
  ProgressBar,
} from '@/components/ui/primitives';
import { Input } from '@/components/ui/forms';
import { BugForm, ReviewForm, SurveyForm } from '@/features/feedback/FeedbackForms';
import { ChatThread } from '@/features/messaging/Chat';
import { NotFoundPage } from '@/pages/NotFoundPage';

type Tab = 'checklist' | 'survey' | 'bugs' | 'review' | 'chat';

export function TesterWorkspacePage() {
  const { roundId } = useParams<{ roundId: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const toggleTestCase = useAppStore((state) => state.toggleTestCase);
  const completeParticipation = useAppStore((state) => state.completeParticipation);

  const round = db.rounds.find((r) => r.id === roundId);
  const project = round ? db.projects.find((p) => p.id === round.projectId) : undefined;
  const membership = db.memberships.find(
    (m) => m.userId === userId && m.roundId === roundId && m.status !== 'removed',
  );

  const tabParam = (searchParams.get('tab') as Tab | null) ?? 'checklist';
  const [tab, setTab] = useState<Tab>(
    tabParam === 'survey' || tabParam === 'bugs' || tabParam === 'review' || tabParam === 'chat'
      ? tabParam
      : 'checklist',
  );
  const composeInitial = searchParams.get('compose') === 'bug';
  const [composeOpen, setComposeOpen] = useState(composeInitial);
  const [editingBugId, setEditingBugId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const testCases = useMemo(
    () =>
      db.testCases
        .filter((tc) => tc.roundId === roundId)
        .sort((a, b) => a.order - b.order),
    [db.testCases, roundId],
  );
  const progress = round ? roundTestCaseProgress(db, userId, round.id) : null;

  const survey = db.surveys.find((s) => s.roundId === roundId);
  const surveyResponse = survey
    ? db.surveyResponses.find((r) => r.surveyId === survey.id && r.userId === userId)
    : undefined;
  const myBugs = db.bugReports
    .filter((b) => b.roundId === roundId && b.authorId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const myReview = db.reviews.find((r) => r.roundId === roundId && r.authorId === userId);
  const conversation = db.conversations.find(
    (c) => c.roundId === roundId && c.kind === 'project',
  );
  const announcements = db.announcements
    .filter((a) => a.roundId === roundId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  useEffect(() => {
    const params = new URLSearchParams(searchParams);
    if (params.get('tab') !== tab) {
      params.set('tab', tab);
      params.delete('compose');
      setSearchParams(params, { replace: true });
    }
  }, [tab, searchParams, setSearchParams]);

  if (!round || !project) return <NotFoundPage />;

  if (!membership) {
    return (
      <EmptyState
        icon={<ClipboardCheck className="h-5 w-5" />}
        title="คุณไม่ได้อยู่ในรอบทดสอบนี้"
        description="เข้าร่วมหรือรับคำเชิญก่อน จึงจะเข้าหน้าทดสอบได้"
        action={
          <Link to={`/projects/${project.id}`}>
            <Button variant="primary">ไปที่หน้าโปรเจกต์</Button>
          </Link>
        }
      />
    );
  }

  const requiredDone = progress ? progress.requiredDone === progress.requiredTotal : false;
  const hasFeedback = myBugs.length > 0 || !!myReview;
  const canComplete = membership.status === 'active' && requiredDone && hasFeedback;

  const markComplete = () => {
    completeParticipation(membership.id);
  };

  return (
    <div className="space-y-4">
      <Link
        to="/tester/tests"
        className="inline-flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> กลับไปรายการทดสอบ
      </Link>

      <div className="surface-card p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={membership.status === 'completed' ? 'ok' : 'brand'}>
                {membership.status === 'completed' ? 'จบรอบแล้ว' : 'กำลังทดสอบ'}
              </Badge>
              <Badge tone="neutral">{round.access === 'open' ? 'Open Beta' : 'Closed Beta'}</Badge>
              {round.ndaRequired ? <Badge tone="warn">NDA</Badge> : null}
            </div>
            <h1 className="mt-1.5 text-xl font-semibold tracking-tight text-ink">
              {project.title}
            </h1>
            <p className="text-xs text-ink-3">
              {round.name} · ปิดรับ {formatDate(round.endsAt)} · เหลือ{' '}
              {countdownLabel(round.endsAt)}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to={`/projects/${project.id}`}>
              <Button variant="secondary" size="sm" leftIcon={<ExternalLink className="h-3.5 w-3.5" />}>
                หน้าโปรเจกต์
              </Button>
            </Link>
            {membership.status === 'active' ? (
              <Button
                size="sm"
                variant="primary"
                disabled={!canComplete}
                onClick={markComplete}
                leftIcon={<CheckCircle2 className="h-3.5 w-3.5" />}
              >
                จบรอบทดสอบ
              </Button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          <div className="rounded-lg bg-surface-2 p-2.5">
            <p className="text-[0.625rem] text-ink-3">เช็กลิสต์</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {progress?.done ?? 0}/{progress?.total ?? 0}
            </p>
            <ProgressBar value={progress?.done ?? 0} total={Math.max(1, progress?.total ?? 1)} className="mt-1.5" />
          </div>
          <div className="rounded-lg bg-surface-2 p-2.5">
            <p className="text-[0.625rem] text-ink-3">ฟีดแบ็กที่ส่ง</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {myBugs.length + (myReview ? 1 : 0) + (surveyResponse?.status === 'submitted' ? 1 : 0)}
            </p>
            <p className="text-[0.625rem] text-ink-3">Bug {myBugs.length} · รีวิว {myReview ? 1 : 0}</p>
          </div>
          <div className="rounded-lg bg-surface-2 p-2.5">
            <p className="text-[0.625rem] text-ink-3">แบบสอบถาม</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {survey ? (surveyResponse?.status === 'submitted' ? 'ส่งแล้ว' : 'ยังไม่ส่ง') : 'ไม่มี'}
            </p>
          </div>
          <div className="rounded-lg bg-surface-2 p-2.5">
            <p className="text-[0.625rem] text-ink-3">รางวัลเมื่อจบ</p>
            <p className="mt-0.5 text-sm font-semibold text-ink">
              {round.rewardXp} XP · {round.rewardCredits} cr
            </p>
          </div>
        </div>

        {membership.status === 'active' && !canComplete ? (
          <p className="mt-3 rounded-lg border border-line bg-surface-2 px-3 py-2 text-[0.6875rem] leading-5 text-ink-3">
            เงื่อนไขการจบรอบ: ทำเช็กลิสต์ที่จำเป็นครบ{' '}
            {progress?.requiredTotal ? `(${progress.requiredDone}/${progress.requiredTotal})` : ''} และส่งฟีดแบ็กอย่างน้อย 1 รายการ
            (Bug หรือรีวิว)
          </p>
        ) : null}
      </div>

      <div className="flex flex-wrap gap-1 border-b border-line pb-px">
        {(
          [
            ['checklist', 'เช็กลิสต์', ClipboardCheck],
            ['survey', 'แบบสอบถาม', Star],
            ['bugs', 'Bug ของฉัน', Bug],
            ['review', 'รีวิว', Star],
            ['chat', 'แชท & ประกาศ', MessageSquare],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={cn(
              'inline-flex shrink-0 items-center gap-1.5 border-b-2 px-2.5 py-2 text-[0.8125rem] font-medium transition-colors sm:px-3',
              tab === key ? 'border-brand text-brand' : 'border-transparent text-ink-3 hover:text-ink',
            )}
          >
            <Icon className="h-3.5 w-3.5" />
            {label}
          </button>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-3">
          {tab === 'checklist' ? (
            <Card>
              <CardHeader
                title="เช็กลิสต์ทดสอบ"
                description="ติ๊กเมื่อทดสอบเสร็จ แต่ละข้อบันทึกทันทีในเครื่อง"
                action={
                  <Badge tone={requiredDone ? 'ok' : 'neutral'}>
                    {percent(progress?.done ?? 0, Math.max(1, progress?.total ?? 1))}%
                  </Badge>
                }
              />
              {testCases.length === 0 ? (
                <div className="p-4">
                  <EmptyState
                    icon={<ClipboardCheck className="h-5 w-5" />}
                    title="รอบนี้ยังไม่มีเช็กลิสต์"
                    description="นักพัฒนายังไม่ได้เพิ่มข้อทดสอบ — ส่ง Bug หรือรีวิวได้เลย"
                  />
                </div>
              ) : (
                <ul className="divide-y divide-line">
                  {testCases.map((testCase, index) => {
                    const record = db.testProgress.find(
                      (p) => p.testCaseId === testCase.id && p.userId === userId,
                    );
                    return (
                      <li key={testCase.id} className="px-4 py-3">
                        <div className="flex items-start gap-2.5">
                          <input
                            type="checkbox"
                            checked={!!record?.done}
                            disabled={membership.status === 'completed'}
                            onChange={(event) =>
                              toggleTestCase(
                                testCase.id,
                                event.target.checked,
                                record?.note ?? '',
                              )
                            }
                            aria-label={`ทำเครื่องหมาย ${testCase.title}`}
                            className="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]"
                          />
                          <div className="min-w-0 flex-1">
                            <p
                              className={cn(
                                'text-[0.8125rem] font-medium',
                                record?.done ? 'text-ink-3 line-through' : 'text-ink',
                              )}
                            >
                              {index + 1}. {testCase.title}
                              {testCase.required ? (
                                <span className="ml-1 text-[0.625rem] text-danger">จำเป็น</span>
                              ) : null}
                            </p>
                            {testCase.description ? (
                              <p className="mt-0.5 text-[0.6875rem] leading-5 text-ink-3">
                                {testCase.description}
                              </p>
                            ) : null}
                            <div className="mt-1.5">
                              <Input
                                value={notes[testCase.id] ?? record?.note ?? ''}
                                onChange={(event) =>
                                  setNotes((prev) => ({ ...prev, [testCase.id]: event.target.value }))
                                }
                                onBlur={(event) =>
                                  toggleTestCase(testCase.id, !!record?.done, event.target.value)
                                }
                                placeholder="บันทึกผลที่สังเกตได้ (ไม่บังคับ)"
                                className="h-8 text-xs"
                                disabled={membership.status === 'completed'}
                              />
                            </div>
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Card>
          ) : null}

          {tab === 'survey' ? (
            <Card>
              <CardHeader
                title="แบบสอบถามท้ายรอบ"
                description={survey ? survey.description : 'รอบนี้ยังไม่มีแบบสอบถาม'}
              />
              <div className="p-4">
                {survey ? (
                  <SurveyForm
                    survey={survey}
                    existing={surveyResponse}
                    readOnly={membership.status === 'completed'}
                  />
                ) : (
                  <EmptyState
                    icon={<Star className="h-5 w-5" />}
                    title="ยังไม่มีแบบสอบถาม"
                    description="นักพัฒนาอาจเพิ่มแบบสอบถามในภายหลัง"
                  />
                )}
              </div>
            </Card>
          ) : null}

          {tab === 'bugs' ? (
            <>
              <Card>
                <CardHeader
                  title={editingBugId ? 'แก้ไข Bug report' : 'ส่ง Bug report ใหม่'}
                  description={`${project.title} · ${round.name}`}
                  action={
                    editingBugId ? (
                      <Button size="sm" variant="ghost" onClick={() => setEditingBugId(null)}>
                        ยกเลิกการแก้ไข
                      </Button>
                    ) : null
                  }
                />
                <div className="p-4">
                  <BugForm
                    project={project}
                    round={round}
                    existing={myBugs.find((b) => b.id === editingBugId)}
                    onDone={() => {
                      setComposeOpen(false);
                      setEditingBugId(null);
                    }}
                  />
                </div>
              </Card>

              <Card>
                <CardHeader title="Bug ที่คุณส่งในรอบนี้" description={`${myBugs.length} รายการ`} />
                {myBugs.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-ink-3">ยังไม่ได้ส่ง Bug</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {myBugs.map((bug) => (
                      <li key={bug.id} className="px-4 py-3">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-[0.8125rem] font-medium text-ink">{bug.title}</p>
                            <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                              {SEVERITY_LABELS[bug.severity]} · build {bug.environment.build} ·{' '}
                              {timeAgo(bug.createdAt)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <Badge tone={SEVERITY_TONE[bug.severity]}>{SEVERITY_LABELS[bug.severity]}</Badge>
                            <Badge tone={FEEDBACK_STATUS_TONE[bug.status]}>
                              {FEEDBACK_STATUS_LABELS[bug.status]}
                            </Badge>
                          </div>
                        </div>
                        {bug.decision?.reason && bug.status !== 'accepted' ? (
                          <p className="mt-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-[0.6875rem] leading-5 text-ink-2">
                            <strong className="text-ink">นักพัฒนา:</strong> {bug.decision.reason}
                          </p>
                        ) : null}
                        <div className="mt-2 flex flex-wrap gap-2">
                          <Link to={`/feedback/${bug.id}`}>
                            <Button size="sm" variant="ghost">
                              ดูรายละเอียด
                            </Button>
                          </Link>
                          {bug.status !== 'accepted' ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              onClick={() => {
                                setEditingBugId(bug.id);
                                setTab('bugs');
                              }}
                            >
                              {bug.status === 'needs-revision' ? 'แก้ไขและส่งใหม่' : 'แก้ไข'}
                            </Button>
                          ) : null}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </Card>
            </>
          ) : null}

          {tab === 'review' ? (
            <Card>
              <CardHeader
                title={myReview ? 'รีวิวของคุณ' : 'เขียนรีวิว'}
                description="คะแนนและรีวิวจะแสดงในหน้าโปรเจกต์ทันทีหลังส่ง"
              />
              <div className="p-4">
                {myReview?.status === 'accepted' ? (
                  <div className="space-y-3">
                    <div className="rounded-xl border border-ok/30 bg-ok/5 p-3">
                      <p className="text-xs font-medium text-ok">รีวิวได้รับอนุมัติแล้ว</p>
                      <p className="mt-1 text-sm font-medium text-ink">{myReview.title}</p>
                      <p className="mt-1 whitespace-pre-line text-xs leading-6 text-ink-2">
                        {myReview.body}
                      </p>
                    </div>
                    <Link to={`/feedback/${myReview.id}`}>
                      <Button variant="secondary" size="sm">
                        ดูประวัติการตัดสิน
                      </Button>
                    </Link>
                  </div>
                ) : (
                  <ReviewForm project={project} round={round} existing={myReview} />
                )}
              </div>
            </Card>
          ) : null}

          {tab === 'chat' ? (
            <>
              {announcements.length > 0 ? (
                <Card>
                  <CardHeader title="ประกาศจากนักพัฒนา" />
                  <ul className="divide-y divide-line">
                    {announcements.map((announcement) => (
                      <li key={announcement.id} className="flex items-start gap-2.5 px-4 py-3">
                        <Megaphone className="mt-0.5 h-4 w-4 shrink-0 text-brand" />
                        <div>
                          <p className="text-[0.8125rem] font-medium text-ink">{announcement.title}</p>
                          <p className="mt-0.5 whitespace-pre-line text-[0.6875rem] leading-5 text-ink-2">
                            {announcement.body}
                          </p>
                          <p className="mt-1 text-[0.625rem] text-ink-3">
                            {formatDateTime(announcement.createdAt)} ·{' '}
                            {findUser(db, announcement.authorId)?.displayName}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                </Card>
              ) : null}
              <Card className="overflow-hidden">
                {conversation ? (
                  <ChatThread conversationId={conversation.id} />
                ) : (
                  <EmptyState
                    icon={<MessageSquare className="h-5 w-5" />}
                    title="ยังไม่มีห้องแชท"
                    description="ห้องแชทจะถูกสร้างเมื่อมีผู้เข้าร่วมรอบนี้"
                  />
                )}
              </Card>
            </>
          ) : null}
        </div>

        <aside className="space-y-3">
          <Card>
            <CardHeader title="คำแนะนำการทดสอบ" />
            <div className="p-4">
              <p className="whitespace-pre-line text-xs leading-6 text-ink-2">
                {round.instructions}
              </p>
              <div className="mt-3 space-y-1 border-t border-line pt-3 text-[0.6875rem] text-ink-3">
                <p>Build ล่าสุด: {db.builds.filter((b) => b.roundId === round.id).slice(-1)[0]?.version ?? '—'}</p>
                <p>เข้าร่วมเมื่อ: {formatDate(membership.joinedAt)}</p>
                <p>
                  NDA:{' '}
                  {membership.ndaAcceptanceId
                    ? `ยอมรับแล้ว (${db.ndaAcceptances.find((n) => n.id === membership.ndaAcceptanceId)?.ndaVersion})`
                    : 'ไม่ต้อง / ไม่มี'}
                </p>
              </div>
            </div>
          </Card>

          <Card>
            <CardHeader title="กำหนดส่ง" />
            <div className="space-y-2 p-4 text-xs">
              <p className="flex items-center gap-1.5 text-ink-2">
                <Clock className="h-3.5 w-3.5" /> ปิดรับ {formatDate(round.endsAt)}
              </p>
              <p className="text-[0.6875rem] text-ink-3">
                {Date.parse(round.endsAt) < Date.now()
                  ? 'เลยกำหนดแล้ว — ยังส่งฟีดแบ็กได้แต่จะถูกทำเครื่องหมายว่าช้า'
                  : `เหลือ ${countdownLabel(round.endsAt)}`}
              </p>
              {membership.status === 'active' ? (
                <Button
                  variant="primary"
                  className="mt-2 w-full"
                  disabled={!canComplete}
                  onClick={markComplete}
                >
                  จบรอบทดสอบ
                </Button>
              ) : (
                <Badge tone="ok">จบรอบแล้ว {formatDateTime(membership.completedAt)}</Badge>
              )}
            </div>
          </Card>

          {composeOpen ? (
            <Card className="border-brand/30 p-3">
              <p className="text-xs text-ink-2">โหมดส่ง Bug — เลื่อนขึ้นไปที่แท็บ “Bug ของฉัน”</p>
            </Card>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
