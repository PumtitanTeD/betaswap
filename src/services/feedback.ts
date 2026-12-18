import { newId } from '@/lib/id';
import { isSafeMediaUrl } from '@/lib/url';
import { projectRating, roundTestCaseProgress } from '@/domain/rules';
import { rewardKeys } from '@/domain/rewards';
import type {
  AttachmentRef,
  BugReport,
  BugSeverity,
  Database,
  EnvironmentInfo,
  FeedbackDecision,
  FeedbackEvent,
  FeedbackKind,
  FeedbackStatus,
  ID,
  Review,
  SurveyAnswer,
  SurveyResponse,
} from '@/domain/types';
import { notify } from './notify';
import { clampBonusXp, grantReward, grantReputation, grantXp, syncAchievements } from './progression';

/* ------------------------------------------------------------------ */
/* Test cases                                                          */
/* ------------------------------------------------------------------ */

export function toggleTestCase(
  db: Database,
  input: { testCaseId: ID; userId: ID; done: boolean; note: string; now: Date },
): { ok: true } | { ok: false; error: string } {
  const testCase = db.testCases.find((t) => t.id === input.testCaseId);
  if (!testCase) return { ok: false, error: 'ไม่พบข้อทดสอบ' };
  const membership = db.memberships.find(
    (m) => m.userId === input.userId && m.roundId === testCase.roundId && m.status !== 'removed',
  );
  if (!membership) return { ok: false, error: 'คุณไม่ได้อยู่ในรอบทดสอบนี้' };

  const existing = db.testProgress.find(
    (p) => p.testCaseId === input.testCaseId && p.userId === input.userId,
  );
  if (existing) {
    existing.done = input.done;
    existing.note = input.note;
    existing.updatedAt = input.now.toISOString();
  } else {
    db.testProgress.push({
      id: newId('tp'),
      testCaseId: testCase.id,
      projectId: testCase.projectId,
      roundId: testCase.roundId,
      userId: input.userId,
      done: input.done,
      note: input.note,
      updatedAt: input.now.toISOString(),
    });
  }

  const progress = roundTestCaseProgress(db, input.userId, testCase.roundId);
  if (progress.requiredTotal > 0 && progress.requiredDone === progress.requiredTotal) {
    const awarded = grantReward(db, 'checklistCompleted', {
      userId: input.userId,
      key: rewardKeys.checklistCompleted(input.userId, testCase.roundId),
      now: input.now,
      reason: 'ทำเช็กลิสต์ทดสอบครบทุกข้อ',
      sourceId: testCase.roundId,
    });
    if (awarded) {
      const project = db.projects.find((p) => p.id === testCase.projectId);
      notify(
        db,
        {
          userId: input.userId,
          kind: 'reward',
          title: 'เช็กลิสต์ครบแล้ว ✅',
          body: `ได้รับ ${20} XP สำหรับเช็กลิสต์ของ ${project?.title ?? 'โปรเจกต์'}`,
          link: `/tester/tests/${testCase.roundId}`,
        },
        input.now,
      );
    }
  }
  return { ok: true };
}

/* ------------------------------------------------------------------ */
/* Bug reports & reviews                                               */
/* ------------------------------------------------------------------ */

export interface BugInput {
  id?: ID;
  projectId: ID;
  roundId: ID;
  buildId: ID | null;
  authorId: ID;
  title: string;
  description: string;
  severity: BugSeverity;
  steps: string;
  expected: string;
  actual: string;
  environment: EnvironmentInfo;
  attachments: AttachmentRef[];
}

