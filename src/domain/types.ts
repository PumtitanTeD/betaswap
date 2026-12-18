/**
 * BetaSwap domain model (v1).
 *
 * These types are the contract between the localStorage repositories, the
 * Zustand store and every screen. They intentionally mirror the relational
 * entities described in `docs/FUTURE_BACKEND.md` so that the same records can
 * be lifted into PostgreSQL tables later without reshaping the domain.
 */

export type ID = string;
export type ISODate = string;

/* ------------------------------------------------------------------ */
/* Enumerations                                                        */
/* ------------------------------------------------------------------ */

export const PLATFORMS = [
  'web',
  'android',
  'ios',
  'windows',
  'macos',
  'linux',
  'roblox',
  'console',
  'api',
] as const;
export type Platform = (typeof PLATFORMS)[number];

export const CATEGORIES = [
  'web-app',
  'mobile-app',
  'game',
  'desktop-app',
  'ai-tool',
  'saas',
  'api-tool',
  'other',
] as const;
export type Category = (typeof CATEGORIES)[number];

export type WorkspaceRole = 'developer' | 'tester';
export type ThemeMode = 'light' | 'dark' | 'system';

export type ProjectStatus = 'draft' | 'published' | 'paused' | 'closed' | 'archived';
export type BetaAccess = 'open' | 'closed';
export type RoundStatus = 'draft' | 'scheduled' | 'open' | 'closed' | 'archived';

export type ApplicationStatus = 'pending' | 'approved' | 'declined' | 'withdrawn';
export type InvitationStatus = 'pending' | 'accepted' | 'declined' | 'revoked' | 'expired';
export type MembershipStatus = 'active' | 'completed' | 'removed';
export type MembershipSource = 'open-join' | 'application' | 'invitation';

export type FeedbackStatus = 'submitted' | 'needs-revision' | 'accepted' | 'rejected';
export type FeedbackKind = 'bug' | 'review' | 'survey';

export type BugSeverity = 'low' | 'medium' | 'high' | 'critical';

export type ConversationKind = 'dm' | 'project';
export type NotificationKind =
  | 'application'
  | 'invitation'
  | 'feedback'
  | 'decision'
  | 'message'
  | 'mention'
  | 'reward'
  | 'achievement'
  | 'mission'
  | 'announcement'
  | 'system';

export type ReportTargetType = 'profile' | 'project' | 'message' | 'post';
export type ReportStatus = 'open' | 'reviewing' | 'resolved' | 'dismissed';

export type PostKind = 'update' | 'launch' | 'discussion' | 'milestone' | 'question';

export type MissionMetric =
  | 'bug-accepted'
  | 'review-submitted'
  | 'checklist-completed'
  | 'message-sent'
  | 'application-sent'
  | 'test-joined';

export type SurveyQuestionType = 'rating' | 'scale' | 'single' | 'multi' | 'text';

/* ------------------------------------------------------------------ */
/* People                                                              */
/* ------------------------------------------------------------------ */

export interface UserDevice {
  id: ID;
  label: string;
  platform: Platform;
  os?: string;
}

export interface UserProfileLink {
  label: string;
  url: string;
}

export interface LocalUser {
  id: ID;
  handle: string;
  displayName: string;
  /** Seeded demo identities are labelled in the UI; real local accounts are not. */
  isDemo: boolean;
  headline: string;
  bio: string;
  avatarColor: string;
  location: string;
  skills: string[];
  interests: string[];
  devices: UserDevice[];
  links: UserProfileLink[];
  roles: WorkspaceRole[];
  joinedAt: ISODate;
  createdAt: ISODate;
  updatedAt: ISODate;
}

/** Alias used by the brief's entity list; a local user *is* the profile. */
export type UserProfile = LocalUser;

/* ------------------------------------------------------------------ */
/* Projects & rounds                                                   */
/* ------------------------------------------------------------------ */

