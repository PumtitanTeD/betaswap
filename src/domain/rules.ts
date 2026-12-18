import { isExpired } from '@/lib/date';
import type {
  Application,
  BetaRound,
  Database,
  ID,
  Invitation,
  Membership,
  Project,
  TestCase,
  TestCaseProgress,
  UserProfile,
} from './types';
import { levelFromXp } from './leveling';

/**
 * Pure domain rules.
 *
 * Everything in this file is a side-effect-free function of the database
 * snapshot so it can be unit tested without React or storage. The store calls
 * these before mutating; screens call them to decide what UI to show.
 */

export interface UserStats {
  xp: number;
  level: number;
  credits: number;
  reputation: number;
  acceptedBugs: number;
  acceptedReviews: number;
  completedTests: number;
  messagesSent: number;
  achievements: string[];
}

export function emptyStats(): UserStats {
  return {
    xp: 0,
    level: 1,
    credits: 0,
    reputation: 0,
    acceptedBugs: 0,
    acceptedReviews: 0,
    completedTests: 0,
    messagesSent: 0,
    achievements: [],
  };
}

export function userStats(db: Database, userId: ID): UserStats {
  const xp = db.xpLedger
    .filter((e) => e.userId === userId)
    .reduce((sum, e) => sum + e.amount, 0);
  const credits = db.creditLedger
    .filter((e) => e.userId === userId)
    .reduce((sum, e) => sum + e.amount, 0);
  const reputation = db.reputationEvents
    .filter((e) => e.userId === userId)
    .reduce((sum, e) => sum + e.delta, 0);

  return {
    xp,
    level: levelFromXp(xp),
    credits,
    reputation,
    acceptedBugs: db.bugReports.filter((b) => b.authorId === userId && b.status === 'accepted')
      .length,
    acceptedReviews: db.reviews.filter((r) => r.authorId === userId && r.status === 'accepted')
      .length,
    completedTests: db.memberships.filter(
      (m) => m.userId === userId && m.status === 'completed',
    ).length,
    messagesSent: db.messages.filter((m) => m.authorId === userId && !m.deletedAt).length,
    achievements: db.userAchievements.filter((a) => a.userId === userId).map((a) => a.code),
  };
}

export function findProject(db: Database, projectId: ID | undefined): Project | undefined {
  if (!projectId) return undefined;
  return db.projects.find((p) => p.id === projectId);
}

export function projectRounds(db: Database, projectId: ID): BetaRound[] {
  return db.rounds
    .filter((r) => r.projectId === projectId)
    .sort((a, b) => a.number - b.number);
}

export function roundParticipants(db: Database, roundId: ID): Membership[] {
  return db.memberships.filter((m) => m.roundId === roundId && m.status !== 'removed');
}

export function occupiedSlots(db: Database, roundId: ID): number {
  return roundParticipants(db, roundId).length;
}

export function slotsRemaining(db: Database, round: BetaRound): number {
  return Math.max(0, round.slots - occupiedSlots(db, round.id));
}

export type RoundAvailability =
  | { state: 'accepting' }
  | { state: 'closed' }
  | { state: 'upcoming' }
  | { state: 'expired' }
  | { state: 'full' }
  | { state: 'paused' }
  | { state: 'archived' }
  | { state: 'draft' };

/**
 * Availability combines project status, round status, date window and capacity.
 * Order matters: project-level stops win over round-level stops.
 */
export function roundAvailability(
  db: Database,
  project: Project,
  round: BetaRound,
  now = new Date(),
): RoundAvailability {
  if (project.status === 'archived' || round.status === 'archived') return { state: 'archived' };
  if (project.status === 'draft' || round.status === 'draft') return { state: 'draft' };
  if (project.status === 'closed' || round.status === 'closed') return { state: 'closed' };
  if (project.status === 'paused') return { state: 'paused' };
  if (round.status === 'scheduled') return { state: 'upcoming' };
  if (isExpired(round.endsAt, now)) return { state: 'expired' };
  if (slotsRemaining(db, round) <= 0) return { state: 'full' };
  return { state: 'accepting' };
}

export interface EligibilityCheck {
  ok: boolean;
  reasons: string[];
}

