import { create } from 'zustand';
import type {
  Announcement,
  AppSettings,
  BetaRound,
  BugReport,
  Category,
  Database,
  EligibilityRule,
  FeedbackKind,
  ID,
  Platform,
  PostKind,
  Project,
  ProjectLinks,
  ProjectMedia,
  ReportStatus,
  ReportTargetType,
  Review,
  RoundStatus,
  SurveyAnswer,
  ThemeMode,
  WorkspaceRole,
} from '@/domain/types';
import { createSeedDatabase } from '@/data/seed';
import {
  clearAll,
  exportBundle,
  importBundle,
  loadDatabase,
  onStorageNotice,
  saveDatabase,
  saveSettings,
  storageUsage,
  DEFAULT_SETTINGS,
} from '@/data/storage';
import { newId } from '@/lib/id';
import { safeUrl } from '@/lib/url';
import type { MissionDef } from '@/domain/missions';
import { syncAchievements } from '@/services/progression';
import {
  addAnnouncement as svcAddAnnouncement,
  addPostComment,
  createPost as svcCreatePost,
  createReport as svcCreateReport,
  deleteMessage,
  editMessage,
  findOrCreateDm,
  markConversationRead,
  sendMessage as svcSendMessage,
  toggleFollow as svcToggleFollow,
  toggleMessageReaction,
  togglePostReaction,
  updateReportStatus as svcUpdateReportStatus,
} from '@/services/social';
import {
  addTeamMember as svcAddTeamMember,
  deleteProject as svcDeleteProject,
  replaceSurvey,
  replaceTestCases,
  removeTeamMember as svcRemoveTeamMember,
  setProjectStatus,
  setRoundStatus as svcSetRoundStatus,
  upsertBuild,
  upsertProject,
  upsertRound,
  validateProjectInput,
  validateRoundInput,
  ensureProjectConversation,
  type ProjectAction,
  type ProjectInput,
  type RoundInput,
  type SurveyInput,
  type TestCaseInput,
} from '@/services/projects';
import {
  completeParticipation as svcComplete,
  decideApplication as svcDecideApplication,
  inviteTester as svcInvite,
  removeParticipant as svcRemove,
  requestParticipation,
  respondInvitation as svcRespond,
  revokeInvitation as svcRevoke,
  withdrawApplication as svcWithdraw,
} from '@/services/participation';
import {
  decideFeedback as svcDecideFeedback,
  saveBugReport,
  saveReview,
  saveSurveyResponse,
  toggleTestCase as svcToggleTestCase,
  type BugInput,
  type ReviewInput,
} from '@/services/feedback';
import { claimMissionReward } from '@/services/progression';
import { markAllNotificationsRead, markNotificationRead } from '@/services/notify';

/* ------------------------------------------------------------------ */
/* Types                                                               */
/* ------------------------------------------------------------------ */

export type ToastTone = 'success' | 'error' | 'info';

export interface Toast {
  id: string;
  tone: ToastTone;
  title: string;
  body?: string;
}

export type ActionResult<T = undefined> = { ok: boolean; error?: string; data?: T };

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

/** Shallow-clones every collection so a mutation can be applied atomically. */
function cloneDb(db: Database): Database {
  const next = { ...db, schemaVersion: db.schemaVersion } as Database;
  COLLECTIONS.forEach((key) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (next as any)[key] = [...(db as any)[key]];
  });
  return next;
}

export interface AppStore {
  db: Database;
  settings: AppSettings;
  ready: boolean;
  bootNotice: string | null;
  saveError: string | null;
  lastSavedAt: string | null;
  toasts: Toast[];
  storageBytes: number;

  /* shell */
  pushToast: (tone: ToastTone, title: string, body?: string) => void;
  dismissToast: (id: string) => void;
  setTheme: (theme: ThemeMode) => void;
  setRole: (role: WorkspaceRole) => void;
  switchPersona: (userId: ID) => void;
  setReduceMotion: (value: boolean) => void;
  updateOwnProfile: (input: OwnProfileInput) => ActionResult;
  refreshProgression: () => void;

