import {
  CATEGORIES,
  PLATFORMS,
  type AchievementDef,
  type Announcement,
  type Application,
  type ApplicationStatus,
  type AttachmentRef,
  type BetaAccess,
  type BetaRound,
  type BugReport,
  type BugSeverity,
  type BuildVersion,
  type Category,
  type Conversation,
  type CreditEntry,
  type Database,
  type EnvironmentInfo,
  type FeedbackDecision,
  type FeedbackEvent,
  type FeedbackStatus,
  type Follow,
  type ID,
  type Invitation,
  type InvitationStatus,
  type LocalUser,
  type Membership,
  type MembershipSource,
  type MembershipStatus,
  type Message,
  type MessageReaction,
  type MissionClaim,
  type NdaAcceptance,
  type Notification,
  type NotificationKind,
  type Platform,
  type Post,
  type PostComment,
  type PostKind,
  type PostReaction,
  type Project,
  type ProjectMedia,
  type ProjectStatus,
  type ProjectTeamMember,
  type ReadReceipt,
  type ReputationEvent,
  type ReportStatus,
  type ReportTargetType,
  type Review,
  type RoundStatus,
  type Survey,
  type SurveyAnswer,
  type SurveyQuestion,
  type SurveyQuestionType,
  type SurveyResponse,
  type TestCase,
  type TestCaseProgress,
  type UserAchievement,
  type UserDevice,
  type UserReport,
  type XpEntry,
  type XpSource,
} from '@/domain/types';
import { levelFromXp } from '@/domain/leveling';

/**
 * Defensive normalisation of persisted records.
 *
 * Budget-friendly on purpose: every collection is rebuilt field by field with
 * fallbacks, so a record saved by an older schema (or hand-edited JSON, or a
 * truncated write) still loads instead of breaking the UI. Records without a
 * usable id are dropped.
 */

const nowIso = () => new Date().toISOString();

function isObj(v: unknown): v is Record<string, unknown> {
  return !!v && typeof v === 'object' && !Array.isArray(v);
}
const rec = (v: unknown): Record<string, unknown> => (isObj(v) ? v : {});
const str = (v: unknown, d = ''): string => (typeof v === 'string' ? v : d);
const num = (v: unknown, d = 0): number =>
  typeof v === 'number' && Number.isFinite(v) ? v : d;
const bool = (v: unknown, d = false): boolean => (typeof v === 'boolean' ? v : d);
const iso = (v: unknown, d: string | null): string | null => {
  if (typeof v !== 'string' || v.length === 0) return d;
  return Number.isNaN(Date.parse(v)) ? d : v;
};
const strArr = (v: unknown): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && x.length > 0) : [];
const id = (v: unknown): ID | null =>
  typeof v === 'string' && v.length > 0 ? v : null;
const oneOf = <T extends string>(v: unknown, allowed: readonly T[], d: T): T =>
  (allowed as readonly string[]).includes(v as string) ? (v as T) : d;

function objArr<T>(v: unknown, fn: (raw: Record<string, unknown>, i: number) => T | null): T[] {
  if (!Array.isArray(v)) return [];
  const out: T[] = [];
  v.forEach((item, i) => {
    if (!isObj(item)) return;
    const mapped = fn(item, i);
    if (mapped) out.push(mapped);
  });
  return out;
}

export interface NormalizeReport {
  droppedRecords: number;
  fixedRecords: number;
  missingCollections: string[];
}

const PROJECT_STATUSES: ProjectStatus[] = [
  'draft',
  'published',
  'paused',
  'closed',
  'archived',
];
const ROUND_STATUSES: RoundStatus[] = ['draft', 'scheduled', 'open', 'closed', 'archived'];
const ACCESS: BetaAccess[] = ['open', 'closed'];
const FEEDBACK_STATUSES: FeedbackStatus[] = [
  'submitted',
  'needs-revision',
  'accepted',
  'rejected',
];
const APPLICATION_STATUSES: ApplicationStatus[] = [
  'pending',
  'approved',
  'declined',
  'withdrawn',
];
const INVITATION_STATUSES: InvitationStatus[] = [
  'pending',
  'accepted',
  'declined',
  'revoked',
  'expired',
];
const MEMBERSHIP_STATUSES: MembershipStatus[] = ['active', 'completed', 'removed'];
const MEMBERSHIP_SOURCES: MembershipSource[] = ['open-join', 'application', 'invitation'];
const SEVERITIES: BugSeverity[] = ['low', 'medium', 'high', 'critical'];
const XP_SOURCES: XpSource[] = [
  'test-joined',
  'checklist-completed',
  'bug-accepted',
  'review-accepted',
  'survey-submitted',
  'bonus',
  'mission',
  'achievement',
];
const NOTIFICATION_KINDS: NotificationKind[] = [
  'application',
  'invitation',
  'feedback',
  'decision',
  'message',
  'mention',
  'reward',
  'achievement',
  'mission',
  'announcement',
  'system',
];
const QUESTION_TYPES: SurveyQuestionType[] = ['rating', 'scale', 'single', 'multi', 'text'];
const POST_KINDS: PostKind[] = ['update', 'launch', 'discussion', 'milestone', 'question'];
const REPORT_STATUSES: ReportStatus[] = ['open', 'reviewing', 'resolved', 'dismissed'];
const REPORT_TARGETS: ReportTargetType[] = ['profile', 'project', 'message', 'post'];

