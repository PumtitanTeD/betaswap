import { newId } from '@/lib/id';
import type {
  BetaAccess,
  BetaRound,
  BuildVersion,
  Category,
  Database,
  EligibilityRule,
  ID,
  Platform,
  Project,
  ProjectLinks,
  ProjectMedia,
  ProjectStatus,
  RoundStatus,
  Survey,
  SurveyQuestion,
  TestCase,
} from '@/domain/types';
import { isSafeMediaUrl, isHttpsUrl } from '@/lib/url';

/** Project / round / build / test-plan writes. Pure mutations on a DB copy. */

export interface ProjectInput {
  id?: ID;
  ownerId: ID;
  title: string;
  tagline: string;
  description: string;
  category: Category;
  tags: string[];
  platforms: Platform[];
  media: ProjectMedia[];
  links: ProjectLinks;
  eligibility: EligibilityRule;
  ndaRequired: boolean;
  ndaText: string;
  terms: string;
  access: BetaAccess;
}

export interface ValidationIssue {
  field: string;
  message: string;
}

export function validateProjectInput(input: ProjectInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (input.title.trim().length < 3) {
    issues.push({ field: 'title', message: 'ชื่อโปรเจกต์ต้องมีอย่างน้อย 3 ตัวอักษร' });
  }
  if (input.title.trim().length > 80) {
    issues.push({ field: 'title', message: 'ชื่อโปรเจกต์ยาวเกิน 80 ตัวอักษร' });
  }
  if (input.tagline.trim().length < 10) {
    issues.push({ field: 'tagline', message: 'คำโปรยควรมีอย่างน้อย 10 ตัวอักษร' });
  }
  if (input.description.trim().length < 60) {
    issues.push({ field: 'description', message: 'รายละเอียดควรมีอย่างน้อย 60 ตัวอักษร' });
  }
  if (input.platforms.length === 0) {
    issues.push({ field: 'platforms', message: 'เลือกแพลตฟอร์มอย่างน้อย 1 รายการ' });
  }
  if (input.ndaRequired && input.ndaText.trim().length < 20) {
    issues.push({ field: 'ndaText', message: 'ข้อความ NDA ต้องมีอย่างน้อย 20 ตัวอักษร' });
  }
  if (input.links.website && !isHttpsUrl(input.links.website)) {
    issues.push({ field: 'links.website', message: 'เว็บไซต์ต้องเป็นลิงก์ https://' });
  }
  if (input.links.download && !isHttpsUrl(input.links.download)) {
    issues.push({ field: 'links.download', message: 'ลิงก์ดาวน์โหลดต้องเป็น https://' });
  }
  if (input.links.earlyAccess && !isHttpsUrl(input.links.earlyAccess)) {
    issues.push({ field: 'links.earlyAccess', message: 'ลิงก์ Early Access ต้องเป็น https://' });
  }
  input.media.forEach((m, index) => {
    if (!isSafeMediaUrl(m.url)) {
      issues.push({
        field: `media.${index}`,
        message: 'สื่อต้องเป็นลิงก์ https:// หรือรูปที่อัปโหลดในเครื่อง',
      });
    }
  });
  return issues;
}

export function upsertProject(
  db: Database,
  input: ProjectInput,
  now: Date,
): { project: Project; created: boolean } {
  const existing = input.id ? db.projects.find((p) => p.id === input.id) : undefined;
  if (existing) {
    Object.assign(existing, {
      title: input.title.trim(),
      tagline: input.tagline.trim(),
      description: input.description.trim(),
      category: input.category,
      tags: dedupe(input.tags),
      platforms: dedupe(input.platforms),
      media: input.media,
      links: input.links,
      eligibility: input.eligibility,
      ndaRequired: input.ndaRequired,
      ndaText: input.ndaText,
      terms: input.terms,
      access: input.access,
      updatedAt: now.toISOString(),
    });
    return { project: existing, created: false };
  }
  const project: Project = {
    id: input.id ?? newId('p'),
    ownerId: input.ownerId,
    title: input.title.trim(),
    tagline: input.tagline.trim(),
    description: input.description.trim(),
    category: input.category,
    tags: dedupe(input.tags),
    platforms: dedupe(input.platforms),
    media: input.media,
    links: input.links,
    eligibility: input.eligibility,
    ndaRequired: input.ndaRequired,
    ndaText: input.ndaText,
    terms: input.terms,
    status: 'draft',
    access: input.access,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    publishedAt: null,
    archivedAt: null,
  };
  db.projects.push(project);
  db.team.push({
    id: newId('team'),
    projectId: project.id,
    userId: input.ownerId,
    role: 'owner',
    addedAt: now.toISOString(),
  });
  return { project, created: true };
}

