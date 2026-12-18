import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Filter, Plus, Rss, Sparkles, Trophy } from 'lucide-react';
import { cn } from '@/lib/cn';
import { userStats } from '@/domain/rules';
import { levelInfo, levelTitle } from '@/domain/leveling';
import { recommendations, leaderboard, findProject, findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  DemoBadge,
  EmptyState,
  ProgressBar,
  SectionHeading,
} from '@/components/ui/primitives';
import { Field, Select, Textarea } from '@/components/ui/forms';
import { SegmentedControl } from '@/components/ui/forms';
import { PostCard } from '@/features/feed/PostCard';

type FeedFilter = 'all' | 'following' | 'mine' | 'questions';

export function FeedPage() {
  const db = useAppStore((state) => state.db);
  const viewerId = useAppStore((state) => state.settings.activePersonaId);
  const createPost = useAppStore((state) => state.createPost);
  const viewer = findUser(db, viewerId);

  const [filter, setFilter] = useState<FeedFilter>('all');
  const [composerOpen, setComposerOpen] = useState(false);
  const [body, setBody] = useState('');
  const [projectId, setProjectId] = useState<string>('');

  const posts = useMemo(() => {
    const sorted = [...db.posts].sort(
      (a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt),
    );
    if (filter === 'questions') return sorted.filter((p) => p.kind === 'question');
    if (filter === 'mine') {
      const myProjects = new Set(
        db.projects.filter((p) => p.ownerId === viewerId).map((p) => p.id),
      );
      const joined = new Set(
        db.memberships.filter((m) => m.userId === viewerId).map((m) => m.projectId),
      );
      return sorted.filter(
        (p) => p.authorId === viewerId || (p.projectId && (myProjects.has(p.projectId) || joined.has(p.projectId))),
      );
    }
    if (filter === 'following') {
      const followedProjects = new Set(
        db.follows
          .filter((f) => f.userId === viewerId && f.targetType === 'project')
          .map((f) => f.targetId),
      );
      const followedUsers = new Set(
        db.follows
          .filter((f) => f.userId === viewerId && f.targetType === 'user')
          .map((f) => f.targetId),
      );
      return sorted.filter(
        (p) =>
          (p.projectId && followedProjects.has(p.projectId)) || followedUsers.has(p.authorId),
      );
    }
    return sorted;
  }, [db, filter, viewerId]);

  const recommended = recommendations(db, viewerId).slice(0, 3);
  const top = leaderboard(db, 5);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0 space-y-4">
        <SectionHeading
          eyebrow="ชุมชน"
          title="ฟีดชุมชน BetaSwap"
          description="อัปเดตจากนักพัฒนา คำถามจากผู้ทดสอบ และความคืบหน้าของรอบ Beta — ทั้งหมดเป็นข้อมูลในเครื่องนี้"
          action={
            <Button
              variant="primary"
              onClick={() => setComposerOpen((v) => !v)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              โพสต์
            </Button>
          }
        />

        {composerOpen ? (
          <Card>
            <CardHeader title="สร้างโพสต์" description="โพสต์ในนามโปรไฟล์ที่กำลังใช้งาน" />
            <div className="space-y-3 p-4">
              <Field label="โปรเจกต์ที่เกี่ยวข้อง" hint="เลือกได้หากคุณเป็นเจ้าของหรือผู้ทดสอบของโปรเจกต์นั้น">
                <Select value={projectId} onChange={(event) => setProjectId(event.target.value)}>
                  <option value="">— โพสต์ทั่วไปในชุมชน —</option>
                  {db.projects
                    .filter(
                      (p) =>
                        p.status === 'published' &&
                        (p.ownerId === viewerId ||
                          db.memberships.some(
                            (m) => m.projectId === p.id && m.userId === viewerId,
                          )),
                    )
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.title}
                      </option>
                    ))}
                </Select>
              </Field>
              <Field label="เนื้อหา" required>
                <Textarea
                  rows={3}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                  placeholder="แบ่งปันความคืบหน้า ถามคำถาม หรือชวนทดสอบ…"
                  maxLength={2000}
                />
              </Field>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" onClick={() => setComposerOpen(false)}>
                  ยกเลิก
                </Button>
                <Button
                  variant="primary"
                  disabled={body.trim().length < 10}
                  onClick={() => {
                    const result = createPost({
                      projectId: projectId || null,
                      roundId: null,
                      kind: projectId ? 'update' : 'discussion',
                      body,
                    });
                    if (result.ok) {
                      setBody('');
                      setProjectId('');
                      setComposerOpen(false);
                    }
                  }}
                >
                  โพสต์เลย
                </Button>
              </div>
            </div>
          </Card>
        ) : null}

        <div className="flex flex-wrap items-center gap-2">
          <SegmentedControl
            ariaLabel="ตัวกรองฟีด"
            size="sm"
            value={filter}
            onChange={setFilter}
            options={[
              { value: 'all', label: 'ทั้งหมด' },
              { value: 'following', label: 'ติดตาม' },
              { value: 'mine', label: 'โปรเจกต์ของฉัน' },
              { value: 'questions', label: 'คำถาม' },
            ]}
          />
          <span className="ml-auto inline-flex items-center gap-1 text-[0.6875rem] text-ink-3">
            <Filter className="h-3 w-3" /> {posts.length} โพสต์
          </span>
        </div>

        {posts.length === 0 ? (
          <EmptyState
            icon={<Rss className="h-5 w-5" />}
            title="ยังไม่มีโพสต์ในตัวกรองนี้"
            description="ลองเปลี่ยนตัวกรอง หรือเริ่มโพสต์แรกของคุณ"
            action={
              <Button variant="primary" onClick={() => setComposerOpen(true)}>
                เขียนโพสต์
              </Button>
            }
          />
        ) : (
          <div className="space-y-3">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} />
            ))}
          </div>
        )}
      </div>

      <aside className="space-y-3">
        <Card>
          <CardHeader
            title="โปรไฟล์ของคุณ"
            description={viewer ? `@${viewer.handle}` : ''}
          />
          <div className="p-4">
            <div className="flex items-center gap-2.5">
              <Avatar user={viewer} size="md" />
              <div className="min-w-0">
                <p className="flex items-center gap-1 text-sm font-medium text-ink">
                  {viewer?.displayName}
                  {viewer?.isDemo ? <DemoBadge /> : null}
                </p>
                <p className="truncate text-[0.6875rem] text-ink-3">{viewer?.headline}</p>
              </div>
            </div>
            {viewer ? (
              <>
                <StatsRow stats={userStats(db, viewer.id)} />
                <p className="mt-2 text-[0.625rem] leading-4 text-ink-3">
                  คุณกำลังใช้โปรไฟล์นี้ในเครื่อง — สลับโปรไฟล์ได้ที่มุมล่างซ้าย
                </p>
              </>
            ) : null}
          </div>
        </Card>

        <Card>
          <CardHeader title="แนะนำสำหรับคุณ" description="จับคู่จากความสนใจและอุปกรณ์" />
          <ul className="divide-y divide-line">
            {recommended.length === 0 ? (
              <li className="px-4 py-4 text-xs text-ink-3">ยังไม่มีโปรเจกต์ที่ตรงกับโปรไฟล์</li>
            ) : null}
            {recommended.map((rec) => (
              <li key={rec.project.id} className="px-4 py-3">
                <Link
                  to={`/projects/${rec.project.id}`}
                  className="text-[0.8125rem] font-medium text-ink hover:text-brand"
                >
                  {rec.project.title}
                </Link>
                <p className="mt-0.5 line-clamp-2 text-[0.6875rem] leading-4 text-ink-3">
                  {rec.reasons.slice(0, 2).join(' · ')}
                </p>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <Badge tone={rec.project.access === 'open' ? 'ok' : 'brand'}>
                    {rec.project.access === 'open' ? 'Open' : 'Closed'}
                  </Badge>
                  <span className="text-[0.625rem] text-ink-3">
                    {rec.project.tags.slice(0, 2).join(' · ')}
                  </span>
                </div>
              </li>
            ))}
          </ul>
          <div className="border-t border-line p-2">
            <Link
              to="/explore"
              className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium text-brand hover:bg-surface-3"
            >
              <Sparkles className="h-3 w-3" /> ดูแคตตาล็อกทั้งหมด
            </Link>
          </div>
        </Card>

        <Card>
          <CardHeader title="ผู้ทดสอบอันดับต้น" description="เรียงตาม XP จากกิจกรรมจริง" />
          <ul className="divide-y divide-line">
            {top.map((row) => (
              <li key={row.user.id} className="flex items-center gap-2 px-4 py-2.5">
                <span
                  className={cn(
                    'w-4 text-center text-[0.625rem] font-semibold',
                    row.rank === 1 ? 'text-warn' : 'text-ink-3',
                  )}
                >
                  {row.rank}
                </span>
                <Avatar user={row.user} size="xs" />
                <Link
                  to={`/users/${row.user.handle}`}
                  className="min-w-0 flex-1 truncate text-xs font-medium text-ink hover:text-brand"
                >
                  {row.user.displayName}
                </Link>
                <span className="shrink-0 text-[0.625rem] text-ink-3">
                  Lv.{row.level}
                </span>
              </li>
            ))}
          </ul>
          <div className="border-t border-line p-2">
            <Link
              to="/leaderboard"
              className="flex items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium text-brand hover:bg-surface-3"
            >
              <Trophy className="h-3 w-3" /> กระดานผู้นำเต็ม
            </Link>
          </div>
        </Card>
      </aside>
    </div>
  );
}