export function validateBugInput(input: BugInput): string | null {
  if (input.title.trim().length < 8) return 'หัวข้อ Bug ต้องมีอย่างน้อย 8 ตัวอักษร';
  if (input.title.trim().length > 140) return 'หัวข้อ Bug ยาวเกิน 140 ตัวอักษร';
  if (input.description.trim().length < 20) return 'อธิบาย Bug อย่างน้อย 20 ตัวอักษร';
  if (input.steps.trim().length < 10) return 'กรุณาระบุขั้นตอนทำซ้ำอย่างน้อย 10 ตัวอักษร';
  if (input.expected.trim().length < 3) return 'กรุณาระบุผลที่คาดหวัง';
  if (input.actual.trim().length < 3) return 'กรุณาระบุผลที่เกิดขึ้นจริง';
  if (input.attachments.length > 3) return 'แนบไฟล์ได้ไม่เกิน 3 ไฟล์';
  for (const attachment of input.attachments) {
    if (!isSafeMediaUrl(attachment.url)) return 'ไฟล์แนบมีลิงก์ที่ไม่อนุญาต';
    if (attachment.embedded && attachment.bytes > 200 * 1024) {
      return 'รูปที่ฝังในเครื่องใหญ่เกินไป';
    }
  }
  return null;
}

function assertMembership(db: Database, userId: ID, roundId: ID): string | null {
  const membership = db.memberships.find(
    (m) => m.userId === userId && m.roundId === roundId && m.status !== 'removed',
  );
  if (!membership) return 'คุณไม่ได้อยู่ในรอบทดสอบนี้';
  return null;
}

export function saveBugReport(
  db: Database,
  input: BugInput,
  now: Date,
): { ok: true; bug: BugReport; resubmitted: boolean } | { ok: false; error: string } {
  const validation = validateBugInput(input);
  if (validation) return { ok: false, error: validation };
  const membershipError = assertMembership(db, input.authorId, input.roundId);
  if (membershipError) return { ok: false, error: membershipError };

  const duplicate = db.bugReports.find(
    (b) =>
      b.authorId === input.authorId &&
      b.roundId === input.roundId &&
      b.id !== input.id &&
      b.title.trim().toLowerCase() === input.title.trim().toLowerCase() &&
      b.status !== 'rejected',
  );
  if (duplicate) return { ok: false, error: 'คุณเคยส่ง Bug ชื่อนี้ในรอบนี้แล้ว' };

  const existing = input.id ? db.bugReports.find((b) => b.id === input.id) : undefined;
  if (existing) {
    if (existing.authorId !== input.authorId) return { ok: false, error: 'ไม่ใช่ Bug ของคุณ' };
    if (existing.status === 'accepted') return { ok: false, error: 'Bug นี้ได้รับอนุมัติแล้ว แก้ไขไม่ได้' };
    Object.assign(existing, {
      title: input.title.trim(),
      description: input.description.trim(),
      severity: input.severity,
      steps: input.steps.trim(),
      expected: input.expected.trim(),
      actual: input.actual.trim(),
      environment: input.environment,
      attachments: input.attachments,
      buildId: input.buildId,
      updatedAt: now.toISOString(),
    });
    const resubmitted = existing.status === 'needs-revision';
    if (resubmitted) {
      existing.status = 'submitted';
      existing.decision = existing.decision
        ? { ...existing.decision, status: 'needs-revision' }
        : existing.decision;
      existing.history.push(historyEvent(input.authorId, 'submitted', 'ส่ง Bug ฉบับแก้ไขแล้ว', now));
      notifyDeveloper(db, input.projectId, {
        title: 'Bug ฉบับแก้ไขถูกส่งกลับมา',
        body: existing.title,
        link: `/feedback/${existing.id}`,
        now,
      });
    }
    return { ok: true, bug: existing, resubmitted };
  }

  const bug: BugReport = {
    id: newId('bug'),
    projectId: input.projectId,
    roundId: input.roundId,
    buildId: input.buildId,
    authorId: input.authorId,
    title: input.title.trim(),
    description: input.description.trim(),
    severity: input.severity,
    steps: input.steps.trim(),
    expected: input.expected.trim(),
    actual: input.actual.trim(),
    environment: input.environment,
    attachments: input.attachments,
    status: 'submitted',
    decision: null,
    history: [historyEvent(input.authorId, 'submitted', 'ส่ง Bug ใหม่', now)],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    submittedAt: now.toISOString(),
  };
  db.bugReports.push(bug);
  notifyDeveloper(db, input.projectId, {
    title: 'มี Bug ใหม่เข้ามา',
    body: bug.title,
    link: `/feedback/${bug.id}`,
    now,
  });
  return { ok: true, bug, resubmitted: false };
}

