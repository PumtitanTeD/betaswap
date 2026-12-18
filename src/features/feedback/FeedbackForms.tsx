import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ImagePlus, Paperclip, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import {
  compressImage,
  formatBytes,
  IMAGE_INPUT_MAX_BYTES,
  MAX_ATTACHMENTS_PER_SUBMISSION,
  ImageTooLargeError,
} from '@/lib/image';
import { isSafeMediaUrl } from '@/lib/url';
import { detectEnvironment } from '@/lib/env';
import type {
  AttachmentRef,
  BugReport,
  BugSeverity,
  BetaRound,
  Project,
  Review,
  Survey,
  SurveyAnswer,
  SurveyResponse,
} from '@/domain/types';
import { SEVERITY_LABELS } from '@/domain/labels';
import { useAppStore } from '@/store/useAppStore';
import { Button, Divider } from '@/components/ui/primitives';
import {
  Field,
  FormAlert,
  Input,
  Select,
  StarsInput,
  Textarea,
} from '@/components/ui/forms';
import { Modal } from '@/components/ui/overlay';

/* ------------------------------------------------------------------ */
/* Attachments                                                         */
/* ------------------------------------------------------------------ */

function AttachmentEditor({
  attachments,
  onChange,
}: {
  attachments: AttachmentRef[];
  onChange: (next: AttachmentRef[]) => void;
}) {
  const pushToast = useAppStore((state) => state.pushToast);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkName, setLinkName] = useState('');
  const [busy, setBusy] = useState(false);

  const onFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    if (attachments.length >= MAX_ATTACHMENTS_PER_SUBMISSION) {
      pushToast('error', 'แนบได้ไม่เกิน 3 ไฟล์');
      return;
    }
    setBusy(true);
    try {
      const file = files[0];
      const compressed = await compressImage(file);
      onChange([
        ...attachments,
        {
          id: `att_${Date.now()}`,
          kind: 'image',
          name: file.name,
          url: compressed.dataUrl,
          bytes: compressed.bytes,
          embedded: true,
        },
      ]);
      pushToast(
        'success',
        'แนบรูปแล้ว',
        `${formatBytes(compressed.bytes)} ถูกย่อและเก็บใน localStorage`,
      );
    } catch (error) {
      pushToast(
        'error',
        'แนบรูปไม่สำเร็จ',
        error instanceof ImageTooLargeError ? error.message : 'ไฟล์นี้อ่านไม่ได้',
      );
    } finally {
      setBusy(false);
    }
  };

  const addLink = () => {
    if (attachments.length >= MAX_ATTACHMENTS_PER_SUBMISSION) {
      pushToast('error', 'แนบได้ไม่เกิน 3 ไฟล์');
      return;
    }
    if (!isSafeMediaUrl(linkUrl)) {
      pushToast('error', 'ลิงก์ไม่ถูกต้อง', 'ใช้ https:// เท่านั้น');
      return;
    }
    const isVideo = /\.(mp4|webm|mov)(\?|$)/i.test(linkUrl);
    onChange([
      ...attachments,
      {
        id: `att_${Date.now()}`,
        kind: isVideo ? 'video' : 'link',
        name: linkName.trim() || (isVideo ? 'วิดีโออ้างอิง' : 'ลิงก์อ้างอิง'),
        url: linkUrl,
        bytes: 0,
        embedded: false,
      },
    ]);
    setLinkUrl('');
    setLinkName('');
  };

  return (
    <Field
      label="ไฟล์แนบ"
      hint={`สูงสุด ${MAX_ATTACHMENTS_PER_SUBMISSION} ไฟล์ · รูปจะถูกย่อไม่เกิน ~140KB และเก็บในเครื่อง · วิดีโอใช้ลิงก์เท่านั้น (ไม่มีการอัปโหลดจริง)`}
    >
      <div className="space-y-2">
        {attachments.length > 0 ? (
          <ul className="space-y-1.5">
            {attachments.map((attachment) => (
              <li
                key={attachment.id}
                className="flex items-center gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5"
              >
                {attachment.embedded ? (
                  <img
                    src={attachment.url}
                    alt=""
                    className="h-9 w-9 rounded object-cover"
                  />
                ) : (
                  <Paperclip className="h-4 w-4 shrink-0 text-ink-3" />
                )}
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs text-ink">{attachment.name}</span>
                  <span className="block text-[0.625rem] text-ink-3">
                    {attachment.embedded
                      ? `ฝังในเครื่อง · ${formatBytes(attachment.bytes)}`
                      : 'อ้างอิงลิงก์ภายนอก'}
                  </span>
                </span>
                <button
                  type="button"
                  aria-label={`ลบ ${attachment.name}`}
                  onClick={() => onChange(attachments.filter((a) => a.id !== attachment.id))}
                  className="text-ink-3 hover:text-danger"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        ) : null}

        <div className="flex flex-wrap gap-2">
          <label
            className={cn(
              'inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-2 hover:bg-surface-3',
              (busy || attachments.length >= MAX_ATTACHMENTS_PER_SUBMISSION) &&
                'cursor-not-allowed opacity-50',
            )}
          >
            <ImagePlus className="h-3.5 w-3.5" />
            {busy ? 'กำลังย่อรูป…' : 'แนบรูป'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              disabled={busy || attachments.length >= MAX_ATTACHMENTS_PER_SUBMISSION}
              onChange={(event) => {
                void onFiles(event.target.files);
                event.currentTarget.value = '';
              }}
            />
          </label>
          <span className="text-[0.625rem] text-ink-3">
            ต้นฉบับไม่เกิน {Math.round(IMAGE_INPUT_MAX_BYTES / 1024 / 1024)} MB
          </span>
        </div>

        <div className="flex flex-wrap items-end gap-2">
          <Input
            value={linkName}
            onChange={(event) => setLinkName(event.target.value)}
            placeholder="ชื่อไฟล์/ลิงก์"
            className="h-9 w-32 shrink-0 text-xs"
            aria-label="ชื่อลิงก์"
          />
          <Input
            value={linkUrl}
            onChange={(event) => setLinkUrl(event.target.value)}
            placeholder="https://… (วิดีโอหรือภาพหน้าจอ)"
            className="h-9 min-w-[10rem] flex-1 text-xs"
            aria-label="ลิงก์ไฟล์แนบ"
          />
          <Button size="sm" variant="secondary" onClick={addLink} disabled={!linkUrl}>
            เพิ่มลิงก์
          </Button>
        </div>
      </div>
    </Field>
  );
}

/* ------------------------------------------------------------------ */
/* Bug form                                                            */
/* ------------------------------------------------------------------ */

export function BugForm({
  project,
  round,
  existing,
  onDone,
}: {
  project: Project;
  round: BetaRound;
  existing?: BugReport;
  onDone?: () => void;
}) {
  const submitBug = useAppStore((state) => state.submitBug);
  const db = useAppStore((state) => state.db);
  const detected = useMemo(() => detectEnvironment(), []);
  const builds = db.builds.filter((b) => b.roundId === round.id);

  const [title, setTitle] = useState(existing?.title ?? '');
  const [severity, setSeverity] = useState<BugSeverity>(existing?.severity ?? 'medium');
  const [description, setDescription] = useState(existing?.description ?? '');
  const [steps, setSteps] = useState(existing?.steps ?? '');
  const [expected, setExpected] = useState(existing?.expected ?? '');
  const [actual, setActual] = useState(existing?.actual ?? '');
  const [os, setOs] = useState(existing?.environment.os ?? detected.os);
  const [browser, setBrowser] = useState(existing?.environment.browser ?? detected.browser);
  const [device, setDevice] = useState(existing?.environment.device ?? detected.device);
  const [buildId, setBuildId] = useState(
    existing?.buildId ?? builds[builds.length - 1]?.id ?? '',
  );
  const [attachments, setAttachments] = useState<AttachmentRef[]>(existing?.attachments ?? []);

  const buildVersion =
    builds.find((b) => b.id === buildId)?.version ?? existing?.environment.build ?? '—';

  return (
    <form
      className="space-y-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const result = submitBug({
          id: existing?.id,
          projectId: project.id,
          roundId: round.id,
          buildId: buildId || null,
          title,
          description,
          severity,
          steps,
          expected,
          actual,
          environment: { os, browser, device, build: buildVersion },
          attachments,
        });
        if (result.ok) {
          if (!existing) {
            setTitle('');
            setDescription('');
            setSteps('');
            setExpected('');
            setActual('');
            setAttachments([]);
          }
          onDone?.();
        }
      }}
    >
      {existing?.status === 'needs-revision' && existing.decision ? (
        <FormAlert tone="warn" title="นักพัฒนาขอให้แก้ไข">
          {existing.decision.reason}
        </FormAlert>
      ) : null}

      <Field label="หัวข้อ Bug" required hint="สั้นและเฉพาะเจาะจง เช่น “ปุ่มบันทึกกดซ้ำแล้วสร้างรายการซ้ำ”">
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={140}
          required
          minLength={8}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ความรุนแรง" required>
          <Select
            value={severity}
            onChange={(event) => setSeverity(event.target.value as BugSeverity)}
          >
            {(Object.keys(SEVERITY_LABELS) as BugSeverity[]).map((key) => (
              <option key={key} value={key}>
                {SEVERITY_LABELS[key]}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="Build ที่ทดสอบ">
          <Select value={buildId} onChange={(event) => setBuildId(event.target.value)}>
            <option value="">ไม่ระบุ build</option>
            {builds.map((build) => (
              <option key={build.id} value={build.id}>
                {build.version}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field label="อธิบายปัญหา" required>
        <Textarea
          rows={3}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          required
          minLength={20}
          maxLength={2000}
        />
      </Field>

      <Field label="ขั้นตอนทำซ้ำ" required hint="ใส่ทีละบรรทัด พร้อมข้อมูลที่กรอก">
        <Textarea
          rows={4}
          value={steps}
          onChange={(event) => setSteps(event.target.value)}
          placeholder={'1. เปิดหน้า…\n2. กด…\n3. สังเกต…'}
          required
          minLength={10}
        />
      </Field>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="ผลที่คาดหวัง" required>
          <Textarea
            rows={2}
            value={expected}
            onChange={(event) => setExpected(event.target.value)}
            required
          />
        </Field>
        <Field label="ผลที่เกิดขึ้นจริง" required>
          <Textarea
            rows={2}
            value={actual}
            onChange={(event) => setActual(event.target.value)}
            required
          />
        </Field>
      </div>

      <Divider />

      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="ระบบปฏิบัติการ">
          <Input value={os} onChange={(event) => setOs(event.target.value)} />
        </Field>
        <Field label="เบราว์เซอร์">
          <Input value={browser} onChange={(event) => setBrowser(event.target.value)} />
        </Field>
        <Field label="อุปกรณ์">
          <Input value={device} onChange={(event) => setDevice(event.target.value)} />
        </Field>
      </div>

      <AttachmentEditor attachments={attachments} onChange={setAttachments} />

      <div className="flex items-center justify-between gap-2 border-t border-line pt-3">
        <p className="text-[0.625rem] text-ink-3">
          บันทึกลงเครื่องนี้ทันทีเมื่อส่ง · นักพัฒนาจะได้รับแจ้งเตือน
        </p>
        <Button type="submit" variant="primary">
          {existing ? 'บันทึกการแก้ไข' : 'ส่ง Bug report'}
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Review form                                                         */
/* ------------------------------------------------------------------ */

export function ReviewForm({
  project,
  round,
  existing,
  onDone,
}: {
  project: Project;
  round: BetaRound;
  existing?: Review;
  onDone?: () => void;
}) {
  const submitReview = useAppStore((state) => state.submitReview);
  const [rating, setRating] = useState(existing?.rating ?? 0);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [body, setBody] = useState(existing?.body ?? '');

  return (
    <form
      className="space-y-3.5"
      onSubmit={(event) => {
        event.preventDefault();
        const result = submitReview({
          id: existing?.id,
          projectId: project.id,
          roundId: round.id,
          rating,
          title,
          body,
        });
        if (result.ok) {
          if (!existing) {
            setRating(0);
            setTitle('');
            setBody('');
          }
          onDone?.();
        }
      }}
    >
      {existing?.status === 'needs-revision' && existing.decision ? (
        <FormAlert tone="warn" title="นักพัฒนาขอให้แก้ไข">
          {existing.decision.reason}
        </FormAlert>
      ) : null}

      <Field label="คะแนนโดยรวม" required>
        <StarsInput value={rating} onChange={setRating} />
      </Field>
      <Field label="หัวข้อรีวิว" required>
        <Input
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          maxLength={100}
          required
          minLength={4}
        />
      </Field>
      <Field
        label="เนื้อหารีวิว"
        required
        hint="บอกสิ่งที่ใช้ได้ดี สิ่งที่ติดขัด และข้อเสนอแนะที่ทำได้จริง"
      >
        <Textarea
          rows={5}
          value={body}
          onChange={(event) => setBody(event.target.value)}
          required
          minLength={20}
          maxLength={3000}
        />
      </Field>
      <div className="flex justify-end border-t border-line pt-3">
        <Button type="submit" variant="primary" disabled={rating === 0}>
          {existing ? 'บันทึกการแก้ไข' : 'ส่งรีวิว'}
        </Button>
      </div>
    </form>
  );
}

/* ------------------------------------------------------------------ */
/* Survey form                                                         */
/* ------------------------------------------------------------------ */

export function SurveyForm({
  survey,
  existing,
  readOnly = false,
  onDone,
}: {
  survey: Survey;
  existing?: SurveyResponse;
  readOnly?: boolean;
  onDone?: () => void;
}) {
  const saveSurvey = useAppStore((state) => state.saveSurvey);
  const [answers, setAnswers] = useState<Record<string, SurveyAnswer>>(
    existing?.answers ?? {},
  );

  const setAnswer = (questionId: string, value: SurveyAnswer) => {
    setAnswers((prev) => ({ ...prev, [questionId]: value }));
  };

  const locked = readOnly || existing?.status === 'submitted';

  return (
    <div className="space-y-4">
      <div>
        <h3 className="text-sm font-semibold text-ink">{survey.title}</h3>
        <p className="mt-0.5 text-xs leading-5 text-ink-3">{survey.description}</p>
      </div>

      {locked ? (
        <FormAlert tone="ok" title="ส่งแบบสอบถามแล้ว">
          คำตอบถูกบันทึกไว้และนักพัฒนาอ่านได้แล้ว — ไม่สามารถแก้ไขได้หลังส่ง
        </FormAlert>
      ) : null}

      {survey.questions.map((question, index) => (
        <div key={question.id} className="rounded-xl border border-line bg-surface p-3.5">
          <p className="text-[0.8125rem] font-medium text-ink">
            {index + 1}. {question.label}
            {question.required ? <span className="ml-1 text-danger">*</span> : null}
          </p>
          {question.help ? <p className="mt-0.5 text-[0.6875rem] text-ink-3">{question.help}</p> : null}

          <div className="mt-2.5">
            {question.type === 'text' ? (
              <Textarea
                rows={3}
                value={typeof answers[question.id] === 'string' ? (answers[question.id] as string) : ''}
                onChange={(event) => setAnswer(question.id, event.target.value)}
                disabled={locked}
                maxLength={1500}
              />
            ) : question.type === 'rating' || question.type === 'scale' ? (
              <div className="flex flex-wrap gap-1.5">
                {(question.type === 'rating'
                  ? ['1', '2', '3', '4', '5']
                  : question.options.length > 0
                    ? question.options
                    : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10']
                ).map((value) => {
                  const numeric = Number(value);
                  const selected = Number(answers[question.id]) === numeric;
                  return (
                    <button
                      key={value}
                      type="button"
                      disabled={locked}
                      onClick={() => setAnswer(question.id, numeric)}
                      aria-pressed={selected}
                      className={cn(
                        'h-9 min-w-9 rounded-lg border px-2 text-xs font-medium transition-colors',
                        selected
                          ? 'border-brand bg-brand text-white'
                          : 'border-line bg-surface text-ink-2 hover:border-brand/40',
                        locked && 'cursor-not-allowed opacity-60',
                      )}
                    >
                      {value}
                    </button>
                  );
                })}
              </div>
            ) : question.type === 'single' ? (
              <div className="space-y-1.5">
                {question.options.map((option) => (
                  <label
                    key={option}
                    className={cn(
                      'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs',
                      answers[question.id] === option
                        ? 'border-brand bg-brand-soft text-brand-ink'
                        : 'border-line bg-surface text-ink-2',
                      locked && 'cursor-not-allowed opacity-70',
                    )}
                  >
                    <input
                      type="radio"
                      name={question.id}
                      checked={answers[question.id] === option}
                      disabled={locked}
                      onChange={() => setAnswer(question.id, option)}
                      className="accent-[rgb(var(--brand))]"
                    />
                    {option}
                  </label>
                ))}
              </div>
            ) : (
              <div className="space-y-1.5">
                {question.options.map((option) => {
                  const current = Array.isArray(answers[question.id])
                    ? (answers[question.id] as string[])
                    : [];
                  const checked = current.includes(option);
                  return (
                    <label
                      key={option}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs',
                        checked
                          ? 'border-brand bg-brand-soft text-brand-ink'
                          : 'border-line bg-surface text-ink-2',
                        locked && 'cursor-not-allowed opacity-70',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={locked}
                        onChange={() =>
                          setAnswer(
                            question.id,
                            checked ? current.filter((v) => v !== option) : [...current, option],
                          )
                        }
                        className="accent-[rgb(var(--brand))]"
                      />
                      {option}
                    </label>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ))}

      {!locked ? (
        <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-3">
          <Button
            variant="secondary"
            onClick={() => saveSurvey({ surveyId: survey.id, answers, submit: false })}
          >
            บันทึกร่าง
          </Button>
          <Button
            variant="primary"
            onClick={() => {
              const result = saveSurvey({ surveyId: survey.id, answers, submit: true });
              if (result.ok) onDone?.();
            }}
          >
            ส่งแบบสอบถาม
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Reviewer decision dialog                                            */
/* ------------------------------------------------------------------ */

export function DecisionDialog({
  open,
  onClose,
  kind,
  id,
  title,
  currentStatus,
  existingBonusXp = 0,
}: {
  open: boolean;
  onClose: () => void;
  kind: 'bug' | 'review' | 'survey';
  id: string;
  title: string;
  currentStatus: string;
  existingBonusXp?: number;
}) {
  const decideFeedback = useAppStore((state) => state.decideFeedback);
  const [status, setStatus] = useState<'accepted' | 'needs-revision' | 'rejected'>('accepted');
  const [reason, setReason] = useState('');
  const [bonus, setBonus] = useState(existingBonusXp);

  useEffect(() => {
    if (open) {
      setStatus('accepted');
      setReason('');
      setBonus(existingBonusXp);
    }
  }, [open, existingBonusXp]);

  return (
    <Modalish open={open} onClose={onClose} title={`ตัดสิน: ${title}`}>
      <div className="space-y-3">
        <p className="text-xs text-ink-3">สถานะปัจจุบัน: {currentStatus}</p>

        <div className="grid gap-2 sm:grid-cols-3">
          {(
            [
              { value: 'accepted', label: 'อนุมัติ', tone: 'ok' },
              { value: 'needs-revision', label: 'ขอให้แก้ไข', tone: 'warn' },
              { value: 'rejected', label: 'ไม่อนุมัติ', tone: 'danger' },
            ] as const
          ).map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => setStatus(option.value)}
              className={cn(
                'rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition-colors',
                status === option.value
                  ? option.tone === 'ok'
                    ? 'border-ok bg-ok/10 text-ok'
                    : option.tone === 'warn'
                      ? 'border-warn bg-warn/10 text-warn'
                      : 'border-danger bg-danger/10 text-danger'
                  : 'border-line bg-surface text-ink-2 hover:border-ink-3/40',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>

        <Field
          label={status === 'accepted' ? 'บันทึกถึงผู้ทดสอบ (ไม่บังคับ)' : 'เหตุผล (จำเป็น)'}
          required={status !== 'accepted'}
        >
          <Textarea
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.target.value)}
            placeholder={
              status === 'accepted'
                ? 'ขอบคุณสำหรับรายละเอียดที่ชัดเจน…'
                : 'ระบุสิ่งที่ต้องแก้ไขหรือเหตุผลที่ไม่อนุมัติ'
            }
            maxLength={500}
          />
        </Field>

        {status === 'accepted' ? (
          <div className="rounded-xl border border-line bg-surface-2 p-3">
            <Field
              label="โบนัส XP (0–200)"
              hint="ให้เฉพาะฟีดแบ็กที่มีประโยชน์จริง · ให้ซ้ำไม่ได้เพราะบันทึกด้วยคีย์ถาวร"
            >
              <Input
                type="number"
                min={0}
                max={200}
                value={bonus}
                onChange={(event) => setBonus(Number(event.target.value))}
                className="h-9 w-28"
              />
            </Field>
            <p className="mt-1 text-[0.625rem] text-ink-3">
              การอนุมัติจะให้ XP ตามกฎของรายการนี้โดยอัตโนมัติ (Bug 50 XP / รีวิว 30 XP)
            </p>
          </div>
        ) : null}

        {kind === 'survey' ? (
          <FormAlert tone="info">
            แบบสอบถามไม่มีรางวัล XP เพิ่มเติม (ให้แล้วเมื่อส่ง) — การตัดสินมีผลต่อสถานะที่แสดงเท่านั้น
          </FormAlert>
        ) : null}

        <div className="flex justify-end gap-2 border-t border-line pt-3">
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button
            variant="primary"
            disabled={status !== 'accepted' && reason.trim().length < 5}
            onClick={() => {
              const result = decideFeedback({ kind, id, status, reason, bonusXp: bonus });
              if (result.ok) onClose();
            }}
          >
            บันทึกผลการตัดสิน
          </Button>
        </div>
      </div>
    </Modalish>
  );
}

/* Small local wrapper so the dialog markup stays consistent. */
function Modalish({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} size="md">
      {children}
    </Modal>
  );
}
