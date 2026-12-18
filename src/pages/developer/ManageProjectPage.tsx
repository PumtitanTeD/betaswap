import { useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import {
  Archive,
  Bug,
  Megaphone,
  MessageSquare,
  Pause,
  Play,
  Plus,
  Search,
  ShieldCheck,
  Star,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDate, formatDateTime, timeAgo, toDateInputValue, fromDateInputValue } from '@/lib/date';
import { formatRating } from '@/lib/format';
import {
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_STATUS_TONE,
  ROUND_STATUS_LABELS,
  SEVERITY_LABELS,
  SEVERITY_TONE,
} from '@/domain/labels';
import type { BetaAccess, Platform } from '@/domain/types';
import { PLATFORMS } from '@/domain/types';
import { PLATFORM_LABELS } from '@/domain/labels';
import { occupiedSlots, projectRating } from '@/domain/rules';
import { findUser, projectRoundStats, roundsFor, activeTests } from '@/store/selectors';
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
} from '@/components/ui/primitives';
import {
  Checkbox,
  Field,
  Input,
  SegmentedControl,
  Select,
  Switch,
  Textarea,
} from '@/components/ui/forms';
import { ConfirmDialog, Modal } from '@/components/ui/overlay';
import { Tabs } from '@/components/ui/tabs';
import { ProjectCover } from '@/components/brand';
import { ChatThread } from '@/features/messaging/Chat';
import { DecisionDialog } from '@/features/feedback/FeedbackForms';
import { NotFoundPage } from '@/pages/NotFoundPage';

