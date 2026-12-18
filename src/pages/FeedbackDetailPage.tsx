import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Bug,
  CheckCircle2,
  Clock,
  ExternalLink,
  Flag,
  MessageSquare,
  Paperclip,
  RotateCcw,
  Star,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDateTime, timeAgo } from '@/lib/date';
import { isSafeMediaUrl } from '@/lib/url';
import {
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_STATUS_TONE,
  SEVERITY_LABELS,
  SEVERITY_TONE,
} from '@/domain/labels';
import { findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  DemoBadge,
  EmptyState,
  MetaRow,
  Stars,
} from '@/components/ui/primitives';
import { DecisionDialog, ReviewForm, BugForm } from '@/features/feedback/FeedbackForms';
import { ReportDialog } from '@/features/moderation/ReportDialog';
import { NotFoundPage } from '@/pages/NotFoundPage';

export function FeedbackDetailPage() {
  const { feedbackId } = useParams<{ feedbackId: string }>();
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const [decisionOpen, setDecisionOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [editing, setEditing] = useState(false);

  const bug = db.bugReports.find((b) => b.id === feedbackId);
  const review = db.reviews.find((r) => r.id === feedbackId);
  const surveyResponse = db.surveyResponses.find((r) => r.id === feedbackId);
  const survey = surveyResponse ? db.surveys.find((s) => s.id === surveyResponse.surveyId) : undefined;

  if (!bug && !review && !surveyResponse) return <NotFoundPage />;

  const kind = bug ? 'bug' : review ? 'review' : 'survey';
  const projectId = bug?.projectId ?? review?.projectId ?? surveyResponse!.projectId;
  const roundId = bug?.roundId ?? review?.roundId ?? surveyResponse!.roundId;
  const authorId = bug?.authorId ?? review?.authorId ?? surveyResponse!.userId;
  const status = bug ? bug.status : review ? review.status : 'submitted';
  const decision = bug ? bug.decision : review ? review.decision : surveyResponse!.decision;

  const project = db.projects.find((p) => p.id === projectId);
  const round = db.rounds.find((r) => r.id === roundId);
  const author = findUser(db, authorId);
  const isAuthor = authorId === userId;
  const isOwner = project?.ownerId === userId;
  const canDecide = isOwner && kind !== 'survey';
  const canResubmit = isAuthor && status === 'needs-revision' && kind !== 'survey';
  const history = bug?.history ?? review?.history ?? surveyResponse!.history;
  const attachments = bug?.attachments ?? [];

  const title = bug?.title ?? review?.title ?? 'คำตอบแบบสอบถาม';
  const buildVersion =
    bug?.environment.build ??
    db.builds.find((b) => b.id === bug?.buildId)?.version ??
    '—';

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        to={isOwner ? `/developer/projects/${projectId}?tab=feedback` : '/tester/tests'}
        className="inline-flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> ย้อนกลับ
      </Link>

      <Card className="overflow-hidden">
        <div className="border-b border-line p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone={kind === 'bug' ? 'danger' : kind === 'review' ? 'warn' : 'brand'}>
              {kind === 'bug' ? (
                <>
                  <Bug className="mr-0.5 h-3 w-3" /> Bug report
                </>
              ) : kind === 'review' ? (
                <>
                  <Star className="mr-0.5 h-3 w-3" /> รีวิว
                </>
              ) : (
                <>
                  <MessageSquare className="mr-0.5 h-3 w-3" /> แบบสอบถาม
                </>
              )}
            </Badge>
            <Badge tone={FEEDBACK_STATUS_TONE[status]}>{FEEDBACK_STATUS_LABELS[status]}</Badge>
            {bug ? <Badge tone={SEVERITY_TONE[bug.severity]}>{SEVERITY_LABELS[bug.severity]}</Badge> : null}
            {review ? <Stars rating={review.rating} size={12} /> : null}
          </div>
          <h1 className="mt-2 text-xl font-semibold tracking-tight text-ink">{title}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-3">
            <span className="inline-flex items-center gap-1.5">
              <Avatar user={author} size="xs" />
              {author?.displayName}
              {author?.isDemo ? <DemoBadge /> : null}
            </span>
            <Link to={`/projects/${projectId}`} className="font-medium text-brand hover:underline">
              {project?.title}
            </Link>
            <span>{round?.name}</span>
            <span>{timeAgo(bug?.createdAt ?? review?.createdAt ?? surveyResponse!.createdAt)}</span>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          {bug ? (
            <>
              <section>
                <h2 className="text-[0.8125rem] font-semibold text-ink">อธิบายปัญหา</h2>
                <p className="mt-1 whitespace-pre-line text-sm leading-6 text-ink-2">{bug.description}</p>
              </section>
              <div className="grid gap-3 sm:grid-cols-2">
                <section className="rounded-xl border border-line bg-surface-2 p-3">
                  <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-3">
                    ขั้นตอนทำซ้ำ
                  </h3>
                  <p className="mt-1 whitespace-pre-line text-xs leading-6 text-ink-2">{bug.steps}</p>
                </section>
                <div className="space-y-3">
                  <section className="rounded-xl border border-ok/25 bg-ok/5 p-3">
                    <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ok">
                      ผลที่คาดหวัง
                    </h3>
                    <p className="mt-1 text-xs leading-6 text-ink-2">{bug.expected}</p>
                  </section>
                  <section className="rounded-xl border border-danger/25 bg-danger/5 p-3">
                    <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wide text-danger">
                      ผลที่เกิดขึ้นจริง
                    </h3>
                    <p className="mt-1 text-xs leading-6 text-ink-2">{bug.actual}</p>
                  </section>
                </div>
              </div>

              <section className="rounded-xl border border-line p-3">
                <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-3">
                  สภาพแวดล้อมทดสอบ
                </h3>
                <div className="mt-1 grid gap-x-4 sm:grid-cols-2">
                  <MetaRow label="ระบบปฏิบัติการ" className="py-1">{bug.environment.os}</MetaRow>
                  <MetaRow label="เบราว์เซอร์" className="py-1">{bug.environment.browser}</MetaRow>
                  <MetaRow label="อุปกรณ์" className="py-1">{bug.environment.device}</MetaRow>
                  <MetaRow label="Build" className="py-1">{buildVersion}</MetaRow>
                </div>
              </section>

              {attachments.length > 0 ? (
                <section>
                  <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-3">
                    ไฟล์แนบ
                  </h3>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {attachments.map((attachment) =>
                      attachment.embedded && isSafeMediaUrl(attachment.url) ? (
                        <a
                          key={attachment.id}
                          href={attachment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block overflow-hidden rounded-lg border border-line"
                        >
                          <img src={attachment.url} alt={attachment.name} className="h-24 w-36 object-cover" />
                        </a>
                      ) : isSafeMediaUrl(attachment.url) ? (
                        <a
                          key={attachment.id}
                          href={attachment.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5 text-xs text-ink-2 hover:bg-surface-3"
                        >
                          <Paperclip className="h-3.5 w-3.5" />
                          {attachment.name}
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      ) : null,
                    )}
                  </div>
                  <p className="mt-1 text-[0.625rem] text-ink-3">
                    รูปที่ฝังถูกย่อและเก็บใน localStorage ส่วนวิดีโอหรือไฟล์ใหญ่ใช้ลิงก์อ้างอิงเท่านั้น
                  </p>
                </section>
              ) : null}
            </>
          ) : null}

          {review ? (
            <section>
              <div className="flex items-center gap-2">
                <Stars rating={review.rating} size={16} />
                <span className="text-xs text-ink-3">{review.rating}/5</span>
              </div>
              <p className="mt-1.5 whitespace-pre-line text-sm leading-7 text-ink-2">{review.body}</p>
            </section>
          ) : null}

          {surveyResponse && survey ? (
            <section className="space-y-2">
              <h2 className="text-[0.8125rem] font-semibold text-ink">{survey.title}</h2>
              <ul className="space-y-2">
                {survey.questions.map((question) => {
                  const answer = surveyResponse.answers[question.id];
                  return (
                    <li key={question.id} className="rounded-lg border border-line bg-surface-2 p-3">
                      <p className="text-xs font-medium text-ink">{question.label}</p>
                      <p className="mt-1 text-sm text-ink-2">
                        {Array.isArray(answer) ? answer.join(', ') : answer !== undefined && answer !== '' ? String(answer) : '— ไม่ได้ตอบ —'}
                      </p>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {decision ? (
            <section
              className={cn(
                'rounded-xl border p-3',
                decision.status === 'accepted'
                  ? 'border-ok/30 bg-ok/5'
                  : decision.status === 'needs-revision'
                    ? 'border-warn/30 bg-warn/5'
                    : 'border-danger/30 bg-danger/5',
              )}
            >
              <h3 className="flex items-center gap-1.5 text-xs font-semibold text-ink">
                {decision.status === 'accepted' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-ok" />
                ) : (
                  <Clock className="h-3.5 w-3.5 text-warn" />
                )}
                ผลการตัดสิน: {FEEDBACK_STATUS_LABELS[decision.status]}
              </h3>
              {decision.reason ? (
                <p className="mt-1 text-xs leading-6 text-ink-2">{decision.reason}</p>
              ) : null}
              <p className="mt-1 text-[0.625rem] text-ink-3">
                โดย {findUser(db, decision.decidedBy)?.displayName} · {formatDateTime(decision.decidedAt)}
                {decision.bonusXp > 0 ? ` · โบนัส +${decision.bonusXp} XP` : ''}
              </p>
            </section>
          ) : null}

          {history.length > 0 ? (
            <section>
              <h3 className="text-[0.6875rem] font-semibold uppercase tracking-wide text-ink-3">
                ประวัติสถานะ
              </h3>
              <ol className="mt-1.5 space-y-2 border-l border-line pl-3">
                {history.map((event) => (
                  <li key={event.id} className="relative">
                    <span className="absolute -left-[1.05rem] top-1.5 h-2 w-2 rounded-full bg-line" />
                    <p className="text-xs font-medium text-ink-2">
                      {FEEDBACK_STATUS_LABELS[event.status]} ·{' '}
                      <span className="font-normal text-ink-3">
                        {findUser(db, event.by)?.displayName ?? 'ระบบ'} · {formatDateTime(event.at)}
                      </span>
                    </p>
                    {event.note ? <p className="text-[0.6875rem] text-ink-3">{event.note}</p> : null}
                  </li>
                ))}
              </ol>
            </section>
          ) : null}

          <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
            {canDecide ? (
              <Button variant="primary" size="sm" onClick={() => setDecisionOpen(true)}>
                ตัดสินรายการนี้
              </Button>
            ) : null}
            {canResubmit ? (
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                onClick={() => setEditing((v) => !v)}
              >
                {editing ? 'ปิดฟอร์มแก้ไข' : 'แก้ไขและส่งใหม่'}
              </Button>
            ) : null}
            {isAuthor && kind !== 'survey' ? (
              <Link to={`/tester/tests/${roundId}`}>
                <Button variant="ghost" size="sm">ไปที่หน้าทดสอบ</Button>
              </Link>
            ) : null}
            <Button
              variant="ghost"
              size="sm"
              className="ml-auto"
              leftIcon={<Flag className="h-3.5 w-3.5" />}
              onClick={() => setReportOpen(true)}
            >
              รายงาน
            </Button>
          </div>

          {editing && project && round ? (
            <div className="rounded-xl border border-line p-3">
              {bug ? (
                <BugForm project={project} round={round} existing={bug} onDone={() => setEditing(false)} />
              ) : review ? (
                <ReviewForm project={project} round={round} existing={review} onDone={() => setEditing(false)} />
              ) : null}
            </div>
          ) : null}
        </div>
      </Card>

      {kind !== 'survey' ? (
        <DecisionDialog
          open={decisionOpen}
          onClose={() => setDecisionOpen(false)}
          kind={kind === 'bug' ? 'bug' : 'review'}
          id={feedbackId ?? ''}
          title={title}
          currentStatus={FEEDBACK_STATUS_LABELS[status]}
          existingBonusXp={decision?.bonusXp ?? 0}
        />
      ) : null}

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="project"
        targetId={projectId}
        targetLabel={`ฟีดแบ็ก: ${title}`}
      />

      {!project ? (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" />}
          title="ไม่พบโปรเจกต์ของฟีดแบ็กนี้"
          description="โปรเจกต์อาจถูกลบไปแล้ว"
        />
      ) : null}
    </div>
  );
}
