import { PLATFORM_LABELS } from '@/domain/labels';
import { levelFromXp, reputationBand } from '@/domain/leveling';
import { missionStates } from '@/domain/missions';
import {
  projectRating,
  roundAvailability,
  slotsRemaining,
  userStats,
  roundTestCaseProgress,
  type RoundAvailability,
  type UserStats,
} from '@/domain/rules';
import type {
  BetaRound,
  Conversation,
  Database,
  ID,
  LocalUser,
  Project,
  UserReport,
} from '@/domain/types';
import { unreadMessageCount } from '@/services/social';

/** Derived, read-only views over the local database. */

export function findUser(db: Database, userId: ID | null | undefined): LocalUser | undefined {
  if (!userId) return undefined;
  return db.users.find((u) => u.id === userId);
}

export function findProject(db: Database, projectId: ID | null | undefined): Project | undefined {
  if (!projectId) return undefined;
  return db.projects.find((p) => p.id === projectId);
}

export function findRound(db: Database, roundId: ID | null | undefined): BetaRound | undefined {
  if (!roundId) return undefined;
  return db.rounds.find((r) => r.id === roundId);
}

export function statsFor(db: Database, userId: ID): UserStats {
  return userStats(db, userId);
}

export function displayName(db: Database, userId: ID | null | undefined): string {
  return findUser(db, userId)?.displayName ?? 'ไม่ทราบชื่อ';
}

export function handleOf(db: Database, userId: ID | null | undefined): string {
  return findUser(db, userId)?.handle ?? 'unknown';
}

/* ------------------------------------------------------------------ */
/* Projects                                                            */
/* ------------------------------------------------------------------ */

export interface ProjectCardData {
  project: Project;
  owner: LocalUser | undefined;
  openRound: BetaRound | null;
  availability: RoundAvailability | null;
  slotsLeft: number;
  rating: number;
  ratingCount: number;
  followers: number;
  isFollowing: boolean;
  testerCount: number;
  hasJoined: boolean;
  hasPending: boolean;
  demo: boolean;
}

export function projectCards(db: Database, viewerId: ID, now = new Date()): ProjectCardData[] {
  const visible = db.projects.filter(
    (p) => p.status === 'published' || p.ownerId === viewerId,
  );
  return visible.map((project) => {
    const rounds = db.rounds
      .filter((r) => r.projectId === project.id)
      .sort((a, b) => a.number - b.number);
    const openRound =
      rounds.find((r) => roundAvailability(db, project, r, now).state === 'accepting') ??
      rounds.find((r) => r.status === 'open') ??
      rounds[rounds.length - 1] ??
      null;
    const rating = projectRating(db, project.id);
    const isFollowing = db.follows.some(
      (f) => f.userId === viewerId && f.targetType === 'project' && f.targetId === project.id,
    );
    const testerCount = new Set(
      db.memberships
        .filter((m) => m.projectId === project.id && m.status !== 'removed')
        .map((m) => m.userId),
    ).size;
    const joined = db.memberships.some(
      (m) => m.projectId === project.id && m.userId === viewerId && m.status !== 'removed',
    );
    const pending = db.applications.some(
      (a) => a.projectId === project.id && a.userId === viewerId && a.status === 'pending',
    );
    return {
      project,
      owner: findUser(db, project.ownerId),
      openRound,
      availability: openRound ? roundAvailability(db, project, openRound, now) : null,
      slotsLeft: openRound ? slotsRemaining(db, openRound) : 0,
      rating: rating.average,
      ratingCount: rating.count,
      followers: db.follows.filter((f) => f.targetType === 'project' && f.targetId === project.id)
        .length,
      isFollowing,
      testerCount,
      hasJoined: joined,
      hasPending: pending,
      demo: !!findUser(db, project.ownerId)?.isDemo,
    };
  });
}

export function roundsFor(db: Database, projectId: ID): BetaRound[] {
  return db.rounds
    .filter((r) => r.projectId === projectId)
    .sort((a, b) => a.number - b.number);
}

export function projectRoundStats(db: Database, projectId: ID) {
  const rounds = roundsFor(db, projectId);
  const activeMembers = db.memberships.filter(
    (m) => m.projectId === projectId && m.status === 'active',
  ).length;
  const completed = db.memberships.filter(
    (m) => m.projectId === projectId && m.status === 'completed',
  ).length;
  const pendingApplications = db.applications.filter(
    (a) => a.projectId === projectId && a.status === 'pending',
  ).length;
  const pendingInvitations = db.invitations.filter(
    (i) => i.projectId === projectId && i.status === 'pending',
  ).length;
  const bugs = db.bugReports.filter((b) => b.projectId === projectId);
  const reviews = db.reviews.filter((r) => r.projectId === projectId);
  const surveys = db.surveyResponses.filter(
    (r) => r.projectId === projectId && r.status === 'submitted',
  );
  const needsAction = [...bugs, ...reviews].filter(
    (f) => f.status === 'submitted' || f.status === 'needs-revision',
  ).length;
  return {
    rounds,
    activeMembers,
    completed,
    pendingApplications,
    pendingInvitations,
    bugs: bugs.length,
    acceptedBugs: bugs.filter((b) => b.status === 'accepted').length,
    reviews: reviews.length,
    surveys: surveys.length,
    needsAction,
    rating: projectRating(db, projectId),
  };
}

