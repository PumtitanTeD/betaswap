import { newId } from '@/lib/id';
import type {
  Announcement,
  Database,
  ID,
  Message,
  MessageReaction,
  Post,
  PostComment,
  PostKind,
  ReportStatus,
  ReportTargetType,
  UserReport,
} from '@/domain/types';
import { notify, notifyMany } from './notify';

/* ------------------------------------------------------------------ */
/* Direct messages & project chat                                      */
/* ------------------------------------------------------------------ */

export function parseMentions(db: Database, body: string): ID[] {
  const handles = new Set<string>();
  const regex = /@([a-z0-9_]{2,32})/gi;
  let match = regex.exec(body);
  while (match) {
    handles.add(match[1].toLowerCase());
    match = regex.exec(body);
  }
  if (handles.size === 0) return [];
  return db.users
    .filter((u) => handles.has(u.handle.toLowerCase()))
    .map((u) => u.id);
}

export function canAccessConversation(db: Database, conversationId: ID, userId: ID): boolean {
  const conversation = db.conversations.find((c) => c.id === conversationId);
  if (!conversation) return false;
  if (!conversation.participantIds.includes(userId)) return false;
  if (conversation.kind === 'project' && conversation.projectId) {
    const project = db.projects.find((p) => p.id === conversation.projectId);
    if (!project) return false;
    if (project.ownerId === userId) return true;
    if (db.team.some((t) => t.projectId === project.id && t.userId === userId)) return true;
    return db.memberships.some(
      (m) =>
        m.userId === userId &&
        m.roundId === conversation.roundId &&
        (m.status === 'active' || m.status === 'completed'),
    );
  }
  return true;
}

export function findOrCreateDm(db: Database, a: ID, b: ID, now: Date): string {
  if (a === b) throw new Error('ไม่สามารถสร้าง DM กับตัวเองได้');
  const existing = db.conversations.find(
    (c) =>
      c.kind === 'dm' &&
      c.participantIds.length === 2 &&
      c.participantIds.includes(a) &&
      c.participantIds.includes(b),
  );
  if (existing) return existing.id;
  const userA = db.users.find((u) => u.id === a);
  const userB = db.users.find((u) => u.id === b);
  const conversation = {
    id: newId('c'),
    kind: 'dm' as const,
    projectId: null,
    roundId: null,
    title: `${userA?.displayName ?? 'ผู้ใช้'} ↔ ${userB?.displayName ?? 'ผู้ใช้'}`,
    participantIds: [a, b],
    createdAt: now.toISOString(),
    updatedAt: now.toISOString(),
    lastMessageAt: null,
  };
  db.conversations.push(conversation);
  return conversation.id;
}

export function sendMessage(
  db: Database,
  input: { conversationId: ID; authorId: ID; body: string; replyToId: ID | null; now: Date },
): { ok: true; message: Message } | { ok: false; error: string } {
  const conversation = db.conversations.find((c) => c.id === input.conversationId);
  if (!conversation) return { ok: false, error: 'ไม่พบการสนทนา' };
  if (!canAccessConversation(db, conversation.id, input.authorId)) {
    return { ok: false, error: 'คุณไม่มีสิทธิ์ส่งข้อความในการสนทนานี้ (จำลองสิทธิ์)' };
  }
  const body = input.body.trim();
  if (body.length === 0) return { ok: false, error: 'พิมพ์ข้อความก่อนส่ง' };
  if (body.length > 2000) return { ok: false, error: 'ข้อความยาวเกิน 2000 ตัวอักษร' };

  if (input.replyToId) {
    const parent = db.messages.find((m) => m.id === input.replyToId);
    if (!parent || parent.conversationId !== conversation.id) {
      return { ok: false, error: 'ข้อความที่ตอบกลับไม่ถูกต้อง' };
    }
  }

  const mentions = parseMentions(db, body);
  const message: Message = {
    id: newId('msg'),
    conversationId: conversation.id,
    authorId: input.authorId,
    body,
    replyToId: input.replyToId,
    mentions,
    createdAt: input.now.toISOString(),
    editedAt: null,
    deletedAt: null,
  };
  db.messages.push(message);
  conversation.lastMessageAt = message.createdAt;
  conversation.updatedAt = message.createdAt;

  const author = db.users.find((u) => u.id === input.authorId);
  const link =
    conversation.kind === 'project' && conversation.projectId
      ? `/projects/${conversation.projectId}/chat`
      : `/messages/${conversation.id}`;

  notifyMany(
    db,
    conversation.participantIds.filter((p) => p !== input.authorId),
    {
      kind: 'message',
      title:
        conversation.kind === 'dm'
          ? `ข้อความใหม่จาก ${author?.displayName ?? 'ผู้ใช้'}`
          : `ข้อความใหม่ใน ${conversation.title}`,
      body: body.length > 120 ? `${body.slice(0, 119)}…` : body,
      link,
    },
    input.now,
  );
  mentions
    .filter((id) => id !== input.authorId)
    .forEach((mentionId) => {
      notify(
        db,
        {
          userId: mentionId,
          kind: 'mention',
          title: `${author?.displayName ?? 'มีคน'} กล่าวถึงคุณ`,
          body: body.length > 120 ? `${body.slice(0, 119)}…` : body,
          link,
        },
        input.now,
      );
    });
  return { ok: true, message };
}