function dedupe<T>(values: T[]): T[] {
  return Array.from(new Set(values));
}

export interface RoundInput {
  id?: ID;
  projectId: ID;
  name: string;
  access: BetaAccess;
  slots: number;
  startsAt: string;
  endsAt: string;
  instructions: string;
  rewardXp: number;
  rewardCredits: number;
  ndaRequired: boolean;
  eligibility: EligibilityRule;
  status?: RoundStatus;
}

export function validateRoundInput(input: RoundInput): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (input.name.trim().length < 3) {
    issues.push({ field: 'name', message: 'ชื่อรอบต้องมีอย่างน้อย 3 ตัวอักษร' });
  }
  if (!Number.isFinite(input.slots) || input.slots < 1 || input.slots > 500) {
    issues.push({ field: 'slots', message: 'จำนวนที่นั่งต้องอยู่ระหว่าง 1–500' });
  }
  const start = Date.parse(input.startsAt);
  const end = Date.parse(input.endsAt);
  if (Number.isNaN(start) || Number.isNaN(end)) {
    issues.push({ field: 'window', message: 'กรุณาระบุวันเริ่มและวันสิ้นสุด' });
  } else if (end <= start) {
    issues.push({ field: 'window', message: 'วันสิ้นสุดต้องอยู่หลังวันเริ่ม' });
  }
  if (input.instructions.trim().length < 20) {
    issues.push({ field: 'instructions', message: 'คำแนะนำการทดสอบควรมีอย่างน้อย 20 ตัวอักษร' });
  }
  if (input.rewardXp < 0 || input.rewardXp > 1000) {
    issues.push({ field: 'rewardXp', message: 'XP รางวัลต้องอยู่ระหว่าง 0–1000' });
  }
  if (input.rewardCredits < 0 || input.rewardCredits > 500) {
    issues.push({ field: 'rewardCredits', message: 'Credits รางวัลต้องอยู่ระหว่าง 0–500' });
  }
  return issues;
}

