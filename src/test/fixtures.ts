import { createSeedDatabase } from '@/data/seed';
import type { BetaRound, Database, ID } from '@/domain/types';

/**
 * Test fixtures built on the real seed dataset so rules are exercised against
 * realistic, internally consistent records (memberships, rewards, deadlines).
 */
export function seededDb(): Database {
  return createSeedDatabase();
}

export function round(db: Database, id: ID): BetaRound {
  const found = db.rounds.find((r) => r.id === id);
  if (!found) throw new Error(`missing round ${id}`);
  return found;
}

export function shiftDays(iso: string, days: number): string {
  return new Date(Date.parse(iso) + days * 86_400_000).toISOString();
}

export function xpFor(db: Database, userId: ID): number {
  return db.xpLedger.filter((e) => e.userId === userId).reduce((sum, e) => sum + e.amount, 0);
}

export function xpEntriesFor(db: Database, userId: ID) {
  return db.xpLedger.filter((e) => e.userId === userId);
}