export function unreadNotificationCount(db: Database, userId: ID): number {
  return db.notifications.filter((n) => n.userId === userId && !n.read).length;
}

/* ------------------------------------------------------------------ */
/* Tester workspace                                                    */
/* ------------------------------------------------------------------ */

export interface ActiveTest {
  membershipId: ID;
  project: Project;
  round: BetaRound;
  progress: { total: number; done: number; requiredTotal: number; requiredDone: number };
  percent: number;
  deadlineLabel: string;
  expired: boolean;
  survey: string | null;
  surveyDone: boolean;
  feedbackCount: number;
}

export function activeTests(db: Database, userId: ID, now = new Date()): ActiveTest[] {
  const memberships = db.memberships.filter(
    (m) => m.userId === userId && (m.status === 'active' || m.status === 'completed'),
  );
  return memberships
    .map((membership) => {
      const project = findProject(db, membership.projectId);
      const round = findRound(db, membership.roundId);
      if (!project || !round) return null;
      const progress = roundTestCaseProgress(db, userId, round.id);
      const survey = db.surveys.find((s) => s.roundId === round.id) ?? null;
      const response = survey
        ? db.surveyResponses.find((r) => r.surveyId === survey.id && r.userId === userId)
        : null;
      const feedbackCount =
        db.bugReports.filter((b) => b.authorId === userId && b.roundId === round.id).length +
        db.reviews.filter((r) => r.authorId === userId && r.roundId === round.id).length +
        (response?.status === 'submitted' ? 1 : 0);
      return {
        membershipId: membership.id,
        project,
        round,
        progress,
        percent:
          progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : feedbackCount > 0 ? 100 : 0,
        deadlineLabel: round.endsAt,
        expired: Date.parse(round.endsAt) < now.getTime(),
        survey: survey?.title ?? null,
        surveyDone: response?.status === 'submitted',
        feedbackCount,
      } satisfies ActiveTest;
    })
    .filter((t): t is ActiveTest => t !== null);
}

export function testerPendingItems(db: Database, userId: ID) {
  const applications = db.applications.filter(
    (a) => a.userId === userId && (a.status === 'pending' || a.status === 'declined'),
  );
  const invitations = db.invitations.filter(
    (i) => i.userId === userId && i.status === 'pending',
  );
  return { applications, invitations };
}

/* ------------------------------------------------------------------ */
/* Recommendations (explainable, rules-based only)                     */
/* ------------------------------------------------------------------ */

export interface Recommendation {
  project: Project;
  round: BetaRound;
  score: number;
  reasons: string[];
}

/**
 * A transparent client-side match. No AI service is involved; the reasons are
 * shown in the UI so the ranking is explainable.
 */
