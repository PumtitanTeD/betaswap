import { describe, expect, it } from 'vitest';
import {
  checkEligibility,
  joinState,
  occupiedSlots,
  roundAvailability,
  slotsRemaining,
  userStats,
} from '@/domain/rules';
import { levelFromXp, levelInfo, xpThresholdForLevel } from '@/domain/leveling';
import { requestParticipation } from '@/services/participation';
import { seededDb, round, shiftDays } from '@/test/fixtures';

describe('leveling', () => {
  it('uses the documented quadratic threshold', () => {
    expect(xpThresholdForLevel(1)).toBe(0);
    expect(xpThresholdForLevel(2)).toBe(100);
    expect(xpThresholdForLevel(3)).toBe(300);
    expect(xpThresholdForLevel(4)).toBe(600);
  });

  it('derives the level from total XP deterministically', () => {
    expect(levelFromXp(0)).toBe(1);
    expect(levelFromXp(99)).toBe(1);
    expect(levelFromXp(100)).toBe(2);
    expect(levelFromXp(299)).toBe(2);
    expect(levelFromXp(300)).toBe(3);
  });

  it('reports progress inside the current level', () => {
    const info = levelInfo(150);
    expect(info.level).toBe(2);
    expect(info.xpIntoLevel).toBe(50);
    expect(info.xpForNextLevel).toBe(200);
    expect(info.xpToNextLevel).toBe(150);
    expect(info.progressPercent).toBe(25);
  });
});

describe('round availability', () => {
  it('accepts an open beta inside its window', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_orbitdash')!;
    expect(roundAvailability(db, project, round(db, 'r_od_1')).state).toBe('accepting');
  });

  it('expires a round whose deadline passed', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_orbitdash')!;
    const target = round(db, 'r_od_1');
    target.endsAt = shiftDays(new Date().toISOString(), -1);
    expect(roundAvailability(db, project, target).state).toBe('expired');
  });

  it('reports full when capacity is exactly consumed', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_pocketledger')!;
    const target = round(db, 'r_pl_3'); // seeded 2 slots / 2 members
    expect(occupiedSlots(db, target.id)).toBe(2);
    expect(slotsRemaining(db, target)).toBe(0);
    expect(roundAvailability(db, project, target).state).toBe('full');
  });

  it('stops accepting when the project is paused or archived', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_orbitdash')!;
    const target = round(db, 'r_od_1');
    project.status = 'paused';
    expect(roundAvailability(db, project, target).state).toBe('paused');
    project.status = 'archived';
    expect(roundAvailability(db, project, target).state).toBe('archived');
  });

  it('treats a scheduled round as upcoming rather than open', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_siamfit')!;
    expect(roundAvailability(db, project, round(db, 'r_sf_2')).state).toBe('upcoming');
  });
});

describe('eligibility', () => {
  it('rejects a tester below the level requirement', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_promptsmith')!;
    const target = round(db, 'r_ps_1');
    const you = db.users.find((u) => u.id === 'u_you')!;
    const check = checkEligibility(you, project, target, userStats(db, you.id));
    expect(check.ok).toBe(false);
    expect(check.reasons.join(' ')).toContain('เลเวล');
  });

  it('accepts a tester who meets level and reputation requirements', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_promptsmith')!;
    const target = round(db, 'r_ps_1');
    const mint = db.users.find((u) => u.id === 'u_mint')!;
    const check = checkEligibility(mint, project, target, userStats(db, mint.id));
    expect(check.ok).toBe(true);
  });

  it('requires at least one device on the profile', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_orbitdash')!;
    const target = round(db, 'r_od_1');
    const mint = db.users.find((u) => u.id === 'u_mint')!;
    mint.devices = [];
    const check = checkEligibility(mint, project, target, userStats(db, mint.id));
    expect(check.ok).toBe(false);
  });
});

