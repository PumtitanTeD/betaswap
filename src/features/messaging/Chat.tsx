import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerUpLeft,
  Flag,
  MessageSquare,
  Send,
  Trash2,
  Pencil,
  X,
  Hash,
  Info,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/date';
import type { LocalUser, Message } from '@/domain/types';
import { conversationsFor, displayName, findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Avatar, Badge, Button, EmptyState, IconButton } from '@/components/ui/primitives';
import { Textarea } from '@/components/ui/forms';
import { RichText } from '@/components/ui/RichText';
import { ReportDialog } from '@/features/moderation/ReportDialog';

const QUICK_REACTIONS = ['👍', '❤️', '🔥', '👀', '🙌'];

export function ChatThread({
  conversationId,
  emptyLabel = 'ยังไม่มีข้อความ เริ่มบทสนทนาได้เลย',
  compact = false,
}: {
  conversationId: string;
  emptyLabel?: string;
  compact?: boolean;
}) {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const sendMessage = useAppStore((state) => state.sendMessage);
  const updateMessage = useAppStore((state) => state.updateMessage);
  const deleteOwnMessage = useAppStore((state) => state.deleteOwnMessage);
  const reactToMessage = useAppStore((state) => state.reactToMessage);
  const readConversation = useAppStore((state) => state.readConversation);

  const [body, setBody] = useState('');
  const [replyTo, setReplyTo] = useState<Message | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingBody, setEditingBody] = useState('');
  const [reportTarget, setReportTarget] = useState<Message | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const conversation = db.conversations.find((c) => c.id === conversationId);
  const messages = useMemo(
    () =>
      db.messages
        .filter((m) => m.conversationId === conversationId)
        .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt)),
    [db.messages, conversationId],
  );

  useEffect(() => {
    readConversation(conversationId);
  }, [conversationId, readConversation, messages.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: 'end', behavior: 'smooth' });
  }, [messages.length]);

  if (!conversation) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-5 w-5" />}
        title="ไม่พบการสนทนา"
        description="การสนทนานี้อาจถูกปิดหรือคุณไม่มีสิทธิ์เข้าถึงในการจำลองสิทธิ์นี้"
      />
    );
  }

  const participants = conversation.participantIds
    .map((id) => findUser(db, id))
    .filter((u): u is LocalUser => !!u);

  const submit = () => {
    if (body.trim().length === 0) return;
    const result = sendMessage(conversationId, body, replyTo?.id ?? null);
    if (result.ok) {
      setBody('');
      setReplyTo(null);
    }
  };

  return (
    <div className="flex min-h-0 flex-col">
      {!compact ? (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-3">
          <div className="min-w-0">
            <h2 className="flex items-center gap-1.5 truncate text-sm font-semibold text-ink">
              {conversation.kind === 'project' ? (
                <Hash className="h-3.5 w-3.5 text-ink-3" />
              ) : null}
              {conversation.title}
            </h2>
            <p className="mt-0.5 truncate text-[0.6875rem] text-ink-3">
              {participants.map((p) => p.displayName).join(' · ')}
            </p>
          </div>
          <Badge tone="neutral">
            {conversation.kind === 'project' ? 'แชทโปรเจกต์' : 'Direct message'}
          </Badge>
        </div>
      ) : null}

      <div
        className={cn(
          'min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4',
          compact ? 'max-h-[22rem]' : 'max-h-[calc(100vh-19rem)]',
        )}
      >
        {messages.length === 0 ? (
          <p className="py-8 text-center text-xs text-ink-3">{emptyLabel}</p>
        ) : null}

        {messages.map((message) => {
          const author = findUser(db, message.authorId);
          const mine = message.authorId === userId;
          const reactions = db.messageReactions.filter((r) => r.messageId === message.id);
          const grouped = reactions.reduce<Record<string, { count: number; mine: boolean }>>(
            (acc, reaction) => {
              const current = acc[reaction.emoji] ?? { count: 0, mine: false };
              acc[reaction.emoji] = {
                count: current.count + 1,
                mine: current.mine || reaction.userId === userId,
              };
              return acc;
            },
            {},
          );
          const parent = message.replyToId
            ? db.messages.find((m) => m.id === message.replyToId)
            : null;

          return (
            <div
              key={message.id}
              className={cn('group flex gap-2.5', mine && 'flex-row-reverse')}
            >
              <Avatar user={author} size="sm" />
              <div className={cn('min-w-0 max-w-[85%]', mine && 'items-end text-right')}>
                <div
                  className={cn(
                    'flex items-center gap-1.5 text-[0.6875rem] text-ink-3',
                    mine && 'justify-end',
                  )}
                >
                  <span className="font-medium text-ink-2">{author?.displayName ?? 'ไม่ทราบ'}</span>
                  {author?.isDemo ? <Badge tone="neutral">DEMO</Badge> : null}
                  <span>{timeAgo(message.createdAt)}</span>
                  {message.editedAt ? <span className="italic">· แก้ไขแล้ว</span> : null}
                </div>

                {parent && !message.deletedAt ? (
                  <div
                    className={cn(
                      'mt-1 rounded-lg border-l-2 border-line bg-surface-2 px-2 py-1 text-[0.6875rem] leading-4 text-ink-3',
                      mine ? 'text-left' : '',
                    )}
                  >
                    <span className="font-medium text-ink-2">
                      {displayName(db, parent.authorId)}:
                    </span>{' '}
                    {parent.body.slice(0, 90)}
                    {parent.body.length > 90 ? '…' : ''}
                  </div>
                ) : null}

                {editingId === message.id ? (
                  <div className="mt-1 space-y-1.5">
                    <Textarea
                      rows={2}
                      value={editingBody}
                      onChange={(event) => setEditingBody(event.target.value)}
                    />
                    <div className="flex justify-end gap-1.5">
                      <Button size="sm" variant="ghost" onClick={() => setEditingId(null)}>
                        ยกเลิก
                      </Button>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => {
                          const result = updateMessage(message.id, editingBody);
                          if (result.ok) setEditingId(null);
                        }}
                      >
                        บันทึก
                      </Button>
                    </div>
                  </div>
                ) : (
                  <div
                    className={cn(
                      'mt-1 whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-[0.8125rem] leading-6',
                      mine
                        ? 'rounded-tr-sm bg-brand text-white'
                        : 'rounded-tl-sm bg-surface-3 text-ink',
                      message.deletedAt && 'italic opacity-60',
                    )}
                  >
                    {message.deletedAt ? 'ข้อความถูกลบ' : <RichText text={message.body} />}
                  </div>
                )}

                {Object.keys(grouped).length > 0 ? (
                  <div className={cn('mt-1 flex flex-wrap gap-1', mine && 'justify-end')}>
                    {Object.entries(grouped).map(([emoji, info]) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => reactToMessage(message.id, emoji)}
                        className={cn(
                          'inline-flex items-center gap-1 rounded-full border px-1.5 py-0.5 text-[0.625rem]',
                          info.mine
                            ? 'border-brand/40 bg-brand-soft text-brand-ink'
                            : 'border-line bg-surface text-ink-2',
                        )}
                        aria-label={`${emoji} ${info.count} คน`}
                      >
                        {emoji} {info.count}
                      </button>
                    ))}
                  </div>
                ) : null}

                {!message.deletedAt ? (
                  <div
                    className={cn(
                      'mt-1 flex items-center gap-0.5 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100',
                      mine && 'justify-end',
                    )}
                  >
                    <IconButton
                      size="sm"
                      label="ตอบกลับข้อความนี้"
                      onClick={() => setReplyTo(message)}
                    >
                      <CornerUpLeft className="h-3 w-3" />
                    </IconButton>
                    <div className="flex items-center">
                      {QUICK_REACTIONS.slice(0, 3).map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          aria-label={`ตอบโต้ด้วย ${emoji}`}
                          onClick={() => reactToMessage(message.id, emoji)}
                          className="rounded px-0.5 text-xs opacity-70 hover:opacity-100"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                    {mine ? (
                      <>
                        <IconButton
                          size="sm"
                          label="แก้ไขข้อความ"
                          onClick={() => {
                            setEditingId(message.id);
                            setEditingBody(message.body);
                          }}
                        >
                          <Pencil className="h-3 w-3" />
                        </IconButton>
                        <IconButton
                          size="sm"
                          label="ลบข้อความ"
                          onClick={() => deleteOwnMessage(message.id)}
                        >
                          <Trash2 className="h-3 w-3" />
                        </IconButton>
                      </>
                    ) : (
                      <IconButton
                        size="sm"
                        label="รายงานข้อความนี้"
                        onClick={() => setReportTarget(message)}
                      >
                        <Flag className="h-3 w-3" />
                      </IconButton>
                    )}
                  </div>
                ) : null}
              </div>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <div className="border-t border-line p-3">
        {replyTo ? (
          <div className="mb-2 flex items-start justify-between gap-2 rounded-lg border border-line bg-surface-2 px-2.5 py-1.5">
            <div className="min-w-0 text-[0.6875rem] leading-4 text-ink-3">
              <span className="font-medium text-ink-2">ตอบกลับ {displayName(db, replyTo.authorId)}</span>
              <p className="truncate">{replyTo.body}</p>
            </div>
            <IconButton size="sm" label="ยกเลิกการตอบกลับ" onClick={() => setReplyTo(null)}>
              <X className="h-3 w-3" />
            </IconButton>
          </div>
        ) : null}
        <div className="flex items-end gap-2">
          <Textarea
            rows={1}
            value={body}
            onChange={(event) => setBody(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                submit();
              }
            }}
            placeholder="พิมพ์ข้อความ… ใช้ @handle เพื่อกล่าวถึง"
            aria-label="พิมพ์ข้อความ"
            className="max-h-32 min-h-[2.5rem] resize-none py-2"
            maxLength={2000}
          />
          <Button
            variant="primary"
            className="h-10 shrink-0"
            onClick={submit}
            disabled={body.trim().length === 0}
            leftIcon={<Send className="h-3.5 w-3.5" />}
          >
            ส่ง
          </Button>
        </div>
        <p className="mt-1.5 flex items-center gap-1 text-[0.625rem] text-ink-3">
          <Info className="h-3 w-3" />
          ข้อความถูกเก็บในเครื่องนี้และเห็นได้เมื่อสลับโปรไฟล์ — ไม่มีการส่งผ่านเครือข่าย
        </p>
      </div>

      <ReportDialog
        open={!!reportTarget}
        onClose={() => setReportTarget(null)}
        targetType="message"
        targetId={reportTarget?.id ?? ''}
        targetLabel={`ข้อความของ ${displayName(db, reportTarget?.authorId)}`}
      />
    </div>
  );
}

