import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, CornerDownLeft, UserRound, Rss } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatRating } from '@/lib/format';
import { CATEGORY_LABELS } from '@/domain/labels';
import { searchAll } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Avatar, Badge, Stars } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/overlay';
import { ProjectCover } from '@/components/brand';

export function GlobalSearch({ open, onClose }: { open: boolean; onClose: () => void }) {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const navigate = useNavigate();
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) setQuery('');
  }, [open]);

  const results = useMemo(() => searchAll(db, userId, query), [db, userId, query]);
  const total = results.projects.length + results.users.length + results.posts.length;

  const go = (path: string) => {
    navigate(path);
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} size="lg">
      <div className="-mx-5 -mt-4">
        <div className="flex items-center gap-2 border-b border-line px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-ink-3" />
          <input
            autoFocus
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="ค้นหาโปรเจกต์ ผู้ทดสอบ หรือโพสต์…"
            aria-label="ค้นหาทั้งหมด"
            className="h-8 w-full bg-transparent text-sm text-ink outline-none placeholder:text-ink-3"
            onKeyDown={(event) => {
              if (event.key === 'Escape') onClose();
              if (event.key === 'Enter' && results.projects[0]) {
                go(`/projects/${results.projects[0].project.id}`);
              }
            }}
          />
          <kbd className="hidden rounded border border-line bg-surface-3 px-1.5 py-0.5 font-mono text-[0.625rem] text-ink-3 sm:block">
            ESC
          </kbd>
        </div>

        <div className="max-h-[60vh] overflow-y-auto px-2 py-2">
          {query.trim().length === 0 ? (
            <div className="px-3 py-6">
              <p className="text-xs font-medium uppercase tracking-wide text-ink-3">เริ่มค้นหา</p>
              <p className="mt-2 text-sm leading-6 text-ink-2">
                พิมพ์ชื่อโปรเจกต์ เช่น “PocketLedger”, ชื่อผู้ทดสอบ หรือคำในโพสต์
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {['PocketLedger', 'Open Beta', 'Android', 'Bug', 'AI'].map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => setQuery(suggestion)}
                    className="rounded-full border border-line bg-surface px-2.5 py-1 text-xs text-ink-2 hover:border-brand/40 hover:text-brand"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : total === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-ink-3">
              ไม่พบผลลัพธ์สำหรับ “{query}”
            </p>
          ) : (
            <div className="space-y-3">
              {results.projects.length > 0 ? (
                <section>
                  <p className="px-2 pb-1 text-[0.625rem] font-semibold uppercase tracking-wide text-ink-3">
                    โปรเจกต์ ({results.projects.length})
                  </p>
                  <ul>
                    {results.projects.slice(0, 5).map((card) => (
                      <li key={card.project.id}>
                        <button
                          type="button"
                          onClick={() => go(`/projects/${card.project.id}`)}
                          className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-surface-3"
                        >
                          <ProjectCover
                            project={card.project}
                            className="h-10 w-16 shrink-0"
                            showTitle={false}
                          />
                          <span className="min-w-0 flex-1">
                            <span className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-medium text-ink">
                                {card.project.title}
                              </span>
                              <Badge tone="neutral">{CATEGORY_LABELS[card.project.category]}</Badge>
                            </span>
                            <span className="mt-0.5 line-clamp-1 block text-xs text-ink-3">
                              {card.project.tagline}
                            </span>
                          </span>
                          <span className="hidden shrink-0 items-center gap-1 text-xs text-ink-3 sm:flex">
                            <Stars rating={card.rating} size={11} />
                            {card.rating > 0 ? formatRating(card.rating) : 'ใหม่'}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {results.users.length > 0 ? (
                <section>
                  <p className="px-2 pb-1 text-[0.625rem] font-semibold uppercase tracking-wide text-ink-3">
                    โปรไฟล์
                  </p>
                  <ul>
                    {results.users.map((user) => (
                      <li key={user.id}>
                        <button
                          type="button"
                          onClick={() => go(`/users/${user.handle}`)}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-surface-3"
                        >
                          <Avatar user={user} size="sm" />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink">
                              {user.displayName}
                            </span>
                            <span className="block truncate text-xs text-ink-3">@{user.handle}</span>
                          </span>
                          <UserRound className="h-3.5 w-3.5 text-ink-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}

              {results.posts.length > 0 ? (
                <section>
                  <p className="px-2 pb-1 text-[0.625rem] font-semibold uppercase tracking-wide text-ink-3">
                    โพสต์
                  </p>
                  <ul>
                    {results.posts.map((post) => (
                      <li key={post.id}>
                        <button
                          type="button"
                          onClick={() => go(`/feed/${post.id}`)}
                          className={cn(
                            'flex w-full items-start gap-2.5 rounded-lg px-2 py-2 text-left hover:bg-surface-3',
                          )}
                        >
                          <Rss className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-3" />
                          <span className="line-clamp-2 text-xs leading-5 text-ink-2">{post.body}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ) : null}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-[0.6875rem] text-ink-3">
          <span className="flex items-center gap-1">
            <CornerDownLeft className="h-3 w-3" /> Enter เปิดผลลัพธ์แรก
          </span>
          <span>ค้นหาเฉพาะข้อมูลในเครื่องนี้</span>
        </div>
      </div>
    </Modal>
  );
}
