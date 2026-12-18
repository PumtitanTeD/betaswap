import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, MailCheck, UserPlus } from 'lucide-react';
import { timeAgo } from '@/lib/date';
import { PLATFORM_LABELS } from '@/domain/labels';
import { occupiedSlots } from '@/domain/rules';
import { findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DemoBadge,
  EmptyState,
  SectionHeading,
} from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/forms';
import { ConfirmDialog } from '@/components/ui/overlay';

export function DeveloperApplicationsPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const decide = useAppStore((state) => state.decideApplication);
  const revoke = useAppStore((state) => state.revokeInvitation);
  const [tab, setTab] = useState<'pending' | 'history' | 'invitations'>('pending');
  const [revokeTarget, setRevokeTarget] = useState<string | null>(null);

  const myProjects = db.projects.filter((p) => p.ownerId === userId);
  const projectIds = new Set(myProjects.map((p) => p.id));

  const applications = db.applications
    .filter((a) => projectIds.has(a.projectId))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pending = applications.filter((a) => a.status === 'pending');
  const invitations = db.invitations
    .filter((i) => projectIds.has(i.projectId))
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="Developer workspace"
        title="ใบสมัคร & คำเชิญ"
        description="รวมทุกโปรเจกต์ที่คุณดูแล — อนุมัติแล้วผู้ทดสอบจะได้ XP เข้าร่วมและเข้าห้องแชททันที"
        action={
          <Link to="/developer/projects">
            <Button variant="secondary" leftIcon={<UserPlus className="h-4 w-4" />}>
              ไปเชิญจากหน้าโปรเจกต์
            </Button>
          </Link>
        }
      />

      <SegmentedControl
        ariaLabel="เลือกหมวด"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'pending', label: `รออนุมัติ (${pending.length})` },
          { value: 'invitations', label: `คำเชิญที่ส่ง (${invitations.length})` },
          { value: 'history', label: `ประวัติ (${applications.length})` },
        ]}
      />

      {tab === 'pending' ? (
        pending.length === 0 ? (
          <EmptyState
            icon={<Inbox className="h-5 w-5" />}
            title="ไม่มีใบสมัครรออนุมัติ"
            description="เมื่อมีผู้ทดสอบสมัคร Closed Beta จะปรากฏที่นี่พร้อมแจ้งเตือน"
          />
        ) : (
          <div className="space-y-3">
            {pending.map((application) => {
              const applicant = findUser(db, application.userId);
              const project = myProjects.find((p) => p.id === application.projectId);
              const round = db.rounds.find((r) => r.id === application.roundId);
              const full = round ? occupiedSlots(db, round.id) >= round.slots : true;
              const stats = db.xpLedger.filter((e) => e.userId === application.userId).reduce((s, e) => s + e.amount, 0);
              return (
                <Card key={application.id} className="p-4">
                  <div className="flex flex-wrap items-start gap-3">
                    <Avatar user={applicant} size="md" />
                    <div className="min-w-0 flex-1">
                      <p className="flex flex-wrap items-center gap-1.5 text-sm font-medium text-ink">
                        {applicant?.displayName}
                        {applicant?.isDemo ? <DemoBadge /> : null}
                        <Badge tone="warn">รออนุมัติ</Badge>
                      </p>
                      <p className="text-[0.6875rem] text-ink-3">
                        @{applicant?.handle} · {project?.title} · {round?.name} · {timeAgo(application.createdAt)}
                      </p>
                      <p className="mt-1 text-[0.6875rem] text-ink-2">
                        {applicant?.headline} · {stats} XP · อุปกรณ์:{' '}
                        {applicant?.devices.map((d) => PLATFORM_LABELS[d.platform]).join(', ') || '—'}
                      </p>
                      {application.message ? (
                        <p className="mt-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs leading-5 text-ink-2">
                          {application.message}
                        </p>
                      ) : null}
                      {full ? (
                        <p className="mt-1.5 text-[0.625rem] text-warn">รอบนี้เต็มแล้ว — ต้องเพิ่มที่นั่งหรือปิดรับ</p>
                      ) : null}
                    </div>
                    <div className="flex shrink-0 flex-col gap-1.5">
                      <Button size="sm" variant="primary" disabled={full} onClick={() => decide(application.id, 'approved', 'ยินดีต้อนรับเข้าร่วมรอบทดสอบ')}>
                        อนุมัติ
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => decide(application.id, 'declined', 'ขออภัย รอบนี้ยังไม่ตรงกับความต้องการ')}>
                        ปฏิเสธ
                      </Button>
                      <Link to={`/developer/projects/${application.projectId}?tab=applicants`}>
                        <Button size="sm" variant="ghost" className="w-full">จัดการ</Button>
                      </Link>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : null}

      {tab === 'invitations' ? (
        invitations.length === 0 ? (
          <EmptyState
            icon={<MailCheck className="h-5 w-5" />}
            title="ยังไม่ได้ส่งคำเชิญ"
            description="ใช้ปุ่ม “เชิญผู้ทดสอบ” ในหน้าจัดการโปรเจกต์"
          />
        ) : (
          <Card>
            <ul className="divide-y divide-line">
              {invitations.map((invitation) => {
                const tester = findUser(db, invitation.userId);
                const project = myProjects.find((p) => p.id === invitation.projectId);
                return (
                  <li key={invitation.id} className="flex flex-wrap items-center gap-2.5 px-4 py-3">
                    <Avatar user={tester} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="text-[0.8125rem] font-medium text-ink">{tester?.displayName}</p>
                      <p className="text-[0.625rem] text-ink-3">
                        {project?.title} · {db.rounds.find((r) => r.id === invitation.roundId)?.name} ·{' '}
                        {timeAgo(invitation.createdAt)}
                      </p>
                    </div>
                    <Badge
                      tone={
                        invitation.status === 'accepted'
                          ? 'ok'
                          : invitation.status === 'pending'
                            ? 'warn'
                            : 'neutral'
                      }
                    >
                      {invitation.status === 'accepted'
                        ? 'ตอบรับแล้ว'
                        : invitation.status === 'pending'
                          ? 'รอตอบ'
                          : invitation.status === 'declined'
                            ? 'ปฏิเสธ'
                            : 'ยกเลิก'}
                    </Badge>
                    {invitation.status === 'pending' ? (
                      <Button size="sm" variant="ghost" onClick={() => setRevokeTarget(invitation.id)}>
                        ยกเลิกคำเชิญ
                      </Button>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          </Card>
        )
      ) : null}

      {tab === 'history' ? (
        <Card>
          <ul className="divide-y divide-line">
            {applications.length === 0 ? (
              <li className="px-4 py-4 text-xs text-ink-3">ยังไม่มีใบสมัคร</li>
            ) : null}
            {applications.map((application) => (
              <li key={application.id} className="flex items-center gap-2 px-4 py-2.5 text-xs">
                <span className="min-w-0 flex-1 truncate">
                  {findUser(db, application.userId)?.displayName} ·{' '}
                  {myProjects.find((p) => p.id === application.projectId)?.title} ·{' '}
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
                <span className="w-20 shrink-0 text-right text-[0.625rem] text-ink-3">
                  {timeAgo(application.createdAt)}
                </span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <ConfirmDialog
        open={!!revokeTarget}
        onClose={() => setRevokeTarget(null)}
        onConfirm={() => revokeTarget && revoke(revokeTarget)}
        title="ยกเลิกคำเชิญนี้?"
        description="ผู้ทดสอบจะไม่เห็นคำเชิญในกล่องของตนอีก"
        confirmLabel="ยกเลิกคำเชิญ"
        tone="primary"
      />
    </div>
  );
}
