import { localDayKey, localWeekKey, parseDate } from '@/lib/date';
import { MISSIONS } from './catalog';
import type { Database, ID, MissionClaim, MissionDef, MissionMetric } from './types';

export type { MissionDef };

/**
 * Mission evaluation.
 *
 * Missions are *derived* from activity records inside the current local
 * period. Nothing is incremented by hand, so reopening the app always yields
 * the truth (and no background automation is implied).
 */

export interface MissionPeriod {
  key: string;
  start: Date;
  end: Date;
}

export function periodFor(cadence: 'daily' | 'weekly', now = new Date()): MissionPeriod {
  if (cadence === 'daily') {
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const end = new Date(start.getTime() + 86_400_000 - 1);
    return { key: localDayKey(now), start, end };
  }
  const day = now.getDay();
  const diffToMonday = (day + 6) % 7;
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - diffToMonday,
    0,
    0,
    0,
    0,
  );
  const end = new Date(start.getTime() + 7 * 86_400_000 - 1);
  return { key: localWeekKey(now), start, end };
}

function within(iso: string | null | undefined, period: MissionPeriod): boolean {
  const d = parseDate(iso);
  if (!d) return false;
  return d >= period.start && d <= period.end;
}

export function missionProgressValue(
  db: Database,
  userId: ID,
  metric: MissionMetric,
  period: MissionPeriod,
): number {
  switch (metric) {
    case 'bug-accepted':
      return db.xpLedger.filter(
        (e) => e.userId === userId && e.source === 'bug-accepted' && within(e.createdAt, period),
      ).length;
    case 'review-submitted':
      return db.reviews.filter((r) => r.authorId === userId && within(r.submittedAt, period))
        .length;
    case 'checklist-completed':
      return db.testProgress.filter(
        (p) => p.userId === userId && p.done && within(p.updatedAt, period),
      ).length;
    case 'message-sent':
      return db.messages.filter(
        (m) => m.authorId === userId && !m.deletedAt && within(m.createdAt, period),
      ).length;
    case 'application-sent':
      return db.applications.filter((a) => a.userId === userId && within(a.createdAt, period))
        .length;
    case 'test-joined':
      return db.memberships.filter((m) => m.userId === userId && within(m.joinedAt, period))
        .length;
    default:
      return 0;
  }
}

export interface MissionState {
  mission: MissionDef;
  period: MissionPeriod;
  progress: number;
  target: number;
  complete: boolean;
  claimed: boolean;
  claim: MissionClaim | null;
}

export function missionStates(db: Database, userId: ID, now = new Date()): MissionState[] {
  return MISSIONS.map((mission) => {
    const period = periodFor(mission.cadence, now);
    const progress = Math.min(
      mission.target,
      missionProgressValue(db, userId, mission.metric, period),
    );
    const claim =
      db.missionClaims.find(
        (c) => c.userId === userId && c.missionCode === mission.code && c.periodKey === period.key,
      ) ?? null;
    return {
      mission,
      period,
      progress,
      target: mission.target,
      complete: progress >= mission.target,
      claimed: claim !== null,
      claim,
    };
  });
}

export function claimableMissions(db: Database, userId: ID, now = new Date()): MissionState[] {
  return missionStates(db, userId, now).filter((s) => s.complete && !s.claimed);
}
