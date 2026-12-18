import { describe, expect, it } from 'vitest';
import {
  decideFeedback,
  saveBugReport,
  saveReview,
  saveSurveyResponse,
} from '@/services/feedback';
import { syncAchievements } from '@/services/progression';
import { seededDb, xpFor, xpEntriesFor } from '@/test/fixtures';

describe('feedback decisions', () => {
  it('accepts a bug, grants XP + reputation and a one-time bonus', () => {
    const db = seededDb();
    const beforeXp = xpFor(db, 'u_tan');
    const result = decideFeedback(db, {
      kind: 'bug',
      id: 'bug_pl_201',
      status: 'accepted',
      reason: 'ขั้นตอนชัดเจน',
      bonusXp: 20,
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.granted).toBe(true);
    expect(xpFor(db, 'u_tan')).toBeGreaterThan(beforeXp);
    // Check the specific ledger rows: achievements may also grant XP here.
    const acceptedXp = db.xpLedger
      .filter((e) => e.userId === 'u_tan' && e.source === 'bug-accepted')
      .reduce((sum, e) => sum + e.amount, 0);
    const bonusXp = db.xpLedger
      .filter((e) => e.userId === 'u_tan' && e.source === 'bonus')
      .reduce((sum, e) => sum + e.amount, 0);
    expect(acceptedXp).toBe(50);
    expect(bonusXp).toBe(20);
    expect(db.reputationEvents.some((e) => e.reason.includes('โบนัส'))).toBe(true);
    expect(db.bugReports.find((b) => b.id === 'bug_pl_201')!.status).toBe('accepted');
    expect(db.notifications.some((n) => n.userId === 'u_tan' && n.kind === 'decision')).toBe(true);
  });

  it('is idempotent when the same acceptance is replayed', () => {
    const db = seededDb();
    decideFeedback(db, {
      kind: 'bug',
      id: 'bug_pl_201',
      status: 'accepted',
      reason: 'ok',
      bonusXp: 0,
      decidedBy: 'u_nont',
      now: new Date(),
    });
    const afterFirst = xpFor(db, 'u_tan');
    const entries = xpEntriesFor(db, 'u_tan').filter((e) => e.source === 'bug-accepted').length;

    // Simulate a stale UI replaying the same action.
    const bug = db.bugReports.find((b) => b.id === 'bug_pl_201')!;
    bug.status = 'submitted';
    const replay = decideFeedback(db, {
      kind: 'bug',
      id: 'bug_pl_201',
      status: 'accepted',
      reason: 'ok',
      bonusXp: 0,
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(replay.ok).toBe(true);
    expect(xpFor(db, 'u_tan')).toBe(afterFirst);
    expect(xpEntriesFor(db, 'u_tan').filter((e) => e.source === 'bug-accepted').length).toBe(entries);
  });

  it('requires a reason when rejecting', () => {
    const db = seededDb();
    const result = decideFeedback(db, {
      kind: 'bug',
      id: 'bug_pl_201',
      status: 'rejected',
      reason: '',
      bonusXp: 0,
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(result.ok).toBe(false);
  });

  it('requests revision, notifies the tester and lowers reputation by 1', () => {
    const db = seededDb();
    const before = db.reputationEvents
      .filter((e) => e.userId === 'u_tan')
      .reduce((s, e) => s + e.delta, 0);
    const result = decideFeedback(db, {
      kind: 'bug',
      id: 'bug_pl_201',
      status: 'needs-revision',
      reason: 'ขอข้อมูลอุปกรณ์เพิ่ม',
      bonusXp: 0,
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(result.ok).toBe(true);
    expect(db.bugReports.find((b) => b.id === 'bug_pl_201')!.status).toBe('needs-revision');
    const after = db.reputationEvents
      .filter((e) => e.userId === 'u_tan')
      .reduce((s, e) => s + e.delta, 0);
    expect(after).toBe(before - 1);
  });

  it('rejects a decision from someone who is not on the project team', () => {
    const db = seededDb();
    const result = decideFeedback(db, {
      kind: 'bug',
      id: 'bug_pl_201',
      status: 'accepted',
      reason: '',
      bonusXp: 0,
      decidedBy: 'u_you',
      now: new Date(),
    });
    expect(result.ok).toBe(false);
  });
});

describe('submissions', () => {
  it('creates a bug only for members of the round', () => {
    const db = seededDb();
    const outsider = saveBugReport(
      db,
      {
        projectId: 'p_orbitdash',
        roundId: 'r_od_1',
        buildId: null,
        authorId: 'u_mint',
        title: 'ทดสอบบั๊กทดสอบ',
        description: 'รายละเอียดยาวพอสำหรับการทดสอบระบบ',
        severity: 'low',
        steps: '1. เปิดแอป\n2. กดปุ่ม',
        expected: 'ทำงานได้',
        actual: 'ไม่ทำงาน',
        environment: { os: 'Windows', browser: 'Chrome', device: 'PC', build: '0.4.1' },
        attachments: [],
      },
      new Date(),
    );
    expect(outsider.ok).toBe(false);

    const member = saveBugReport(
      db,
      {
        projectId: 'p_orbitdash',
        roundId: 'r_od_1',
        buildId: null,
        authorId: 'u_you',
        title: 'บั๊กใหม่จากการทดสอบ',
        description: 'รายละเอียดยาวพอสำหรับการทดสอบระบบ',
        severity: 'low',
        steps: '1. เปิดแอป\n2. กดปุ่ม',
        expected: 'ทำงานได้',
        actual: 'ไม่ทำงาน',
        environment: { os: 'Windows', browser: 'Chrome', device: 'PC', build: '0.4.1' },
        attachments: [],
      },
      new Date(),
    );
    expect(member.ok).toBe(true);
  });

  it('sends a revised bug back to the review queue', () => {
    const db = seededDb();
    const existing = db.bugReports.find((b) => b.id === 'bug_pl_301')!;
    expect(existing.status).toBe('needs-revision');
    const result = saveBugReport(
      db,
      {
        id: existing.id,
        projectId: existing.projectId,
        roundId: existing.roundId,
        buildId: existing.buildId,
        authorId: existing.authorId,
        title: existing.title,
        description: existing.description,
        severity: existing.severity,
        steps: existing.steps,
        expected: existing.expected,
        actual: existing.actual,
        environment: existing.environment,
        attachments: [],
      },
      new Date(),
    );
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.resubmitted).toBe(true);
    expect(db.bugReports.find((b) => b.id === existing.id)!.status).toBe('submitted');
  });

  it('blocks a second review for the same round', () => {
    const db = seededDb();
    const existing = db.reviews.find((r) => r.id === 'rev_sf_101')!;
    const result = saveReview(
      db,
      {
        projectId: existing.projectId,
        roundId: existing.roundId,
        authorId: existing.authorId,
        rating: 5,
        title: 'รีวิวซ้ำ',
        body: 'เนื้อหารีวิวที่ยาวพอสำหรับการทดสอบ',
      },
      new Date(),
    );
    expect(result.ok).toBe(false);
  });

  it('validates required survey answers before submitting', () => {
    const db = seededDb();
    const missing = saveSurveyResponse(db, {
      surveyId: 'sv_sf_1',
      userId: 'u_fern',
      answers: {},
      submit: true,
      now: new Date(),
    });
    expect(missing.ok).toBe(false);

    const complete = saveSurveyResponse(db, {
      surveyId: 'sv_sf_1',
      userId: 'u_fern',
      answers: { q1: 4, q2: 'แนะนำแน่นอน', q3: 'ดี' },
      submit: true,
      now: new Date(),
    });
    expect(complete.ok).toBe(true);
    if (complete.ok) expect(complete.submitted).toBe(true);
    expect(db.xpLedger.some((e) => e.userId === 'u_fern' && e.source === 'survey-submitted')).toBe(true);
  });
});

describe('achievements', () => {
  it('unlocks bug-hunter once three accepted bugs exist', () => {
    const db = seededDb();
    const unlocked = syncAchievements(db, 'u_mint', new Date());
    expect(unlocked).toContain('bug-hunter');
    expect(db.userAchievements.filter((a) => a.userId === 'u_mint' && a.code === 'bug-hunter')).toHaveLength(1);

    // A second sync must not duplicate the achievement.
    syncAchievements(db, 'u_mint', new Date());
    expect(db.userAchievements.filter((a) => a.userId === 'u_mint' && a.code === 'bug-hunter')).toHaveLength(1);
  });
});