export function ManageProjectPage() {
  const { projectId } = useParams<{ projectId: string }>();
  const [searchParams] = useSearchParams();
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const changeStatus = useAppStore((state) => state.changeProjectStatus);
  const saveRound = useAppStore((state) => state.saveRound);
  const saveBuild = useAppStore((state) => state.saveBuild);
  const saveTestPlan = useAppStore((state) => state.saveTestPlan);
  const decide = useAppStore((state) => state.decideApplication);
  const invite = useAppStore((state) => state.inviteTester);
  const complete = useAppStore((state) => state.completeParticipation);
  const remove = useAppStore((state) => state.removeParticipant);
  const publishAnnouncement = useAppStore((state) => state.publishAnnouncement);
  const changeRoundStatus = useAppStore((state) => state.changeRoundStatus);
  const addTeamMember = useAppStore((state) => state.addTeamMember);
  const removeTeamMember = useAppStore((state) => state.removeTeamMember);

  const project = db.projects.find((p) => p.id === projectId);
  const rounds = useMemo(() => (project ? roundsFor(db, project.id) : []), [db, project]);
  const [roundId, setRoundId] = useState<string>('');
  const activeRound =
    rounds.find((r) => r.id === roundId) ??
    rounds.find((r) => r.status === 'open') ??
    rounds[rounds.length - 1];

  const [roundModal, setRoundModal] = useState(false);
  const [buildModal, setBuildModal] = useState(false);
  const [inviteModal, setInviteModal] = useState(false);
  const [planModal, setPlanModal] = useState(false);
  const [decision, setDecision] = useState<{ kind: 'bug' | 'review'; id: string; title: string; status: string } | null>(null);
  const [confirmRemove, setConfirmRemove] = useState<string | null>(null);
  const [confirmComplete, setConfirmComplete] = useState<string | null>(null);
  const [annTitle, setAnnTitle] = useState('');
  const [annBody, setAnnBody] = useState('');
  const [inviteQuery, setInviteQuery] = useState('');
  const [inviteMessage, setInviteMessage] = useState('สวัสดีครับ/ค่ะ ผมสนใจให้คุณร่วมทดสอบรอบนี้');
  const [feedbackFilter, setFeedbackFilter] = useState<'all' | 'submitted' | 'needs-revision' | 'accepted' | 'rejected'>('submitted');
  const [teamUserId, setTeamUserId] = useState('');
  const [teamRole, setTeamRole] = useState<'maintainer' | 'observer'>('maintainer');

  if (!project) return <NotFoundPage />;
  if (project.ownerId !== userId) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-5 w-5" />}
        title="คุณไม่ใช่เจ้าของโปรเจกต์นี้"
        description="สลับไปยังโปรไฟล์เจ้าของเพื่อจัดการ — สิทธิ์นี้เป็นการจำลองในเครื่อง ไม่ใช่ระบบรักษาความปลอดภัยจริง"
        action={
          <Link to={`/projects/${project.id}`}>
            <Button variant="primary">ดูหน้าโปรเจกต์</Button>
          </Link>
        }
      />
    );
  }

  const stats = projectRoundStats(db, project.id);
  const rating = projectRating(db, project.id);
  const initialTab = searchParams.get('tab') ?? 'participants';

  const applications = db.applications
    .filter((a) => a.projectId === project.id)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pendingApps = applications.filter((a) => a.status === 'pending');
  const participants = activeRound
    ? db.memberships
        .filter((m) => m.roundId === activeRound.id && m.status !== 'removed')
        .map((m) => ({ membership: m, user: findUser(db, m.userId) }))
    : [];
  const submissions = [
    ...db.bugReports
      .filter((b) => b.projectId === project.id)
      .map((b) => ({
        kind: 'bug' as const,
        id: b.id,
        title: b.title,
        authorId: b.authorId,
        status: b.status,
        severity: b.severity,
        at: b.updatedAt,
        roundId: b.roundId,
      })),
    ...db.reviews
      .filter((r) => r.projectId === project.id)
      .map((r) => ({
        kind: 'review' as const,
        id: r.id,
        title: r.title,
        authorId: r.authorId,
        status: r.status,
        severity: null,
        at: r.updatedAt,
        roundId: r.roundId,
      })),
    ...db.surveyResponses
      .filter((r) => r.projectId === project.id && r.status === 'submitted')
      .map((r) => ({
        kind: 'survey' as const,
        id: r.id,
        title: 'คำตอบแบบสอบถาม',
        authorId: r.userId,
        status: 'submitted' as const,
        severity: null,
        at: r.submittedAt ?? r.updatedAt,
        roundId: r.roundId,
      })),
  ].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));

  const filteredSubmissions = feedbackFilter === 'all' ? submissions : submissions.filter((s) => s.status === feedbackFilter);

  const candidates = db.users
    .filter((u) => u.id !== userId)
    .filter((u) => !activeRound || !participants.some((p) => p.user?.id === u.id))
    .filter((u) => {
      const q = inviteQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        u.skills.some((s) => s.toLowerCase().includes(q))
      );
    });

  const conversation = db.conversations.find(
    (c) => c.projectId === project.id && c.roundId === activeRound?.id,
  );

  const teamMembers = db.team
    .filter((t) => t.projectId === project.id)
    .map((row) => ({ row, user: findUser(db, row.userId) }));
  const teamCandidates = db.users.filter(
    (u) => !teamMembers.some((t) => t.user?.id === u.id) && u.id !== project.ownerId,
  );

  const announcements = db.announcements
    .filter((a) => a.projectId === project.id)
    .sort((a, b) => Number(b.pinned) - Number(a.pinned) || Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to="/developer/projects"
          className="inline-flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-ink"
        >
          ← โปรเจกต์ทั้งหมด
        </Link>
        <div className="flex flex-wrap gap-1.5">
          <Link to={`/projects/${project.id}`}>
            <Button size="sm" variant="ghost">
              ดูหน้าโปรเจกต์
            </Button>
          </Link>
          {project.status === 'published' ? (
            <Button size="sm" variant="secondary" onClick={() => changeStatus(project.id, 'pause')} leftIcon={<Pause className="h-3.5 w-3.5" />}>
              พักรับ
            </Button>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => changeStatus(project.id, project.status === 'archived' ? 'unarchive' : 'reopen')}
              leftIcon={<Play className="h-3.5 w-3.5" />}
            >
              เปิดรับอีกครั้ง
            </Button>
          )}
          <Button
            size="sm"
            variant="ghost"
            onClick={() => changeStatus(project.id, 'archive')}
            leftIcon={<Archive className="h-3.5 w-3.5" />}
          >
            เก็บถาวร
          </Button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-3 p-4 sm:flex-row">
          <ProjectCover project={project} showTitle={false} className="h-24 w-full shrink-0 sm:h-20 sm:w-32" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-1.5">
              <h1 className="text-lg font-semibold text-ink">{project.title}</h1>
              <Badge tone={project.status === 'published' ? 'ok' : 'neutral'}>
                {project.status === 'published' ? 'เผยแพร่' : project.status === 'draft' ? 'ฉบับร่าง' : project.status === 'paused' ? 'พักรับ' : project.status === 'closed' ? 'ปิดรับ' : 'เก็บถาวร'}
              </Badge>
              <Badge tone="neutral">{project.access === 'open' ? 'Open Beta' : 'Closed Beta'}</Badge>
            </div>
            <p className="mt-0.5 text-xs text-ink-3">{project.tagline}</p>
            <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.6875rem] text-ink-3">
              <span>ผู้ทดสอบ {stats.activeMembers}</span>
              <span>จบแล้ว {stats.completed}</span>
              <span>ใบสมัครรอ {stats.pendingApplications}</span>
              <span>คำเชิญรอ {stats.pendingInvitations}</span>
              <span>Bug {stats.bugs}</span>
              <span>รีวิว {stats.reviews}</span>
              <span>★ {rating.count > 0 ? formatRating(rating.average) : '—'}</span>
            </div>
          </div>
          <div className="shrink-0 space-y-1.5">
            <Link to={`/developer/projects/${project.id}/edit`}>
              <Button size="sm" variant="secondary" className="w-full">
                แก้ไขข้อมูลโปรเจกต์
              </Button>
            </Link>
            <Button size="sm" variant="primary" className="w-full" onClick={() => setRoundModal(true)} leftIcon={<Plus className="h-3.5 w-3.5" />}>
              เพิ่มรอบทดสอบ
            </Button>
          </div>
        </div>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[0.6875rem] text-ink-3">รอบที่กำลังจัดการ:</span>
        <Select
          value={activeRound?.id ?? ''}
          onChange={(event) => setRoundId(event.target.value)}
          className="h-8 w-auto min-w-[14rem] text-xs"
          aria-label="เลือกรอบทดสอบ"
        >
          {rounds.length === 0 ? <option value="">ยังไม่มีรอบ</option> : null}
          {rounds.map((round) => (
            <option key={round.id} value={round.id}>
              ร{round.number} · {round.name} · {ROUND_STATUS_LABELS[round.status]}
            </option>
          ))}
        </Select>
        {activeRound ? (
          <div className="flex gap-1.5">
            <Button size="sm" variant={activeRound.status === 'open' ? 'soft' : 'secondary'} onClick={() => changeRoundStatus(activeRound.id, 'open')}>
              เปิดรับ
            </Button>
            <Button size="sm" variant="secondary" onClick={() => changeRoundStatus(activeRound.id, 'closed')}>
              ปิดรอบ
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setBuildModal(true)}>
              + Build
            </Button>
            <Button size="sm" variant="ghost" onClick={() => setPlanModal(true)}>
              แผนทดสอบ
            </Button>
          </div>
        ) : null}
      </div>

      <Tabs
        defaultId={initialTab}
        tabs={[
          {
            id: 'participants',
            label: 'ผู้เข้าร่วม',
            count: participants.length,
            content: (
              <Card>
                <CardHeader
                  title="ผู้เข้าร่วมรอบที่เลือก"
                  description={`${participants.length}/${activeRound?.slots ?? 0} ที่นั่ง`}
                  action={
                    <Button size="sm" variant="primary" onClick={() => setInviteModal(true)} leftIcon={<UserPlus className="h-3.5 w-3.5" />}>
                      เชิญผู้ทดสอบ
                    </Button>
                  }
                />
                {participants.length === 0 ? (
                  <p className="px-4 py-4 text-xs text-ink-3">ยังไม่มีผู้เข้าร่วมในรอบนี้</p>
                ) : (
                  <ul className="divide-y divide-line">
                    {participants.map(({ membership, user }) => {
                      const test = activeTests(db, membership.userId).find((t) => t.round.id === activeRound?.id);
                      return (
                        <li key={membership.id} className="flex flex-wrap items-center gap-2.5 px-4 py-3">
                          <Avatar user={user} size="sm" />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink">
                              {user?.displayName}
                              {user?.isDemo ? <DemoBadge /> : null}
                              <Badge tone={membership.status === 'completed' ? 'ok' : 'brand'}>
                                {membership.status === 'completed' ? 'จบรอบ' : 'กำลังทดสอบ'}
                              </Badge>
                            </p>
                            <p className="text-[0.625rem] text-ink-3">
                              @{user?.handle} · เข้าร่วม {timeAgo(membership.joinedAt)} · เช็กลิสต์{' '}
                              {test?.progress.done ?? 0}/{test?.progress.total ?? 0} · ฟีดแบ็ก{' '}
                              {test?.feedbackCount ?? 0}
                            </p>
                            <ProgressBar value={test?.percent ?? 0} className="mt-1 max-w-[16rem]" />
                          </div>
                          <div className="flex gap-1.5">
                            {membership.status === 'active' ? (
                              <Button size="sm" variant="secondary" onClick={() => setConfirmComplete(membership.id)}>
                                จบรอบ
                              </Button>
                            ) : null}
                            <Button size="sm" variant="ghost" onClick={() => setConfirmRemove(membership.id)}>
                              นำออก
                            </Button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Card>
            ),
          },
          {
            id: 'applicants',
            label: 'ใบสมัคร',
            count: pendingApps.length,
            content: (
              <div className="space-y-3">
                <Card>
                  <CardHeader title="ใบสมัครที่รออนุมัติ" description="อนุมัติแล้วผู้ทดสอบจะเข้าห้องแชทและได้ XP เข้าร่วม" />
                  {pendingApps.length === 0 ? (
                    <p className="px-4 py-4 text-xs text-ink-3">ไม่มีใบสมัครรออนุมัติ</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {pendingApps.map((application) => {
                        const applicant = findUser(db, application.userId);
                        const round = db.rounds.find((r) => r.id === application.roundId);
                        const full = round ? occupiedSlots(db, round.id) >= round.slots : true;
                        return (
                          <li key={application.id} className="px-4 py-3">
                            <div className="flex items-start gap-2.5">
                              <Avatar user={applicant} size="sm" />
                              <div className="min-w-0 flex-1">
                                <p className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink">
                                  {applicant?.displayName}
                                  {applicant?.isDemo ? <DemoBadge /> : null}
                                </p>
                                <p className="text-[0.625rem] text-ink-3">
                                  @{applicant?.handle} · {round?.name} · {timeAgo(application.createdAt)}
                                </p>
                                {application.message ? (
                                  <p className="mt-1 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs leading-5 text-ink-2">
                                    {application.message}
                                  </p>
                                ) : null}
                                <p className="mt-1 text-[0.625rem] text-ink-3">
                                  อุปกรณ์: {applicant?.devices.map((d) => `${d.label} (${PLATFORM_LABELS[d.platform]})`).join(', ') || 'ไม่ระบุ'}
                                </p>
                              </div>
                              <div className="flex shrink-0 flex-col gap-1.5">
                                <Button
                                  size="sm"
                                  variant="primary"
                                  disabled={full}
                                  onClick={() => decide(application.id, 'approved', 'ยินดีต้อนรับเข้าร่วมรอบทดสอบ')}
                                >
                                  อนุมัติ
                                </Button>
                                <Button size="sm" variant="ghost" onClick={() => decide(application.id, 'declined', 'ขออภัย รอบนี้เต็มหรือยังไม่ตรงกับความต้องการ')}>
                                  ปฏิเสธ
                                </Button>
                              </div>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Card>

                <Card>
                  <CardHeader title="ประวัติใบสมัคร" description="ทั้งหมดของโปรเจกต์นี้" />
                  <ul className="divide-y divide-line">
                    {applications.map((application) => (
                      <li key={application.id} className="flex items-center gap-2 px-4 py-2.5 text-xs">
                        <span className="min-w-0 flex-1 truncate">
                          {findUser(db, application.userId)?.displayName} ·{' '}
                          {db.rounds.find((r) => r.id === application.roundId)?.name}
                        </span>
                        <Badge
                          tone={
                            application.status === 'approved'
                              ? 'ok'
                              : application.status === 'pending'
                                ? 'warn'
                                : application.status === 'declined'
                                  ? 'danger'
                                  : 'neutral'
                          }
                        >
                          {application.status}
                        </Badge>
                        <span className="w-16 shrink-0 text-right text-[0.625rem] text-ink-3">
                          {timeAgo(application.createdAt)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              </div>
            ),
          },
          {
            id: 'rounds',
            label: 'รอบ & Build',
            count: rounds.length,
            content: (
              <div className="space-y-3">
                {rounds.map((round) => {
                  const builds = db.builds.filter((b) => b.roundId === round.id);
                  const cases = db.testCases.filter((t) => t.roundId === round.id);
                  const survey = db.surveys.find((s) => s.roundId === round.id);
                  return (
                    <Card key={round.id}>
                      <CardHeader
                        title={`รอบที่ ${round.number} · ${round.name}`}
                        description={`${formatDate(round.startsAt)} – ${formatDate(round.endsAt)}`}
                        action={
                          <div className="flex items-center gap-1.5">
                            <Badge tone={round.status === 'open' ? 'ok' : 'neutral'}>{round.status}</Badge>
                            <Button size="sm" variant="ghost" onClick={() => { setRoundId(round.id); setRoundModal(true); }}>
                              แก้ไข
                            </Button>
                          </div>
                        }
                      />
                      <div className="grid gap-3 p-4 sm:grid-cols-2">
                        <div className="space-y-0.5">
                          <MetaRow label="ที่นั่ง">{occupiedSlots(db, round.id)}/{round.slots}</MetaRow>
                          <MetaRow label="รางวัล">{round.rewardXp} XP · {round.rewardCredits} cr</MetaRow>
                          <MetaRow label="NDA">{round.ndaRequired ? 'ต้องยอมรับ' : 'ไม่ต้อง'}</MetaRow>
                          <MetaRow label="เช็กลิสต์">{cases.length} ข้อ</MetaRow>
                          <MetaRow label="แบบสอบถาม">{survey ? `${survey.questions.length} คำถาม` : 'ไม่มี'}</MetaRow>
                        </div>
                        <div>
                          <p className="mb-1 text-[0.6875rem] font-medium text-ink">Build ที่เผยแพร่</p>
                          {builds.length === 0 ? (
                            <p className="text-[0.6875rem] text-ink-3">ยังไม่มี build</p>
                          ) : (
                            <ul className="space-y-1">
                              {builds.map((build) => (
                                <li key={build.id} className="rounded-lg border border-line bg-surface-2 px-2 py-1.5">
                                  <p className="text-[0.6875rem] font-medium text-ink">{build.version}</p>
                                  <p className="text-[0.625rem] text-ink-3">{build.notes}</p>
                                  <p className="text-[0.5625rem] text-ink-3">{formatDate(build.releasedAt)}</p>
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </Card>
                  );
                })}
                {rounds.length === 0 ? (
                  <EmptyState
                    icon={<Plus className="h-5 w-5" />}
                    title="ยังไม่มีรอบทดสอบ"
                    description="เพิ่มรอบแรกเพื่อเปิดรับผู้ทดสอบ"
                    action={<Button variant="primary" onClick={() => setRoundModal(true)}>เพิ่มรอบ</Button>}
                  />
                ) : null}
              </div>
            ),
          },
          {
            id: 'team',
            label: 'ทีม',
            count: teamMembers.length,
            content: (
              <Card>
                <CardHeader
                  title="ทีมโปรเจกต์"
                  description="กำหนดโปรไฟล์จำลองให้ช่วยดูแลโปรเจกต์ — สิทธิ์นี้เป็นการจำลองในเครื่องเท่านั้น"
                />
                <ul className="divide-y divide-line">
                  {teamMembers.map(({ row, user }) => (
                    <li key={row.id} className="flex flex-wrap items-center gap-2.5 px-4 py-3">
                      <Avatar user={user} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink">
                          {user?.displayName}
                          {user?.isDemo ? <DemoBadge /> : null}
                        </p>
                        <p className="text-[0.625rem] text-ink-3">
                          @{user?.handle} · {row.role === 'owner' ? 'เจ้าของโปรเจกต์' : row.role === 'maintainer' ? 'ผู้ดูแล' : 'ผู้สังเกตการณ์'}
                        </p>
                      </div>
                      <Badge tone={row.role === 'owner' ? 'brand' : 'neutral'}>{row.role}</Badge>
                      {row.role !== 'owner' ? (
                        <Button size="sm" variant="ghost" onClick={() => removeTeamMember(project.id, row.userId)}>
                          นำออก
                        </Button>
                      ) : null}
                    </li>
                  ))}
                </ul>
                <div className="space-y-2.5 border-t border-line p-4">
                  <p className="text-[0.6875rem] font-medium text-ink">เพิ่มสมาชิกจากโปรไฟล์ในเครื่อง</p>
                  <div className="flex flex-wrap items-end gap-2">
                    <div className="min-w-[12rem] flex-1">
                      <Select
                        value={teamUserId}
                        onChange={(event) => setTeamUserId(event.target.value)}
                        aria-label="เลือกโปรไฟล์ที่จะเพิ่มเข้าทีม"
                      >
                        <option value="">— เลือกโปรไฟล์ —</option>
                        {teamCandidates.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.displayName} (@{candidate.handle})
                          </option>
                        ))}
                      </Select>
                    </div>
                    <Select
                      value={teamRole}
                      onChange={(event) => setTeamRole(event.target.value as 'maintainer' | 'observer')}
                      className="w-32"
                      aria-label="บทบาทในทีม"
                    >
                      <option value="maintainer">ผู้ดูแล</option>
                      <option value="observer">ผู้สังเกตการณ์</option>
                    </Select>
                    <Button
                      variant="primary"
                      disabled={!teamUserId}
                      onClick={() => {
                        const result = addTeamMember(project.id, teamUserId, teamRole);
                        if (result.ok) setTeamUserId('');
                      }}
                    >
                      เพิ่มเข้าทีม
                    </Button>
                  </div>
                  <p className="text-[0.625rem] leading-5 text-ink-3">
                    ผู้ดูแลเห็นกล่องฟีดแบ็กและตัดสินรายการได้ (ผ่านการตรวจสิทธิ์ใน service)
                    — ไม่ใช่ระบบ permission จริงบนเซิร์ฟเวอร์
                  </p>
                </div>
              </Card>
            ),
          },
          {
            id: 'feedback',
            label: 'ฟีดแบ็ก',
            count: submissions.filter((s) => s.status === 'submitted').length,
            content: (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <SegmentedControl
                    ariaLabel="กรองสถานะฟีดแบ็ก"
                    size="sm"
                    value={feedbackFilter}
                    onChange={setFeedbackFilter}
                    options={[
                      { value: 'submitted', label: 'รอตรวจ' },
                      { value: 'needs-revision', label: 'ขอแก้ไข' },
                      { value: 'accepted', label: 'อนุมัติ' },
                      { value: 'rejected', label: 'ปฏิเสธ' },
                      { value: 'all', label: 'ทั้งหมด' },
                    ]}
                  />
                  <span className="text-[0.6875rem] text-ink-3">{filteredSubmissions.length} รายการ</span>
                </div>

                {filteredSubmissions.length === 0 ? (
                  <EmptyState
                    icon={<MessageSquare className="h-5 w-5" />}
                    title="ไม่มีรายการในตัวกรองนี้"
                    description="เปลี่ยนตัวกรองหรือรอฟีดแบ็กใหม่จากผู้ทดสอบ"
                  />
                ) : (
                  <Card>
                    <ul className="divide-y divide-line">
                      {filteredSubmissions.map((submission) => {
                        const author = findUser(db, submission.authorId);
                        return (
                          <li key={`${submission.kind}-${submission.id}`} className="flex flex-wrap items-center gap-2 px-4 py-2.5">
                            <span
                              className={cn(
                                'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                                submission.kind === 'bug'
                                  ? 'bg-danger/10 text-danger'
                                  : submission.kind === 'review'
                                    ? 'bg-warn/10 text-warn'
                                    : 'bg-brand-soft text-brand-ink',
                              )}
                            >
                              {submission.kind === 'bug' ? <Bug className="h-3.5 w-3.5" /> : submission.kind === 'review' ? <Star className="h-3.5 w-3.5" /> : <MessageSquare className="h-3.5 w-3.5" />}
                            </span>
                            <div className="min-w-0 flex-1">
                              <Link to={`/feedback/${submission.id}`} className="text-[0.8125rem] font-medium text-ink hover:text-brand">
                                {submission.title}
                              </Link>
                              <p className="text-[0.625rem] text-ink-3">
                                {author?.displayName} · {db.rounds.find((r) => r.id === submission.roundId)?.name} · {timeAgo(submission.at)}
                              </p>
                            </div>
                            {submission.severity ? (
                              <Badge tone={SEVERITY_TONE[submission.severity]}>{SEVERITY_LABELS[submission.severity]}</Badge>
                            ) : null}
                            <Badge tone={FEEDBACK_STATUS_TONE[submission.status]}>{FEEDBACK_STATUS_LABELS[submission.status]}</Badge>
                            {submission.kind !== 'survey' ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() =>
                                  setDecision({
                                    kind: submission.kind === 'bug' ? 'bug' : 'review',
                                    id: submission.id,
                                    title: submission.title,
                                    status: FEEDBACK_STATUS_LABELS[submission.status],
                                  })
                                }
                              >
                                ตัดสิน
                              </Button>
                            ) : (
                              <Link to={`/feedback/${submission.id}`}>
                                <Button size="sm" variant="ghost">ดูคำตอบ</Button>
                              </Link>
                            )}
                          </li>
                        );
                      })}
                    </ul>
                  </Card>
                )}
              </div>
            ),
          },
          {
            id: 'announce',
            label: 'ประกาศ & แชท',
            count: announcements.length,
            content: (
              <div className="grid gap-3 lg:grid-cols-2">
                <Card>
                  <CardHeader title="ประกาศถึงผู้ทดสอบ" description="ผู้ที่อยู่ในรอบจะได้รับการแจ้งเตือน" />
                  <div className="space-y-2.5 p-4">
                    <Field label="หัวข้อ" required>
                      <Input value={annTitle} onChange={(event) => setAnnTitle(event.target.value)} maxLength={100} />
                    </Field>
                    <Field label="เนื้อหา" required>
                      <Textarea rows={4} value={annBody} onChange={(event) => setAnnBody(event.target.value)} maxLength={1500} />
                    </Field>
                    <Button
                      variant="primary"
                      className="w-full"
                      disabled={annTitle.trim().length < 4 || annBody.trim().length < 10}
                      leftIcon={<Megaphone className="h-4 w-4" />}
                      onClick={() => {
                        const result = publishAnnouncement({
                          projectId: project.id,
                          roundId: activeRound?.id ?? null,
                          title: annTitle,
                          body: annBody,
                          pinned: false,
                        });
                        if (result.ok) {
                          setAnnTitle('');
                          setAnnBody('');
                        }
                      }}
                    >
                      ส่งประกาศ
                    </Button>
                  </div>
                </Card>

                <Card>
                  <CardHeader title="ประกาศที่ส่งแล้ว" description={`${announcements.length} รายการ`} />
                  {announcements.length === 0 ? (
                    <p className="px-4 py-4 text-xs text-ink-3">ยังไม่มีประกาศ</p>
                  ) : (
                    <ul className="divide-y divide-line">
                      {announcements.map((announcement) => (
                        <li key={announcement.id} className="px-4 py-3">
                          <p className="text-[0.8125rem] font-medium text-ink">{announcement.title}</p>
                          <p className="mt-0.5 whitespace-pre-line text-[0.6875rem] leading-5 text-ink-2">{announcement.body}</p>
                          <p className="mt-1 text-[0.625rem] text-ink-3">{formatDateTime(announcement.createdAt)}</p>
                        </li>
                      ))}
                    </ul>
                  )}
                </Card>

                <Card className="overflow-hidden lg:col-span-2">
                  {conversation ? (
                    <ChatThread conversationId={conversation.id} />
                  ) : (
                    <EmptyState
                      icon={<MessageSquare className="h-5 w-5" />}
                      title="ยังไม่มีห้องแชทของรอบนี้"
                      description="ห้องแชทจะถูกสร้างเมื่อมีผู้ทดสอบคนแรกเข้าร่วม"
                    />
                  )}
                </Card>
              </div>
            ),
          },
        ]}
      />

      {/* Round modal */}
      <RoundModal
        open={roundModal}
        onClose={() => setRoundModal(false)}
        projectId={project.id}
        existing={roundId ? rounds.find((r) => r.id === roundId) : undefined}
        defaultNda={project.ndaRequired}
        ndaText={project.ndaText}
        onSave={(input) => {
          const result = saveRound(input);
          if (result.ok) setRoundModal(false);
        }}
      />

      {/* Build modal */}
      {activeRound ? (
        <BuildModal
          open={buildModal}
          onClose={() => setBuildModal(false)}
          onSave={(version, notes) => {
            const result = saveBuild({ projectId: project.id, roundId: activeRound.id, version, notes });
            if (result.ok) setBuildModal(false);
          }}
          suggested={db.builds.filter((b) => b.roundId === activeRound.id).slice(-1)[0]?.version}
        />
      ) : null}

      {/* Test plan modal */}
      {activeRound ? (
        <TestPlanModal
          open={planModal}
          onClose={() => setPlanModal(false)}
          projectId={project.id}
          roundId={activeRound.id}
          onSave={(cases, survey) => {
            const result = saveTestPlan(project.id, activeRound.id, cases, survey);
            if (result.ok) setPlanModal(false);
          }}
        />
      ) : null}

      {/* Invite modal */}
      <Modal
        open={inviteModal}
        onClose={() => setInviteModal(false)}
        title="เชิญผู้ทดสอบ"
        description={activeRound ? `รอบ: ${activeRound.name}` : 'ยังไม่มีรอบทดสอบ'}
        size="lg"
        footer={
          <>
            <Button variant="ghost" onClick={() => setInviteModal(false)}>ปิด</Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
            <Input
              value={inviteQuery}
              onChange={(event) => setInviteQuery(event.target.value)}
              placeholder="ค้นหาชื่อ @handle หรือทักษะ…"
              className="pl-9"
            />
          </div>
          <Field label="ข้อความแนบไปกับคำเชิญ">
            <Textarea rows={2} value={inviteMessage} onChange={(event) => setInviteMessage(event.target.value)} maxLength={300} />
          </Field>
          <ul className="max-h-[20rem] space-y-1.5 overflow-y-auto">
            {candidates.map((candidate) => {
              const overlap = candidate.skills.filter((s) =>
                project.tags.some((tag) => tag.toLowerCase() === s.toLowerCase()),
              );
              const alreadyInvited = db.invitations.some(
                (i) => i.userId === candidate.id && i.roundId === activeRound?.id && i.status === 'pending',
              );
              return (
                <li key={candidate.id} className="flex items-center gap-2.5 rounded-lg border border-line bg-surface p-2.5">
                  <Avatar user={candidate} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink">
                      {candidate.displayName}
                      {candidate.isDemo ? <DemoBadge /> : null}
                    </p>
                    <p className="truncate text-[0.625rem] text-ink-3">
                      @{candidate.handle} · {candidate.headline}
                    </p>
                    <p className="mt-0.5 text-[0.625rem] text-ink-3">
                      อุปกรณ์: {candidate.devices.map((d) => PLATFORM_LABELS[d.platform]).join(', ') || '—'}
                      {overlap.length > 0 ? ` · ทักษะตรง: ${overlap.slice(0, 2).join(', ')}` : ''}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant={alreadyInvited ? 'secondary' : 'primary'}
                    disabled={!activeRound || alreadyInvited}
                    onClick={() => {
                      if (!activeRound) return;
                      invite(activeRound.id, candidate.id, inviteMessage);
                    }}
                  >
                    {alreadyInvited ? 'เชิญแล้ว' : 'เชิญ'}
                  </Button>
                </li>
              );
            })}
          </ul>
          <p className="text-[0.625rem] text-ink-3">
            คำเชิญจะปรากฏในหน้าผู้ทดสอบเมื่อสลับโปรไฟล์ — ไม่มีการส่งอีเมลหรือ push
          </p>
        </div>
      </Modal>

      <DecisionDialog
        open={!!decision}
        onClose={() => setDecision(null)}
        kind={decision?.kind ?? 'bug'}
        id={decision?.id ?? ''}
        title={decision?.title ?? ''}
        currentStatus={decision?.status ?? ''}
      />

      <ConfirmDialog
        open={!!confirmComplete}
        onClose={() => setConfirmComplete(null)}
        onConfirm={() => confirmComplete && complete(confirmComplete)}
        title="ทำเครื่องหมายว่าจบรอบ?"
        description="ผู้ทดสอบจะได้รับ XP และ credits ของรอบนี้ทันที (ให้ซ้ำไม่ได้)"
        confirmLabel="จบรอบ"
        tone="primary"
      />
      <ConfirmDialog
        open={!!confirmRemove}
        onClose={() => setConfirmRemove(null)}
        onConfirm={() => confirmRemove && remove(confirmRemove)}
        title="นำผู้ทดสอบออกจากรอบ?"
        description="ผู้ทดสอบจะออกจากห้องแชทและไม่นับในที่นั่งอีก"
        confirmLabel="นำออก"
      />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Modals                                                              */
/* ------------------------------------------------------------------ */

function RoundModal({
  open,
  onClose,
  projectId,
  existing,
  defaultNda,
  ndaText,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  existing?: { id: string; name: string; access: BetaAccess; slots: number; startsAt: string; endsAt: string; instructions: string; rewardXp: number; rewardCredits: number; ndaRequired: boolean; eligibility: { minLevel: number; minReputation: number; requiredPlatforms: Platform[] } };
  defaultNda: boolean;
  ndaText: string;
  onSave: (input: {
    id?: string;
    projectId: string;
    name: string;
    access: BetaAccess;
    slots: number;
    startsAt: string;
    endsAt: string;
    instructions: string;
    rewardXp: number;
    rewardCredits: number;
    ndaRequired: boolean;
    eligibility: { minLevel: number; minReputation: number; requiredPlatforms: Platform[]; notes: string };
  }) => void;
}) {
  const [name, setName] = useState(existing?.name ?? 'รอบทดสอบใหม่');
  const [access, setAccess] = useState<BetaAccess>(existing?.access ?? 'closed');
  const [slots, setSlots] = useState(existing?.slots ?? 20);
  const [startsAt, setStartsAt] = useState(existing?.startsAt ?? new Date().toISOString());
  const [endsAt, setEndsAt] = useState(existing?.endsAt ?? new Date(Date.now() + 14 * 86_400_000).toISOString());
  const [instructions, setInstructions] = useState(existing?.instructions ?? 'อธิบายสิ่งที่ต้องทดสอบและวิธีรายงานผล');
  const [rewardXp, setRewardXp] = useState(existing?.rewardXp ?? 80);
  const [rewardCredits, setRewardCredits] = useState(existing?.rewardCredits ?? 20);
  const [ndaRequired, setNdaRequired] = useState(existing?.ndaRequired ?? defaultNda);
  const [minLevel, setMinLevel] = useState(existing?.eligibility.minLevel ?? 1);
  const [minReputation, setMinReputation] = useState(existing?.eligibility.minReputation ?? 0);
  const [requiredPlatform, setRequiredPlatform] = useState<Platform | ''>(
    existing?.eligibility.requiredPlatforms[0] ?? '',
  );

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={existing ? 'แก้ไขรอบทดสอบ' : 'เพิ่มรอบทดสอบใหม่'}
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
          <Button
            variant="primary"
            onClick={() =>
              onSave({
                id: existing?.id,
                projectId,
                name,
                access,
                slots,
                startsAt,
                endsAt,
                instructions,
                rewardXp,
                rewardCredits,
                ndaRequired,
                eligibility: {
                  minLevel,
                  minReputation,
                  requiredPlatforms: requiredPlatform ? [requiredPlatform] : [],
                  notes: '',
                },
              })
            }
          >
            บันทึกรอบ
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="ชื่อรอบ" required>
          <Input value={name} onChange={(event) => setName(event.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="รูปแบบ">
            <Select value={access} onChange={(event) => setAccess(event.target.value as BetaAccess)}>
              <option value="open">Open Beta</option>
              <option value="closed">Closed Beta</option>
            </Select>
          </Field>
          <Field label="ที่นั่ง">
            <Input type="number" min={1} max={500} value={slots} onChange={(event) => setSlots(Number(event.target.value))} />
          </Field>
          <Field label="รางวัล XP">
            <Input type="number" min={0} max={1000} value={rewardXp} onChange={(event) => setRewardXp(Number(event.target.value))} />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="วันเริ่ม">
            <Input type="date" value={toDateInputValue(startsAt)} onChange={(event) => setStartsAt(fromDateInputValue(event.target.value) || startsAt)} />
          </Field>
          <Field label="วันสิ้นสุด">
            <Input type="date" value={toDateInputValue(endsAt)} onChange={(event) => setEndsAt(fromDateInputValue(event.target.value, true) || endsAt)} />
          </Field>
        </div>
        <Field label="คำแนะนำการทดสอบ" required>
          <Textarea rows={3} value={instructions} onChange={(event) => setInstructions(event.target.value)} />
        </Field>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="Credits รางวัล">
            <Input type="number" min={0} max={500} value={rewardCredits} onChange={(event) => setRewardCredits(Number(event.target.value))} />
          </Field>
          <Field label="เลเวลขั้นต่ำ">
            <Input type="number" min={1} max={50} value={minLevel} onChange={(event) => setMinLevel(Number(event.target.value))} />
          </Field>
          <Field label="ชื่อเสียงขั้นต่ำ">
            <Input type="number" min={0} max={500} value={minReputation} onChange={(event) => setMinReputation(Number(event.target.value))} />
          </Field>
        </div>
        <Field label="ต้องมีอุปกรณ์">
          <Select value={requiredPlatform} onChange={(event) => setRequiredPlatform(event.target.value as Platform | '')}>
            <option value="">ไม่กำหนด</option>
            {PLATFORMS.map((platform) => (
              <option key={platform} value={platform}>{PLATFORM_LABELS[platform]}</option>
            ))}
          </Select>
        </Field>
        <Switch checked={ndaRequired} onChange={setNdaRequired} label="ต้องยอมรับ NDA" />
        {ndaRequired ? (
          <p className="rounded-lg bg-surface-2 px-2.5 py-2 text-[0.625rem] leading-5 text-ink-3">
            ใช้ข้อความ NDA ของโปรเจกต์: “{ndaText.slice(0, 110)}…”
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

function BuildModal({
  open,
  onClose,
  onSave,
  suggested,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (version: string, notes: string) => void;
  suggested?: string;
}) {
  const [version, setVersion] = useState(suggested ? `${suggested}-next` : '0.1.0');
  const [notes, setNotes] = useState('');
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="เพิ่ม Build ใหม่"
      size="sm"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
          <Button variant="primary" disabled={!version.trim()} onClick={() => onSave(version, notes)}>
            บันทึก Build
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="เวอร์ชัน" required hint="เช่น 0.9.3 หรือ 1.0.0-beta.2">
          <Input value={version} onChange={(event) => setVersion(event.target.value)} />
        </Field>
        <Field label="สรุปการเปลี่ยนแปลง">
          <Textarea rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} maxLength={500} />
        </Field>
        <p className="text-[0.625rem] text-ink-3">ผู้ทดสอบจะเห็น build ล่าสุดในหน้าทดสอบและฟอร์ม Bug</p>
      </div>
    </Modal>
  );
}

function TestPlanModal({
  open,
  onClose,
  projectId,
  roundId,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  projectId: string;
  roundId: string;
  onSave: (
    cases: { id?: string; title: string; description: string; required: boolean }[],
    survey: { title: string; description: string; questions: { id: string; type: 'rating' | 'scale' | 'single' | 'multi' | 'text'; label: string; help: string; required: boolean; options: string[] }[] } | null,
  ) => void;
}) {
  const db = useAppStore((state) => state.db);
  const existingCases = db.testCases.filter((t) => t.roundId === roundId).sort((a, b) => a.order - b.order);
  const existingSurvey = db.surveys.find((s) => s.roundId === roundId);
  const [cases, setCases] = useState<{ id?: string; title: string; description: string; required: boolean }[]>(
    existingCases.length > 0
      ? existingCases.map((c) => ({ id: c.id, title: c.title, description: c.description, required: c.required }))
      : [{ title: '', description: '', required: true }],
  );
  const [surveyEnabled, setSurveyEnabled] = useState(!!existingSurvey);
  const [surveyTitle, setSurveyTitle] = useState(existingSurvey?.title ?? 'แบบสอบถามท้ายรอบ');
  const [questions, setQuestions] = useState(
    existingSurvey?.questions ?? [
      { id: 'q1', type: 'rating' as const, label: 'ความพึงพอใจโดยรวม', help: '1–5', required: true, options: [] },
    ],
  );

  void projectId;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="แผนทดสอบของรอบ"
      size="lg"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>ยกเลิก</Button>
          <Button
            variant="primary"
            onClick={() =>
              onSave(
                cases.filter((c) => c.title.trim()).map((c) => ({ id: c.id, ...c })),
                surveyEnabled
                  ? {
                      title: surveyTitle,
                      description: 'คำตอบของคุณช่วยจัดลำดับงานก่อนเปิดตัว',
                      questions: questions.map((q) => ({ ...q })),
                    }
                  : null,
              )
            }
          >
            บันทึกแผนทดสอบ
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <p className="text-sm font-semibold text-ink">เช็กลิสต์</p>
          <Button size="sm" variant="secondary" onClick={() => setCases((prev) => [...prev, { title: '', description: '', required: true }])}>
            + ข้อทดสอบ
          </Button>
        </div>
        <ul className="space-y-2">
          {cases.map((testCase, index) => (
            <li key={index} className="rounded-lg border border-line p-2.5">
              <div className="flex items-start gap-2">
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Input
                    value={testCase.title}
                    onChange={(event) => setCases((prev) => prev.map((c, i) => (i === index ? { ...c, title: event.target.value } : c)))}
                    placeholder="ชื่อข้อทดสอบ"
                    className="h-8 text-xs"
                  />
                  <Input
                    value={testCase.description}
                    onChange={(event) => setCases((prev) => prev.map((c, i) => (i === index ? { ...c, description: event.target.value } : c)))}
                    placeholder="รายละเอียด"
                    className="h-8 text-xs"
                  />
                  <Checkbox
                    checked={testCase.required}
                    onChange={(checked) => setCases((prev) => prev.map((c, i) => (i === index ? { ...c, required: checked } : c)))}
                    label="จำเป็น"
                  />
                </div>
                <button
                  type="button"
                  aria-label="ลบ"
                  onClick={() => setCases((prev) => prev.filter((_, i) => i !== index))}
                  className="text-ink-3 hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </li>
          ))}
        </ul>

        <Switch checked={surveyEnabled} onChange={setSurveyEnabled} label="มีแบบสอบถาม" />
        {surveyEnabled ? (
          <div className="space-y-2">
            <Input value={surveyTitle} onChange={(event) => setSurveyTitle(event.target.value)} className="h-9 text-xs" />
            <ul className="space-y-1.5">
              {questions.map((question, index) => (
                <li key={index} className="flex flex-wrap items-center gap-1.5">
                  <Input
                    value={question.label}
                    onChange={(event) => setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, label: event.target.value } : q)))}
                    placeholder="คำถาม"
                    className="h-8 min-w-[10rem] flex-1 text-xs"
                  />
                  <Select
                    value={question.type}
                    onChange={(event) => setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, type: event.target.value as 'rating' | 'scale' | 'single' | 'multi' | 'text' } : q)))}
                    className="h-8 w-28 text-xs"
                  >
                    <option value="rating">1–5</option>
                    <option value="scale">สเกล</option>
                    <option value="single">เลือก 1</option>
                    <option value="multi">หลายข้อ</option>
                    <option value="text">ข้อความ</option>
                  </Select>
                </li>
              ))}
            </ul>
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                setQuestions((prev) => [
                  ...prev,
                  { id: `q${prev.length + 1}`, type: 'text', label: '', help: '', required: false, options: [] },
                ])
              }
            >
              + คำถาม
            </Button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
