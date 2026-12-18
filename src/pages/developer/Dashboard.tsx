import { Link } from 'react-router-dom';
import {
  Activity,
  Bug,
  ClipboardList,
  Inbox,
  MessageSquareWarning,
  Plus,
  Star,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/date';
import { formatRating } from '@/lib/format';
import { projectRoundStats, findUser } from '@/store/selectors';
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
import { ProjectCover } from '@/components/brand';

export function DeveloperDashboardPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const setRole = useAppStore((state) => state.setRole);
  const user = findUser(db, userId);

  const projects = db.projects.filter((p) => p.ownerId === userId);
  const stats = projects.map((project) => ({
    project,
    stats: projectRoundStats(db, project.id),
  }));

  const activeTesters = stats.reduce((sum, s) => sum + s.stats.activeMembers, 0);
  const pendingApps = stats.reduce((sum, s) => sum + s.stats.pendingApplications, 0);
  const pendingInvites = stats.reduce((sum, s) => sum + s.stats.pendingInvitations, 0);
  const needsAction = stats.reduce((sum, s) => sum + s.stats.needsAction, 0);
  const totalBugs = stats.reduce((sum, s) => sum + s.stats.bugs, 0);
  const acceptedBugs = stats.reduce((sum, s) => sum + s.stats.acceptedBugs, 0);

  const incoming = [
    ...db.bugReports
      .filter((b) => projects.some((p) => p.id === b.projectId) && b.status !== 'accepted')
      .map((b) => ({
        id: b.id,
        kind: 'bug' as const,
        title: b.title,
        authorId: b.authorId,
        projectId: b.projectId,
        status: b.status,
        at: b.updatedAt,
      })),
    ...db.reviews
      .filter((r) => projects.some((p) => p.id === r.projectId) && r.status !== 'accepted')
      .map((r) => ({
        id: r.id,
        kind: 'review' as const,
        title: r.title,
        authorId: r.authorId,
        projectId: r.projectId,
        status: r.status,
        at: r.updatedAt,
      })),
  ]
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at))
    .slice(0, 5);

  return (
    <div className="space-y-4">
      <div className="surface-card relative overflow-hidden p-5">
        <div className="absolute inset-0 bg-gradient-to-br from-brand-soft via-surface to-surface" />
        <div className="relative flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <Avatar user={user} size="lg" />
            <div>
              <p className="text-[0.6875rem] font-medium uppercase tracking-[0.1em] text-ink-3">
                Developer mode · local workspace
              </p>
              <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-ink">
                แดชบอร์ดนักพัฒนา
              </h1>
              <p className="mt-1 max-w-xl text-xs leading-5 text-ink-2">
                {user?.displayName} · {projects.length} โปรเจกต์ ·{' '}
                {projects.filter((p) => p.status === 'published').length} ที่เผยแพร่แล้ว — ตัวเลขทั้งหมดคำนวณจากข้อมูลในเครื่อง
              </p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link to="/developer/projects/new">
              <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                สร้างโปรเจกต์
              </Button>
            </Link>
            <Button variant="secondary" onClick={() => setRole('tester')}>
              สลับเป็น Tester
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile
          label="ผู้ทดสอบที่ใช้งานอยู่"
          value={activeTesters}
          hint={`${projects.length} โปรเจกต์ที่ดูแล`}
          icon={<Users className="h-4 w-4" />}
          tone="brand"
        />
        <StatTile
          label="ใบสมัครรออนุมัติ"
          value={pendingApps}
          hint={pendingInvites > 0 ? `${pendingInvites} คำเชิญรอตอบ` : 'ไม่มีคำเชิญค้าง'}
          icon={<Inbox className="h-4 w-4" />}
          tone={pendingApps > 0 ? 'warn' : 'default'}
        />
        <StatTile
          label="ฟีดแบ็กรอตรวจ"
          value={needsAction}
          hint="Bug + รีวิวที่ยังไม่ตัดสิน"
          icon={<MessageSquareWarning className="h-4 w-4" />}
          tone={needsAction > 0 ? 'warn' : 'ok'}
        />
        <StatTile
          label="Bug ที่ยืนยันแล้ว"
          value={acceptedBugs}
          hint={`จากทั้งหมด ${totalBugs} รายการ`}
          icon={<Bug className="h-4 w-4" />}
          tone="ok"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="min-w-0 space-y-4">
          <Card>
            <CardHeader
              title="โปรเจกต์ของฉัน"
              description="ความคืบหน้าและที่นั่งคงเหลือ"
              action={
                <Link to="/developer/projects" className="text-xs font-medium text-brand hover:underline">
                  จัดการทั้งหมด
                </Link>
              }
            />
            {stats.length === 0 ? (
              <div className="p-4">
                <EmptyState
                  icon={<ClipboardList className="h-5 w-5" />}
                  title="ยังไม่มีโปรเจกต์"
                  description="สร้างโปรเจกต์แรกเพื่อเปิดรับผู้ทดสอบ — การเผยแพร่ฟรีและไม่ต้องใช้ credits"
                  action={
                    <Link to="/developer/projects/new">
                      <Button variant="primary">สร้างโปรเจกต์</Button>
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {stats.map(({ project, stats: s }) => (
                  <li key={project.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                    <ProjectCover project={project} showTitle={false} className="h-12 w-16 shrink-0" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          to={`/projects/${project.id}`}
                          className="text-[0.8125rem] font-medium text-ink hover:text-brand"
                        >
                          {project.title}
                        </Link>
                        <Badge
                          tone={
                            project.status === 'published'
                              ? 'ok'
                              : project.status === 'paused'
                                ? 'warn'
                                : project.status === 'archived'
                                  ? 'danger'
                                  : 'neutral'
                          }
                        >
                          {project.status === 'published'
                            ? 'เผยแพร่'
                            : project.status === 'draft'
                              ? 'ฉบับร่าง'
                              : project.status === 'paused'
                                ? 'พักรับ'
                                : project.status === 'closed'
                                  ? 'ปิดรับ'
                                  : 'เก็บถาวร'}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                        {s.rounds.length} รอบ · ผู้ทดสอบ {s.activeMembers} · Bug {s.bugs} · รีวิว{' '}
                        {s.reviews}
                        {s.rating.count > 0 ? ` · ${formatRating(s.rating.average)}★` : ''}
                      </p>
                      <div className="mt-1.5 max-w-xs">
                        <ProgressBar
                          value={s.acceptedBugs}
                          total={Math.max(1, s.bugs)}
                          tone="ok"
                          className="h-1"
                        />
                      </div>
                    </div>
                    <div className="flex shrink-0 gap-1.5">
                      {s.pendingApplications > 0 ? (
                        <Badge tone="warn">{s.pendingApplications} ใบสมัครใหม่</Badge>
                      ) : null}
                      <Link to={`/developer/projects/${project.id}`}>
                        <Button size="sm" variant="secondary">
                          จัดการ
                        </Button>
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card>
            <CardHeader
              title="ฟีดแบ็กล่าสุด"
              description="ต้องตัดสินหรือตอบกลับ"
              action={
                <Link to="/developer/feedback" className="text-xs font-medium text-brand hover:underline">
                  กล่องฟีดแบ็ก
                </Link>
              }
            />
            {incoming.length === 0 ? (
              <p className="px-4 py-4 text-xs text-ink-3">ไม่มีฟีดแบ็กรอตรวจ 🎉</p>
            ) : (
              <ul className="divide-y divide-line">
                {incoming.map((item) => {
                  const project = projects.find((p) => p.id === item.projectId);
                  return (
                    <li key={`${item.kind}-${item.id}`} className="flex items-center gap-2.5 px-4 py-2.5">
                      <span
                        className={cn(
                          'flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                          item.kind === 'bug' ? 'bg-danger/10 text-danger' : 'bg-warn/10 text-warn',
                        )}
                      >
                        {item.kind === 'bug' ? <Bug className="h-3.5 w-3.5" /> : <Star className="h-3.5 w-3.5" />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/feedback/${item.id}`}
                          className="text-[0.8125rem] font-medium text-ink hover:text-brand"
                        >
                          {item.title}
                        </Link>
                        <p className="text-[0.625rem] text-ink-3">
                          {project?.title} · {findUser(db, item.authorId)?.displayName} ·{' '}
                          {timeAgo(item.at)}
                        </p>
                      </div>
                      <Badge tone={item.status === 'needs-revision' ? 'warn' : 'brand'}>
                        {item.status === 'needs-revision' ? 'ขอแก้ไข' : 'รอตรวจ'}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-3">
          <Card>
            <CardHeader title="ภาพรวมแคตตาล็อก" />
            <div className="space-y-2 p-4 text-xs">
              <div className="flex justify-between">
                <span className="text-ink-3">โปรเจกต์ที่เผยแพร่</span>
                <span className="font-medium text-ink">
                  {projects.filter((p) => p.status === 'published').length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-3">รอบที่เปิดรับ</span>
                <span className="font-medium text-ink">
                  {db.rounds.filter((r) => projects.some((p) => p.id === r.projectId) && r.status === 'open').length}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-3">คำเชิญที่รอตอบ</span>
                <span className="font-medium text-ink">{pendingInvites}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-ink-3">รอรีวิวจากผู้ทดสอบ</span>
                <span className="font-medium text-ink">
                  {db.memberships.filter(
                    (m) => projects.some((p) => p.id === m.projectId) && m.status === 'active',
                  ).length}{' '}
                  คน
                </span>
              </div>
              <Link
                to="/developer/applications"
                className="mt-1 flex items-center justify-center gap-1 rounded-lg bg-surface-2 py-1.5 text-[0.6875rem] font-medium text-brand hover:bg-surface-3"
              >
                <Activity className="h-3 w-3" /> ดูใบสมัคร & คำเชิญ
              </Link>
            </div>
          </Card>

          <Card className="p-4">
            <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
              <ClipboardList className="h-3.5 w-3.5 text-brand" /> ขั้นตอนถัดไปที่แนะนำ
            </p>
            <ol className="mt-2 space-y-1.5 text-[0.6875rem] leading-5 text-ink-2">
              <li>1. ตัดสินฟีดแบ็กที่รออยู่ {needsAction} รายการ</li>
              <li>2. อนุมัติ/ปฏิเสธใบสมัคร {pendingApps} ใบ</li>
              <li>3. ประกาศ Build ใหม่ให้ผู้ทดสอบทราบ</li>
              <li>4. ปิดรอบที่หมดเวลาแล้วเพื่อสรุปผล</li>
            </ol>
            <Link to="/developer/feedback">
              <Button variant="primary" size="sm" className="mt-3 w-full">
                ไปที่กล่องฟีดแบ็ก
              </Button>
            </Link>
          </Card>
        </aside>
      </div>
    </div>
  );
}
