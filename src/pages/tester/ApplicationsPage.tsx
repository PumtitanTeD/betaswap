import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, Check, Inbox, MailCheck, X } from 'lucide-react';
import { countdownLabel, formatDate, timeAgo } from '@/lib/date';
import { findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeading,
} from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/forms';
import { ProjectCover } from '@/components/brand';

type Tab = 'applications' | 'invitations';

const APP_TONE = {
  pending: 'warn',
  approved: 'ok',
  declined: 'danger',
  withdrawn: 'neutral',
} as const;

const APP_LABEL = {
  pending: 'รอผล',
  approved: 'อนุมัติแล้ว',
  declined: 'ไม่ได้รับอนุมัติ',
  withdrawn: 'ถอนแล้ว',
} as const;

export function TesterApplicationsPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const withdrawApplication = useAppStore((state) => state.withdrawApplication);
  const respondInvitation = useAppStore((state) => state.respondInvitation);
  const [tab, setTab] = useState<Tab>('invitations');

  const applications = db.applications
    .filter((a) => a.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const invitations = db.invitations
    .filter((i) => i.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const pendingInvites = invitations.filter((i) => i.status === 'pending');

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="Tester workspace"
        title="ใบสมัคร & คำเชิญ"
        description="ติดตามสถานะใบสมัครของคุณ และตอบคำเชิญจากนักพัฒนา — ทั้งสองฝ่ายทดสอบได้ในเบราว์เซอร์เดียว"
        action={
          pendingInvites.length > 0 ? (
            <Badge tone="brand">{pendingInvites.length} คำเชิญรอตอบ</Badge>
          ) : null
        }
      />

      <SegmentedControl
        ariaLabel="เลือกดูใบสมัครหรือคำเชิญ"
        value={tab}
        onChange={setTab}
        options={[
          { value: 'invitations', label: `คำเชิญ (${invitations.length})` },
          { value: 'applications', label: `ใบสมัคร (${applications.length})` },
        ]}
      />

      {tab === 'invitations' ? (
        invitations.length === 0 ? (
          <EmptyState
            icon={<MailCheck className="h-5 w-5" />}
            title="ยังไม่มีคำเชิญ"
            description="นักพัฒนาสามารถค้นหาผู้ทดสอบและส่งคำเชิญจากหน้าจัดการโปรเจกต์"
            action={
              <Link to="/explore">
                <Button variant="primary">ไปหาโปรเจกต์เอง</Button>
              </Link>
            }
          />
        ) : (
          <div className="space-y-3">
            {invitations.map((invitation) => {
              const project = db.projects.find((p) => p.id === invitation.projectId);
              const round = db.rounds.find((r) => r.id === invitation.roundId);
              const inviter = findUser(db, invitation.invitedBy);
              if (!project || !round) return null;
              const needsNda = round.ndaRequired;
              return (
                <Card key={invitation.id} className="p-4">
                  <div className="flex flex-col gap-3 sm:flex-row">
                    <ProjectCover
                      project={project}
                      showTitle={false}
                      className="h-20 w-full shrink-0 sm:w-28"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          to={`/projects/${project.id}`}
                          className="text-sm font-semibold text-ink hover:text-brand"
                        >
                          {project.title}
                        </Link>
                        <Badge
                          tone={
                            invitation.status === 'pending'
                              ? 'warn'
                              : invitation.status === 'accepted'
                                ? 'ok'
                                : 'neutral'
                          }
                        >
                          {invitation.status === 'pending'
                            ? 'รอตอบรับ'
                            : invitation.status === 'accepted'
                              ? 'ตอบรับแล้ว'
                              : invitation.status === 'declined'
                                ? 'ปฏิเสธแล้ว'
                                : 'ถูกยกเลิก'}
                        </Badge>
                        {needsNda ? <Badge tone="brand">NDA</Badge> : null}
                      </div>
                      <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                        {round.name} · จาก {inviter?.displayName} · {timeAgo(invitation.createdAt)}
                      </p>
                      {invitation.message ? (
                        <p className="mt-1.5 rounded-lg border-l-2 border-brand/40 bg-surface-2 px-2.5 py-1.5 text-xs italic leading-5 text-ink-2">
                          “{invitation.message}”
                        </p>
                      ) : null}
                      <p className="mt-1.5 flex flex-wrap items-center gap-x-3 text-[0.625rem] text-ink-3">
                        <span className="inline-flex items-center gap-1">
                          <CalendarClock className="h-3 w-3" /> ถึง {formatDate(round.endsAt)} ·
                          เหลือ {countdownLabel(round.endsAt)}
                        </span>
                        <span>
                          รางวัล {round.rewardXp} XP · {round.rewardCredits} cr
                        </span>
                      </p>
                      {invitation.status === 'pending' ? (
                        <div className="mt-2.5 flex flex-wrap gap-2">
                          {needsNda ? (
                            <Link to={`/projects/${project.id}?round=${round.id}`}>
                              <Button variant="primary" size="sm">
                                ไปยอมรับ NDA และเข้าร่วม
                              </Button>
                            </Link>
                          ) : (
                            <Button
                              variant="primary"
                              size="sm"
                              leftIcon={<Check className="h-3.5 w-3.5" />}
                              onClick={() => respondInvitation(invitation.id, true, false)}
                            >
                              ตอบรับและเข้าร่วม
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            leftIcon={<X className="h-3.5 w-3.5" />}
                            onClick={() => respondInvitation(invitation.id, false, false)}
                          >
                            ปฏิเสธ
                          </Button>
                        </div>
                      ) : (
                        <div className="mt-2">
                          <Link to={`/projects/${project.id}`}>
                            <Button variant="secondary" size="sm">
                              ดูโปรเจกต์
                            </Button>
                          </Link>
                        </div>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )
      ) : applications.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-5 w-5" />}
          title="ยังไม่มีใบสมัคร"
          description="ใบสมัครจะเกิดเมื่อคุณสมัคร Closed Beta — Open Beta เข้าร่วมได้ทันทีโดยไม่ต้องสมัคร"
          action={
            <Link to="/explore?access=closed">
              <Button variant="primary">ดู Closed Beta</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {applications.map((application) => {
            const project = db.projects.find((p) => p.id === application.projectId);
            const round = db.rounds.find((r) => r.id === application.roundId);
            if (!project || !round) return null;
            return (
              <Card key={application.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/projects/${project.id}`}
                      className="text-sm font-semibold text-ink hover:text-brand"
                    >
                      {project.title}
                    </Link>
                    <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                      {round.name} · สมัคร {timeAgo(application.createdAt)}
                    </p>
                  </div>
                  <Badge tone={APP_TONE[application.status]}>
                    {APP_LABEL[application.status]}
                  </Badge>
                </div>
                {application.message ? (
                  <p className="mt-2 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs leading-5 text-ink-2">
                    {application.message}
                  </p>
                ) : null}
                {application.decisionNote ? (
                  <p className="mt-1.5 text-[0.6875rem] leading-5 text-ink-2">
                    <strong className="text-ink">หมายเหตุจากนักพัฒนา:</strong>{' '}
                    {application.decisionNote}
                  </p>
                ) : null}
                <div className="mt-2.5 flex flex-wrap gap-2">
                  <Link to={`/projects/${project.id}`}>
                    <Button variant="secondary" size="sm">
                      ดูโปรเจกต์
                    </Button>
                  </Link>
                  {application.status === 'pending' ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => withdrawApplication(application.id)}
                    >
                      ถอนใบสมัคร
                    </Button>
                  ) : null}
                  {application.status === 'approved' && application.roundId ? (
                    <Link to={`/tester/tests/${application.roundId}`}>
                      <Button variant="primary" size="sm">
                        เข้าหน้าทดสอบ
                      </Button>
                    </Link>
                  ) : null}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <p className="text-center text-[0.6875rem] leading-5 text-ink-3">
        สถานะทั้งหมดถูกคำนวณจากข้อมูลในเครื่องคุณ — การเปลี่ยนสถานะเกิดเมื่อคุณสลับโปรไฟล์ไปเป็นนักพัฒนาแล้วอนุมัติ
      </p>
    </div>
  );
}