export function recommendations(db: Database, userId: ID, now = new Date()): Recommendation[] {
  const user = findUser(db, userId);
  if (!user) return [];
  const stats = userStats(db, userId);
  const devicePlatforms = new Set(user.devices.map((d) => d.platform));
  const interests = new Set(
    [...user.interests, ...user.skills].map((i) => i.toLowerCase()),
  );

  return projectCards(db, userId, now)
    .filter(
      (card) =>
        card.project.status === 'published' &&
        card.openRound &&
        !card.hasJoined &&
        !card.hasPending &&
        (card.availability?.state === 'accepting' || card.availability?.state === 'upcoming'),
    )
    .map((card) => {
      const round = card.openRound as BetaRound;
      let score = 12;
      const reasons: string[] = [];
      const matchedTags = card.project.tags.filter((tag) =>
        interests.has(tag.toLowerCase()),
      );
      if (matchedTags.length > 0) {
        score += matchedTags.length * 14;
        reasons.push(`สนใจหัวข้อ ${matchedTags.join(', ')}`);
      }
      const platformMatch = card.project.platforms.filter((p) => devicePlatforms.has(p));
      if (platformMatch.length > 0) {
        score += platformMatch.length * 10;
        reasons.push(
          `อุปกรณ์ของคุณรองรับ ${platformMatch.map((p) => PLATFORM_LABELS[p]).join(', ')}`,
        );
      }
      if (stats.level >= round.eligibility.minLevel) {
        score += 6;
      }
      if (round.access === 'open') {
        score += 5;
        reasons.push('เข้าร่วมได้ทันที (Open Beta)');
      }
      if (card.slotsLeft > 0) {
        score += 4;
        reasons.push(`เหลือ ${card.slotsLeft} ที่นั่ง`);
      }
      if (reasons.length === 0) reasons.push('โปรเจกต์ใหม่ที่ยังเปิดรับผู้ทดสอบ');
      return { project: card.project, round, score, reasons };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 6);
}

/* ------------------------------------------------------------------ */
/* Leaderboard & progression                                           */
/* ------------------------------------------------------------------ */

export interface LeaderboardRow {
  user: LocalUser;
  xp: number;
  level: number;
  credits: number;
  reputation: number;
  acceptedBugs: number;
  acceptedReviews: number;
  completedTests: number;
  rank: number;
}

export function leaderboard(db: Database, limit = 10): LeaderboardRow[] {
  const rows = db.users
    .map((user) => {
      const stats = userStats(db, user.id);
      return {
        user,
        xp: stats.xp,
        level: levelFromXp(stats.xp),
        credits: stats.credits,
        reputation: stats.reputation,
        acceptedBugs: stats.acceptedBugs,
        acceptedReviews: stats.acceptedReviews,
        completedTests: stats.completedTests,
        rank: 0,
      } satisfies LeaderboardRow;
    })
    .sort((a, b) => b.xp - a.xp || b.reputation - a.reputation);
  rows.forEach((row, index) => {
    row.rank = index + 1;
  });
  return rows.slice(0, limit);
}

export function missionsFor(db: Database, userId: ID, now = new Date()) {
  return missionStates(db, userId, now);
}

export function reputationBreakdown(db: Database, userId: ID) {
  const events = db.reputationEvents
    .filter((e) => e.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const total = events.reduce((sum, e) => sum + e.delta, 0);
  const positive = events.filter((e) => e.delta > 0).reduce((s, e) => s + e.delta, 0);
  const negative = events.filter((e) => e.delta < 0).reduce((s, e) => s + e.delta, 0);
  return { events, total, positive, negative, band: reputationBand(total) };
}

/* ------------------------------------------------------------------ */
/* Messaging                                                           */
/* ------------------------------------------------------------------ */

export interface ConversationSummary {
  conversation: Conversation;
  unread: number;
  lastMessageAt: string | null;
  title: string;
  participants: LocalUser[];
}

export function conversationsFor(db: Database, userId: ID): ConversationSummary[] {
  return db.conversations
    .filter((c) => c.participantIds.includes(userId))
    .map((conversation) => {
      const participants = conversation.participantIds
        .map((id) => findUser(db, id))
        .filter((u): u is LocalUser => !!u);
      const other = participants.filter((p) => p.id !== userId);
      const title =
        conversation.kind === 'dm'
          ? (other.map((o) => o.displayName).join(', ') || 'DM')
          : conversation.title;
      return {
        conversation,
        unread: unreadMessageCount(db, conversation.id, userId),
        lastMessageAt: conversation.lastMessageAt,
        title,
        participants,
      };
    })
    .sort((a, b) => {
      const aTime = a.lastMessageAt ? Date.parse(a.lastMessageAt) : 0;
      const bTime = b.lastMessageAt ? Date.parse(b.lastMessageAt) : 0;
      return bTime - aTime;
    });
}

export function totalUnreadMessages(db: Database, userId: ID): number {
  return conversationsFor(db, userId).reduce((sum, c) => sum + c.unread, 0);
}

/* ------------------------------------------------------------------ */
/* Moderation                                                          */
/* ------------------------------------------------------------------ */

export function reportsFor(db: Database): (UserReport & { reporter: LocalUser | undefined })[] {
  return db.reports
    .map((report) => ({ ...report, reporter: findUser(db, report.reporterId) }))
    .sort((a, b) => {
      const order = { open: 0, reviewing: 1, resolved: 2, dismissed: 3 } as const;
      return order[a.status] - order[b.status] || Date.parse(b.createdAt) - Date.parse(a.createdAt);
    });
}

/* ------------------------------------------------------------------ */
/* Search                                                              */
/* ------------------------------------------------------------------ */

export function searchAll(db: Database, viewerId: ID, query: string) {
  const q = query.trim().toLowerCase();
  if (q.length === 0) {
    return { projects: [], users: [], posts: [] };
  }
  const projectCards_ = projectCards(db, viewerId).filter(
    (card) =>
      card.project.title.toLowerCase().includes(q) ||
      card.project.tagline.toLowerCase().includes(q) ||
      card.project.tags.some((t) => t.toLowerCase().includes(q)),
  );
  const users = db.users.filter(
    (u) =>
      u.displayName.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q) ||
      u.skills.some((s) => s.toLowerCase().includes(q)),
  );
  const posts = db.posts.filter(
    (p) => p.body.toLowerCase().includes(q) || p.kind.toLowerCase().includes(q),
  );
  return { projects: projectCards_, users: users.slice(0, 6), posts: posts.slice(0, 5) };
}
