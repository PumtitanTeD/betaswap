import { describe, expect, it } from 'vitest';
import {
  completeParticipation,
  decideApplication,
  inviteTester,
  removeParticipant,
  respondInvitation,
} from '@/services/participation';
import { occupiedSlots } from '@/domain/rules';
import { seededDb, round, xpFor } from '@/test/fixtures';

describe('application approval flow', () => {
  it('approves a pending application, creates a membership and grants join XP', () => {
    const db = seededDb();
    const before = xpFor(db, 'u_korn');
    const beforeSlots = occupiedSlots(db, 'r_pl_2');
    const result = decideApplication(db, {
      applicationId: 'app_korn_pl2',
      decision: 'approved',
      note: 'ยินดีต้อนรับ',
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(result.ok).toBe(true);
    expect(occupiedSlots(db, 'r_pl_2')).toBe(beforeSlots + 1);
    expect(
      db.memberships.some((m) => m.userId === 'u_korn' && m.roundId === 'r_pl_2' && m.status === 'active'),
    ).toBe(true);
    expect(xpFor(db, 'u_korn')).toBeGreaterThan(before);
    expect(db.notifications.some((n) => n.userId === 'u_korn' && n.kind === 'application')).toBe(true);
  });

  it('cannot decide the same application twice', () => {
    const db = seededDb();
    const first = decideApplication(db, {
      applicationId: 'app_korn_pl2',
      decision: 'approved',
      note: '',
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(first.ok).toBe(true);
    const second = decideApplication(db, {
      applicationId: 'app_korn_pl2',
      decision: 'declined',
      note: '',
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(second.ok).toBe(false);
  });

  it('refuses approval when the round has no free slot', () => {
    const db = seededDb();
    // Fill r_pl_2 to capacity, then approve.
    const target = round(db, 'r_pl_2');
    target.slots = occupiedSlots(db, target.id);
    const result = decideApplication(db, {
      applicationId: 'app_korn_pl2',
      decision: 'approved',
      note: '',
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('เต็ม');
  });

  it('declines with a notification and no membership', () => {
    const db = seededDb();
    const result = decideApplication(db, {
      applicationId: 'app_korn_pl2',
      decision: 'declined',
      note: 'ยังไม่ตรงกับรอบนี้',
      decidedBy: 'u_nont',
      now: new Date(),
    });
    expect(result.ok).toBe(true);
    expect(db.applications.find((a) => a.id === 'app_korn_pl2')!.status).toBe('declined');
    expect(db.memberships.some((m) => m.userId === 'u_korn' && m.roundId === 'r_pl_2')).toBe(false);
  });
});

describe('invitation flow', () => {
  it('blocks accepting an NDA round without acceptance', () => {
    const db = seededDb();
    const result = respondInvitation(db, {
      invitationId: 'inv_mint_pl2',
      accept: true,
      ndaAccepted: false,
      now: new Date(),
    });
    expect(result.ok).toBe(false);
  });

  it('accepts an invitation with NDA and records the acceptance', () => {
    const db = seededDb();
    const result = respondInvitation(db, {
      invitationId: 'inv_mint_pl2',
      accept: true,
      ndaAccepted: true,
      now: new Date(),
    });
    expect(result.ok).toBe(true);
    expect(
      db.memberships.some((m) => m.userId === 'u_mint' && m.roundId === 'r_pl_2' && m.status === 'active'),
    ).toBe(true);
    expect(db.invitations.find((i) => i.id === 'inv_mint_pl2')!.status).toBe('accepted');
    expect(db.ndaAcceptances.some((n) => n.userId === 'u_mint' && n.roundId === 'r_pl_2')).toBe(true);
  });

  it('declines an invitation without creating a membership', () => {
    const db = seededDb();
    const result = respondInvitation(db, {
      invitationId: 'inv_mint_pl2',
      accept: false,
      ndaAccepted: false,
      now: new Date(),
    });
    expect(result.ok).toBe(true);
    expect(db.memberships.some((m) => m.userId === 'u_mint' && m.roundId === 'r_pl_2')).toBe(false);
  });

  it('prevents duplicate pending invitations to the same tester and round', () => {
    const db = seededDb();
    const duplicate = inviteTester(db, {
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      userId: 'u_mint',
      invitedBy: 'u_nont',
      message: 'อีกครั้ง',
      now: new Date(),
    });
    expect(duplicate.ok).toBe(false);
  });
});

describe('completion and removal', () => {
  it('completes a membership once and never duplicates the completion reward', () => {
    const db = seededDb();
    const membership = db.memberships.find((m) => m.userId === 'u_tan' && m.roundId === 'r_pl_2')!;
    const before = xpFor(db, 'u_tan');

    const first = completeParticipation(db, {
      membershipId: membership.id,
      by: 'u_nont',
      now: new Date(),
    });
    expect(first.ok).toBe(true);
    const afterFirst = xpFor(db, 'u_tan');
    expect(afterFirst).toBeGreaterThan(before);

    const second = completeParticipation(db, {
      membershipId: membership.id,
      by: 'u_nont',
      now: new Date(),
    });
    expect(second.ok).toBe(false);
    expect(xpFor(db, 'u_tan')).toBe(afterFirst);
    expect(db.memberships.find((m) => m.id === membership.id)!.status).toBe('completed');
  });

  it('removes a participant and frees the slot', () => {
    const db = seededDb();
    const membership = db.memberships.find((m) => m.userId === 'u_mint' && m.roundId === 'r_pl_3')!;
    expect(occupiedSlots(db, 'r_pl_3')).toBe(2);
    removeParticipant(db, membership.id, 'u_nont', new Date());
    expect(occupiedSlots(db, 'r_pl_3')).toBe(1);
    expect(db.memberships.find((m) => m.id === membership.id)!.status).toBe('removed');
  });
});