function StatsRow({ stats }: { stats: ReturnType<typeof userStats> }) {
  const info = levelInfo(stats.xp);
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between text-[0.6875rem] text-ink-3">
        <span className="font-medium text-ink">
          Lv.{info.level} · {levelTitle(info.level)}
        </span>
        <span className="tabular-nums">{stats.xp} XP</span>
      </div>
      <ProgressBar
        value={info.xpIntoLevel}
        total={Math.max(1, info.xpForNextLevel)}
        className="mt-1.5"
        label="ความคืบหน้าระดับ"
      />
      <div className="mt-2 grid grid-cols-3 gap-1 text-center text-[0.625rem]">
        <div className="rounded bg-surface-2 py-1">
          <p className="font-semibold text-ink tabular-nums">{stats.credits}</p>
          <p className="text-ink-3">credits</p>
        </div>
        <div className="rounded bg-surface-2 py-1">
          <p className="font-semibold text-ink tabular-nums">{stats.acceptedBugs}</p>
          <p className="text-ink-3">bug ผ่าน</p>
        </div>
        <div className="rounded bg-surface-2 py-1">
          <p className="font-semibold text-ink tabular-nums">{stats.reputation}</p>
          <p className="text-ink-3">ชื่อเสียง</p>
        </div>
      </div>
    </div>
  );
}

export function PostDetailPage() {
  const { postId } = useParams<{ postId: string }>();
  const db = useAppStore((state) => state.db);
  const post = db.posts.find((p) => p.id === postId);
  const project = post ? findProject(db, post.projectId) : undefined;

  if (!post) {
    return (
      <EmptyState
        icon={<Rss className="h-5 w-5" />}
        title="ไม่พบโพสต์นี้"
        description="โพสต์อาจถูกลบหรือลิงก์ไม่ถูกต้อง"
        action={
          <Link to="/feed">
            <Button variant="primary">กลับไปฟีด</Button>
          </Link>
        }
      />
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <Link
        to="/feed"
        className="inline-flex items-center gap-1 text-xs font-medium text-ink-3 hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> กลับไปฟีด
      </Link>
      {project ? (
        <Link
          to={`/projects/${project.id}`}
          className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3 py-2 text-xs text-ink-2 hover:border-brand/40"
        >
          <span className="font-medium text-ink">{project.title}</span>
          <span className="text-ink-3">{project.tagline}</span>
        </Link>
      ) : null}
      <PostCard post={post} />
    </div>
  );
}