export interface ReviewInput {
  id?: ID;
  projectId: ID;
  roundId: ID;
  authorId: ID;
  rating: number;
  title: string;
  body: string;
}

export function validateReviewInput(input: ReviewInput): string | null {
  if (input.rating < 1 || input.rating > 5) return 'คะแนนต้องอยู่ระหว่าง 1–5';
  if (input.title.trim().length < 4) return 'หัวข้อรีวิวต้องมีอย่างน้อย 4 ตัวอักษร';
  if (input.body.trim().length < 20) return 'เนื้อหารีวิวต้องมีอย่างน้อย 20 ตัวอักษร';
  return null;
}

export function saveReview(
  db: Database,
  input: ReviewInput,
  now: Date,
): { ok: true; review: Review; resubmitted: boolean } | { ok: false; error: string } {
  const validation = validateReviewInput(input);
  if (validation) return { ok: false, error: validation };
  const membershipError = assertMembership(db, input.authorId, input.roundId);
  if (membershipError) return { ok: false, error: membershipError };

  const existing = input.id ? db.reviews.find((r) => r.id === input.id) : undefined;
  if (existing) {
    if (existing.authorId !== input.authorId) return { ok: false, error: 'ไม่ใช่รีวิวของคุณ' };
    if (existing.status === 'accepted') return { ok: false, error: 'รีวิวนี้ได้รับอนุมัติแล้ว' };
    const resubmitted = existing.status === 'needs-revision';
    Object.assign(existing, {
      rating: Math.round(input.rating),
      title: input.title.trim(),
      body: input.body.trim(),
      updatedAt: now.toISOString(),
    });
    if (resubmitted) {
      existing.status = 'submitted';
      existing.history.push(historyEvent(input.authorId, 'submitted', 'ส่งรีวิวฉบับแก้ไขแล้ว', now));
      notifyDeveloper(db, input.projectId, {
        title: 'รีวิวฉบับแก้ไขถูกส่งกลับมา',
        body: existing.title,
        link: `/feedback/${existing.id}`,
        now,
      });
    }
    return { ok: true, review: existing, resubmitted };
  }

  const duplicate = db.reviews.find(
    (r) => r.authorId === input.authorId && r.roundId === input.roundId && r.status !== 'rejected',
  );
  if (duplicate) return { ok: false, error: 'คุณส่งรีวิวสำหรับรอบนี้แล้ว แก้ไขได้ที่รีวิวเดิม' };

  const review: Review = {
    id: newId('rev'),
    projectId: input.projectId,
    roundId: input.roundId,
    authorId: input.authorId,
    rating: Math.round(input.rating),
    title: input.title.trim(),
    body: input.body.trim(),
    status: 'submitted',
    decision: null,
    history: [historyEvent(input.authorId, 'submitted', 'ส่งรีวิว', now)],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    submittedAt: now.toISOString(),
  };
  db.reviews.push(review);
  const rating = projectRating(db, input.projectId);
  notifyDeveloper(db, input.projectId, {
    title: 'มีรีวิวใหม่',
    body: `${review.title} • ${rating.average.toFixed(1)} ดาวจาก ${rating.count} รีวิว`,
    link: `/feedback/${review.id}`,
    now,
  });
  return { ok: true, review, resubmitted: false };
}

function historyEvent(
  by: ID,
  status: FeedbackStatus,
  note: string,
  now: Date,
): FeedbackEvent {
  return {
    id: newId('fh'),
    at: now.toISOString(),
    by,
    status,
    note,
  };
}