export interface ProjectMedia {
  id: ID;
  kind: 'image' | 'video' | 'link';
  /** Safe URL: https:// for remote media, data:image for small local uploads. */
  url: string;
  caption: string;
  /** True when the asset lives inline in localStorage (small compressed image). */
  embedded: boolean;
}

export interface ProjectLinks {
  website: string;
  download: string;
  earlyAccess: string;
}

export interface EligibilityRule {
  minLevel: number;
  minReputation: number;
  requiredPlatforms: Platform[];
  notes: string;
}

export interface ProjectTeamMember {
  id: ID;
  projectId: ID;
  userId: ID;
  role: 'owner' | 'maintainer' | 'observer';
  addedAt: ISODate;
}

export interface Project {
  id: ID;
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
  status: ProjectStatus;
  /** Default access mode applied to newly created rounds. */
  access: BetaAccess;
  createdAt: ISODate;
  updatedAt: ISODate;
  publishedAt: ISODate | null;
  archivedAt: ISODate | null;
}

export interface BuildVersion {
  id: ID;
  projectId: ID;
  roundId: ID;
  version: string;
  notes: string;
  releasedAt: ISODate;
  createdAt: ISODate;
}

export interface BetaRound {
  id: ID;
  projectId: ID;
  number: number;
  name: string;
  access: BetaAccess;
  status: RoundStatus;
  slots: number;
  startsAt: ISODate;
  endsAt: ISODate;
  instructions: string;
  rewardXp: number;
  rewardCredits: number;
  ndaRequired: boolean;
  eligibility: EligibilityRule;
  createdAt: ISODate;
  updatedAt: ISODate;
}