export function editMessage(
  db: Database,
  input: { messageId: ID; authorId: ID; body: string; now: Date },
): { ok: boolean; error?: string } {
  const message = db.messages.find((m) => m.id === input.messageId);
  if (!message) return { ok: false, error: 'ไม่พบข้อความ' };
  if (message.authorId !== input.authorId) return { ok: false, error: 'แก้ไขได้เฉพาะข้อความของคุณ' };
  const body = input.body.trim();
  if (body.length === 0) return { ok: false, error: 'ข้อความว่างเปล่า' };
  message.body = body;
  message.mentions = parseMentions(db, body);
  message.editedAt = input.now.toISOString();
  return { ok: true };
}

export function deleteMessage(
  db: Database,
  input: { messageId: ID; userId: ID; now: Date },
): { ok: boolean; error?: string } {
  const message = db.messages.find((m) => m.id === input.messageId);
  if (!message) return { ok: false, error: 'ไม่พบข้อความ' };
  if (message.authorId !== input.userId) return { ok: false, error: 'ลบได้เฉพาะข้อความของคุณ' };
  message.deletedAt = input.now.toISOString();
  message.body = '';
  return { ok: true };
}

export function toggleMessageReaction(
  db: Database,
  input: { messageId: ID; userId: ID; emoji: string; now: Date },
): { ok: boolean } {
  const message = db.messages.find((m) => m.id === input.messageId);
  if (!message) return { ok: false };
  if (!canAccessConversation(db, message.conversationId, input.userId)) return { ok: false };
  const existing = db.messageReactions.find(
    (r) => r.messageId === input.messageId && r.userId === input.userId && r.emoji === input.emoji,
  );
  if (existing) {
    db.messageReactions = db.messageReactions.filter((r) => r.id !== existing.id);
    return { ok: true };
  }
  const reaction: MessageReaction = {
    id: newId('mr'),
    messageId: input.messageId,
    userId: input.userId,
    emoji: input.emoji,
    createdAt: input.now.toISOString(),
  };
  db.messageReactions.push(reaction);
  return { ok: true };
}

export function markConversationRead(
  db: Database,
  conversationId: ID,
  userId: ID,
  now: Date,
): void {
  const existing = db.readReceipts.find(
    (r) => r.conversationId === conversationId && r.userId === userId,
  );
  if (existing) {
    existing.lastReadAt = now.toISOString();
  } else {
    db.readReceipts.push({
      id: newId('rr'),
      conversationId,
      userId,
      lastReadAt: now.toISOString(),
    });
  }
}

export function unreadMessageCount(db: Database, conversationId: ID, userId: ID): number {
  const receipt = db.readReceipts.find(
    (r) => r.conversationId === conversationId && r.userId === userId,
  );
  const lastRead = receipt ? Date.parse(receipt.lastReadAt) : 0;
  return db.messages.filter(
    (m) =>
      m.conversationId === conversationId &&
      m.authorId !== userId &&
      !m.deletedAt &&
      Date.parse(m.createdAt) > lastRead,
  ).length;
}

/* ------------------------------------------------------------------ */
/* Community feed                                                      */
/* ------------------------------------------------------------------ */

