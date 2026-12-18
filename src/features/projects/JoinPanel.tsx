import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  Lock,
  MailCheck,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import type { BetaRound, LocalUser, Project } from '@/domain/types';
import { joinState, userStats } from '@/domain/rules';
import { useAppStore } from '@/store/useAppStore';
import { Badge, Button } from '@/components/ui/primitives';
import { Checkbox, Field, FormAlert, Textarea } from '@/components/ui/forms';
import { ConfirmDialog, Modal } from '@/components/ui/overlay';
import { countdownLabel } from '@/lib/date';

/**
 * The single join/apply surface for a round. It reads the same domain
 * `joinState()` the store uses before writing, so the button can never promise
 * something the business rules will reject.
 */
export function JoinPanel({
  project,
  round,
  user,
}: {
  project: Project;
  round: BetaRound;
  user: LocalUser;
}) {
  const db = useAppStore((state) => state.db);
  const participate = useAppStore((state) => state.participate);
  const respondInvitation = useAppStore((state) => state.respondInvitation);
  const withdrawApplication = useAppStore((state) => state.withdrawApplication);

  const [joinOpen, setJoinOpen] = useState(false);
  const [ndaChecked, setNdaChecked] = useState(false);
  const [message, setMessage] = useState('');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [withdrawOpen, setWithdrawOpen] = useState(false);

  const stats = useMemo(() => userStats(db, user.id), [db, user.id]);
  const state = useMemo(
    () => joinState(db, user, project, round, stats),
    [db, user, project, round, stats],
  );

  const endLabel = countdownLabel(round.endsAt);

  const submitJoin = () => {
    const result = participate({ roundId: round.id, message, ndaAccepted: ndaChecked });
    if (result.ok) {
      setJoinOpen(false);
      setMessage('');
      setNdaChecked(false);
    }
  };

  if (state.kind === 'member') {
    return (
      <div className="rounded-xl border border-ok/30 bg-ok/5 p-3.5">
        <p className="flex items-center gap-1.5 text-sm font-medium text-ok">
          <CheckCircle2 className="h-4 w-4" />
          คุณเป็นผู้ทดสอบรอบนี้แล้ว
        </p>
        <p className="mt-1 text-xs text-ink-2">
          ความคืบหน้าและเช็กลิสต์ของคุณอยู่ในหน้าทดสอบ · เหลือเวลา {endLabel}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to={`/tester/tests/${round.id}?compose=bug`}
            className="inline-flex h-9 items-center rounded-lg border border-line bg-surface px-3 text-[0.8125rem] font-medium text-ink hover:bg-surface-3"
          >
            ส่ง Bug report
          </Link>
          <Link
            to={`/tester/tests/${round.id}`}
            className="inline-flex h-9 items-center gap-1 rounded-lg bg-brand px-3 text-[0.8125rem] font-medium text-white hover:bg-brand/90"
          >
            ไปที่หน้าทดสอบ <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    );
  }

  if (state.kind === 'applied') {
    return (
      <div className="rounded-xl border border-warn/30 bg-warn/5 p-3.5">
        <p className="flex items-center gap-1.5 text-sm font-medium text-warn">
          <Clock className="h-4 w-4" />
          ส่งใบสมัครแล้ว — รอการอนุมัติ
        </p>
        <p className="mt-1 text-xs leading-5 text-ink-2">
          นักพัฒนาจะเห็นใบสมัครของคุณในกล่องใบสมัคร และคุณจะได้รับการแจ้งเตือนเมื่อมีผล
        </p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" variant="secondary" onClick={() => setWithdrawOpen(true)}>
            ถอนใบสมัคร
          </Button>
        </div>
        <ConfirmDialog
          open={withdrawOpen}
          onClose={() => setWithdrawOpen(false)}
          onConfirm={() => withdrawApplication(state.application.id)}
          title="ถอนใบสมัครนี้?"
          description="คุณสามารถสมัครใหม่ได้หากที่นั่งยังเหลือ"
          confirmLabel="ถอนใบสมัคร"
          tone="primary"
        >
          <p className="text-sm leading-6 text-ink-2">
            ใบสมัครจะถูกทำเครื่องหมายว่าถอนแล้ว และนักพัฒนาจะเห็นสถานะนี้ในกล่องใบสมัคร
          </p>
        </ConfirmDialog>
      </div>
    );
  }

  if (state.kind === 'invited') {
    return (
      <div className="rounded-xl border border-brand/30 bg-brand-soft p-3.5">
        <p className="flex items-center gap-1.5 text-sm font-medium text-brand-ink">
          <MailCheck className="h-4 w-4" />
          คุณได้รับคำเชิญเข้าร่วมรอบนี้
        </p>
        {state.invitation.message ? (
          <blockquote className="mt-2 rounded-lg border-l-2 border-brand/40 bg-surface/60 px-2.5 py-1.5 text-xs italic leading-5 text-ink-2">
            “{state.invitation.message}”
          </blockquote>
        ) : null}
        {round.ndaRequired ? (
          <p className="mt-2 flex items-center gap-1 text-[0.6875rem] text-ink-2">
            <ShieldCheck className="h-3 w-3" /> รอบนี้ต้องยอมรับ NDA ก่อนเข้าร่วม
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap gap-2">
          <Button size="sm" variant="primary" onClick={() => setInviteOpen(true)}>
            พิจารณาคำเชิญ
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => respondInvitation(state.invitation.id, false, false)}
          >
            ปฏิเสธ
          </Button>
        </div>

        <Modal
          open={inviteOpen}
          onClose={() => setInviteOpen(false)}
          title="ตอบรับคำเชิญ"
          description={`${project.title} · ${round.name}`}
          footer={
            <>
              <Button variant="ghost" onClick={() => setInviteOpen(false)}>
                ยกเลิก
              </Button>
              <Button
                variant="primary"
                disabled={round.ndaRequired && !ndaChecked}
                onClick={() => {
                  const result = respondInvitation(state.invitation.id, true, ndaChecked);
                  if (result.ok) setInviteOpen(false);
                }}
              >
                ยอมรับและเข้าร่วม
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <div className="rounded-lg bg-surface-2 p-3 text-xs leading-5 text-ink-2">
              <p>
                <strong className="text-ink">ช่วงทดสอบ:</strong> ถึง {endLabel} นับจากนี้ ·{' '}
                {round.slots} ที่นั่ง
              </p>
              <p className="mt-1">
                <strong className="text-ink">รางวัล:</strong> {round.rewardXp} XP ·{' '}
                {round.rewardCredits} credits
              </p>
            </div>
            {round.ndaRequired ? (
              <>
                <div className="max-h-44 overflow-y-auto rounded-lg border border-line bg-surface-2 p-3 text-xs leading-6 text-ink-2">
                  {project.ndaText}
                </div>
                <Checkbox
                  checked={ndaChecked}
                  onChange={setNdaChecked}
                  label="ฉันอ่านและยอมรับข้อตกลงข้างต้น"
                  description="การยอมรับนี้บันทึกใน localStorage ของคุณเท่านั้น ไม่ใช่สัญญาที่บังคับใช้ทางกฎหมาย"
                />
              </>
            ) : null}
          </div>
        </Modal>
      </div>
    );
  }

  if (state.kind === 'ineligible') {
    return (
      <div className="rounded-xl border border-line bg-surface-2 p-3.5">
        <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
          <Lock className="h-4 w-4 text-ink-3" />
          ยังไม่ผ่านเงื่อนไขของรอบนี้
        </p>
        <ul className="mt-2 space-y-1 text-xs leading-5 text-ink-2">
          {state.reasons.map((reason) => (
            <li key={reason} className="flex items-start gap-1.5">
              <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0 text-warn" />
              {reason}
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            to="/settings"
            className="inline-flex h-8 items-center rounded-lg border border-line bg-surface px-2.5 text-xs font-medium text-ink hover:bg-surface-3"
          >
            เพิ่มอุปกรณ์ / ดูโปรไฟล์
          </Link>
          <Link
            to="/explore"
            className="inline-flex h-8 items-center rounded-lg px-2.5 text-xs font-medium text-brand hover:underline"
          >
            ดูโปรเจกต์อื่น
          </Link>
        </div>
      </div>
    );
  }

  if (state.kind === 'unavailable') {
    const stateLabel =
      state.reason.state === 'full'
        ? 'รอบนี้เต็มแล้ว'
        : state.reason.state === 'expired'
          ? 'รอบนี้หมดเขตรับสมัครแล้ว'
          : state.reason.state === 'upcoming'
            ? 'รอบนี้จะเปิดรับเร็ว ๆ นี้'
            : state.reason.state === 'paused'
              ? 'โปรเจกต์นี้พักรับสมัครชั่วคราว'
              : state.reason.state === 'archived'
                ? 'โปรเจกต์นี้ถูกเก็บถาวรแล้ว'
                : 'รอบนี้ปิดรับแล้ว';
    return (
      <div className="rounded-xl border border-line bg-surface-2 p-3.5">
        <p className="text-sm font-medium text-ink">{stateLabel}</p>
        <p className="mt-1 text-xs leading-5 text-ink-3">
          คุณยังติดตามโปรเจกต์เพื่อรับข่าวรอบถัดไปได้
        </p>
      </div>
    );
  }

  const isClosed = round.access === 'closed';
  const needsNda = round.ndaRequired;

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={isClosed ? 'brand' : 'ok'}>
          {isClosed ? 'Closed Beta · ต้องอนุมัติ' : 'Open Beta · เข้าร่วมได้ทันที'}
        </Badge>
        <Badge tone="neutral">เหลืออีก {endLabel}</Badge>
        {needsNda ? (
          <Badge tone="warn" icon={<ShieldCheck className="h-3 w-3" />}>
            NDA
          </Badge>
        ) : null}
      </div>
      <Button
        variant="primary"
        size="lg"
        className="w-full"
        leftIcon={isClosed ? <UserPlus className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
        onClick={() => setJoinOpen(true)}
      >
        {isClosed ? 'สมัครเข้าร่วมรอบนี้' : 'เข้าร่วมทดสอบทันที'}
      </Button>
      <p className="text-center text-[0.6875rem] text-ink-3">
        {isClosed
          ? 'นักพัฒนาเป็นผู้อนุมัติใบสมัคร — คุณจะได้รับแจ้งเตือนเมื่อมีผล'
          : 'เข้าร่วมแล้วเริ่มทำเช็กลิสต์และส่ง Bug ได้ทันที'}
      </p>

      <Modal
        open={joinOpen}
        onClose={() => setJoinOpen(false)}
        title={isClosed ? 'สมัครเข้าร่วมรอบทดสอบ' : 'เข้าร่วมรอบทดสอบ'}
        description={`${project.title} · ${round.name}`}
        footer={
          <>
            <Button variant="ghost" onClick={() => setJoinOpen(false)}>
              ยกเลิก
            </Button>
            <Button
              variant="primary"
              disabled={needsNda && !ndaChecked}
              onClick={submitJoin}
            >
              {isClosed ? 'ส่งใบสมัคร' : 'ยืนยันเข้าร่วม'}
            </Button>
          </>
        }
      >
        <div className="space-y-3.5">
          <div className="grid grid-cols-2 gap-2 text-xs">
            <div className="rounded-lg bg-surface-2 p-2.5">
              <p className="text-ink-3">ที่นั่ง</p>
              <p className="mt-0.5 font-medium text-ink">
                {round.slots} ที่นั่ง · ปิดรับใน {endLabel}
              </p>
            </div>
            <div className="rounded-lg bg-surface-2 p-2.5">
              <p className="text-ink-3">รางวัลเมื่อจบรอบ</p>
              <p className="mt-0.5 font-medium text-ink">
                {round.rewardXp} XP · {round.rewardCredits} credits
              </p>
            </div>
          </div>

          {round.instructions ? (
            <div>
              <p className="mb-1 text-xs font-medium text-ink">สิ่งที่ต้องทำในรอบนี้</p>
              <p className="whitespace-pre-line rounded-lg border border-line bg-surface p-2.5 text-xs leading-5 text-ink-2">
                {round.instructions}
              </p>
            </div>
          ) : null}

          {isClosed ? (
            <Field
              label="ข้อความถึงนักพัฒนา"
              hint="แนะนำอุปกรณ์ที่ใช้และประสบการณ์ที่เกี่ยวข้อง (ไม่บังคับ)"
            >
              <Textarea
                rows={3}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                placeholder="เช่น ผมทดสอบแอปการเงินบน Android มาหลายตัว และมีอุปกรณ์…"
                maxLength={500}
              />
            </Field>
          ) : null}

          {needsNda ? (
            <div className="space-y-2">
              <div className="max-h-40 overflow-y-auto rounded-lg border border-line bg-surface-2 p-3 text-xs leading-6 text-ink-2">
                {project.ndaText}
              </div>
              <Checkbox
                checked={ndaChecked}
                onChange={setNdaChecked}
                label="ฉันอ่านและยอมรับข้อตกลง NDA"
                description="บันทึกเฉพาะในเครื่องนี้ ไม่ใช่บริการ NDA ที่บังคับใช้ได้จริง"
              />
            </div>
          ) : null}

          {project.terms ? (
            <FormAlert tone="info" title="ข้อกำหนดการเข้าร่วม">
              {project.terms}
            </FormAlert>
          ) : null}
        </div>
      </Modal>
    </div>
  );
}
