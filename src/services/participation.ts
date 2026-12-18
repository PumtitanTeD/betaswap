import { newId } from '@/lib/id';
import {
  checkEligibility,
  membershipFor,
  occupiedSlots,
  roundAvailability,
  userStats,
  type UserStats,
} from '@/domain/rules';
import { rewardKeys } from '@/domain/rewards';
import type {
  Application,
  Database,
  ID,
  Invitation,
  Membership,
  NdaAcceptance,
} from '@/domain/types';
import { ensureProjectConversation } from './projects';
import { notify } from './notify';
import { grantReward, syncAchievements } from './progression';

/** Participation lifecycle: NDA → apply/join → approve/invite → complete. */

function fail(error: string): { ok: false; error: string } {
  return { ok: false, error };
}

export function acceptNda(
  db: Database,
  input: { userId: ID; projectId: ID; roundId: ID; now: Date; version?: string },
): NdaAcceptance {
  const existing = db.ndaAcceptances.find(
    (a) => a.userId === input.userId && a.roundId === input.roundId,
  );
  if (existing) return existing;
  const record: NdaAcceptance = {
    id: newId('nda'),
    userId: input.userId,
    projectId: input.projectId,
    roundId: input.roundId,
    ndaVersion: input.version ?? 'v1',
    acceptedAt: input.now.toISOString(),
  };
  db.ndaAcceptances.push(record);
  return record;
}

function addToProjectChat(db: Database, projectId: ID, roundId: ID, userId: ID, now: Date): void {
  const conversationId = ensureProjectConversation(db, projectId, roundId, now);
  const conversation = db.conversations.find((c) => c.id === conversationId);
  if (conversation && !conversation.participantIds.includes(userId)) {
    conversation.participantIds.push(userId);
    conversation.updatedAt = now.toISOString();
  }
}

export interface ParticipateInput {
  userId: ID;
  roundId: ID;
  message: string;
  ndaAccepted: boolean;
  now: Date;
}

/**
 * Handles the whole join/apply decision. Open betas join immediately, closed
 * betas create a pending application. All invariants are enforced here rather
 * than in the components.
 */
export function requestParticipation(
  db: Database,
  input: ParticipateInput,
): { ok: true; mode: 'joined' | 'applied'; membershipId?: ID; applicationId?: ID } | {
  ok: false;
  error: string;
} {
  const round = db.rounds.find((r) => r.id === input.roundId);
  if (!round) return fail('ไม่พบรอบทดสอบนี้');
  const project = db.projects.find((p) => p.id === round.projectId);
  if (!project) return fail('ไม่พบโปรเจกต์นี้');
  const user = db.users.find((u) => u.id === input.userId);
  if (!user) return fail('ไม่พบผู้ใช้');

  if (membershipFor(db, input.userId, round.id)) {
    return fail('คุณเข้าร่วมรอบนี้อยู่แล้ว');
  }
  const activeApplication = db.applications.find(
    (a) =>
      a.userId === input.userId &&
      a.roundId === round.id &&
      (a.status === 'pending' || a.status === 'approved'),
  );
  if (activeApplication) return fail('คุณมีใบสมัครที่รอผลหรือได้รับอนุมัติแล้วในรอบนี้');

  const availability = roundAvailability(db, project, round, input.now);
  if (availability.state !== 'accepting') {
    return fail(unavailableMessage(availability.state));
  }

  const stats: UserStats = userStats(db, input.userId);
  const eligibility = checkEligibility(user, project, round, stats);
  if (!eligibility.ok) return fail(eligibility.reasons.join(' • '));

  if (round.ndaRequired) {
    if (!input.ndaAccepted) return fail('ต้องยอมรับข้อตกลง NDA ก่อนเข้าร่วม');
    acceptNda(db, {
      userId: input.userId,
      projectId: project.id,
      roundId: round.id,
      now: input.now,
    });
  }

  if (round.access === 'open') {
    const membership: Membership = {
      id: newId('m'),
      projectId: project.id,
      roundId: round.id,
      userId: input.userId,
      status: 'active',
      source: 'open-join',
      joinedAt: input.now.toISOString(),
      updatedAt: input.now.toISOString(),
      completedAt: null,
      ndaAcceptanceId:
        db.ndaAcceptances.find((a) => a.userId === input.userId && a.roundId === round.id)?.id ??
        null,
    };
    db.memberships.push(membership);
    grantReward(db, 'join', {
      userId: input.userId,
      key: rewardKeys.join(input.userId, round.id),
      now: input.now,
      reason: `เข้าร่วม ${project.title} · ${round.name}`,
      sourceId: round.id,
    });
    addToProjectChat(db, project.id, round.id, input.userId, input.now);
    syncAchievements(db, input.userId, input.now);
    notify(
      db,
      {
        userId: project.ownerId,
        kind: 'application',
        title: `มีผู้ทดสอบเข้าร่วม ${project.title}`,
        body: `${user.displayName} เข้าร่วม ${round.name} (Open Beta)`,
        link: `/developer/projects/${project.id}`,
      },
      input.now,
    );
    return { ok: true, mode: 'joined', membershipId: membership.id };
  }

  const application: Application = {
    id: newId('app'),
    projectId: project.id,
    roundId: round.id,
    userId: input.userId,
    message: input.message.trim(),
    status: 'pending',
    createdAt: input.now.toISOString(),
    updatedAt: input.now.toISOString(),
    decidedAt: null,
    decidedBy: null,
    decisionNote: '',
  };
  db.applications.push(application);
  notify(
    db,
    {
      userId: project.ownerId,
      kind: 'application',
      title: `มีใบสมัครใหม่ใน ${project.title}`,
      body: `${user.displayName} สมัคร ${round.name}`,
      link: `/developer/projects/${project.id}?tab=applicants`,
    },
    input.now,
  );
  return { ok: true, mode: 'applied', applicationId: application.id };
}