export function checkEligibility(
  user: UserProfile | undefined,
  project: Project,
  round: BetaRound,
  stats: UserStats,
): EligibilityCheck {
  const reasons: string[] = [];
  if (!user) {
    reasons.push('ไม่พบโปรไฟล์ผู้ใช้');
    return { ok: false, reasons };
  }
  const rule = round.eligibility;

  if (stats.level < rule.minLevel) {
    reasons.push(`ต้องมีเลเวลอย่างน้อย ${rule.minLevel} (คุณอยู่เลเวล ${stats.level})`);
  }
  if (stats.reputation < rule.minReputation) {
    reasons.push(
      `ต้องมีคะแนนชื่อเสียงอย่างน้อย ${rule.minReputation} (คุณมี ${stats.reputation})`,
    );
  }
  if (rule.requiredPlatforms.length > 0) {
    const devices = new Set(user.devices.map((d) => d.platform));
    const platforms = new Set([...project.platforms, ...round.eligibility.requiredPlatforms]);
    const missing = rule.requiredPlatforms.filter(
      (p) => !devices.has(p) && !platforms.has(p),
    );
    if (missing.length > 0) {
      reasons.push(`ต้องมีอุปกรณ์ที่รองรับ: ${missing.join(', ')}`);
    }
  }
  if (user.devices.length === 0) {
    reasons.push('กรุณาเพิ่มอุปกรณ์ทดสอบในโปรไฟล์ก่อนเข้าร่วม');
  }
  return { ok: reasons.length === 0, reasons };
}

export function hasNdaAcceptance(db: Database, userId: ID, roundId: ID): boolean {
  return db.ndaAcceptances.some((a) => a.userId === userId && a.roundId === roundId);
}

export function membershipFor(db: Database, userId: ID, roundId: ID): Membership | undefined {
  return db.memberships.find(
    (m) => m.userId === userId && m.roundId === roundId && m.status !== 'removed',
  );
}

export function activeApplicationFor(
  db: Database,
  userId: ID,
  roundId: ID,
): Application | undefined {
  return db.applications.find(
    (a) =>
      a.userId === userId &&
      a.roundId === roundId &&
      (a.status === 'pending' || a.status === 'approved'),
  );
}

export function pendingInvitationFor(
  db: Database,
  userId: ID,
  roundId: ID,
): Invitation | undefined {
  return db.invitations.find(
    (i) => i.userId === userId && i.roundId === roundId && i.status === 'pending',
  );
}

export type JoinBlock =
  | { kind: 'none' }
  | { kind: 'member'; membership: Membership }
  | { kind: 'applied'; application: Application }
  | { kind: 'invited'; invitation: Invitation }
  | { kind: 'ineligible'; reasons: string[] }
  | { kind: 'nda-required' }
  | { kind: 'unavailable'; reason: RoundAvailability }
  | { kind: 'needs-approval' };

/**
 * The single decision point for the "join / apply" call-to-action.
 * The store and the UI both use it, which keeps the button label and the write
 * path in sync.
 */
export function joinState(
  db: Database,
  user: UserProfile,
  project: Project,
  round: BetaRound,
  stats: UserStats,
  now = new Date(),
): JoinBlock {
  const membership = membershipFor(db, user.id, round.id);
  if (membership) return { kind: 'member', membership };

  const application = activeApplicationFor(db, user.id, round.id);
  if (application) return { kind: 'applied', application };

  const invitation = pendingInvitationFor(db, user.id, round.id);
  if (invitation) return { kind: 'invited', invitation };

  const availability = roundAvailability(db, project, round, now);
  if (availability.state !== 'accepting') return { kind: 'unavailable', reason: availability };

  const eligibility = checkEligibility(user, project, round, stats);
  if (!eligibility.ok) return { kind: 'ineligible', reasons: eligibility.reasons };

  if (round.ndaRequired && !hasNdaAcceptance(db, user.id, round.id)) {
    return { kind: 'nda-required' };
  }
  if (round.access === 'closed') return { kind: 'needs-approval' };
  return { kind: 'none' };
}

export function roundTestCaseProgress(
  db: Database,
  userId: ID,
  roundId: ID,
): { total: number; done: number; requiredTotal: number; requiredDone: number } {
  const cases: TestCase[] = db.testCases.filter((c) => c.roundId === roundId);
  const progress: TestCaseProgress[] = db.testProgress.filter(
    (p) => p.userId === userId && p.roundId === roundId,
  );
  const doneIds = new Set(progress.filter((p) => p.done).map((p) => p.testCaseId));
  return {
    total: cases.length,
    done: cases.filter((c) => doneIds.has(c.id)).length,
    requiredTotal: cases.filter((c) => c.required).length,
    requiredDone: cases.filter((c) => c.required && doneIds.has(c.id)).length,
  };
}

/** Aggregate review score for a project; ignores unaccepted/rejected reviews. */
export function projectRating(db: Database, projectId: ID): { average: number; count: number } {
  const reviews = db.reviews.filter(
    (r) => r.projectId === projectId && r.status !== 'rejected',
  );
  if (reviews.length === 0) return { average: 0, count: 0 };
  const total = reviews.reduce((sum, r) => sum + r.rating, 0);
  return { average: total / reviews.length, count: reviews.length };
}

