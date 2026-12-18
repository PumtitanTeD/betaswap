import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { MessageSquare, Plus, Search } from 'lucide-react';
import { cn } from '@/lib/cn';
import { conversationsFor, findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeading,
} from '@/components/ui/primitives';
import { Input } from '@/components/ui/forms';
import { Modal } from '@/components/ui/overlay';
import { ChatThread, ConversationList } from '@/features/messaging/Chat';

export function MessagesPage() {
  const { conversationId } = useParams<{ conversationId?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const openDmWith = useAppStore((state) => state.openDmWith);
  const [newOpen, setNewOpen] = useState(false);
  const [query, setQuery] = useState('');

  const summaries = conversationsFor(db, userId);
  const active = conversationId ? summaries.find((c) => c.conversation.id === conversationId) : undefined;
  const toUserId = searchParams.get('to');

  useEffect(() => {
    if (!toUserId) return;
    const result = openDmWith(toUserId);
    if (result.ok && result.data) {
      const params = new URLSearchParams(searchParams);
      params.delete('to');
      setSearchParams(params, { replace: true });
      navigate(`/messages/${result.data}`, { replace: true });
    }
  }, [toUserId, openDmWith, navigate, searchParams, setSearchParams]);

  const candidates = db.users
    .filter((u) => u.id !== userId)
    .filter((u) => {
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return u.displayName.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q);
    });

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="ชุมชน"
        title="ข้อความ"
        description="DM ระหว่างนักพัฒนาและผู้ทดสอบ และห้องแชทของแต่ละรอบ — ข้อความถูกเก็บในเครื่องและเห็นได้เมื่อสลับโปรไฟล์"
        action={
          <Button variant="primary" onClick={() => setNewOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
            ข้อความใหม่
          </Button>
        }
      />

      <div className="grid gap-3 lg:grid-cols-[20rem_minmax(0,1fr)]">
        <Card className={cn('overflow-hidden', active ? 'hidden lg:block' : 'block')}>
          <div className="border-b border-line px-3 py-2">
            <p className="text-[0.8125rem] font-semibold text-ink">กล่องข้อความ</p>
            <p className="text-[0.625rem] text-ink-3">{summaries.length} การสนทนา</p>
          </div>
          <div className="max-h-[calc(100vh-16rem)] overflow-y-auto">
            <ConversationList
              activeId={conversationId}
              onSelect={(id) => navigate(`/messages/${id}`)}
            />
          </div>
        </Card>

        <Card className={cn('overflow-hidden', active ? 'block' : 'hidden lg:block')}>
          {active ? (
            <>
              <div className="flex items-center gap-2 border-b border-line px-3 py-2 lg:hidden">
                <Button size="sm" variant="ghost" onClick={() => navigate('/messages')}>
                  ← กล่องข้อความ
                </Button>
              </div>
              <ChatThread conversationId={active.conversation.id} />
            </>
          ) : (
            <div className="p-6">
              <EmptyState
                icon={<MessageSquare className="h-5 w-5" />}
                title="เลือกการสนทนา"
                description="เลือกจากรายการด้านซ้าย หรือเริ่ม DM ใหม่กับผู้ทดสอบ/นักพัฒนา"
                action={
                  <Button variant="primary" onClick={() => setNewOpen(true)}>
                    เริ่มการสนทนาใหม่
                  </Button>
                }
              />
            </div>
          )}
        </Card>
      </div>

      <p className="text-center text-[0.6875rem] leading-5 text-ink-3">
        ไม่มีการส่งข้อความผ่านเครือข่าย — ทั้งสองฝ่ายจำลองได้โดยสลับโปรไฟล์ที่ตัวสลับโปรไฟล์ (Local Persona Simulator)
      </p>

      <Modal open={newOpen} onClose={() => setNewOpen(false)} title="เริ่มการสนทนาใหม่" size="sm">
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="ค้นหาชื่อหรือ @handle"
              className="pl-9"
              autoFocus
            />
          </div>
          <ul className="max-h-[18rem] space-y-1 overflow-y-auto">
            {candidates.map((candidate) => (
              <li key={candidate.id}>
                <button
                  type="button"
                  onClick={() => {
                    const result = openDmWith(candidate.id);
                    if (result.ok && result.data) {
                      setNewOpen(false);
                      navigate(`/messages/${result.data}`);
                    }
                  }}
                  className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left hover:bg-surface-3"
                >
                  <Avatar user={candidate} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.8125rem] font-medium text-ink">
                      {candidate.displayName}
                    </span>
                    <span className="block truncate text-[0.625rem] text-ink-3">
                      @{candidate.handle} · {candidate.headline}
                    </span>
                  </span>
                  {candidate.isDemo ? <Badge tone="neutral">DEMO</Badge> : null}
                </button>
              </li>
            ))}
          </ul>
          <p className="text-[0.625rem] text-ink-3">
            กำลังส่งในนาม {findUser(db, userId)?.displayName} — สลับโปรไฟล์เพื่ออ่านอีกฝั่ง
          </p>
        </div>
      </Modal>
    </div>
  );
}