function unavailableMessage(
  state:
    | 'accepting'
    | 'closed'
    | 'upcoming'
    | 'expired'
    | 'full'
    | 'paused'
    | 'archived'
    | 'draft',
): string {
  switch (state) {
    case 'full':
      return 'รอบนี้เต็มแล้ว';
    case 'expired':
      return 'รอบนี้หมดเขตรับสมัครแล้ว';
    case 'upcoming':
      return 'รอบนี้ยังไม่เปิดรับ';
    case 'paused':
      return 'โปรเจกต์นี้พักรับสมัครชั่วคราว';
    case 'closed':
      return 'รอบนี้ปิดรับแล้ว';
    case 'archived':
      return 'โปรเจกต์นี้ถูกเก็บถาวรแล้ว';
    case 'draft':
      return 'โปรเจกต์นี้ยังไม่เผยแพร่';
    default:
      return 'ไม่สามารถเข้าร่วมได้ในขณะนี้';
  }
}

export function withdrawApplication(
  db: Database,
  applicationId: ID,
  now: Date,
): { ok: boolean; error?: string } {
  const application = db.applications.find((a) => a.id === applicationId);
  if (!application) return { ok: false, error: 'ไม่พบใบสมัคร' };
  if (application.status !== 'pending') {
    return { ok: false, error: 'ถอนได้เฉพาะใบสมัครที่รอผลเท่านั้น' };
  }
  application.status = 'withdrawn';
  application.updatedAt = now.toISOString();
  const project = db.projects.find((p) => p.id === application.projectId);
  notify(
    db,
    {
      userId: project?.ownerId ?? application.userId,
      kind: 'application',
      title: 'มีผู้ถอนใบสมัคร',
      body: `ใบสมัครใน ${project?.title ?? 'โปรเจกต์'} ถูกถอนแล้ว`,
      link: `/developer/projects/${application.projectId}?tab=applicants`,
    },
    now,
  );
  return { ok: true };
}