export function createPost(
  db: Database,
  input: {
    authorId: ID;
    projectId: ID | null;
    roundId: ID | null;
    kind: PostKind;
    body: string;
    now: Date;
  },
): { ok: true; post: Post } | { ok: false; error: string } {
  const body = input.body.trim();
  if (body.length < 10) return { ok: false, error: 'ข้อความโพสต์ต้องมีอย่างน้อย 10 ตัวอักษร' };
  if (body.length > 2000) return { ok: false, error: 'ข้อความยาวเกิน 2000 ตัวอักษร' };
  if (input.projectId) {
    const project = db.projects.find((p) => p.id === input.projectId);
    if (!project) return { ok: false, error: 'ไม่พบโปรเจกต์' };
    const isOwner = project.ownerId === input.authorId;
    const isMember = db.memberships.some(
      (m) => m.projectId === project.id && m.userId === input.authorId && m.status !== 'removed',
    );
    if (!isOwner && !isMember) {
      return { ok: false, error: 'ต้องเป็นเจ้าของหรือผู้ทดสอบของโปรเจกต์ก่อนโพสต์' };
    }
  }
  const post: Post = {
    id: newId('post'),
    authorId: input.authorId,
    projectId: input.projectId,
    roundId: input.roundId,
    kind: input.kind,
    body,
    createdAt: input.now.toISOString(),
    updatedAt: input.now.toISOString(),
    pinned: false,
  };
  db.posts.push(post);
  return { ok: true, post };
}

export function addPostComment(
  db: Database,
  input: { postId: ID; authorId: ID; body: string; replyToId: ID | null; now: Date },
): { ok: true; comment: PostComment } | { ok: false; error: string } {
  const post = db.posts.find((p) => p.id === input.postId);
  if (!post) return { ok: false, error: 'ไม่พบโพสต์' };
  const body = input.body.trim();
  if (body.length < 1) return { ok: false, error: 'พิมพ์ความคิดเห็นก่อนส่ง' };
  if (body.length > 1000) return { ok: false, error: 'ความคิดเห็นยาวเกิน 1000 ตัวอักษร' };
  const mentions = parseMentions(db, body);
  const comment: PostComment = {
    id: newId('pc'),
    postId: post.id,
    authorId: input.authorId,
    body,
    replyToId: input.replyToId,
    mentions,
    createdAt: input.now.toISOString(),
  };
  db.postComments.push(comment);
  const author = db.users.find((u) => u.id === input.authorId);
  if (post.authorId !== input.authorId) {
    notify(
      db,
      {
        userId: post.authorId,
        kind: 'mention',
        title: `${author?.displayName ?? 'มีคน'} แสดงความคิดเห็นในโพสต์ของคุณ`,
        body: body.length > 120 ? `${body.slice(0, 119)}…` : body,
        link: `/feed/${post.id}`,
      },
      input.now,
    );
  }
  mentions
    .filter((id) => id !== input.authorId && id !== post.authorId)
    .forEach((mentionId) =>
      notify(
        db,
        {
          userId: mentionId,
          kind: 'mention',
          title: `${author?.displayName ?? 'มีคน'} กล่าวถึงคุณ`,
          body: body.length > 120 ? `${body.slice(0, 119)}…` : body,
          link: `/feed/${post.id}`,
        },
        input.now,
      ),
    );
  return { ok: true, comment };
}

export function togglePostReaction(
  db: Database,
  input: { postId: ID; userId: ID; emoji: string; now: Date },
): void {
  const existing = db.postReactions.find(
    (r) => r.postId === input.postId && r.userId === input.userId && r.emoji === input.emoji,
  );
  if (existing) {
    db.postReactions = db.postReactions.filter((r) => r.id !== existing.id);
    return;
  }
  db.postReactions.push({
    id: newId('pr'),
    postId: input.postId,
    userId: input.userId,
    emoji: input.emoji,
    createdAt: input.now.toISOString(),
  });
}

export function toggleFollow(
  db: Database,
  input: { userId: ID; targetType: 'project' | 'user'; targetId: ID; now: Date },
): { following: boolean } {
  const existing = db.follows.find(
    (f) =>
      f.userId === input.userId &&
      f.targetType === input.targetType &&
      f.targetId === input.targetId,
  );
  if (existing) {
    db.follows = db.follows.filter((f) => f.id !== existing.id);
    return { following: false };
  }
  db.follows.push({
    id: newId('f'),
    userId: input.userId,
    targetType: input.targetType,
    targetId: input.targetId,
    createdAt: input.now.toISOString(),
  });
  return { following: true };
}