function notifyDeveloper(
  db: Database,
  projectId: ID,
  input: { title: string; body: string; link: string; now: Date },
): void {
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) return;
  notify(
    db,
    {
      userId: project.ownerId,
      kind: 'feedback',
      title: input.title,
      body: input.body,
      link: input.link,
    },
    input.now,
  );
}

/* ------------------------------------------------------------------ */
/* Surveys                                                             */
/* ------------------------------------------------------------------ */

export function saveSurveyResponse(
  db: Database,
  input: {
    surveyId: ID;
    userId: ID;
    answers: Record<string, SurveyAnswer>;
    submit: boolean;
    now: Date;
  },
): { ok: true; response: SurveyResponse; submitted: boolean } | { ok: false; error: string } {
  const survey = db.surveys.find((s) => s.id === input.surveyId);
  if (!survey) return { ok: false, error: 'ไม่พบแบบสอบถาม' };
  const membershipError = assertMembership(db, input.userId, survey.roundId);
  if (membershipError) return { ok: false, error: membershipError };

  if (input.submit) {
    const missing = survey.questions.filter(
      (q) => q.required && !isAnswered(input.answers[q.id]),
    );
    if (missing.length > 0) {
      return { ok: false, error: `กรุณาตอบคำถามที่จำเป็นให้ครบ (${missing.length} ข้อ)` };
    }
  }

  const existing = db.surveyResponses.find(
    (r) => r.surveyId === survey.id && r.userId === input.userId,
  );
  if (existing) {
    if (existing.status === 'submitted' && !input.submit) {
      return { ok: false, error: 'แบบสอบถามนี้ส่งแล้ว ไม่สามารถแก้ไขได้' };
    }
    if (existing.status === 'submitted') {
      return { ok: false, error: 'คุณส่งแบบสอบถามนี้แล้ว' };
    }
    existing.answers = { ...existing.answers, ...input.answers };
    existing.updatedAt = input.now.toISOString();
    if (input.submit) {
      existing.status = 'submitted';
      existing.submittedAt = input.now.toISOString();
    }
    const submitted = existing.status === 'submitted';
    if (submitted) awardSurvey(db, existing, input.now);
    return { ok: true, response: existing, submitted };
  }

  const response: SurveyResponse = {
    id: newId('sr'),
    surveyId: survey.id,
    projectId: survey.projectId,
    roundId: survey.roundId,
    userId: input.userId,
    answers: input.answers,
    status: input.submit ? 'submitted' : 'draft',
    createdAt: input.now.toISOString(),
    updatedAt: input.now.toISOString(),
    submittedAt: input.submit ? input.now.toISOString() : null,
    decision: null,
    history: [],
  };
  db.surveyResponses.push(response);
  if (input.submit) awardSurvey(db, response, input.now);
  return { ok: true, response, submitted: response.status === 'submitted' };
}

function awardSurvey(db: Database, response: SurveyResponse, now: Date): void {
  const awarded = grantReward(db, 'surveySubmitted', {
    userId: response.userId,
    key: rewardKeys.surveySubmitted(response.id),
    now,
    reason: 'ตอบแบบสอบถามท้ายรอบ',
    sourceId: response.id,
  });
  if (awarded) {
    notify(
      db,
      {
        userId: response.userId,
        kind: 'reward',
        title: 'ได้รับ XP จากการตอบแบบสอบถาม',
        body: '+15 XP และ +2 credits',
        link: '/tester/progress',
      },
      now,
    );
  }
  syncAchievements(db, response.userId, now);
}

export function isAnswered(value: SurveyAnswer | undefined): boolean {
  if (value === undefined || value === null) return false;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'string') return value.trim().length > 0;
  return true;
}

/* ------------------------------------------------------------------ */
/* Decisions                                                           */
/* ------------------------------------------------------------------ */

