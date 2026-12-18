import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bug, MessageSquare, Star } from 'lucide-react';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/date';
import {
  FEEDBACK_STATUS_LABELS,
  FEEDBACK_STATUS_TONE,
  SEVERITY_LABELS,
  SEVERITY_TONE,
} from '@/domain/labels';
import { findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeading,
  StatTile,
} from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/forms';
import { DecisionDialog } from '@/features/feedback/FeedbackForms';

export function DeveloperFeedbackInboxPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const [statusFilter, setStatusFilter] = useState<'submitted' | 'needs-revision' | 'accepted' | 'rejected' | 'all'>('submitted');
  const [kindFilter, setKindFilter] = useState<'all' | 'bug' | 'review' | 'survey'>('all');
  const [decision, setDecision] = useState<{ kind: 'bug' | 'review'; id: string; title: string; status: string } | null>(null);

  const projectIds = useMemo(
    () => new Set(db.projects.filter((p) => p.ownerId === userId).map((p) => p.id)),
    [db.projects, userId],
  );

  const items = useMemo(() => {
    const bugs = db.bugReports
      .filter((b) => projectIds.has(b.projectId))
      .map((b) => ({
        kind: 'bug' as const,
        id: b.id,
        title: b.title,
        body: b.description,
        authorId: b.authorId,
        projectId: b.projectId,
        roundId: b.roundId,
        status: b.status,
        severity: b.severity,
        rating: null,
        at: b.updatedAt,
      }));
    const reviews = db.reviews
      .filter((r) => projectIds.has(r.projectId))
      .map((r) => ({
        kind: 'review' as const,
        id: r.id,
        title: r.title,
        body: r.body,
        authorId: r.authorId,
        projectId: r.projectId,
        roundId: r.roundId,
        status: r.status,
        severity: null,
        rating: r.rating,
        at: r.updatedAt,
      }));
    const surveys = db.surveyResponses
      .filter((r) => projectIds.has(r.projectId) && r.status === 'submitted')
      .map((r) => ({
        kind: 'survey' as const,
        id: r.id,
        title: 'คำตอบแบบสอบถาม',
        body: db.surveys.find((s) => s.id === r.surveyId)?.title ?? '',
        authorId: r.userId,
        projectId: r.projectId,
        roundId: r.roundId,
        status: 'submitted' as const,
        severity: null,
        rating: null,
        at: r.submittedAt ?? r.updatedAt,
      }));
    return [...bugs, ...reviews, ...surveys].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
  }, [db, projectIds]);

  const filtered = items.filter(
    (item) =>
      (statusFilter === 'all' || item.status === statusFilter) &&
      (kindFilter === 'all' || item.kind === kindFilter),
  );

  const counts = {
    submitted: items.filter((i) => i.status === 'submitted').length,
    needsRevision: items.filter((i) => i.status === 'needs-revision').length,
    accepted: items.filter((i) => i.status === 'accepted').length,
    rejected: items.filter((i) => i.status === 'rejected').length,
  };

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="Developer workspace"
        title="กล่องฟีดแบ็ก"
        description="ตัดสิน Bug รีวิว และอ่านคำตอบแบบสอบถาม — การอนุมัติจะให้ XP แก่ผู้ทดสอบแบบให้ซ้ำไม่ได้"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="รอตรวจ" value={counts.submitted} icon={<MessageSquare className="h-4 w-4" />} tone="warn" />
        <StatTile label="ขอให้แก้ไข" value={counts.needsRevision} icon={<MessageSquare className="h-4 w-4" />} />
        <StatTile label="อนุมัติแล้ว" value={counts.accepted} icon={<Bug className="h-4 w-4" />} tone="ok" />
        <StatTile label="ไม่อนุมัติ" value={counts.rejected} icon={<Star className="h-4 w-4" />} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          ariaLabel="กรองสถานะ"
          size="sm"
          value={statusFilter}
          onChange={setStatusFilter}
          options={[
            { value: 'submitted', label: 'รอตรวจ' },
            { value: 'needs-revision', label: 'ขอแก้ไข' },
            { value: 'accepted', label: 'อนุมัติ' },
            { value: 'rejected', label: 'ปฏิเสธ' },
            { value: 'all', label: 'ทั้งหมด' },
          ]}
        />
        <SegmentedControl
          ariaLabel="กรองประเภท"
          size="sm"
          value={kindFilter}
          onChange={setKindFilter}
          options={[
            { value: 'all', label: 'ทุกประเภท' },
            { value: 'bug', label: 'Bug' },
            { value: 'review', label: 'รีวิว' },
            { value: 'survey', label: 'แบบสอบถาม' },
          ]}
        />
        <span className="ml-auto text-[0.6875rem] text-ink-3">{filtered.length} รายการ</span>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<MessageSquare className="h-5 w-5" />}
          title="ไม่มีรายการในตัวกรองนี้"
          description="ลองเปลี่ยนสถานะหรือประเภท หรือรอฟีดแบ็กใหม่จากผู้ทดสอบ"
        />
      ) : (
        <Card>
          <ul className="divide-y divide-line">
            {filtered.map((item) => {
              const author = findUser(db, item.authorId);
              const project = db.projects.find((p) => p.id === item.projectId);
              return (
                <li key={`${item.kind}-${item.id}`} className="px-4 py-3">
                  <div className="flex flex-wrap items-start gap-2">
                    <span
                      className={cn(
                        'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg',
                        item.kind === 'bug'
                          ? 'bg-danger/10 text-danger'
                          : item.kind === 'review'
                            ? 'bg-warn/10 text-warn'
                            : 'bg-brand-soft text-brand-ink',
                      )}
                    >
                      {item.kind === 'bug' ? <Bug className="h-3.5 w-3.5" /> : <Star className="h-3.5 w-3.5" />}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link to={`/feedback/${item.id}`} className="text-[0.8125rem] font-medium text-ink hover:text-brand">
                        {item.title}
                      </Link>
                      <p className="text-[0.625rem] text-ink-3">
                        {project?.title} · {db.rounds.find((r) => r.id === item.roundId)?.name} ·{' '}
                        {author?.displayName} · {timeAgo(item.at)}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-5 text-ink-2">{item.body}</p>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      {item.rating ? <Badge tone="warn">{item.rating}★</Badge> : null}
                      {item.severity ? (
                        <Badge tone={SEVERITY_TONE[item.severity]}>{SEVERITY_LABELS[item.severity]}</Badge>
                      ) : null}
                      <Badge tone={FEEDBACK_STATUS_TONE[item.status]}>{FEEDBACK_STATUS_LABELS[item.status]}</Badge>
                      {item.kind !== 'survey' ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() =>
                            setDecision({
                              kind: item.kind === 'bug' ? 'bug' : 'review',
                              id: item.id,
                              title: item.title,
                              status: FEEDBACK_STATUS_LABELS[item.status],
                            })
                          }
                        >
                          ตัดสิน
                        </Button>
                      ) : (
                        <Link to={`/feedback/${item.id}`}>
                          <Button size="sm" variant="ghost">อ่านคำตอบ</Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <DecisionDialog
        open={!!decision}
        onClose={() => setDecision(null)}
        kind={decision?.kind ?? 'bug'}
        id={decision?.id ?? ''}
        title={decision?.title ?? ''}
        currentStatus={decision?.status ?? ''}
      />
    </div>
  );
}
