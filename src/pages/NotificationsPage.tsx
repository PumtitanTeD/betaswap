import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CheckCheck } from 'lucide-react';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/date';
import { findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Badge, Button, Card, EmptyState, SectionHeading } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/forms';

const KIND_LABEL: Record<string, string> = {
  application: 'ใบสมัคร',
  invitation: 'คำเชิญ',
  feedback: 'ฟีดแบ็ก',
  decision: 'ผลตรวจ',
  message: 'ข้อความ',
  mention: 'กล่าวถึง',
  reward: 'รางวัล',
  achievement: 'Achievement',
  mission: 'ภารกิจ',
  announcement: 'ประกาศ',
  system: 'ระบบ',
};

export function NotificationsPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const readNotification = useAppStore((state) => state.readNotification);
  const readAll = useAppStore((state) => state.readAllNotifications);
  const navigate = useNavigate();
  const [filter, setFilter] = useState<'all' | 'unread'>('all');

  const mine = db.notifications
    .filter((n) => n.userId === userId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  const shown = filter === 'unread' ? mine.filter((n) => !n.read) : mine;
  const user = findUser(db, userId);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <SectionHeading
        eyebrow="กล่องข้อความ"
        title="การแจ้งเตือน"
        description={`การแจ้งเตือนของ ${user?.displayName ?? 'โปรไฟล์นี้'} — แยกตามโปรไฟล์และไม่มีการส่งอีเมลหรือ push จริง`}
        action={
          <Button variant="secondary" onClick={readAll} leftIcon={<CheckCheck className="h-4 w-4" />}>
            อ่านทั้งหมด
          </Button>
        }
      />

      <SegmentedControl
        ariaLabel="ตัวกรองการแจ้งเตือน"
        value={filter}
        onChange={setFilter}
        options={[
          { value: 'all', label: `ทั้งหมด (${mine.length})` },
          { value: 'unread', label: `ยังไม่อ่าน (${mine.filter((n) => !n.read).length})` },
        ]}
      />

      {shown.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-5 w-5" />}
          title={filter === 'unread' ? 'อ่านครบทุกแล้ว' : 'ยังไม่มีการแจ้งเตือน'}
          description="เมื่อมีใบสมัคร ผลตรวจฟีดแบ็ก หรือข้อความใหม่ จะแสดงที่นี่"
        />
      ) : (
        <Card className="overflow-hidden">
          <ul className="divide-y divide-line">
            {shown.map((notification) => (
              <li key={notification.id}>
                <button
                  type="button"
                  onClick={() => {
                    readNotification(notification.id);
                    if (notification.link) navigate(notification.link);
                  }}
                  className={cn(
                    'flex w-full items-start gap-3 px-4 py-3.5 text-left transition-colors hover:bg-surface-3',
                    !notification.read && 'bg-brand-soft/40',
                  )}
                >
                  <span
                    className={cn(
                      'mt-1 h-2 w-2 shrink-0 rounded-full',
                      notification.read ? 'bg-line' : 'bg-brand',
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[0.8125rem] font-medium text-ink">
                        {notification.title}
                      </span>
                      <Badge tone="neutral">{KIND_LABEL[notification.kind] ?? notification.kind}</Badge>
                      {!notification.read ? <Badge tone="brand">ใหม่</Badge> : null}
                    </span>
                    <span className="mt-1 block text-xs leading-5 text-ink-2">
                      {notification.body}
                    </span>
                    <span className="mt-1 block text-[0.625rem] text-ink-3">
                      {timeAgo(notification.createdAt)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>
      )}

      <p className="text-center text-[0.6875rem] leading-5 text-ink-3">
        การแจ้งเตือนถูกสร้างจากกิจกรรมในเครื่องเท่านั้น — ไม่มีความพยายามส่งอีเมลหรือ push ไปยังผู้ใช้จริง
      </p>
    </div>
  );
}