export interface DecisionInput {
  kind: FeedbackKind;
  id: ID;
  status: 'accepted' | 'needs-revision' | 'rejected';
  reason: string;
  bonusXp: number;
  decidedBy: ID;
  now: Date;
}

interface DecisionTarget {
  authorId: ID;
  projectId: ID;
  roundId: ID;
  title: string;
  status: FeedbackStatus;
  setStatus: (status: FeedbackStatus) => void;
  setDecision: (decision: FeedbackDecision | null) => void;
  pushHistory: (event: FeedbackEvent) => void;
}

function resolveTarget(db: Database, kind: FeedbackKind, id: ID): DecisionTarget | null {
  if (kind === 'bug') {
    const bug = db.bugReports.find((b) => b.id === id);
    if (!bug) return null;
    return {
      authorId: bug.authorId,
      projectId: bug.projectId,
      roundId: bug.roundId,
      title: bug.title,
      status: bug.status,
      setStatus: (status) => {
        bug.status = status;
      },
      setDecision: (decision) => {
        bug.decision = decision;
      },
      pushHistory: (event) => bug.history.push(event),
    };
  }
  if (kind === 'review') {
    const review = db.reviews.find((r) => r.id === id);
    if (!review) return null;
    return {
      authorId: review.authorId,
      projectId: review.projectId,
      roundId: review.roundId,
      title: review.title,
      status: review.status,
      setStatus: (status) => {
        review.status = status;
      },
      setDecision: (decision) => {
        review.decision = decision;
      },
      pushHistory: (event) => review.history.push(event),
    };
  }
  const response = db.surveyResponses.find((r) => r.id === id);
  if (!response) return null;
  return {
    authorId: response.userId,
    projectId: response.projectId,
    roundId: response.roundId,
    title: 'แบบสอบถาม',
    status: response.status === 'submitted' ? 'submitted' : 'submitted',
    setStatus: () => undefined,
    setDecision: (decision) => {
      response.decision = decision;
    },
    pushHistory: (event) => response.history.push(event),
  };
}

/**
 * Accept / request revision / reject a submission.
 *
 * Rewards are keyed by the submission id, so re-opening the dialog, double
 * clicking, or accepting twice can never duplicate XP or credits.
 */