export function ConversationList({
  activeId,
  onSelect,
}: {
  activeId?: string;
  onSelect: (id: string) => void;
}) {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const summaries = conversationsFor(db, userId);

  if (summaries.length === 0) {
    return (
      <EmptyState
        icon={<MessageSquare className="h-5 w-5" />}
        title="ยังไม่มีการสนทนา"
        description="เริ่ม DM จากหน้าโปรไฟล์ของผู้ทดสอบหรือนักพัฒนา"
      />
    );
  }

  return (
    <ul className="divide-y divide-line">
      {summaries.map((summary) => {
        const last = db.messages
          .filter((m) => m.conversationId === summary.conversation.id)
          .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))[0];
        const others = summary.participants.filter((p) => p.id !== userId);
        return (
          <li key={summary.conversation.id}>
            <button
              type="button"
              onClick={() => onSelect(summary.conversation.id)}
              className={cn(
                'flex w-full items-start gap-2.5 px-3 py-3 text-left transition-colors hover:bg-surface-3',
                activeId === summary.conversation.id && 'bg-brand-soft/60',
              )}
            >
              {summary.conversation.kind === 'project' ? (
                <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-3 text-ink-2">
                  <Hash className="h-4 w-4" />
                </span>
              ) : (
                <Avatar user={others[0]} size="sm" />
              )}
              <span className="min-w-0 flex-1">
                <span className="flex items-center justify-between gap-2">
                  <span className="truncate text-[0.8125rem] font-medium text-ink">
                    {summary.title}
                  </span>
                  {summary.unread > 0 ? (
                    <span className="flex h-4 min-w-4 shrink-0 items-center justify-center rounded-full bg-brand px-1 text-[0.5625rem] font-bold text-white">
                      {summary.unread}
                    </span>
                  ) : null}
                </span>
                <span className="mt-0.5 block truncate text-[0.6875rem] text-ink-3">
                  {last ? `${displayName(db, last.authorId)}: ${last.body}` : 'ยังไม่มีข้อความ'}
                </span>
              </span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