  /* projects */
  saveProject: (input: Omit<ProjectInput, 'ownerId'> & { ownerId?: ID }) => ActionResult<ID>;
  changeProjectStatus: (projectId: ID, action: ProjectAction) => ActionResult;
  saveRound: (input: Omit<RoundInput, 'projectId'> & { projectId: ID }) => ActionResult<ID>;
  changeRoundStatus: (roundId: ID, status: RoundStatus) => ActionResult;
  saveBuild: (input: {
    id?: ID;
    projectId: ID;
    roundId: ID;
    version: string;
    notes: string;
  }) => ActionResult;
  saveTestPlan: (
    projectId: ID,
    roundId: ID,
    testCases: TestCaseInput[],
    survey: SurveyInput | null,
  ) => ActionResult;
  removeProject: (projectId: ID) => ActionResult;
  addTeamMember: (projectId: ID, userId: ID, role: 'maintainer' | 'observer') => ActionResult;
  removeTeamMember: (projectId: ID, userId: ID) => ActionResult;

  /* participation */
  participate: (input: {
    roundId: ID;
    message: string;
    ndaAccepted: boolean;
  }) => ActionResult<{ mode: 'joined' | 'applied' }>;
  decideApplication: (
    applicationId: ID,
    decision: 'approved' | 'declined',
    note: string,
  ) => ActionResult;
  inviteTester: (roundId: ID, userId: ID, message: string) => ActionResult;
  respondInvitation: (invitationId: ID, accept: boolean, ndaAccepted: boolean) => ActionResult;
  withdrawApplication: (applicationId: ID) => ActionResult;
  revokeInvitation: (invitationId: ID) => ActionResult;
  removeParticipant: (membershipId: ID) => ActionResult;
  completeParticipation: (membershipId: ID) => ActionResult;

  /* feedback */
  toggleTestCase: (testCaseId: ID, done: boolean, note: string) => ActionResult;
  submitBug: (input: Omit<BugInput, 'authorId'>) => ActionResult<ID>;
  submitReview: (input: Omit<ReviewInput, 'authorId'>) => ActionResult<ID>;
  saveSurvey: (input: {
    surveyId: ID;
    answers: Record<string, SurveyAnswer>;
    submit: boolean;
  }) => ActionResult;
  decideFeedback: (input: {
    kind: FeedbackKind;
    id: ID;
    status: 'accepted' | 'needs-revision' | 'rejected';
    reason: string;
    bonusXp: number;
  }) => ActionResult;

  /* progression */
  claimMission: (mission: MissionDef, periodKey: string) => ActionResult;

  /* messaging & community */
  sendMessage: (conversationId: ID, body: string, replyToId?: ID | null) => ActionResult;
  updateMessage: (messageId: ID, body: string) => ActionResult;
  deleteOwnMessage: (messageId: ID) => ActionResult;
  reactToMessage: (messageId: ID, emoji: string) => ActionResult;
  readConversation: (conversationId: ID) => void;
  openDmWith: (userId: ID) => ActionResult<ID>;
  createPost: (input: {
    projectId: ID | null;
    roundId: ID | null;
    kind: PostKind;
    body: string;
  }) => ActionResult;
  commentOnPost: (postId: ID, body: string, replyToId?: ID | null) => ActionResult;
  reactToPost: (postId: ID, emoji: string) => void;
  follow: (targetType: 'project' | 'user', targetId: ID) => ActionResult<boolean>;
  publishAnnouncement: (input: {
    projectId: ID;
    roundId: ID | null;
    title: string;
    body: string;
    pinned: boolean;
  }) => ActionResult;

  /* moderation */
  report: (input: {
    targetType: ReportTargetType;
    targetId: ID;
    reason: string;
    details: string;
  }) => ActionResult;
  resolveReport: (reportId: ID, status: ReportStatus, note: string) => ActionResult;

  /* notifications */
  readNotification: (notificationId: ID) => void;
  readAllNotifications: () => void;