/* ------------------------------------------------------------------ */
/* Entity normalisers                                                  */
/* ------------------------------------------------------------------ */

function nUser(raw: Record<string, unknown>): LocalUser | null {
  const uid = id(raw.id);
  if (!uid) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  const devices = objArr<UserDevice>(raw.devices, (d) => {
    const did = id(d.id);
    if (!did) return null;
    return {
      id: did,
      label: str(d.label, 'อุปกรณ์ทดสอบ'),
      platform: oneOf<Platform>(d.platform, PLATFORMS, 'web'),
      os: str(d.os),
    };
  });
  return {
    id: uid,
    handle: str(raw.handle, `user_${uid.slice(-4)}`),
    displayName: str(raw.displayName, 'ไม่ระบุชื่อ'),
    isDemo: bool(raw.isDemo, false),
    headline: str(raw.headline),
    bio: str(raw.bio),
    avatarColor: str(raw.avatarColor, '#5b5bd6'),
    location: str(raw.location),
    skills: strArr(raw.skills),
    interests: strArr(raw.interests),
    devices,
    links: objArr(raw.links, (l) =>
      typeof l.url === 'string' ? { label: str(l.label, 'ลิงก์'), url: l.url } : null,
    ),
    roles: strArr(raw.roles).filter((r) => r === 'developer' || r === 'tester') as (
      | 'developer'
      | 'tester'
    )[],
    joinedAt: iso(raw.joinedAt, createdAt)!,
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
  };
}

