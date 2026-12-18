import { stableKey } from '@/lib/id';
import type { ID } from './types';

/**
 * Reward economy.
 *
 * All XP/credit grants are keyed by a *stable* key derived from the business
 * event (not from a timestamp or random id). The store refuses to write a
 * ledger row whose key already exists, which makes every reward idempotent even
 * under double clicks, re-renders or replayed actions.
 */

export interface RewardRule {
  xp: number;
  credits: number;
  reputation: number;
}

export const REWARD_RULES = {
  join: { xp: 10, credits: 2, reputation: 1 },
  testCompleted: { xp: 80, credits: 20, reputation: 10 },
  checklistCompleted: { xp: 20, credits: 3, reputation: 2 },
  bugAccepted: { xp: 50, credits: 8, reputation: 8 },
  reviewAccepted: { xp: 30, credits: 5, reputation: 6 },
  surveySubmitted: { xp: 15, credits: 2, reputation: 2 },
  missionClaimed: { xp: 0, credits: 0, reputation: 0 },
  reportDismissed: { xp: 0, credits: 0, reputation: -3 },
  revisionRequested: { xp: 0, credits: 0, reputation: -1 },
  rejected: { xp: 0, credits: 0, reputation: -4 },
} satisfies Record<string, RewardRule>;

export type RewardEvent = keyof typeof REWARD_RULES;

/** Stable ledger key builders — one per rewardable business event. */
export const rewardKeys = {
  join: (userId: ID, roundId: ID) => stableKey('join', userId, roundId),
  testCompleted: (userId: ID, roundId: ID) => stableKey('complete', userId, roundId),
  checklistCompleted: (userId: ID, roundId: ID) => stableKey('checklist', userId, roundId),
  bugAccepted: (bugId: ID) => stableKey('bug-accepted', bugId),
  reviewAccepted: (reviewId: ID) => stableKey('review-accepted', reviewId),
  surveySubmitted: (responseId: ID) => stableKey('survey', responseId),
  bonus: (userId: ID, submissionId: ID) => stableKey('bonus', userId, submissionId),
  mission: (userId: ID, missionCode: string, periodKey: string) =>
    stableKey('mission', userId, missionCode, periodKey),
  achievement: (userId: ID, code: string) => stableKey('achievement', userId, code),
  revision: (userId: ID, submissionId: ID) => stableKey('revision', userId, submissionId),
  rejected: (userId: ID, submissionId: ID) => stableKey('rejected', userId, submissionId),
  reputationOnly: (kind: string, userId: ID, submissionId: ID) =>
    stableKey('rep', kind, userId, submissionId),
};

/** Reputation deltas for decisions that don't grant XP. */
export function decisionReputation(
  status: 'accepted' | 'needs-revision' | 'rejected',
): number {
  if (status === 'accepted') return 0; // handled by accepted rewards
  if (status === 'needs-revision') return REWARD_RULES.revisionRequested.reputation;
  return REWARD_RULES.rejected.reputation;
}

/** Hard bounds so a developer cannot inflate a profile arbitrarily. */
export const MAX_BONUS_XP_PER_SUBMISSION = 200;
export const MAX_CREDITS_PER_USER = 100_000;