export function decideApplication(
  db: Database,
  input: {
    applicationId: ID;
    decision: 'approved' | 'declined';
    note: string;
    decidedBy: ID;
    now: Date;
  },
): { ok: true; membershipId?: ID } | { ok: false; error: string } {
  const application = db.applications.find((a) => a.id === input.applicationId);
  if (!application) return fail('ไม่พบใบสมัคร');
  if (application.status !== 'pending') return fail('ใบสมัครนี้ถูกตัดสินไปแล้ว');

  const round = db.rounds.find((r) => r.id === application.roundId);
  const project = db.projects.find((p) => p.id === application.projectId);
  if (!round || !project) return fail('ข้อมูลรอบทดสอบไม่สมบูรณ์');

  if (input.decision === 'approved') {
    if (occupiedSlots(db, round.id) >= round.slots) {
      return fail('ที่นั่งเต็มแล้ว ไม่สามารถอนุมัติเพิ่มได้');
    }
    if (membershipFor(db, application.userId, round.id)) {
      return fail('ผู้ทดสอบคนนี้เข้าร่วมรอบนี้อยู่แล้ว');
    }
    const membership: Membership = {
      id: newId('m'),
      projectId: project.id,
      roundId: round.id,
      userId: application.userId,
      status: 'active',
      source: 'application',
      joinedAt: input.now.toISOString(),
      updatedAt: input.now.toISOString(),
      completedAt: null,
      ndaAcceptanceId:
        db.ndaAcceptances.find(
          (a) => a.userId === application.userId && a.roundId === round.id,
        )?.id ?? null,
    };
    db.memberships.push(membership);
    grantReward(db, 'join', {
      userId: application.userId,
      key: rewardKeys.join(application.userId, round.id),
      now: input.now,
      reason: `เข้าร่วม ${project.title} · ${round.name}`,
      sourceId: round.id,
    });
    addToProjectChat(db, project.id, round.id, application.userId, input.now);
    syncAchievements(db, application.userId, input.now);
    application.status = 'approved';
    application.decidedAt = input.now.toISOString();
    application.decidedBy = input.decidedBy;
    application.decisionNote = input.note;
    application.updatedAt = input.now.toISOString();
    notify(
      db,
      {
        userId: application.userId,
        kind: 'application',
        title: 'ใบสมัครได้รับอนุมัติ 🎉',
        body: `คุณเข้าร่วม ${project.title} · ${round.name} ได้แล้ว`,
        link: `/projects/${project.id}`,
      },
      input.now,
    );
    return { ok: true, membershipId: membership.id };
  }

  application.status = 'declined';
  application.decidedAt = input.now.toISOString();
  application.decidedBy = input.decidedBy;
  application.decisionNote = input.note;
  application.updatedAt = input.now.toISOString();
  notify(
    db,
    {
      userId: application.userId,
      kind: 'application',
      title: 'ใบสมัครไม่ได้รับอนุมัติ',
      body: input.note || `ใบสมัครใน ${project.title} ไม่ได้รับอนุมัติในรอบนี้`,
      link: `/projects/${project.id}`,
    },
    input.now,
  );
  return { ok: true };
}

export function inviteTester(
  db: Database,
  input: {
    projectId: ID;
    roundId: ID;
    userId: ID;
    invitedBy: ID;
    message: string;
    now: Date;
  },
): { ok: true; invitationId: ID } | { ok: false; error: string } {
  const round = db.rounds.find((r) => r.id === input.roundId);
  const project = db.projects.find((p) => p.id === input.projectId);
  if (!round || !project) return fail('ไม่พบรอบทดสอบ');
  if (project.status !== 'published' && project.status !== 'paused') {
    return fail('ต้องเผยแพร่โปรเจกต์ก่อนส่งคำเชิญ');
  }
  if (input.userId === input.invitedBy) return fail('ไม่สามารถเชิญตัวเองได้');
  if (!db.users.some((u) => u.id === input.userId)) return fail('ไม่พบผู้ทดสอบ');
  if (membershipFor(db, input.userId, round.id)) {
    return fail('ผู้ทดสอบคนนี้อยู่ในรอบนี้แล้ว');
  }
  const duplicate = db.invitations.find(
    (i) => i.userId === input.userId && i.roundId === round.id && i.status === 'pending',
  );
  if (duplicate) return fail('มีคำเชิญที่รอตอบอยู่แล้ว');

  const invitation: Invitation = {
    id: newId('inv'),
    projectId: project.id,
    roundId: round.id,
    userId: input.userId,
    invitedBy: input.invitedBy,
    message: input.message.trim(),
    status: 'pending',
    createdAt: input.now.toISOString(),
    updatedAt: input.now.toISOString(),
    respondedAt: null,
  };
  db.invitations.push(invitation);
  const inviter = db.users.find((u) => u.id === input.invitedBy);
  notify(
    db,
    {
      userId: input.userId,
      kind: 'invitation',
      title: `ได้รับคำเชิญเข้าร่วม ${project.title}`,
      body: `${inviter?.displayName ?? 'นักพัฒนา'} เชิญคุณเข้าร่วม ${round.name}`,
      link: `/projects/${project.id}`,
    },
    input.now,
  );
  return { ok: true, invitationId: invitation.id };
}