  /* workspace data */
  resetWorkspace: () => ActionResult;
  importWorkspace: (json: string) => ActionResult;
  exportWorkspace: () => string;
}

export interface OwnProfileInput {
  displayName: string;
  headline: string;
  bio: string;
  location: string;
  skills: string[];
  interests: string[];
  links: { label: string; url: string }[];
  devices: { label: string; platform: Platform }[];
}

/* ------------------------------------------------------------------ */
/* Creation                                                            */
/* ------------------------------------------------------------------ */

function boot(): {
  db: Database;
  settings: AppSettings;
  notice: string | null;
  saveError: string | null;
} {
  const loaded = loadDatabase();
  const settings: AppSettings = { ...DEFAULT_SETTINGS, ...loaded.settings };
  let notice = loaded.problem;

  if (!loaded.db || loaded.db.users.length === 0) {
    const db = createSeedDatabase();
    settings.activePersonaId = 'u_you';
    settings.role = 'tester';
    settings.seededAt = new Date().toISOString();
    const now = new Date();
    ['u_mint', 'u_korn', 'u_fern', 'u_tan', 'u_you'].forEach((id) =>
      syncAchievements(db, id, now),
    );
    const save = saveDatabase(db);
    saveSettings(settings);
    return {
      db,
      settings,
      notice: notice ?? 'สร้างข้อมูลตัวอย่างเริ่มต้นแล้ว (demo personas)',
      saveError: save.ok ? null : save.message,
    };
  }

  const db = loaded.db;
  if (!settings.activePersonaId || !db.users.some((u) => u.id === settings.activePersonaId)) {
    settings.activePersonaId = db.users.find((u) => !u.isDemo)?.id ?? db.users[0].id;
    saveSettings(settings);
  }
  return { db, settings, notice, saveError: null };
}

let toastSeq = 0;

