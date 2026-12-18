import { ACHIEVEMENTS } from '@/domain/catalog';
import { levelFromXp } from '@/domain/leveling';
import type { MissionDef } from '@/domain/missions';
import { userStats } from '@/domain/rules';
import {
  MAX_BONUS_XP_PER_SUBMISSION,
  REWARD_RULES,
  rewardKeys,
  type RewardEvent,
} from '@/domain/rewards';
import type {
  Database,
  ID,
  NotificationKind,
  XpEntry,
  XpSource,
} from '@/domain/types';

/** Primitive, idempotent ledger writers. All amounts are integer XP/credits. */

export interface GrantContext {
  userId: ID;
  key: string;
  now: Date;
  reason: string;
  sourceId: ID | null;
}

export function grantXp(
  db: Database,
  ctx: GrantContext,
  amount: number,
  source: XpSource,
): boolean {
  const value = Math.round(amount);
  if (value === 0) return false;
  if (db.xpLedger.some((e) => e.key === ctx.key)) return false;
  const entry: XpEntry = {
    id: `xp_${ctx.now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: ctx.userId,
    key: ctx.key,
    amount: value,
    source,
    reason: ctx.reason,
    sourceId: ctx.sourceId,
    createdAt: ctx.now.toISOString(),
  };
  db.xpLedger.push(entry);
  return true;
}

export function grantCredits(db: Database, ctx: GrantContext, amount: number): boolean {
  const value = Math.round(amount);
  if (value === 0) return false;
  if (db.creditLedger.some((e) => e.key === ctx.key)) return false;
  db.creditLedger.push({
    id: `cr_${ctx.now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: ctx.userId,
    key: ctx.key,
    amount: value,
    reason: ctx.reason,
    sourceId: ctx.sourceId,
    createdAt: ctx.now.toISOString(),
  });
  return true;
}

export function grantReputation(db: Database, ctx: GrantContext, delta: number): boolean {
  const value = Math.round(delta);
  if (value === 0) return false;
  // Reputation rows have no `key` column, so idempotency is enforced with the
  // same stable identifier encoded in the generated id space: one event per
  // (user, reason, sourceId) triple.
  const duplicate = db.reputationEvents.some(
    (e) => e.userId === ctx.userId && e.sourceId === ctx.sourceId && e.reason === ctx.reason,
  );
  if (duplicate) return false;
  db.reputationEvents.push({
    id: `rep_${ctx.now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    userId: ctx.userId,
    delta: value,
    reason: ctx.reason,
    sourceId: ctx.sourceId,
    createdAt: ctx.now.toISOString(),
  });
  return true;
}

/** Grants the full reward bundle for a business event, once. */
export function grantReward(
  db: Database,
  event: RewardEvent,
  ctx: GrantContext,
  overrides?: Partial<{ xp: number; credits: number; reputation: number }>,
): boolean {
  const rule = { ...REWARD_RULES[event], ...overrides };
  let changed = false;
  changed = grantXp(db, ctx, rule.xp, xpSourceFor(event)) || changed;
  changed = grantCredits(db, ctx, rule.credits) || changed;
  changed = grantReputation(db, ctx, rule.reputation) || changed;
  return changed;
}

function xpSourceFor(event: RewardEvent): XpSource {
  switch (event) {
    case 'join':
      return 'test-joined';
    case 'testCompleted':
      return 'test-joined';
    case 'checklistCompleted':
      return 'checklist-completed';
    case 'bugAccepted':
      return 'bug-accepted';
    case 'reviewAccepted':
      return 'review-accepted';
    case 'surveySubmitted':
      return 'survey-submitted';
    default:
      return 'bonus';
  }
}

export function clampBonusXp(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(MAX_BONUS_XP_PER_SUBMISSION, Math.max(0, Math.round(value)));
}

/* ------------------------------------------------------------------ */
/* Achievements                                                        */
/* ------------------------------------------------------------------ */

function achievementMetricValue(db: Database, userId: ID, metric: string): number {
  const stats = userStats(db, userId);
  switch (metric) {
    case 'bugs-accepted':
      return stats.acceptedBugs;
    case 'reviews-accepted':
      return stats.acceptedReviews;
    case 'tests-completed':
      return stats.completedTests;
    case 'tests-joined':
      return db.memberships.filter((m) => m.userId === userId && m.status !== 'removed').length;
    case 'level':
      return levelFromXp(stats.xp);
    case 'messages':
      return stats.messagesSent;
    case 'streak':
      return 0;
    default:
      return 0;
  }
}

/**
 * Unlocks any achievement whose threshold is met. Loops because an unlock can
 * grant XP that pushes the user past a level-based threshold.
 */
export function syncAchievements(db: Database, userId: ID, now: Date): string[] {
  const unlocked = new Set(
    db.userAchievements.filter((a) => a.userId === userId).map((a) => a.code),
  );
  const newlyUnlocked: string[] = [];

  for (let pass = 0; pass < 6; pass += 1) {
    let changed = false;
    for (const def of ACHIEVEMENTS) {
      if (unlocked.has(def.code)) continue;
      if (achievementMetricValue(db, userId, def.metric) < def.threshold) continue;
      db.userAchievements.push({
        id: `ua_${userId}_${def.code}`,
        userId,
        code: def.code,
        unlockedAt: now.toISOString(),
      });
      unlocked.add(def.code);
      newlyUnlocked.push(def.code);
      grantXp(
        db,
        {
          userId,
          key: rewardKeys.achievement(userId, def.code),
          now,
          reason: `Achievement: ${def.name}`,
          sourceId: def.code,
        },
        def.xpReward,
        'achievement',
      );
      changed = true;
    }
    if (!changed) break;
  }
  return newlyUnlocked;
}

/** Syncs achievements for every user (used after cross-user writes like approvals). */
export function syncAllAchievements(db: Database, userIds: ID[], now: Date): Map<ID, string[]> {
  const result = new Map<ID, string[]>();
  userIds.forEach((userId) => {
    const unlocked = syncAchievements(db, userId, now);
    if (unlocked.length > 0) result.set(userId, unlocked);
  });
  return result;
}

/* ------------------------------------------------------------------ */
/* Missions                                                            */
/* ------------------------------------------------------------------ */

export interface ClaimMissionResult {
  ok: boolean;
  error?: string;
  xp: number;
  credits: number;
}

/**
 * Claims a mission reward exactly once per period.
 * The ledger keys are derived from (user, code, periodKey) so a double click
 * cannot duplicate the reward.
 */
export function claimMissionReward(
  db: Database,
  userId: ID,
  mission: MissionDef,
  periodKey: string,
  now: Date,
): ClaimMissionResult {
  const already = db.missionClaims.find(
    (c) => c.userId === userId && c.missionCode === mission.code && c.periodKey === periodKey,
  );
  if (already) return { ok: false, error: 'รับรางวัลภารกิจนี้แล้ว', xp: 0, credits: 0 };

  db.missionClaims.push({
    id: `mc_${now.getTime()}_${Math.random().toString(36).slice(2, 7)}`,
    userId,
    missionCode: mission.code,
    periodKey,
    claimedAt: now.toISOString(),
  });

  const ctx: GrantContext = {
    userId,
    key: rewardKeys.mission(userId, mission.code, periodKey),
    now,
    reason: `ภารกิจ: ${mission.title}`,
    sourceId: mission.code,
  };
  grantXp(db, ctx, mission.xpReward, 'mission');
  grantCredits(db, ctx, mission.creditReward);
  return { ok: true, xp: mission.xpReward, credits: mission.creditReward };
}

export type { NotificationKind };