export function respondInvitation(
  db: Database,
  input: { invitationId: ID; accept: boolean; ndaAccepted: boolean; now: Date },
): { ok: true; membershipId?: ID } | { ok: false; error: string } {
  const invitation = db.invitations.find((i) => i.id === input.invitationId);
  if (!invitation) return fail('ไม่พบคำเชิญ');
  if (invitation.status !== 'pending') return fail('คำเชิญนี้ถูกตอบไปแล้ว');
  const round = db.rounds.find((r) => r.id === invitation.roundId);
  const project = db.projects.find((p) => p.id === invitation.projectId);
  if (!round || !project) return fail('ข้อมูลรอบทดสอบไม่สมบูรณ์');

  if (!input.accept) {
    invitation.status = 'declined';
    invitation.respondedAt = input.now.toISOString();
    invitation.updatedAt = input.now.toISOString();
    notify(
      db,
      {
        userId: invitation.invitedBy,
        kind: 'invitation',
        title: 'คำเชิญถูกปฏิเสธ',
        body: `${db.users.find((u) => u.id === invitation.userId)?.displayName ?? 'ผู้ทดสอบ'} ปฏิเสธคำเชิญใน ${project.title}`,
        link: `/developer/projects/${project.id}?tab=applicants`,
      },
      input.now,
    );
    return { ok: true };
  }

  if (!['published', 'paused'].includes(project.status)) {
    return fail('โปรเจกต์นี้ไม่เปิดรับผู้ทดสอบแล้ว');
  }
  if (occupiedSlots(db, round.id) >= round.slots) return fail('ที่นั่งเต็มแล้ว');
  if (membershipFor(db, invitation.userId, round.id)) return fail('คุณอยู่ในรอบนี้แล้ว');

  if (round.ndaRequired) {
    if (!input.ndaAccepted) return fail('ต้องยอมรับข้อตกลง NDA ก่อนเข้าร่วม');
    acceptNda(db, {
      userId: invitation.userId,
      projectId: project.id,
      roundId: round.id,
      now: input.now,
    });
  }

  const membership: Membership = {
    id: newId('m'),
    projectId: project.id,
    roundId: round.id,
    userId: invitation.userId,
    status: 'active',
    source: 'invitation',
    joinedAt: input.now.toISOString(),
    updatedAt: input.now.toISOString(),
    completedAt: null,
    ndaAcceptanceId:
      db.ndaAcceptances.find(
        (a) => a.userId === invitation.userId && a.roundId === round.id,
      )?.id ?? null,
  };
  db.memberships.push(membership);
  invitation.status = 'accepted';
  invitation.respondedAt = input.now.toISOString();
  invitation.updatedAt = input.now.toISOString();

  grantReward(db, 'join', {
    userId: invitation.userId,
    key: rewardKeys.join(invitation.userId, round.id),
    now: input.now,
    reason: `เข้าร่วม ${project.title} · ${round.name}`,
    sourceId: round.id,
  });
  addToProjectChat(db, project.id, round.id, invitation.userId, input.now);
  syncAchievements(db, invitation.userId, input.now);
  notify(
    db,
    {
      userId: invitation.invitedBy,
      kind: 'invitation',
      title: 'คำเชิญได้รับการตอบรับ',
      body: `${db.users.find((u) => u.id === invitation.userId)?.displayName ?? 'ผู้ทดสอบ'} เข้าร่วม ${project.title} แล้ว`,
      link: `/developer/projects/${project.id}?tab=participants`,
    },
    input.now,
  );
  return { ok: true, membershipId: membership.id };
}