export const useAppStore = create<AppStore>()((set, get) => {
  const booted = boot();

  const pushToast: AppStore['pushToast'] = (tone, title, body) => {
    toastSeq += 1;
    const toast: Toast = { id: `t_${toastSeq}`, tone, title, body };
    set((state) => ({ toasts: [...state.toasts.slice(-2), toast] }));
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        set((state) => ({ toasts: state.toasts.filter((t) => t.id !== toast.id) }));
      }, tone === 'error' ? 6000 : 4200);
    }
  };

  /**
   * Runs a mutation against a cloned database, persists it and updates the
   * store. This is the only write path in the app.
   */
  const commit = (mutator: (db: Database, now: Date) => void): void => {
    const state = get();
    const next = cloneDb(state.db);
    const now = new Date();
    try {
      mutator(next, now);
    } catch (error) {
      pushToast('error', 'ทำรายการไม่สำเร็จ', error instanceof Error ? error.message : undefined);
      return;
    }
    syncAchievements(next, state.settings.activePersonaId, now);
    const outcome = saveDatabase(next);
    set({
      db: next,
      lastSavedAt: outcome.ok ? new Date().toISOString() : state.lastSavedAt,
      saveError: outcome.ok ? null : outcome.message,
      storageBytes: storageUsage().bytes,
    });
    if (!outcome.ok) pushToast('error', 'บันทึกไม่สำเร็จ', outcome.message);
  };

  const requireUser = (): { id: ID } | null => {
    const { db, settings } = get();
    const user = db.users.find((u) => u.id === settings.activePersonaId);
    if (!user) {
      pushToast('error', 'ไม่พบโปรไฟล์ที่ใช้งานอยู่');
      return null;
    }
    return user;
  };

  const fail = (error: string): ActionResult<never> => {
    pushToast('error', 'ทำรายการไม่สำเร็จ', error);
    return { ok: false, error };
  };

  const succeed = (title: string, body?: string): ActionResult => {
    pushToast('success', title, body);
    return { ok: true };
  };

  onStorageNotice((notice) => {
    pushToast('error', 'พื้นที่จัดเก็บมีปัญหา', notice.message);
  });

  return {
    db: booted.db,
    settings: booted.settings,
    ready: true,
    bootNotice: booted.notice,
    saveError: booted.saveError,
    lastSavedAt: null,
    toasts: [],
    storageBytes: storageUsage().bytes,

    pushToast,
    dismissToast: (id) => set((state) => ({ toasts: state.toasts.filter((t) => t.id !== id) })),

    setTheme: (theme) => {
      const settings = { ...get().settings, theme };
      set({ settings });
      saveSettings(settings);
    },
    setRole: (role) => {
      const settings = { ...get().settings, role };
      set({ settings });
      saveSettings(settings);
    },
    switchPersona: (userId) => {
      const { db } = get();
      if (!db.users.some((u) => u.id === userId)) return;
      const settings = { ...get().settings, activePersonaId: userId };
      set({ settings });
      saveSettings(settings);
      pushToast('info', 'สลับโปรไฟล์แล้ว', 'ข้อมูลและสิทธิ์จะเปลี่ยนตามโปรไฟล์ที่เลือก');
    },
    setReduceMotion: (value) => {
      const settings = { ...get().settings, reduceMotion: value };
      set({ settings });
      saveSettings(settings);
    },
    updateOwnProfile: (input) => {
      const user = requireUser();
      if (!user) return { ok: false };
      if (input.displayName.trim().length < 2) return fail('ชื่อที่แสดงต้องมีอย่างน้อย 2 ตัวอักษร');
      for (const link of input.links) {
        if (link.url.trim() && !safeUrl(link.url)) return fail('ลิงก์ในโปรไฟล์ไม่ถูกต้อง');
      }
      commit((db, now) => {
        const target = db.users.find((u) => u.id === user.id);
        if (!target) return;
        target.displayName = input.displayName.trim();
        target.headline = input.headline.trim();
        target.bio = input.bio.trim();
        target.location = input.location.trim();
        target.skills = input.skills;
        target.interests = input.interests;
        target.links = input.links.filter((l) => l.url.trim().length > 0);
        target.devices = input.devices.map((d, index) => ({
          id: target.devices[index]?.id ?? newId('dev'),
          label: d.label.trim() || 'อุปกรณ์ทดสอบ',
          platform: d.platform,
        }));
        target.updatedAt = now.toISOString();
      });
      return succeed('บันทึกโปรไฟล์แล้ว');
    },
    refreshProgression: () => {
      const { settings } = get();
      commit((db, now) => {
        syncAchievements(db, settings.activePersonaId, now);
      });
    },

    /* ----------------------------- projects ----------------------------- */

    saveProject: (input) => {
      const user = requireUser();
      if (!user) return { ok: false };
      const ownerId = input.ownerId ?? user.id;
      if (input.id) {
        const owned = get().db.projects.find((p) => p.id === input.id);
        if (!owned) return fail('ไม่พบโปรเจกต์');
        if (owned.ownerId !== user.id) {
          return fail('แก้ไขได้เฉพาะโปรเจกต์ของคุณเอง (สิทธิ์จำลองในเครื่อง)');
        }
      }
      const issues = validateProjectInput({ ...input, ownerId });
      if (issues.length > 0) {
        pushToast('error', 'ข้อมูลยังไม่ครบถ้วน', issues[0].message);
        return { ok: false, error: issues[0].message };
      }
      let projectId = input.id ?? '';
      commit((db, now) => {
        const { project } = upsertProject(db, { ...input, ownerId }, now);
        projectId = project.id;
      });
      return { ok: true, data: projectId };
    },

    changeProjectStatus: (projectId, action) => {
      const user = requireUser();
      if (!user) return { ok: false };
      const project = get().db.projects.find((p) => p.id === projectId);
      if (!project) return fail('ไม่พบโปรเจกต์');
      if (project.ownerId !== user.id) return fail('เฉพาะเจ้าของโปรเจกต์เท่านั้น');
      let error: string | undefined;
      commit((db, now) => {
        const result = setProjectStatus(db, projectId, action, now);
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      const labels: Record<ProjectAction, string> = {
        publish: 'เผยแพร่โปรเจกต์แล้ว',
        pause: 'พักรับผู้ทดสอบแล้ว',
        reopen: 'เปิดรับอีกครั้งแล้ว',
        close: 'ปิดรับผู้ทดสอบแล้ว',
        archive: 'เก็บโปรเจกต์ถาวรแล้ว',
        unarchive: 'นำโปรเจกต์กลับมาแล้ว',
      };
      return succeed(labels[action]);
    },

    saveRound: (input) => {
      const user = requireUser();
      if (!user) return { ok: false };
      const project = get().db.projects.find((p) => p.id === input.projectId);
      if (!project) return fail('ไม่พบโปรเจกต์');
      if (project.ownerId !== user.id) return fail('เฉพาะเจ้าของโปรเจกต์เท่านั้น');
      const issues = validateRoundInput(input);
      if (issues.length > 0) return fail(issues[0].message);
      let roundId = input.id ?? '';
      commit((db, now) => {
        const { round } = upsertRound(db, input, now);
        roundId = round.id;
        if (db.projects.find((p) => p.id === input.projectId)?.status === 'published') {
          ensureProjectConversation(db, input.projectId, round.id, now);
        }
      });
      return { ok: true, data: roundId };
    },

    changeRoundStatus: (roundId, status) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcSetRoundStatus(db, roundId, status, now);
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('อัปเดตสถานะรอบทดสอบแล้ว');
    },

    saveBuild: (input) => {
      const user = requireUser();
      if (!user) return { ok: false };
      if (input.version.trim().length < 1) return fail('ระบุเวอร์ชัน build');
      commit((db, now) => {
        upsertBuild(db, input, now);
      });
      return succeed('บันทึก build แล้ว');
    },

    saveTestPlan: (projectId, roundId, testCases, survey) => {
      const user = requireUser();
      if (!user) return { ok: false };
      const invalid = testCases.find((t) => t.title.trim().length < 3);
      if (invalid) return fail('ชื่อข้อทดสอบต้องมีอย่างน้อย 3 ตัวอักษร');
      commit((db, now) => {
        replaceTestCases(db, projectId, roundId, testCases, now);
        replaceSurvey(db, projectId, roundId, survey, now);
      });
      return succeed('บันทึกแผนทดสอบแล้ว');
    },

    removeProject: (projectId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      const project = get().db.projects.find((p) => p.id === projectId);
      if (!project) return fail('ไม่พบโปรเจกต์');
      if (project.ownerId !== user.id) return fail('เฉพาะเจ้าของโปรเจกต์เท่านั้น');
      commit((db) => {
        svcDeleteProject(db, projectId);
      });
      return succeed('ลบโปรเจกต์และข้อมูลที่เกี่ยวข้องแล้ว');
    },

    addTeamMember: (projectId, userId, role) => {
      const user = requireUser();
      if (!user) return { ok: false };
      const project = get().db.projects.find((p) => p.id === projectId);
      if (!project || project.ownerId !== user.id) {
        return fail('เฉพาะเจ้าของโปรเจกต์เท่านั้นที่เพิ่มทีมได้');
      }
      let error: string | undefined;
      commit((db, now) => {
        const result = svcAddTeamMember(db, { projectId, userId, role, now });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('เพิ่มสมาชิกทีมแล้ว', 'สมาชิกจะเห็นกล่องฟีดแบ็กและจัดการรอบได้ (จำลองสิทธิ์)');
    },

    removeTeamMember: (projectId, userId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db) => {
        const result = svcRemoveTeamMember(db, { projectId, userId });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('นำสมาชิกออกจากทีมแล้ว');
    },

    /* --------------------------- participation -------------------------- */

    participate: ({ roundId, message, ndaAccepted }) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let mode: 'joined' | 'applied' = 'joined';
      let error: string | undefined;
      commit((db, now) => {
        const result = requestParticipation(db, {
          userId: user.id,
          roundId,
          message,
          ndaAccepted,
          now,
        });
        if (!result.ok) {
          error = result.error;
          return;
        }
        mode = result.mode;
      });
      if (error) return fail(error);
      pushToast(
        'success',
        mode === 'joined' ? 'เข้าร่วมรอบทดสอบแล้ว 🎉' : 'ส่งใบสมัครแล้ว',
        mode === 'joined' ? 'เริ่มทำเช็กลิสต์ได้เลย' : 'รอการอนุมัติจากนักพัฒนา',
      );
      return { ok: true, data: { mode } };
    },

    decideApplication: (applicationId, decision, note) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcDecideApplication(db, {
          applicationId,
          decision,
          note,
          decidedBy: user.id,
          now,
        });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed(
        decision === 'approved' ? 'อนุมัติผู้ทดสอบแล้ว' : 'ปฏิเสธใบสมัครแล้ว',
        decision === 'approved' ? 'ผู้ทดสอบจะได้รับแจ้งเตือนและเข้าห้องแชทโปรเจกต์' : undefined,
      );
    },

    inviteTester: (roundId, userId, message) => {
      const user = requireUser();
      if (!user) return { ok: false };
      const round = get().db.rounds.find((r) => r.id === roundId);
      if (!round) return fail('ไม่พบรอบทดสอบ');
      let error: string | undefined;
      commit((db, now) => {
        const result = svcInvite(db, {
          projectId: round.projectId,
          roundId,
          userId,
          invitedBy: user.id,
          message,
          now,
        });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('ส่งคำเชิญแล้ว', 'สลับโปรไฟล์ไปยังผู้ทดสอบเพื่อตอบรับ');
    },

    respondInvitation: (invitationId, accept, ndaAccepted) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcRespond(db, { invitationId, accept, ndaAccepted, now });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed(accept ? 'ตอบรับคำเชิญแล้ว' : 'ปฏิเสธคำเชิญแล้ว');
    },

    withdrawApplication: (applicationId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcWithdraw(db, applicationId, now);
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('ถอนใบสมัครแล้ว');
    },

    revokeInvitation: (invitationId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcRevoke(db, invitationId, now);
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('ยกเลิกคำเชิญแล้ว');
    },

    removeParticipant: (membershipId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcRemove(db, membershipId, user.id, now);
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('นำผู้ทดสอบออกจากรอบแล้ว');
    },

    completeParticipation: (membershipId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      let awarded = false;
      commit((db, now) => {
        const result = svcComplete(db, { membershipId, by: user.id, now });
        if (!result.ok) error = result.error;
        else awarded = result.awarded;
      });
      if (error) return fail(error);
      return succeed(
        'จบรอบทดสอบแล้ว 🎉',
        awarded ? 'XP และ credits ถูกบันทึกในบัญชีของคุณ' : 'รอบนี้จบไปแล้วก่อนหน้านี้',
      );
    },

    /* ------------------------------ feedback ---------------------------- */

    toggleTestCase: (testCaseId, done, note) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcToggleTestCase(db, { testCaseId, userId: user.id, done, note, now });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return { ok: true };
    },

    submitBug: (input) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      let bugId = '';
      let resubmitted = false;
      commit((db, now) => {
        const result = saveBugReport(db, { ...input, authorId: user.id }, now);
        if (!result.ok) {
          error = result.error;
          return;
        }
        bugId = result.bug.id;
        resubmitted = result.resubmitted;
      });
      if (error) return fail(error);
      pushToast(
        'success',
        resubmitted ? 'ส่ง Bug ฉบับแก้ไขแล้ว' : 'ส่ง Bug report แล้ว',
        'นักพัฒนาจะได้รับแจ้งเตือน',
      );
      return { ok: true, data: bugId };
    },

    submitReview: (input) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      let reviewId = '';
      let resubmitted = false;
      commit((db, now) => {
        const result = saveReview(db, { ...input, authorId: user.id }, now);
        if (!result.ok) {
          error = result.error;
          return;
        }
        reviewId = result.review.id;
        resubmitted = result.resubmitted;
      });
      if (error) return fail(error);
      pushToast('success', resubmitted ? 'ส่งรีวิวฉบับแก้ไขแล้ว' : 'ส่งรีวิวแล้ว');
      return { ok: true, data: reviewId };
    },

    saveSurvey: ({ surveyId, answers, submit }) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = saveSurveyResponse(db, {
          surveyId,
          userId: user.id,
          answers,
          submit,
          now,
        });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed(submit ? 'ส่งแบบสอบถามแล้ว' : 'บันทึกร่างคำตอบแล้ว');
    },

    decideFeedback: ({ kind, id, status, reason, bonusXp }) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      let granted = false;
      commit((db, now) => {
        const result = svcDecideFeedback(db, {
          kind,
          id,
          status,
          reason,
          bonusXp,
          decidedBy: user.id,
          now,
        });
        if (!result.ok) error = result.error;
        else granted = result.granted;
      });
      if (error) return fail(error);
      const label =
        status === 'accepted'
          ? 'อนุมัติรายการแล้ว'
          : status === 'needs-revision'
            ? 'ขอให้ผู้ทดสอบแก้ไข'
            : 'ปฏิเสธรายการแล้ว';
      return succeed(label, granted ? 'บันทึก XP ให้ผู้ทดสอบแล้ว (ให้รางวัลซ้ำไม่ได้)' : undefined);
    },

    claimMission: (mission, periodKey) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      let reward = { xp: 0, credits: 0 };
      commit((db, now) => {
        const result = claimMissionReward(db, user.id, mission, periodKey, now);
        if (!result.ok) {
          error = result.error;
          return;
        }
        reward = { xp: result.xp, credits: result.credits };
      });
      if (error) return fail(error);
      return succeed(
        'รับรางวัลภารกิจแล้ว 🎯',
        `+${reward.xp} XP และ +${reward.credits} credits`,
      );
    },

    /* -------------------------- messaging/feed -------------------------- */

    sendMessage: (conversationId, body, replyToId = null) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcSendMessage(db, {
          conversationId,
          authorId: user.id,
          body,
          replyToId,
          now,
        });
        if (!result.ok) error = result.error;
        else markConversationRead(db, conversationId, user.id, now);
      });
      if (error) return fail(error);
      return { ok: true };
    },

    updateMessage: (messageId, body) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = editMessage(db, { messageId, authorId: user.id, body, now });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('แก้ไขข้อความแล้ว');
    },

    deleteOwnMessage: (messageId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = deleteMessage(db, { messageId, userId: user.id, now });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('ลบข้อความแล้ว');
    },

    reactToMessage: (messageId, emoji) => {
      const user = requireUser();
      if (!user) return { ok: false };
      commit((db, now) => {
        toggleMessageReaction(db, { messageId, userId: user.id, emoji, now });
      });
      return { ok: true };
    },

    readConversation: (conversationId) => {
      const user = requireUser();
      if (!user) return;
      commit((db, now) => {
        markConversationRead(db, conversationId, user.id, now);
      });
    },

    openDmWith: (userId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      if (user.id === userId) return fail('ไม่สามารถส่งข้อความหาตัวเองได้');
      let conversationId = '';
      commit((db, now) => {
        conversationId = findOrCreateDm(db, user.id, userId, now);
      });
      return { ok: true, data: conversationId };
    },

    createPost: ({ projectId, roundId, kind, body }) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcCreatePost(db, {
          authorId: user.id,
          projectId,
          roundId,
          kind,
          body,
          now,
        });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('โพสต์แล้ว');
    },

    commentOnPost: (postId, body, replyToId = null) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = addPostComment(db, { postId, authorId: user.id, body, replyToId, now });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return { ok: true };
    },

    reactToPost: (postId, emoji) => {
      const user = requireUser();
      if (!user) return;
      commit((db, now) => {
        togglePostReaction(db, { postId, userId: user.id, emoji, now });
      });
    },

    follow: (targetType, targetId) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let following = false;
      commit((db, now) => {
        const result = svcToggleFollow(db, { userId: user.id, targetType, targetId, now });
        following = result.following;
      });
      return { ok: true, data: following };
    },

    publishAnnouncement: (input) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result: { ok: boolean; error?: string; announcement?: Announcement } =
          svcAddAnnouncement(db, { ...input, authorId: user.id, now });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('ประกาศแล้ว', 'ผู้ทดสอบในรอบนี้จะได้รับแจ้งเตือน');
    },

    /* ----------------------------- moderation --------------------------- */

    report: ({ targetType, targetId, reason, details }) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcCreateReport(db, {
          reporterId: user.id,
          targetType,
          targetId,
          reason,
          details,
          now,
        });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('ส่งรายงานแล้ว', 'รายงานถูกเก็บในเครื่องและดูได้ที่หน้าจัดการรายงาน');
    },

    resolveReport: (reportId, status, note) => {
      const user = requireUser();
      if (!user) return { ok: false };
      let error: string | undefined;
      commit((db, now) => {
        const result = svcUpdateReportStatus(db, {
          reportId,
          status,
          note,
          by: user.id,
          now,
        });
        if (!result.ok) error = result.error;
      });
      if (error) return fail(error);
      return succeed('อัปเดตสถานะรายงานแล้ว');
    },

    /* ---------------------------- notifications ------------------------- */

    readNotification: (notificationId) => {
      commit((db) => {
        markNotificationRead(db, notificationId);
      });
    },

    readAllNotifications: () => {
      const user = requireUser();
      if (!user) return;
      commit((db) => {
        markAllNotificationsRead(db, user.id);
      });
    },

    /* ------------------------------ workspace --------------------------- */

    resetWorkspace: () => {
      clearAll();
      const db = createSeedDatabase();
      const settings: AppSettings = {
        ...DEFAULT_SETTINGS,
        activePersonaId: 'u_you',
        role: 'tester',
        seededAt: new Date().toISOString(),
        theme: get().settings.theme,
        reduceMotion: get().settings.reduceMotion,
      };
      const now = new Date();
      ['u_mint', 'u_korn', 'u_fern', 'u_tan', 'u_you'].forEach((id) =>
        syncAchievements(db, id, now),
      );
      const outcome = saveDatabase(db);
      saveSettings(settings);
      set({
        db,
        settings,
        saveError: outcome.ok ? null : outcome.message,
        bootNotice: 'รีเซ็ตข้อมูลกลับเป็นชุดตัวอย่างเริ่มต้นแล้ว',
        storageBytes: storageUsage().bytes,
      });
      return succeed('รีเซ็ตข้อมูลในเครื่องแล้ว');
    },

    importWorkspace: (json) => {
      try {
        const { db } = importBundle(json);
        const settings = { ...get().settings };
        if (!db.users.some((u) => u.id === settings.activePersonaId)) {
          settings.activePersonaId = db.users[0]?.id ?? '';
        }
        const outcome = saveDatabase(db);
        saveSettings(settings);
        set({
          db,
          settings,
          saveError: outcome.ok ? null : outcome.message,
          bootNotice: `นำเข้าข้อมูลสำเร็จ (${db.projects.length} โปรเจกต์, ${db.users.length} โปรไฟล์)`,
          storageBytes: storageUsage().bytes,
        });
        return succeed('นำเข้าข้อมูลสำเร็จ');
      } catch (error) {
        return fail(error instanceof Error ? error.message : 'นำเข้าไม่สำเร็จ');
      }
    },

    exportWorkspace: () => exportBundle(get().db, get().settings),
  };
});

/* Convenience selectors used across the app. */
export function useActiveUser() {
  return useAppStore((state) => state.db.users.find((u) => u.id === state.settings.activePersonaId));
}

export function useRole() {
  return useAppStore((state) => state.settings.role);
}

export function useDb() {
  return useAppStore((state) => state.db);
}

export type { Category, Project, ProjectLinks, ProjectMedia, BetaRound, BugReport, Review, EligibilityRule };