export function addAnnouncement(
  db: Database,
  input: {
    projectId: ID;
    roundId: ID | null;
    authorId: ID;
    title: string;
    body: string;
    pinned: boolean;
    now: Date;
  },
): { ok: true; announcement: Announcement } | { ok: false; error: string } {
  if (input.title.trim().length < 4) return { ok: false, error: 'หัวข้อประกาศสั้นเกินไป' };
  if (input.body.trim().length < 10) return { ok: false, error: 'เนื้อหาประกาศสั้นเกินไป' };
  const project = db.projects.find((p) => p.id === input.projectId);
  if (!project) return { ok: false, error: 'ไม่พบโปรเจกต์' };
  if (project.ownerId !== input.authorId && !db.team.some((t) => t.projectId === project.id && t.userId === input.authorId)) {
    return { ok: false, error: 'เฉพาะทีมโปรเจกต์เท่านั้นที่ประกาศได้' };
  }
  const announcement: Announcement = {
    id: newId('ann'),
    projectId: input.projectId,
    roundId: input.roundId,
    authorId: input.authorId,
    title: input.title.trim(),
    body: input.body.trim(),
    pinned: input.pinned,
    createdAt: input.now.toISOString(),
  };
  db.announcements.push(announcement);

  const recipients = new Set<ID>();
  db.memberships
    .filter(
      (m) =>
        m.projectId === project.id &&
        m.status !== 'removed' &&
        (input.roundId === null || m.roundId === input.roundId),
    )
    .forEach((m) => recipients.add(m.userId));
  notifyMany(
    db,
    Array.from(recipients),
    {
      kind: 'announcement',
      title: `ประกาศใหม่ใน ${project.title}`,
      body: announcement.title,
      link: `/projects/${project.id}`,
    },
    input.now,
  );
  return { ok: true, announcement };
}

/* ------------------------------------------------------------------ */
/* Reports / moderation                                                */
/* ------------------------------------------------------------------ */

export function createReport(
  db: Database,
  input: {
    reporterId: ID;
    targetType: ReportTargetType;
    targetId: ID;
    reason: string;
    details: string;
    now: Date;
  },
): { ok: true; report: UserReport } | { ok: false; error: string } {
  if (input.reason.trim().length < 3) return { ok: false, error: 'กรุณาเลือกหรือระบุเหตุผล' };
  const duplicate = db.reports.find(
    (r) =>
      r.reporterId === input.reporterId &&
      r.targetType === input.targetType &&
      r.targetId === input.targetId &&
      r.status === 'open',
  );
  if (duplicate) return { ok: false, error: 'คุณรายงานรายการนี้ไว้แล้ว และยังอยู่ระหว่างตรวจสอบ' };

  let targetLabel = 'ไม่ทราบเป้าหมาย';
  if (input.targetType === 'project') {
    targetLabel = `โปรเจกต์ ${db.projects.find((p) => p.id === input.targetId)?.title ?? ''}`;
  } else if (input.targetType === 'profile') {
    targetLabel = `โปรไฟล์ @${db.users.find((u) => u.id === input.targetId)?.handle ?? ''}`;
  } else if (input.targetType === 'message') {
    const message = db.messages.find((m) => m.id === input.targetId);
    const author = db.users.find((u) => u.id === message?.authorId);
    targetLabel = `ข้อความของ @${author?.handle ?? 'ไม่ทราบ'}`;
  } else {
    targetLabel = 'โพสต์ในฟีด';
  }

  const report: UserReport = {
    id: newId('report'),
    reporterId: input.reporterId,
    targetType: input.targetType,
    targetId: input.targetId,
    targetLabel,
    reason: input.reason.trim(),
    details: input.details.trim(),
    status: 'open',
    createdAt: input.now.toISOString(),
    resolvedAt: null,
    resolvedBy: null,
    resolutionNote: '',
  };
  db.reports.push(report);
  return { ok: true, report };
}

export function updateReportStatus(
  db: Database,
  input: { reportId: ID; status: ReportStatus; note: string; by: ID; now: Date },
): { ok: boolean; error?: string } {
  const report = db.reports.find((r) => r.id === input.reportId);
  if (!report) return { ok: false, error: 'ไม่พบรายงาน' };
  report.status = input.status;
  report.resolutionNote = input.note.trim();
  report.resolvedBy = input.status === 'open' ? null : input.by;
  report.resolvedAt =
    input.status === 'open' || input.status === 'reviewing' ? null : input.now.toISOString();
  if (report.reporterId !== input.by) {
    notify(
      db,
      {
        userId: report.reporterId,
        kind: 'system',
        title: 'รายงานของคุณมีอัปเดต',
        body: `${report.targetLabel} — สถานะ: ${statusLabel(input.status)}`,
        link: '/moderation',
      },
      input.now,
    );
  }
  return { ok: true };
}

export function statusLabel(status: ReportStatus): string {
  switch (status) {
    case 'open':
      return 'รอตรวจสอบ';
    case 'reviewing':
      return 'กำลังตรวจสอบ';
    case 'resolved':
      return 'จัดการแล้ว';
    case 'dismissed':
      return 'ปิดรายงาน';
  }
}