describe('join state', () => {
  it('shows membership for an already-joined round', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_orbitdash')!;
    const you = db.users.find((u) => u.id === 'u_you')!;
    const state = joinState(db, you, project, round(db, 'r_od_1'), userStats(db, you.id));
    expect(state.kind).toBe('member');
  });

  it('shows a pending application instead of letting the tester apply twice', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_pocketledger')!;
    const korn = db.users.find((u) => u.id === 'u_korn')!;
    const state = joinState(db, korn, project, round(db, 'r_pl_2'), userStats(db, korn.id));
    expect(state.kind).toBe('applied');
  });

  it('asks for approval on a closed beta and NDA when required', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_pocketledger')!;
    const fern = db.users.find((u) => u.id === 'u_fern')!;
    const state = joinState(db, fern, project, round(db, 'r_pl_2'), userStats(db, fern.id));
    expect(state.kind).toBe('nda-required');
  });

  it('blocks joining a full round', () => {
    const db = seededDb();
    const project = db.projects.find((p) => p.id === 'p_pocketledger')!;
    const fern = db.users.find((u) => u.id === 'u_fern')!;
    const state = joinState(db, fern, project, round(db, 'r_pl_3'), userStats(db, fern.id));
    expect(state.kind).toBe('unavailable');
    if (state.kind === 'unavailable') expect(state.reason.state).toBe('full');
  });
});

describe('participation writes', () => {
  it('joins an open beta immediately, consumes a slot and grants join XP', () => {
    const db = seededDb();
    const before = occupiedSlots(db, 'r_od_1');
    const result = requestParticipation(db, {
      userId: 'u_mint',
      roundId: 'r_od_1',
      message: '',
      ndaAccepted: false,
      now: new Date(),
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.mode).toBe('joined');
    expect(occupiedSlots(db, 'r_od_1')).toBe(before + 1);
    expect(db.xpLedger.some((e) => e.userId === 'u_mint' && e.key.includes('join'))).toBe(true);
  });

  it('rejects duplicate participation for the same round', () => {
    const db = seededDb();
    const first = requestParticipation(db, {
      userId: 'u_tan',
      roundId: 'r_od_1',
      message: '',
      ndaAccepted: false,
      now: new Date(),
    });
    expect(first.ok).toBe(false);
  });

  it('rejects joining when the round is full', () => {
    const db = seededDb();
    const result = requestParticipation(db, {
      userId: 'u_fern',
      roundId: 'r_pl_3',
      message: '',
      ndaAccepted: true,
      now: new Date(),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('เต็ม');
  });

  it('rejects joining after the deadline', () => {
    const db = seededDb();
    const target = round(db, 'r_od_1');
    target.endsAt = shiftDays(new Date().toISOString(), -2);
    const result = requestParticipation(db, {
      userId: 'u_mint',
      roundId: target.id,
      message: '',
      ndaAccepted: false,
      now: new Date(),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('หมดเขต');
  });

  it('requires NDA acceptance for closed rounds that demand it', () => {
    const db = seededDb();
    const withoutNda = requestParticipation(db, {
      userId: 'u_fern',
      roundId: 'r_pl_2',
      message: 'สนใจครับ',
      ndaAccepted: false,
      now: new Date(),
    });
    expect(withoutNda.ok).toBe(false);

    const withNda = requestParticipation(db, {
      userId: 'u_fern',
      roundId: 'r_pl_2',
      message: 'สนใจครับ',
      ndaAccepted: true,
      now: new Date(),
    });
    expect(withNda.ok).toBe(true);
    if (withNda.ok) expect(withNda.mode).toBe('applied');
    expect(db.ndaAcceptances.some((n) => n.userId === 'u_fern' && n.roundId === 'r_pl_2')).toBe(true);
  });

  it('refuses applications to archived projects', () => {
    const db = seededDb();
    db.projects.find((p) => p.id === 'p_orbitdash')!.status = 'archived';
    const result = requestParticipation(db, {
      userId: 'u_mint',
      roundId: 'r_od_1',
      message: '',
      ndaAccepted: false,
      now: new Date(),
    });
    expect(result.ok).toBe(false);
  });
});