export function decideFeedback(
  db: Database,
  input: DecisionInput,
): { ok: true; granted: boolean; bonusXp: number } | { ok: false; error: string } {
  const target = resolveTarget(db, input.kind, input.id);
  if (!target) return { ok: false, error: 'ไม่พบรายการที่ต้องการตัดสิน' };
  if (target.status === input.status) {
    return { ok: false, error: 'สถานะนี้ถูกบันทึกไว้แล้ว' };
  }
  const project = db.projects.find((p) => p.id === target.projectId);
  if (!project) return { ok: false, error: 'ไม่พบโปรเจกต์' };
  if (project.ownerId !== input.decidedBy && !isMaintainer(db, project.id, input.decidedBy)) {
    return { ok: false, error: 'เฉพาะเจ้าของหรือทีมของโปรเจกต์เท่านั้นที่ตัดสินได้' };
  }
  if (input.status === 'rejected' && input.reason.trim().length < 5) {
    return { ok: false, error: 'กรุณาระบุเหตุผลที่ไม่อนุมัติ' };
  }

  const bonusXp = input.status === 'accepted' ? clampBonusXp(input.bonusXp) : 0;
  const decision: FeedbackDecision = {
    status: input.status,
    reason: input.reason.trim(),
    decidedBy: input.decidedBy,
    decidedAt: input.now.toISOString(),
    bonusXp,
  };
  target.setDecision(decision);
  target.setStatus(input.status);
  target.pushHistory(
    historyEvent(
      input.decidedBy,
      input.status,
      input.reason.trim() || decisionLabel(input.status),
      input.now,
    ),
  );

  let granted = false;
  if (input.status === 'accepted') {
    if (input.kind === 'bug') {
      granted = grantReward(db, 'bugAccepted', {
        userId: target.authorId,
        key: rewardKeys.bugAccepted(input.id),
        now: input.now,
        reason: `Bug ได้รับอนุมัติ: ${target.title}`,
        sourceId: input.id,
      });
    } else if (input.kind === 'review') {
      granted = grantReward(db, 'reviewAccepted', {
        userId: target.authorId,
        key: rewardKeys.reviewAccepted(input.id),
        now: input.now,
        reason: `รีวิวได้รับอนุมัติ: ${target.title}`,
        sourceId: input.id,
      });
    }
    if (bonusXp > 0) {
      grantXp(
        db,
        {
          userId: target.authorId,
          key: rewardKeys.bonus(target.authorId, input.id),
          now: input.now,
          reason: `โบนัสจากนักพัฒนา: ${target.title}`,
          sourceId: input.id,
        },
        bonusXp,
        'bonus',
      );
      grantReputation(
        db,
        {
          userId: target.authorId,
          key: rewardKeys.bonus(target.authorId, input.id),
          now: input.now,
          reason: `โบนัสคุณภาพ: ${target.title}`,
          sourceId: input.id,
        },
        3,
      );
    }
  } else if (input.status === 'needs-revision') {
    grantReputation(
      db,
      {
        userId: target.authorId,
        key: rewardKeys.revision(target.authorId, input.id),
        now: input.now,
        reason: `ถูกขอให้แก้ไข: ${target.title}`,
        sourceId: input.id,
      },
      -1,
    );
  } else if (input.status === 'rejected') {
    grantReputation(
      db,
      {
        userId: target.authorId,
        key: rewardKeys.rejected(target.authorId, input.id),
        now: input.now,
        reason: `ไม่ได้รับอนุมัติ: ${target.title}`,
        sourceId: input.id,
      },
      -4,
    );
  }

  const unlocked = syncAchievements(db, target.authorId, input.now);
  notify(
    db,
    {
      userId: target.authorId,
      kind: 'decision',
      title: decisionNotificationTitle(input.status, input.kind),
      body: `${target.title}${input.reason.trim() ? ` — "${input.reason.trim()}"` : ''}${
        bonusXp > 0 ? ` • +${bonusXp} XP โบนัส` : ''
      }`,
      link: `/feedback/${input.id}`,
    },
    input.now,
  );
  if (unlocked.length > 0) {
    notify(
      db,
      {
        userId: target.authorId,
        kind: 'achievement',
        title: 'ปลดล็อก Achievement ใหม่',
        body: unlocked.join(', '),
        link: '/tester/progress',
      },
      input.now,
    );
  }
  return { ok: true, granted, bonusXp };
}

function isMaintainer(db: Database, projectId: ID, userId: ID): boolean {
  return db.team.some(
    (t) => t.projectId === projectId && t.userId === userId && t.role !== 'observer',
  );
}

function decisionLabel(status: FeedbackStatus): string {
  switch (status) {
    case 'accepted':
      return 'อนุมัติ';
    case 'needs-revision':
      return 'ขอให้แก้ไข';
    case 'rejected':
      return 'ไม่อนุมัติ';
    default:
      return 'อัปเดตสถานะ';
  }
}

function decisionNotificationTitle(status: FeedbackStatus, kind: FeedbackKind): string {
  const what = kind === 'bug' ? 'Bug' : kind === 'review' ? 'รีวิว' : 'แบบสอบถาม';
  switch (status) {
    case 'accepted':
      return `${what}ของคุณได้รับอนุมัติ ✅`;
    case 'needs-revision':
      return `${what}ของคุณถูกขอให้แก้ไข`;
    case 'rejected':
      return `${what}ของคุณไม่ได้รับอนุมัติ`;
    default:
      return `${what}ของคุณมีอัปเดต`;
  }
}

/* ------------------------------------------------------------------ */
/* Reading helpers                                                     */
/* ------------------------------------------------------------------ */