export function upsertRound(
  db: Database,
  input: RoundInput,
  now: Date,
): { round: BetaRound; created: boolean } {
  const existing = input.id ? db.rounds.find((r) => r.id === input.id) : undefined;
  if (existing) {
    Object.assign(existing, {
      name: input.name.trim(),
      access: input.access,
      slots: Math.round(input.slots),
      startsAt: input.startsAt,
      endsAt: input.endsAt,
      instructions: input.instructions.trim(),
      rewardXp: Math.round(input.rewardXp),
      rewardCredits: Math.round(input.rewardCredits),
      ndaRequired: input.ndaRequired,
      eligibility: input.eligibility,
      updatedAt: now.toISOString(),
    });
    return { round: existing, created: false };
  }
  const sameProject = db.rounds.filter((r) => r.projectId === input.projectId);
  const number = sameProject.reduce((max, r) => Math.max(max, r.number), 0) + 1;
  const round: BetaRound = {
    id: input.id ?? newId('r'),
    projectId: input.projectId,
    number,
    name: input.name.trim(),
    access: input.access,
    status: input.status ?? 'open',
    slots: Math.round(input.slots),
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    instructions: input.instructions.trim(),
    rewardXp: Math.round(input.rewardXp),
    rewardCredits: Math.round(input.rewardCredits),
    ndaRequired: input.ndaRequired,
    eligibility: input.eligibility,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  db.rounds.push(round);
  return { round, created: true };
}

export type ProjectAction =
  | 'publish'
  | 'pause'
  | 'reopen'
  | 'close'
  | 'archive'
  | 'unarchive';

export function setProjectStatus(
  db: Database,
  projectId: ID,
  action: ProjectAction,
  now: Date,
): { ok: boolean; error?: string } {
  const project = db.projects.find((p) => p.id === projectId);
  if (!project) return { ok: false, error: 'ไม่พบโปรเจกต์' };
  const rounds = db.rounds.filter((r) => r.projectId === projectId);

  switch (action) {
    case 'publish': {
      if (rounds.length === 0) {
        return { ok: false, error: 'ต้องมีรอบทดสอบอย่างน้อย 1 รอบก่อนเผยแพร่' };
      }
      project.status = 'published';
      project.publishedAt = project.publishedAt ?? now.toISOString();
      project.archivedAt = null;
      rounds.forEach((r) => {
        if (r.status === 'draft') r.status = 'open';
      });
      break;
    }
    case 'pause':
      project.status = 'paused';
      break;
    case 'reopen':
      project.status = 'published';
      project.archivedAt = null;
      break;
    case 'close':
      project.status = 'closed';
      break;
    case 'archive':
      project.status = 'archived';
      project.archivedAt = now.toISOString();
      rounds.forEach((r) => {
        if (r.status !== 'draft') r.status = 'archived';
      });
      break;
    case 'unarchive':
      project.status = 'published';
      project.archivedAt = null;
      break;
  }
  project.updatedAt = now.toISOString();
  return { ok: true };
}

export function setRoundStatus(
  db: Database,
  roundId: ID,
  status: RoundStatus,
  now: Date,
): { ok: boolean; error?: string } {
  const round = db.rounds.find((r) => r.id === roundId);
  if (!round) return { ok: false, error: 'ไม่พบรอบทดสอบ' };
  round.status = status;
  round.updatedAt = now.toISOString();
  return { ok: true };
}

/** Deletes a project and every record that references it. */
export function deleteProject(db: Database, projectId: ID): void {
  const roundIds = new Set(db.rounds.filter((r) => r.projectId === projectId).map((r) => r.id));
  const conversationIds = new Set(
    db.conversations.filter((c) => c.projectId === projectId).map((c) => c.id),
  );
  const bugIds = new Set(db.bugReports.filter((b) => b.projectId === projectId).map((b) => b.id));
  const reviewIds = new Set(db.reviews.filter((r) => r.projectId === projectId).map((r) => r.id));
  const responseIds = new Set(
    db.surveyResponses.filter((r) => r.projectId === projectId).map((r) => r.id),
  );
  const surveyIds = new Set(db.surveys.filter((s) => s.projectId === projectId).map((s) => s.id));

  db.projects = db.projects.filter((p) => p.id !== projectId);
  db.team = db.team.filter((t) => t.projectId !== projectId);
  db.rounds = db.rounds.filter((r) => r.projectId !== projectId);
  db.builds = db.builds.filter((b) => b.projectId !== projectId);
  db.applications = db.applications.filter((a) => a.projectId !== projectId);
  db.invitations = db.invitations.filter((i) => i.projectId !== projectId);
  db.memberships = db.memberships.filter((m) => m.projectId !== projectId);
  db.ndaAcceptances = db.ndaAcceptances.filter((n) => n.projectId !== projectId);
  db.testCases = db.testCases.filter((t) => t.projectId !== projectId);
  db.testProgress = db.testProgress.filter((t) => t.projectId !== projectId);
  db.surveys = db.surveys.filter((s) => s.projectId !== projectId);
  db.surveyResponses = db.surveyResponses.filter((r) => r.projectId !== projectId);
  db.bugReports = db.bugReports.filter((b) => b.projectId !== projectId);
  db.reviews = db.reviews.filter((r) => r.projectId !== projectId);
  db.announcements = db.announcements.filter((a) => a.projectId !== projectId);
  db.follows = db.follows.filter((f) => !(f.targetType === 'project' && f.targetId === projectId));
  db.posts = db.posts.filter((p) => p.projectId !== projectId);
  db.notifications = db.notifications.filter((n) => !n.link.includes(projectId));
  db.conversations = db.conversations.filter((c) => c.projectId !== projectId);
  db.messages = db.messages.filter((m) => !conversationIds.has(m.conversationId));
  db.reports = db.reports.filter(
    (r) =>
      !(r.targetType === 'project' && r.targetId === projectId) &&
      !bugIds.has(r.targetId) &&
      !reviewIds.has(r.targetId) &&
      !responseIds.has(r.targetId) &&
      !surveyIds.has(r.targetId) &&
      !roundIds.has(r.targetId),
  );
}

export function upsertBuild(
  db: Database,
  input: { id?: ID; projectId: ID; roundId: ID; version: string; notes: string },
  now: Date,
): BuildVersion {
  const existing = input.id ? db.builds.find((b) => b.id === input.id) : undefined;
  if (existing) {
    existing.version = input.version.trim();
    existing.notes = input.notes.trim();
    return existing;
  }
  const build: BuildVersion = {
    id: newId('b'),
    projectId: input.projectId,
    roundId: input.roundId,
    version: input.version.trim(),
    notes: input.notes.trim(),
    releasedAt: now.toISOString(),
    createdAt: now.toISOString(),
  };
  db.builds.push(build);
  db.rounds
    .filter((r) => r.id === input.roundId)
    .forEach((r) => {
      r.updatedAt = now.toISOString();
    });
  return build;
}

export interface TestCaseInput {
  id?: ID;
  title: string;
  description: string;
  required: boolean;
}

export function replaceTestCases(
  db: Database,
  projectId: ID,
  roundId: ID,
  inputs: TestCaseInput[],
  now: Date,
): TestCase[] {
  const keptIds = new Set(inputs.map((i) => i.id).filter(Boolean) as ID[]);
  db.testCases = db.testCases.filter(
    (tc) => tc.roundId !== roundId || keptIds.has(tc.id),
  );
  const result: TestCase[] = inputs.map((input, index) => {
    const existing = input.id ? db.testCases.find((t) => t.id === input.id) : undefined;
    if (existing) {
      existing.title = input.title.trim();
      existing.description = input.description.trim();
      existing.required = input.required;
      existing.order = index;
      return existing;
    }
    const created: TestCase = {
      id: newId('tc'),
      projectId,
      roundId,
      title: input.title.trim(),
      description: input.description.trim(),
      order: index,
      required: input.required,
      createdAt: now.toISOString(),
    };
    db.testCases.push(created);
    return created;
  });
  const validIds = new Set(result.map((r) => r.id));
  db.testProgress = db.testProgress.filter(
    (p) => p.roundId !== roundId || validIds.has(p.testCaseId),
  );
  return result;
}

export interface SurveyInput {
  id?: ID;
  title: string;
  description: string;
  questions: SurveyQuestion[];
}

export function replaceSurvey(
  db: Database,
  projectId: ID,
  roundId: ID,
  input: SurveyInput | null,
  now: Date,
): Survey | null {
  if (!input) {
    db.surveys = db.surveys.filter((s) => s.roundId !== roundId);
    return null;
  }
  const existing = db.surveys.find((s) => s.roundId === roundId);
  if (existing) {
    existing.title = input.title.trim();
    existing.description = input.description.trim();
    existing.questions = input.questions;
    existing.updatedAt = now.toISOString();
    return existing;
  }
  const survey: Survey = {
    id: newId('sv'),
    projectId,
    roundId,
    title: input.title.trim(),
    description: input.description.trim(),
    questions: input.questions,
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
  };
  db.surveys.push(survey);
  return survey;
}

export function addTeamMember(
  db: Database,
  input: { projectId: ID; userId: ID; role: 'maintainer' | 'observer'; now: Date },
): { ok: boolean; error?: string } {
  const project = db.projects.find((p) => p.id === input.projectId);
  if (!project) return { ok: false, error: 'ไม่พบโปรเจกต์' };
  if (input.userId === project.ownerId) return { ok: false, error: 'เจ้าของอยู่ในทีมแล้ว' };
  if (!db.users.some((u) => u.id === input.userId)) return { ok: false, error: 'ไม่พบโปรไฟล์นี้' };
  const existing = db.team.find(
    (t) => t.projectId === input.projectId && t.userId === input.userId,
  );
  if (existing) {
    existing.role = input.role;
    return { ok: true };
  }
  db.team.push({
    id: newId('team'),
    projectId: input.projectId,
    userId: input.userId,
    role: input.role,
    addedAt: input.now.toISOString(),
  });
  return { ok: true };
}

export function removeTeamMember(
  db: Database,
  input: { projectId: ID; userId: ID },
): { ok: boolean; error?: string } {
  const project = db.projects.find((p) => p.id === input.projectId);
  if (!project) return { ok: false, error: 'ไม่พบโปรเจกต์' };
  if (input.userId === project.ownerId) return { ok: false, error: 'นำเจ้าของออกจากทีมไม่ได้' };
  const member = db.team.find(
    (t) => t.projectId === input.projectId && t.userId === input.userId && t.role !== 'owner',
  );
  if (!member) return { ok: false, error: 'ไม่พบสมาชิกทีมคนนี้' };
  db.team = db.team.filter((t) => t.id !== member.id);
  return { ok: true };
}

/** Ensures a project has a round chat, creating it on demand. */export function ensureProjectConversation(
  db: Database,
  projectId: ID,
  roundId: ID,
  now: Date,
): string {
  const existing = db.conversations.find(
    (c) => c.kind === 'project' && c.projectId === projectId && c.roundId === roundId,
  );
  if (existing) return existing.id;
  const project = db.projects.find((p) => p.id === projectId);
  const round = db.rounds.find((r) => r.id === roundId);
  const participantIds = new Set<ID>();
  if (project) participantIds.add(project.ownerId);
  db.team.filter((t) => t.projectId === projectId).forEach((t) => participantIds.add(t.userId));
  db.memberships
    .filter((m) => m.roundId === roundId && m.status !== 'removed')
    .forEach((m) => participantIds.add(m.userId));
  const conversation = {
    id: newId('c'),
    kind: 'project' as const,
    projectId,
    roundId,
    title: `${project?.title ?? 'โปรเจกต์'} · ${round?.name ?? 'รอบทดสอบ'}`,
    participantIds: Array.from(participantIds),
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    lastMessageAt: null,
  };
  db.conversations.push(conversation);
  return conversation.id;
}

export function statusLabel(status: ProjectStatus): string {
  return status;
}
