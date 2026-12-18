import type { Database, ID, Notification, NotificationKind } from '@/domain/types';

/** Notification writer — every in-app notice is a persisted, clickable record. */

export interface NotifyInput {
  userId: ID;
  kind: NotificationKind;
  title: string;
  body: string;
  link: string;
}

export function notify(db: Database, input: NotifyInput, now = new Date()): Notification {
  const entry: Notification = {
    id: `n_${now.getTime()}_${Math.random().toString(36).slice(2, 8)}`,
    userId: input.userId,
    kind: input.kind,
    title: input.title,
    body: input.body,
    link: input.link,
    read: false,
    createdAt: now.toISOString(),
  };
  db.notifications.push(entry);
  return entry;
}

export function notifyMany(db: Database, userIds: ID[], input: Omit<NotifyInput, 'userId'>, now = new Date()): void {
  const unique = Array.from(new Set(userIds));
  unique.forEach((userId) => notify(db, { ...input, userId }, now));
}

export function markNotificationRead(db: Database, notificationId: ID): void {
  const entry = db.notifications.find((n) => n.id === notificationId);
  if (entry) entry.read = true;
}

export function markAllNotificationsRead(db: Database, userId: ID): void {
  db.notifications.forEach((n) => {
    if (n.userId === userId) n.read = true;
  });
}