export function revokeInvitation(
  db: Database,
  invitationId: ID,
  now: Date,
): { ok: boolean; error?: string } {
  const invitation = db.invitations.find((i) => i.id === invitationId);
  if (!invitation) return { ok: false, error: 'ไม่พบคำเชิญ' };
  if (invitation.status !== 'pending') return { ok: false, error: 'คำเชิญนี้ถูกตอบไปแล้ว' };
  invitation.status = 'revoked';
  invitation.updatedAt = now.toISOString();
  return { ok: true };
}

export function removeParticipant(
  db: Database,
  membershipId: ID,
  by: ID,
  now: Date,
): { ok: boolean; error?: string } {
  const membership = db.memberships.find((m) => m.id === membershipId);
  if (!membership) return { ok: false, error: 'ไม่พบผู้เข้าร่วม' };
  membership.status = 'removed';
  membership.updatedAt = now.toISOString();
  const project = db.projects.find((p) => p.id === membership.projectId);
  db.conversations
    .filter((c) => c.roundId === membership.roundId && c.kind === 'project')
    .forEach((c) => {
      c.participantIds = c.participantIds.filter((p) => p !== membership.userId);
    });
  notify(
    db,
    {
      userId: membership.userId,
      kind: 'application',
      title: 'ถูกนำออกจากรอบทดสอบ',
      body: `คุณถูกนำออกจาก ${project?.title ?? 'โปรเจกต์'} โดยนักพัฒนา`,
      link: '/tester/tests',
    },
    now,
  );
  void by;
  return { ok: true };
}

/**
 * Marks a participation as completed and grants the round completion reward
 * exactly once. Called by testers ("จบรอบ") and developers (participant管理).
 */
export function completeParticipation(
  db: Database,
  input: { membershipId: ID; by: ID; now: Date },
): { ok: true; awarded: boolean } | { ok: false; error: string } {
  const membership = db.memberships.find((m) => m.id === input.membershipId);
  if (!membership) return fail('ไม่พบผู้เข้าร่วม');
  if (membership.status === 'completed') return fail('รอบนี้จบแล้ว');
  if (membership.status === 'removed') return fail('ผู้เข้าร่วมถูกนำออกแล้ว');

  const round = db.rounds.find((r) => r.id === membership.roundId);
  const project = db.projects.find((p) => p.id === membership.projectId);
  membership.status = 'completed';
  membership.completedAt = input.now.toISOString();
  membership.updatedAt = input.now.toISOString();

  const awarded = grantReward(
    db,
    'testCompleted',
    {
      userId: membership.userId,
      key: rewardKeys.testCompleted(membership.userId, membership.roundId),
      now: input.now,
      reason: `จบรอบทดสอบ ${project?.title ?? ''} · ${round?.name ?? ''}`,
      sourceId: membership.roundId,
    },
    {
      xp: round?.rewardXp ?? undefined,
      credits: round?.rewardCredits ?? undefined,
    },
  );
  const unlocked = syncAchievements(db, membership.userId, input.now);
  notify(
    db,
    {
      userId: membership.userId,
      kind: 'reward',
      title: 'จบรอบทดสอบแล้ว 🎉',
      body: `ได้รับ ${round?.rewardXp ?? 0} XP และ ${round?.rewardCredits ?? 0} credits จาก ${project?.title ?? ''}${
        unlocked.length > 0 ? ` • ปลดล็อก ${unlocked.length} achievement` : ''
      }`,
      link: '/tester/progress',
    },
    input.now,
  );
  if (membership.userId !== input.by) {
    notify(
      db,
      {
        userId: input.by,
        kind: 'system',
        title: 'บันทึกการจบรอบเรียบร้อย',
        body: `${db.users.find((u) => u.id === membership.userId)?.displayName ?? 'ผู้ทดสอบ'} จบ ${round?.name ?? ''} แล้ว`,
        link: `/developer/projects/${membership.projectId}?tab=participants`,
      },
      input.now,
    );
  }
  return { ok: true, awarded };
}
