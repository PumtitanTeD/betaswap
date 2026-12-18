import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CornerUpLeft, Flag, MessageCircle, Send } from 'lucide-react';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/date';
import type { Post, PostKind } from '@/domain/types';
import { displayName, findProject, findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Avatar, Badge, Button, DemoBadge } from '@/components/ui/primitives';
import { Textarea } from '@/components/ui/forms';
import { RichText } from '@/components/ui/RichText';
import { ReportDialog } from '@/features/moderation/ReportDialog';

const KIND_LABELS: Record<PostKind, { label: string; tone: 'neutral' | 'ok' | 'brand' | 'warn' }> = {
  update: { label: 'อัปเดต', tone: 'brand' },
  launch: { label: 'เปิดตัว Beta', tone: 'ok' },
  discussion: { label: 'แลกเปลี่ยน', tone: 'neutral' },
  milestone: { label: 'Milestone', tone: 'warn' },
  question: { label: 'คำถาม', tone: 'neutral' },
};

const REACTION_SET = ['👏', '🔥', '💡', '🐛'];

export function PostCard({ post, showComments = true }: { post: Post; showComments?: boolean }) {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const reactToPost = useAppStore((state) => state.reactToPost);
  const commentOnPost = useAppStore((state) => state.commentOnPost);

  const [commentOpen, setCommentOpen] = useState(false);
  const [commentBody, setCommentBody] = useState('');
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [reportOpen, setReportOpen] = useState(false);

  const author = findUser(db, post.authorId);
  const project = findProject(db, post.projectId);
  const reactions = db.postReactions.filter((r) => r.postId === post.id);
  const comments = db.postComments
    .filter((c) => c.postId === post.id)
    .sort((a, b) => Date.parse(a.createdAt) - Date.parse(b.createdAt));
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
  const meta = KIND_LABELS[post.kind];

  const submitComment = () => {
    const result = commentOnPost(post.id, commentBody, replyTo);
    if (result.ok) {
      setCommentBody('');
      setReplyTo(null);
    }
  };

  return (
    <article className="surface-card p-4">
      <div className="flex items-start gap-2.5">
        <Link to={`/users/${author?.handle ?? ''}`} className="shrink-0">
          <Avatar user={author} size="md" />
        </Link>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
            <Link
              to={`/users/${author?.handle ?? ''}`}
              className="text-[0.8125rem] font-semibold text-ink hover:text-brand"
            >
              {author?.displayName ?? 'ไม่ทราบชื่อ'}
            </Link>
            <span className="text-[0.6875rem] text-ink-3">@{author?.handle}</span>
            {author?.isDemo ? <DemoBadge /> : null}
            <span className="text-ink-3">·</span>
            <span className="text-[0.6875rem] text-ink-3">{timeAgo(post.createdAt)}</span>
            <Badge tone={meta.tone} className="ml-1">
              {meta.label}
            </Badge>
            {post.pinned ? <Badge tone="accent">ปักหมุด</Badge> : null}
          </div>

          {project ? (
            <Link
              to={`/projects/${project.id}`}
              className="mt-1 inline-flex items-center gap-1 text-[0.6875rem] font-medium text-brand hover:underline"
            >
              {project.title}
            </Link>
          ) : (
            <span className="mt-1 inline-block text-[0.6875rem] text-ink-3">ทั่วไป</span>
          )}

          <p className="mt-2 whitespace-pre-wrap text-[0.875rem] leading-6 text-ink-2">
            <RichText text={post.body} />
          </p>

          <div className="mt-3 flex flex-wrap items-center gap-1.5">
            {REACTION_SET.map((emoji) => {
              const info = grouped[emoji];
              return (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => reactToPost(post.id, emoji)}
                  aria-pressed={!!info?.mine}
                  aria-label={`ตอบโต้ ${emoji}`}
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[0.6875rem] transition-colors',
                    info?.mine
                      ? 'border-brand/40 bg-brand-soft text-brand-ink'
                      : 'border-line bg-surface text-ink-3 hover:border-brand/30 hover:text-ink',
                  )}
                >
                  <span>{emoji}</span>
                  {info ? info.count : 0}
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => setCommentOpen((v) => !v)}
              className="ml-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.6875rem] text-ink-3 hover:text-ink"
            >
              <MessageCircle className="h-3 w-3" />
              {comments.length} ความคิดเห็น
            </button>
            <button
              type="button"
              onClick={() => setReportOpen(true)}
              className="ml-auto inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[0.625rem] text-ink-3 hover:text-danger"
            >
              <Flag className="h-3 w-3" />
              รายงาน
            </button>
          </div>

          {showComments && commentOpen ? (
            <div className="mt-3 space-y-2 border-t border-line pt-3">
              {comments.length === 0 ? (
                <p className="text-[0.6875rem] text-ink-3">ยังไม่มีความคิดเห็น</p>
              ) : (
                <ul className="space-y-2">
                  {comments.map((comment) => {
                    const commentAuthor = findUser(db, comment.authorId);
                    const parent = comment.replyToId
                      ? comments.find((c) => c.id === comment.replyToId)
                      : null;
                    return (
                      <li key={comment.id} className="flex items-start gap-2">
                        <Avatar user={commentAuthor} size="xs" />
                        <div className="min-w-0 flex-1">
                          <p className="text-[0.6875rem] text-ink-3">
                            <Link
                              to={`/users/${commentAuthor?.handle ?? ''}`}
                              className="font-medium text-ink-2 hover:text-brand"
                            >
                              {commentAuthor?.displayName}
                            </Link>{' '}
                            · {timeAgo(comment.createdAt)}
                          </p>
                          {parent ? (
                            <p className="mt-0.5 border-l-2 border-line pl-1.5 text-[0.625rem] text-ink-3">
                              {displayName(db, parent.authorId)}: {parent.body.slice(0, 60)}
                            </p>
                          ) : null}
                          <p className="text-[0.8125rem] leading-5 text-ink-2">
                            <RichText text={comment.body} />
                          </p>
                          <button
                            type="button"
                            onClick={() => setReplyTo(comment.id)}
                            className="mt-0.5 inline-flex items-center gap-1 text-[0.625rem] text-ink-3 hover:text-brand"
                          >
                            <CornerUpLeft className="h-2.5 w-2.5" /> ตอบกลับ
                          </button>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              <div className="flex items-end gap-2">
                <Textarea
                  rows={1}
                  value={commentBody}
                  onChange={(event) => setCommentBody(event.target.value)}
                  placeholder={replyTo ? 'ตอบกลับความคิดเห็น…' : 'เขียนความคิดเห็น…'}
                  className="min-h-[2.25rem] resize-none py-1.5 text-[0.8125rem]"
                  maxLength={1000}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey) {
                      event.preventDefault();
                      submitComment();
                    }
                  }}
                />
                <Button
                  size="sm"
                  variant="primary"
                  className="h-9 shrink-0"
                  disabled={commentBody.trim().length === 0}
                  onClick={submitComment}
                  leftIcon={<Send className="h-3 w-3" />}
                >
                  ส่ง
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <ReportDialog
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        targetType="post"
        targetId={post.id}
        targetLabel={`โพสต์ของ ${author?.displayName ?? ''}`}
      />
    </article>
  );
}