export interface NdaAcceptance {
  id: ID;
  userId: ID;
  projectId: ID;
  roundId: ID;
  ndaVersion: string;
  acceptedAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Participation                                                       */
/* ------------------------------------------------------------------ */

export interface Application {
  id: ID;
  projectId: ID;
  roundId: ID;
  userId: ID;
  message: string;
  status: ApplicationStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  decidedAt: ISODate | null;
  decidedBy: ID | null;
  decisionNote: string;
}

export interface Invitation {
  id: ID;
  projectId: ID;
  roundId: ID;
  userId: ID;
  invitedBy: ID;
  message: string;
  status: InvitationStatus;
  createdAt: ISODate;
  updatedAt: ISODate;
  respondedAt: ISODate | null;
}

export interface Membership {
  id: ID;
  projectId: ID;
  roundId: ID;
  userId: ID;
  status: MembershipStatus;
  source: MembershipSource;
  joinedAt: ISODate;
  updatedAt: ISODate;
  completedAt: ISODate | null;
  ndaAcceptanceId: ID | null;
}

/* ------------------------------------------------------------------ */
/* Structured testing artefacts                                        */
/* ------------------------------------------------------------------ */

export interface TestCase {
  id: ID;
  projectId: ID;
  roundId: ID;
  title: string;
  description: string;
  order: number;
  required: boolean;
  createdAt: ISODate;
}

export interface TestCaseProgress {
  id: ID;
  testCaseId: ID;
  projectId: ID;
  roundId: ID;
  userId: ID;
  done: boolean;
  note: string;
  updatedAt: ISODate;
}

export interface SurveyQuestion {
  id: ID;
  type: SurveyQuestionType;
  label: string;
  help: string;
  required: boolean;
  options: string[];
}

export interface Survey {
  id: ID;
  projectId: ID;
  roundId: ID;
  title: string;
  description: string;
  questions: SurveyQuestion[];
  createdAt: ISODate;
  updatedAt: ISODate;
}

export type SurveyAnswer = string | number | string[];

export interface SurveyResponse {
  id: ID;
  surveyId: ID;
  projectId: ID;
  roundId: ID;
  userId: ID;
  answers: Record<string, SurveyAnswer>;
  status: 'draft' | 'submitted';
  createdAt: ISODate;
  updatedAt: ISODate;
  submittedAt: ISODate | null;
  decision: FeedbackDecision | null;
  history: FeedbackEvent[];
}

export interface EnvironmentInfo {
  os: string;
  browser: string;
  device: string;
  build: string;
}

export interface AttachmentRef {
  id: ID;
  kind: 'image' | 'video' | 'link';
  name: string;
  /** data:image (small) or https URL. Never a large binary. */
  url: string;
  bytes: number;
  embedded: boolean;
}

export interface FeedbackDecision {
  status: Extract<FeedbackStatus, 'accepted' | 'needs-revision' | 'rejected'>;
  reason: string;
  decidedBy: ID;
  decidedAt: ISODate;
  bonusXp: number;
}

export interface FeedbackEvent {
  id: ID;
  at: ISODate;
  by: ID;
  status: FeedbackStatus;
  note: string;
}

export interface BugReport {
  id: ID;
  projectId: ID;
  roundId: ID;
  buildId: ID | null;
  authorId: ID;
  title: string;
  description: string;
  severity: BugSeverity;
  steps: string;
  expected: string;
  actual: string;
  environment: EnvironmentInfo;
  attachments: AttachmentRef[];
  status: FeedbackStatus;
  decision: FeedbackDecision | null;
  history: FeedbackEvent[];
  createdAt: ISODate;
  updatedAt: ISODate;
  submittedAt: ISODate;
}

export interface Review {
  id: ID;
  projectId: ID;
  roundId: ID;
  authorId: ID;
  rating: number;
  title: string;
  body: string;
  status: FeedbackStatus;
  decision: FeedbackDecision | null;
  history: FeedbackEvent[];
  createdAt: ISODate;
  updatedAt: ISODate;
  submittedAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Progression                                                         */
/* ------------------------------------------------------------------ */

export type XpSource =
  | 'test-joined'
  | 'checklist-completed'
  | 'bug-accepted'
  | 'review-accepted'
  | 'survey-submitted'
  | 'bonus'
  | 'mission'
  | 'achievement';

export interface XpEntry {
  id: ID;
  userId: ID;
  /** Stable idempotency key — a second write with the same key is rejected. */
  key: string;
  amount: number;
  source: XpSource;
  reason: string;
  sourceId: ID | null;
  createdAt: ISODate;
}

export interface CreditEntry {
  id: ID;
  userId: ID;
  key: string;
  amount: number;
  reason: string;
  sourceId: ID | null;
  createdAt: ISODate;
}

export interface ReputationEvent {
  id: ID;
  userId: ID;
  delta: number;
  reason: string;
  sourceId: ID | null;
  createdAt: ISODate;
}

export interface AchievementDef {
  code: string;
  name: string;
  description: string;
  /** Hint shown while locked. */
  criteria: string;
  icon: string;
  tier: 'bronze' | 'silver' | 'gold';
  xpReward: number;
  metric:
    | 'bugs-accepted'
    | 'reviews-accepted'
    | 'tests-completed'
    | 'tests-joined'
    | 'level'
    | 'streak'
    | 'messages';
  threshold: number;
}

export interface UserAchievement {
  id: ID;
  userId: ID;
  code: string;
  unlockedAt: ISODate;
}

export interface MissionDef {
  code: string;
  title: string;
  description: string;
  cadence: 'daily' | 'weekly';
  metric: MissionMetric;
  target: number;
  xpReward: number;
  creditReward: number;
}

export interface MissionClaim {
  id: ID;
  userId: ID;
  missionCode: string;
  periodKey: string;
  claimedAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Communication                                                       */
/* ------------------------------------------------------------------ */

export interface Conversation {
  id: ID;
  kind: ConversationKind;
  projectId: ID | null;
  roundId: ID | null;
  title: string;
  participantIds: ID[];
  createdAt: ISODate;
  updatedAt: ISODate;
  lastMessageAt: ISODate | null;
}

export interface Message {
  id: ID;
  conversationId: ID;
  authorId: ID;
  body: string;
  replyToId: ID | null;
  /** User ids resolved from `@handle` tokens at send time. */
  mentions: ID[];
  createdAt: ISODate;
  editedAt: ISODate | null;
  deletedAt: ISODate | null;
}

export interface MessageReaction {
  id: ID;
  messageId: ID;
  userId: ID;
  emoji: string;
  createdAt: ISODate;
}

export interface ReadReceipt {
  id: ID;
  conversationId: ID;
  userId: ID;
  lastReadAt: ISODate;
}

export interface Announcement {
  id: ID;
  projectId: ID;
  roundId: ID | null;
  authorId: ID;
  title: string;
  body: string;
  pinned: boolean;
  createdAt: ISODate;
}

export interface Notification {
  id: ID;
  userId: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  /** In-app route to open, e.g. `/projects/p_1?tab=feedback`. */
  link: string;
  read: boolean;
  createdAt: ISODate;
}

/* ------------------------------------------------------------------ */
/* Community & moderation                                              */
/* ------------------------------------------------------------------ */

export interface Follow {
  id: ID;
  userId: ID;
  targetType: 'project' | 'user';
  targetId: ID;
  createdAt: ISODate;
}

export interface Post {
  id: ID;
  authorId: ID;
  projectId: ID | null;
  roundId: ID | null;
  kind: PostKind;
  body: string;
  createdAt: ISODate;
  updatedAt: ISODate;
  pinned: boolean;
}

export interface PostComment {
  id: ID;
  postId: ID;
  authorId: ID;
  body: string;
  replyToId: ID | null;
  mentions: ID[];
  createdAt: ISODate;
}

export interface PostReaction {
  id: ID;
  postId: ID;
  userId: ID;
  emoji: string;
  createdAt: ISODate;
}

export interface UserReport {
  id: ID;
  reporterId: ID;
  targetType: ReportTargetType;
  targetId: ID;
  /** Snapshot so moderation still reads correctly if the target is deleted. */
  targetLabel: string;
  reason: string;
  details: string;
  status: ReportStatus;
  createdAt: ISODate;
  resolvedAt: ISODate | null;
  resolvedBy: ID | null;
  resolutionNote: string;
}

/* ------------------------------------------------------------------ */
/* Store root                                                          */
/* ------------------------------------------------------------------ */

export interface AppSettings {
  theme: ThemeMode;
  activePersonaId: ID;
  role: WorkspaceRole;
  reduceMotion: boolean;
  /** Set the first time seed data is written so we never reseed over user edits. */
  seededAt: ISODate | null;
}

export interface Database {
  schemaVersion: number;
  users: LocalUser[];
  projects: Project[];
  team: ProjectTeamMember[];
  rounds: BetaRound[];
  builds: BuildVersion[];
  applications: Application[];
  invitations: Invitation[];
  memberships: Membership[];
  ndaAcceptances: NdaAcceptance[];
  testCases: TestCase[];
  testProgress: TestCaseProgress[];
  surveys: Survey[];
  surveyResponses: SurveyResponse[];
  bugReports: BugReport[];
  reviews: Review[];
  xpLedger: XpEntry[];
  creditLedger: CreditEntry[];
  reputationEvents: ReputationEvent[];
  userAchievements: UserAchievement[];
  missionClaims: MissionClaim[];
  conversations: Conversation[];
  messages: Message[];
  messageReactions: MessageReaction[];
  readReceipts: ReadReceipt[];
  announcements: Announcement[];
  notifications: Notification[];
  follows: Follow[];
  posts: Post[];
  postComments: PostComment[];
  postReactions: PostReaction[];
  reports: UserReport[];
}

export type CollectionKey = Exclude<keyof Database, 'schemaVersion'>;