function nProject(raw: Record<string, unknown>): Project | null {
  const pid = id(raw.id);
  const ownerId = id(raw.ownerId);
  if (!pid || !ownerId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  const eligibility = rec(raw.eligibility);
  const links = rec(raw.links);
  return {
    id: pid,
    ownerId,
    title: str(raw.title, 'โปรเจกต์ไม่มีชื่อ'),
    tagline: str(raw.tagline),
    description: str(raw.description),
    category: oneOf<Category>(raw.category, CATEGORIES, 'other'),
    tags: strArr(raw.tags),
    platforms: strArr(raw.platforms).filter((p): p is Platform =>
      (PLATFORMS as readonly string[]).includes(p),
    ),
    media: objArr<ProjectMedia>(raw.media, (m) => {
      const mid = id(m.id);
      if (!mid) return null;
      return {
        id: mid,
        kind: oneOf(m.kind, ['image', 'video', 'link'] as const, 'image'),
        url: str(m.url),
        caption: str(m.caption),
        embedded: bool(m.embedded),
      };
    }),
    links: {
      website: str(links.website),
      download: str(links.download),
      earlyAccess: str(links.earlyAccess),
    },
    eligibility: {
      minLevel: num(eligibility.minLevel, 1),
      minReputation: num(eligibility.minReputation, 0),
      requiredPlatforms: strArr(eligibility.requiredPlatforms).filter((p): p is Platform =>
        (PLATFORMS as readonly string[]).includes(p),
      ),
      notes: str(eligibility.notes),
    },
    ndaRequired: bool(raw.ndaRequired),
    ndaText: str(raw.ndaText),
    terms: str(raw.terms),
    status: oneOf<ProjectStatus>(raw.status, PROJECT_STATUSES, 'draft'),
    access: oneOf<BetaAccess>(raw.access, ACCESS, 'closed'),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    publishedAt: iso(raw.publishedAt, null),
    archivedAt: iso(raw.archivedAt, null),
  };
}

function nTeam(raw: Record<string, unknown>): ProjectTeamMember | null {
  const tid = id(raw.id);
  const projectId = id(raw.projectId);
  const userId = id(raw.userId);
  if (!tid || !projectId || !userId) return null;
  return {
    id: tid,
    projectId,
    userId,
    role: oneOf(raw.role, ['owner', 'maintainer', 'observer'] as const, 'observer'),
    addedAt: iso(raw.addedAt, nowIso())!,
  };
}

function nRound(raw: Record<string, unknown>): BetaRound | null {
  const rid = id(raw.id);
  const projectId = id(raw.projectId);
  if (!rid || !projectId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  const eligibility = rec(raw.eligibility);
  return {
    id: rid,
    projectId,
    number: num(raw.number, 1),
    name: str(raw.name, `รอบที่ ${num(raw.number, 1)}`),
    access: oneOf<BetaAccess>(raw.access, ACCESS, 'closed'),
    status: oneOf<RoundStatus>(raw.status, ROUND_STATUSES, 'draft'),
    slots: Math.max(1, Math.round(num(raw.slots, 10))),
    startsAt: iso(raw.startsAt, createdAt)!,
    endsAt: iso(raw.endsAt, iso(raw.startsAt, createdAt))!,
    instructions: str(raw.instructions),
    rewardXp: Math.max(0, Math.round(num(raw.rewardXp, 50))),
    rewardCredits: Math.max(0, Math.round(num(raw.rewardCredits, 10))),
    ndaRequired: bool(raw.ndaRequired),
    eligibility: {
      minLevel: num(eligibility.minLevel, 1),
      minReputation: num(eligibility.minReputation, 0),
      requiredPlatforms: strArr(eligibility.requiredPlatforms).filter((p): p is Platform =>
        (PLATFORMS as readonly string[]).includes(p),
      ),
      notes: str(eligibility.notes),
    },
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
  };
}

function nBuild(raw: Record<string, unknown>): BuildVersion | null {
  const bid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  if (!bid || !projectId || !roundId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: bid,
    projectId,
    roundId,
    version: str(raw.version, '0.0.1'),
    notes: str(raw.notes),
    releasedAt: iso(raw.releasedAt, createdAt)!,
    createdAt,
  };
}

function nApplication(raw: Record<string, unknown>): Application | null {
  const aid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  const userId = id(raw.userId);
  if (!aid || !projectId || !roundId || !userId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: aid,
    projectId,
    roundId,
    userId,
    message: str(raw.message),
    status: oneOf<ApplicationStatus>(raw.status, APPLICATION_STATUSES, 'pending'),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    decidedAt: iso(raw.decidedAt, null),
    decidedBy: id(raw.decidedBy),
    decisionNote: str(raw.decisionNote),
  };
}

function nInvitation(raw: Record<string, unknown>): Invitation | null {
  const iid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  const userId = id(raw.userId);
  const invitedBy = id(raw.invitedBy);
  if (!iid || !projectId || !roundId || !userId || !invitedBy) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: iid,
    projectId,
    roundId,
    userId,
    invitedBy,
    message: str(raw.message),
    status: oneOf<InvitationStatus>(raw.status, INVITATION_STATUSES, 'pending'),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    respondedAt: iso(raw.respondedAt, null),
  };
}

function nMembership(raw: Record<string, unknown>): Membership | null {
  const mid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  const userId = id(raw.userId);
  if (!mid || !projectId || !roundId || !userId) return null;
  const joinedAt = iso(raw.joinedAt, nowIso())!;
  return {
    id: mid,
    projectId,
    roundId,
    userId,
    status: oneOf<MembershipStatus>(raw.status, MEMBERSHIP_STATUSES, 'active'),
    source: oneOf<MembershipSource>(raw.source, MEMBERSHIP_SOURCES, 'application'),
    joinedAt,
    updatedAt: iso(raw.updatedAt, joinedAt)!,
    completedAt: iso(raw.completedAt, null),
    ndaAcceptanceId: id(raw.ndaAcceptanceId),
  };
}

function nNda(raw: Record<string, unknown>): NdaAcceptance | null {
  const nid = id(raw.id);
  const userId = id(raw.userId);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  if (!nid || !userId || !projectId || !roundId) return null;
  return {
    id: nid,
    userId,
    projectId,
    roundId,
    ndaVersion: str(raw.ndaVersion, 'v1'),
    acceptedAt: iso(raw.acceptedAt, nowIso())!,
  };
}

function nTestCase(raw: Record<string, unknown>): TestCase | null {
  const tid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  if (!tid || !projectId || !roundId) return null;
  return {
    id: tid,
    projectId,
    roundId,
    title: str(raw.title, 'Test case'),
    description: str(raw.description),
    order: num(raw.order, 0),
    required: bool(raw.required, true),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nTestProgress(raw: Record<string, unknown>): TestCaseProgress | null {
  const pid = id(raw.id);
  const testCaseId = id(raw.testCaseId);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  const userId = id(raw.userId);
  if (!pid || !testCaseId || !projectId || !roundId || !userId) return null;
  return {
    id: pid,
    testCaseId,
    projectId,
    roundId,
    userId,
    done: bool(raw.done),
    note: str(raw.note),
    updatedAt: iso(raw.updatedAt, nowIso())!,
  };
}

function nQuestion(raw: Record<string, unknown>): SurveyQuestion | null {
  const qid = id(raw.id);
  if (!qid) return null;
  return {
    id: qid,
    type: oneOf<SurveyQuestionType>(raw.type, QUESTION_TYPES, 'text'),
    label: str(raw.label, 'คำถาม'),
    help: str(raw.help),
    required: bool(raw.required),
    options: strArr(raw.options),
  };
}

function nSurvey(raw: Record<string, unknown>): Survey | null {
  const sid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  if (!sid || !projectId || !roundId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: sid,
    projectId,
    roundId,
    title: str(raw.title, 'แบบสอบถาม'),
    description: str(raw.description),
    questions: objArr(raw.questions, (q) => nQuestion(q)),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
  };
}

function nFeedbackEvent(raw: Record<string, unknown>): FeedbackEvent | null {
  const eid = id(raw.id);
  if (!eid) return null;
  return {
    id: eid,
    at: iso(raw.at, nowIso())!,
    by: id(raw.by) ?? 'system',
    status: oneOf<FeedbackStatus>(raw.status, FEEDBACK_STATUSES, 'submitted'),
    note: str(raw.note),
  };
}

function nDecision(raw: unknown, fallbackBy: ID): FeedbackDecision | null {
  if (!isObj(raw)) return null;
  const status = raw.status;
  if (status !== 'accepted' && status !== 'needs-revision' && status !== 'rejected') return null;
  return {
    status,
    reason: str(raw.reason),
    decidedBy: id(raw.decidedBy) ?? fallbackBy,
    decidedAt: iso(raw.decidedAt, nowIso())!,
    bonusXp: Math.max(0, Math.round(num(raw.bonusXp, 0))),
  };
}

function nSurveyResponse(raw: Record<string, unknown>): SurveyResponse | null {
  const rid = id(raw.id);
  const surveyId = id(raw.surveyId);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  const userId = id(raw.userId);
  if (!rid || !surveyId || !projectId || !roundId || !userId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  const rawAnswers = rec(raw.answers);
  const answers: Record<string, SurveyAnswer> = {};
  Object.entries(rawAnswers).forEach(([key, value]) => {
    if (typeof value === 'string' || typeof value === 'number') {
      answers[key] = value;
    } else if (Array.isArray(value)) {
      answers[key] = strArr(value);
    }
  });
  return {
    id: rid,
    surveyId,
    projectId,
    roundId,
    userId,
    answers,
    status: raw.status === 'submitted' ? 'submitted' : 'draft',
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    submittedAt: iso(raw.submittedAt, null),
    decision: nDecision(raw.decision, projectId),
    history: objArr(raw.history, (h) => nFeedbackEvent(h)),
  };
}

function nAttachment(raw: Record<string, unknown>): AttachmentRef | null {
  const aid = id(raw.id);
  if (!aid) return null;
  return {
    id: aid,
    kind: oneOf(raw.kind, ['image', 'video', 'link'] as const, 'link'),
    name: str(raw.name, 'ไฟล์แนบ'),
    url: str(raw.url),
    bytes: num(raw.bytes, 0),
    embedded: bool(raw.embedded),
  };
}

function nEnvironment(raw: unknown): EnvironmentInfo {
  const e = rec(raw);
  return {
    os: str(e.os, 'ไม่ระบุ'),
    browser: str(e.browser, 'ไม่ระบุ'),
    device: str(e.device, 'ไม่ระบุ'),
    build: str(e.build, '—'),
  };
}

function nBug(raw: Record<string, unknown>): BugReport | null {
  const bid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  const authorId = id(raw.authorId);
  if (!bid || !projectId || !roundId || !authorId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: bid,
    projectId,
    roundId,
    buildId: id(raw.buildId),
    authorId,
    title: str(raw.title, 'Bug report'),
    description: str(raw.description),
    severity: oneOf<BugSeverity>(raw.severity, SEVERITIES, 'medium'),
    steps: str(raw.steps),
    expected: str(raw.expected),
    actual: str(raw.actual),
    environment: nEnvironment(raw.environment),
    attachments: objArr(raw.attachments, (a) => nAttachment(a)),
    status: oneOf<FeedbackStatus>(raw.status, FEEDBACK_STATUSES, 'submitted'),
    decision: nDecision(raw.decision, authorId),
    history: objArr(raw.history, (h) => nFeedbackEvent(h)),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    submittedAt: iso(raw.submittedAt, createdAt)!,
  };
}

function nReview(raw: Record<string, unknown>): Review | null {
  const rid = id(raw.id);
  const projectId = id(raw.projectId);
  const roundId = id(raw.roundId);
  const authorId = id(raw.authorId);
  if (!rid || !projectId || !roundId || !authorId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: rid,
    projectId,
    roundId,
    authorId,
    rating: Math.min(5, Math.max(1, Math.round(num(raw.rating, 4)))),
    title: str(raw.title),
    body: str(raw.body),
    status: oneOf<FeedbackStatus>(raw.status, FEEDBACK_STATUSES, 'submitted'),
    decision: nDecision(raw.decision, authorId),
    history: objArr(raw.history, (h) => nFeedbackEvent(h)),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    submittedAt: iso(raw.submittedAt, createdAt)!,
  };
}

function nXp(raw: Record<string, unknown>): XpEntry | null {
  const xid = id(raw.id);
  const userId = id(raw.userId);
  if (!xid || !userId) return null;
  return {
    id: xid,
    userId,
    key: str(raw.key, xid),
    amount: Math.round(num(raw.amount, 0)),
    source: oneOf<XpSource>(raw.source, XP_SOURCES, 'bonus'),
    reason: str(raw.reason, 'XP'),
    sourceId: id(raw.sourceId),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nCredit(raw: Record<string, unknown>): CreditEntry | null {
  const cid = id(raw.id);
  const userId = id(raw.userId);
  if (!cid || !userId) return null;
  return {
    id: cid,
    userId,
    key: str(raw.key, cid),
    amount: Math.round(num(raw.amount, 0)),
    reason: str(raw.reason, 'Credits'),
    sourceId: id(raw.sourceId),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nReputation(raw: Record<string, unknown>): ReputationEvent | null {
  const rid = id(raw.id);
  const userId = id(raw.userId);
  if (!rid || !userId) return null;
  return {
    id: rid,
    userId,
    delta: Math.round(num(raw.delta, 0)),
    reason: str(raw.reason, 'Reputation'),
    sourceId: id(raw.sourceId),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nUserAchievement(raw: Record<string, unknown>): UserAchievement | null {
  const aid = id(raw.id);
  const userId = id(raw.userId);
  const code = str(raw.code);
  if (!aid || !userId || !code) return null;
  return { id: aid, userId, code, unlockedAt: iso(raw.unlockedAt, nowIso())! };
}

function nMissionClaim(raw: Record<string, unknown>): MissionClaim | null {
  const cid = id(raw.id);
  const userId = id(raw.userId);
  const missionCode = str(raw.missionCode);
  if (!cid || !userId || !missionCode) return null;
  return {
    id: cid,
    userId,
    missionCode,
    periodKey: str(raw.periodKey, 'unknown'),
    claimedAt: iso(raw.claimedAt, nowIso())!,
  };
}

function nConversation(raw: Record<string, unknown>): Conversation | null {
  const cid = id(raw.id);
  if (!cid) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: cid,
    kind: raw.kind === 'project' ? 'project' : 'dm',
    projectId: id(raw.projectId),
    roundId: id(raw.roundId),
    title: str(raw.title, 'การสนทนา'),
    participantIds: strArr(raw.participantIds),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    lastMessageAt: iso(raw.lastMessageAt, null),
  };
}

function nMessage(raw: Record<string, unknown>): Message | null {
  const mid = id(raw.id);
  const conversationId = id(raw.conversationId);
  const authorId = id(raw.authorId);
  if (!mid || !conversationId || !authorId) return null;
  return {
    id: mid,
    conversationId,
    authorId,
    body: str(raw.body),
    replyToId: id(raw.replyToId),
    mentions: strArr(raw.mentions),
    createdAt: iso(raw.createdAt, nowIso())!,
    editedAt: iso(raw.editedAt, null),
    deletedAt: iso(raw.deletedAt, null),
  };
}

function nReaction(raw: Record<string, unknown>): MessageReaction | null {
  const rid = id(raw.id);
  const messageId = id(raw.messageId);
  const userId = id(raw.userId);
  if (!rid || !messageId || !userId) return null;
  return {
    id: rid,
    messageId,
    userId,
    emoji: str(raw.emoji, '👍'),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nReadReceipt(raw: Record<string, unknown>): ReadReceipt | null {
  const rid = id(raw.id);
  const conversationId = id(raw.conversationId);
  const userId = id(raw.userId);
  if (!rid || !conversationId || !userId) return null;
  return {
    id: rid,
    conversationId,
    userId,
    lastReadAt: iso(raw.lastReadAt, nowIso())!,
  };
}

function nAnnouncement(raw: Record<string, unknown>): Announcement | null {
  const aid = id(raw.id);
  const projectId = id(raw.projectId);
  const authorId = id(raw.authorId);
  if (!aid || !projectId || !authorId) return null;
  return {
    id: aid,
    projectId,
    roundId: id(raw.roundId),
    authorId,
    title: str(raw.title, 'ประกาศ'),
    body: str(raw.body),
    pinned: bool(raw.pinned),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nNotification(raw: Record<string, unknown>): Notification | null {
  const nid = id(raw.id);
  const userId = id(raw.userId);
  if (!nid || !userId) return null;
  return {
    id: nid,
    userId,
    kind: oneOf<NotificationKind>(raw.kind, NOTIFICATION_KINDS, 'system'),
    title: str(raw.title, 'การแจ้งเตือน'),
    body: str(raw.body),
    link: str(raw.link, '/'),
    read: bool(raw.read),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nFollow(raw: Record<string, unknown>): Follow | null {
  const fid = id(raw.id);
  const userId = id(raw.userId);
  const targetId = id(raw.targetId);
  if (!fid || !userId || !targetId) return null;
  return {
    id: fid,
    userId,
    targetType: raw.targetType === 'user' ? 'user' : 'project',
    targetId,
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nPost(raw: Record<string, unknown>): Post | null {
  const pid = id(raw.id);
  const authorId = id(raw.authorId);
  if (!pid || !authorId) return null;
  const createdAt = iso(raw.createdAt, nowIso())!;
  return {
    id: pid,
    authorId,
    projectId: id(raw.projectId),
    roundId: id(raw.roundId),
    kind: oneOf<PostKind>(raw.kind, POST_KINDS, 'update'),
    body: str(raw.body),
    createdAt,
    updatedAt: iso(raw.updatedAt, createdAt)!,
    pinned: bool(raw.pinned),
  };
}

function nPostComment(raw: Record<string, unknown>): PostComment | null {
  const cid = id(raw.id);
  const postId = id(raw.postId);
  const authorId = id(raw.authorId);
  if (!cid || !postId || !authorId) return null;
  return {
    id: cid,
    postId,
    authorId,
    body: str(raw.body),
    replyToId: id(raw.replyToId),
    mentions: strArr(raw.mentions),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nPostReaction(raw: Record<string, unknown>): PostReaction | null {
  const rid = id(raw.id);
  const postId = id(raw.postId);
  const userId = id(raw.userId);
  if (!rid || !postId || !userId) return null;
  return {
    id: rid,
    postId,
    userId,
    emoji: str(raw.emoji, '👏'),
    createdAt: iso(raw.createdAt, nowIso())!,
  };
}

function nReport(raw: Record<string, unknown>): UserReport | null {
  const rid = id(raw.id);
  const reporterId = id(raw.reporterId);
  const targetId = id(raw.targetId);
  if (!rid || !reporterId || !targetId) return null;
  return {
    id: rid,
    reporterId,
    targetType: oneOf<ReportTargetType>(raw.targetType, REPORT_TARGETS, 'profile'),
    targetId,
    targetLabel: str(raw.targetLabel, 'ไม่ทราบเป้าหมาย'),
    reason: str(raw.reason, 'ไม่ระบุเหตุผล'),
    details: str(raw.details),
    status: oneOf<ReportStatus>(raw.status, REPORT_STATUSES, 'open'),
    createdAt: iso(raw.createdAt, nowIso())!,
    resolvedAt: iso(raw.resolvedAt, null),
    resolvedBy: id(raw.resolvedBy),
    resolutionNote: str(raw.resolutionNote),
  };
}

/* ------------------------------------------------------------------ */
/* Entry point                                                         */
/* ------------------------------------------------------------------ */

const COLLECTIONS = [
  'users',
  'projects',
  'team',
  'rounds',
  'builds',
  'applications',
  'invitations',
  'memberships',
  'ndaAcceptances',
  'testCases',
  'testProgress',
  'surveys',
  'surveyResponses',
  'bugReports',
  'reviews',
  'xpLedger',
  'creditLedger',
  'reputationEvents',
  'userAchievements',
  'missionClaims',
  'conversations',
  'messages',
  'messageReactions',
  'readReceipts',
  'announcements',
  'notifications',
  'follows',
  'posts',
  'postComments',
  'postReactions',
  'reports',
] as const;

export const CURRENT_SCHEMA_VERSION = 1;

export function emptyDatabase(): Database {
  return {
    schemaVersion: CURRENT_SCHEMA_VERSION,
    users: [],
    projects: [],
    team: [],
    rounds: [],
    builds: [],
    applications: [],
    invitations: [],
    memberships: [],
    ndaAcceptances: [],
    testCases: [],
    testProgress: [],
    surveys: [],
    surveyResponses: [],
    bugReports: [],
    reviews: [],
    xpLedger: [],
    creditLedger: [],
    reputationEvents: [],
    userAchievements: [],
    missionClaims: [],
    conversations: [],
    messages: [],
    messageReactions: [],
    readReceipts: [],
    announcements: [],
    notifications: [],
    follows: [],
    posts: [],
    postComments: [],
    postReactions: [],
    reports: [],
  };
}

/**
 * Rebuild a Database from unknown JSON. Never throws: unusable collections
 * become empty arrays and the report explains what was repaired.
 */
export function normalizeDatabase(raw: unknown): { db: Database; report: NormalizeReport } {
  const root = rec(raw);
  const report: NormalizeReport = { droppedRecords: 0, fixedRecords: 0, missingCollections: [] };
  const db = emptyDatabase();

  const before = (arr: unknown): number => (Array.isArray(arr) ? arr.length : 0);

  const apply = <T>(
    key: (typeof COLLECTIONS)[number],
    normalizer: (raw: Record<string, unknown>) => T | null,
    isValid?: (item: T) => boolean,
  ) => {
    const source = root[key];
    if (!Array.isArray(source)) report.missingCollections.push(key);
    const items = objArr<T>(source, (r) => normalizer(r));
    const valid = isValid ? items.filter(isValid) : items;
    report.droppedRecords += before(source) - valid.length;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (db as any)[key] = valid;
  };

  apply('users', nUser);
  apply('projects', nProject);
  apply('team', nTeam);
  apply('rounds', nRound);
  apply('builds', nBuild);
  apply('applications', nApplication);
  apply('invitations', nInvitation);
  apply('memberships', nMembership);
  apply('ndaAcceptances', nNda);
  apply('testCases', nTestCase);
  apply('testProgress', nTestProgress);
  apply('surveys', nSurvey);
  apply('surveyResponses', nSurveyResponse);
  apply('bugReports', nBug);
  apply('reviews', nReview);
  apply('xpLedger', nXp);
  apply('creditLedger', nCredit);
  apply('reputationEvents', nReputation);
  apply('userAchievements', nUserAchievement);
  apply('missionClaims', nMissionClaim);
  apply('conversations', nConversation);
  apply('messages', nMessage);
  apply('messageReactions', nReaction);
  apply('readReceipts', nReadReceipt);
  apply('announcements', nAnnouncement);
  apply('notifications', nNotification);
  apply('follows', nFollow);
  apply('posts', nPost);
  apply('postComments', nPostComment);
  apply('postReactions', nPostReaction);
  apply('reports', nReport);

  // Referential repair: drop children whose parent no longer exists so that
  // screens never render orphaned records.
  const userIds = new Set(db.users.map((u) => u.id));
  const projectIds = new Set(db.projects.map((p) => p.id));
  const roundIds = new Set(db.rounds.map((r) => r.id));
  const conversationIds = new Set(db.conversations.map((c) => c.id));
  const messageIds = new Set(db.messages.map((m) => m.id));
  const testCaseIds = new Set(db.testCases.map((t) => t.id));

  const repair = <T extends { id: string }>(items: T[], keep: (item: T) => boolean): T[] => {
    const kept = items.filter(keep);
    report.droppedRecords += items.length - kept.length;
    return kept;
  };

  db.projects = repair(db.projects, (p) => userIds.has(p.ownerId));
  db.team = repair(db.team, (t) => projectIds.has(t.projectId) && userIds.has(t.userId));
  db.rounds = repair(db.rounds, (r) => projectIds.has(r.projectId));
  db.builds = repair(db.builds, (b) => projectIds.has(b.projectId) && roundIds.has(b.roundId));
  db.applications = repair(
    db.applications,
    (a) => projectIds.has(a.projectId) && roundIds.has(a.roundId) && userIds.has(a.userId),
  );
  db.invitations = repair(
    db.invitations,
    (i) => projectIds.has(i.projectId) && roundIds.has(i.roundId) && userIds.has(i.userId),
  );
  db.memberships = repair(
    db.memberships,
    (m) => projectIds.has(m.projectId) && roundIds.has(m.roundId) && userIds.has(m.userId),
  );
  db.ndaAcceptances = repair(
    db.ndaAcceptances,
    (a) => projectIds.has(a.projectId) && roundIds.has(a.roundId) && userIds.has(a.userId),
  );
  db.testCases = repair(
    db.testCases,
    (c) => projectIds.has(c.projectId) && roundIds.has(c.roundId),
  );
  db.testProgress = repair(
    db.testProgress,
    (p) => roundIds.has(p.roundId) && userIds.has(p.userId) && testCaseIds.has(p.testCaseId),
  );
  db.surveys = repair(db.surveys, (s) => projectIds.has(s.projectId) && roundIds.has(s.roundId));
  db.surveyResponses = repair(
    db.surveyResponses,
    (s) => projectIds.has(s.projectId) && roundIds.has(s.roundId) && userIds.has(s.userId),
  );
  db.bugReports = repair(
    db.bugReports,
    (b) => projectIds.has(b.projectId) && roundIds.has(b.roundId) && userIds.has(b.authorId),
  );
  db.reviews = repair(
    db.reviews,
    (r) => projectIds.has(r.projectId) && roundIds.has(r.roundId) && userIds.has(r.authorId),
  );
  db.xpLedger = repair(db.xpLedger, (e) => userIds.has(e.userId));
  db.creditLedger = repair(db.creditLedger, (e) => userIds.has(e.userId));
  db.reputationEvents = repair(db.reputationEvents, (e) => userIds.has(e.userId));
  db.userAchievements = repair(db.userAchievements, (a) => userIds.has(a.userId));
  db.missionClaims = repair(db.missionClaims, (c) => userIds.has(c.userId));
  db.conversations = repair(
    db.conversations,
    (c) =>
      c.participantIds.filter((p) => userIds.has(p)).length > 0 &&
      (c.projectId === null || projectIds.has(c.projectId)) &&
      (c.roundId === null || roundIds.has(c.roundId)),
  );
  db.messages = repair(db.messages, (m) => conversationIds.has(m.conversationId));
  db.messageReactions = repair(
    db.messageReactions,
    (r) => userIds.has(r.userId) && messageIds.has(r.messageId),
  );
  db.readReceipts = repair(db.readReceipts, (r) => conversationIds.has(r.conversationId));
  db.announcements = repair(db.announcements, (a) => projectIds.has(a.projectId));
  db.notifications = repair(db.notifications, (n) => userIds.has(n.userId));
  db.follows = repair(
    db.follows,
    (f) =>
      userIds.has(f.userId) &&
      (f.targetType === 'user' ? userIds.has(f.targetId) : projectIds.has(f.targetId)),
  );
  db.posts = repair(
    db.posts,
    (p) => userIds.has(p.authorId) && (p.projectId === null || projectIds.has(p.projectId)),
  );
  db.postComments = repair(
    db.postComments,
    (c) => userIds.has(c.authorId) && db.posts.some((p) => p.id === c.postId),
  );
  db.postReactions = repair(
    db.postReactions,
    (r) => userIds.has(r.userId) && db.posts.some((p) => p.id === r.postId),
  );
  db.reports = repair(db.reports, (r) => userIds.has(r.reporterId));

  const version = num(root.schemaVersion, CURRENT_SCHEMA_VERSION);
  if (version !== CURRENT_SCHEMA_VERSION) report.fixedRecords += 1;
  db.schemaVersion = CURRENT_SCHEMA_VERSION;

  // Ledger consistency: a level boundary is derived, never stored, so nothing
  // else needs repairing here.
  void levelFromXp(0);

  return { db, report };
}

export type { AchievementDef };
