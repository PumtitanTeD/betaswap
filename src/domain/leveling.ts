/**
 * Deterministic progression rules.
 *
 * Levels use a quadratic curve: the cumulative XP required to reach level `n`
 * is `50 * (n - 1) * n`. Every screen derives level from the XP ledger via
 * these helpers, so no stored counter can drift.
 */

export const XP_PER_LEVEL_BASE = 50;

export interface LevelInfo {
  level: number;
  xpIntoLevel: number;
  xpForNextLevel: number;
  xpToNextLevel: number;
  progressPercent: number;
  totalXp: number;
}

/** Total XP required to *have completed* level `level`. */
export function xpThresholdForLevel(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return XP_PER_LEVEL_BASE * (n - 1) * n;
}

export function levelFromXp(totalXp: number): number {
  const xp = Math.max(0, totalXp);
  let level = 1;
  while (xpThresholdForLevel(level + 1) <= xp) {
    level += 1;
    if (level > 999) break;
  }
  return level;
}

export function levelInfo(totalXp: number): LevelInfo {
  const xp = Math.max(0, Math.round(totalXp));
  const level = levelFromXp(xp);
  const floor = xpThresholdForLevel(level);
  const ceiling = xpThresholdForLevel(level + 1);
  const xpIntoLevel = xp - floor;
  const xpForNextLevel = ceiling - floor;
  return {
    level,
    xpIntoLevel,
    xpForNextLevel,
    xpToNextLevel: Math.max(0, ceiling - xp),
    progressPercent: xpForNextLevel > 0 ? Math.round((xpIntoLevel / xpForNextLevel) * 100) : 0,
    totalXp: xp,
  };
}

export const LEVEL_TITLES: { min: number; title: string }[] = [
  { min: 1, title: 'Newcomer' },
  { min: 3, title: 'Explorer' },
  { min: 5, title: 'Beta Scout' },
  { min: 8, title: 'Bug Hunter' },
  { min: 12, title: 'QA Specialist' },
  { min: 16, title: 'Beta Veteran' },
  { min: 22, title: 'Quality Lead' },
  { min: 30, title: 'BetaSwap Legend' },
];

export function levelTitle(level: number): string {
  let title = LEVEL_TITLES[0].title;
  for (const entry of LEVEL_TITLES) {
    if (level >= entry.min) title = entry.title;
  }
  return title;
}

/** Reputation bands used for trust badges and eligibility checks. */
export type Tone = 'neutral' | 'ok' | 'warn' | 'danger' | 'brand';

export function reputationBand(reputation: number): {
  label: string;
  tone: Tone;
  min: number;
  max: number | null;
} {
  if (reputation < 0) return { label: 'ต้องปรับปรุง', tone: 'danger', min: -Infinity, max: 0 };
  if (reputation < 20) return { label: 'มือใหม่', tone: 'neutral', min: 0, max: 20 };
  if (reputation < 60) return { label: 'น่าเชื่อถือ', tone: 'ok', min: 20, max: 60 };
  if (reputation < 120) return { label: 'มีคุณภาพสูง', tone: 'ok', min: 60, max: 120 };
  return { label: 'ผู้เชี่ยวชาญ', tone: 'brand', min: 120, max: null };
}

/** Bounds for bonuses granted by developers. */
export const BONUS_XP_MIN = 0;
export const BONUS_XP_MAX = 200;
