import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Compass, Search, SlidersHorizontal, X } from 'lucide-react';
import { cn } from '@/lib/cn';
import { CATEGORIES, PLATFORMS, type Category, type Platform } from '@/domain/types';
import { CATEGORY_LABELS, PLATFORM_LABELS } from '@/domain/labels';
import { projectCards, recommendations } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Badge, Button, EmptyState, SectionHeading } from '@/components/ui/primitives';
import { Checkbox, Input, Select } from '@/components/ui/forms';
import { ProjectCard } from '@/features/projects/ProjectCard';

type SortKey = 'recommended' | 'newest' | 'trending' | 'rating' | 'deadline';

export function ExplorePage() {
  const db = useAppStore((state) => state.db);
  const viewerId = useAppStore((state) => state.settings.activePersonaId);
  const [searchParams, setSearchParams] = useSearchParams();

  const q = searchParams.get('q') ?? '';
  const category = (searchParams.get('category') as Category | null) ?? null;
  const platform = (searchParams.get('platform') as Platform | null) ?? null;
  const access = (searchParams.get('access') as 'open' | 'closed' | null) ?? null;
  const sort = (searchParams.get('sort') as SortKey | null) ?? 'recommended';
  const onlyAvailable = searchParams.get('available') === '1';
  const onlyFollowing = searchParams.get('following') === '1';

  const [filtersOpen, setFiltersOpen] = useState(false);
  const [draftQuery, setDraftQuery] = useState(q);

  const cards = useMemo(() => projectCards(db, viewerId), [db, viewerId]);
  const recs = useMemo(() => recommendations(db, viewerId), [db, viewerId]);
  const recScore = useMemo(() => {
    const map = new Map<string, number>();
    recs.forEach((rec) => map.set(rec.project.id, rec.score));
    return map;
  }, [recs]);

  const update = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams);
    if (value === null || value === '') params.delete(key);
    else params.set(key, value);
    setSearchParams(params, { replace: true });
  };

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let result = cards.filter((card) => card.project.status === 'published');
    if (needle) {
      result = result.filter(
        (card) =>
          card.project.title.toLowerCase().includes(needle) ||
          card.project.tagline.toLowerCase().includes(needle) ||
          card.project.description.toLowerCase().includes(needle) ||
          card.project.tags.some((tag) => tag.toLowerCase().includes(needle)),
      );
    }
    if (category) result = result.filter((card) => card.project.category === category);
    if (platform) result = result.filter((card) => card.project.platforms.includes(platform));
    if (access) result = result.filter((card) => card.project.access === access);
    if (onlyAvailable) {
      result = result.filter((card) => card.availability?.state === 'accepting');
    }
    if (onlyFollowing) result = result.filter((card) => card.isFollowing);

    switch (sort) {
      case 'newest':
        return [...result].sort(
          (a, b) => Date.parse(b.project.publishedAt ?? b.project.createdAt) - Date.parse(a.project.publishedAt ?? a.project.createdAt),
        );
      case 'trending':
        return [...result].sort(
          (a, b) =>
            b.testerCount + b.followers * 2 - (a.testerCount + a.followers * 2),
        );
      case 'rating':
        return [...result].sort((a, b) => b.rating - a.rating || b.ratingCount - a.ratingCount);
      case 'deadline':
        return [...result].sort((a, b) => {
          const aTime = a.openRound ? Date.parse(a.openRound.endsAt) : Number.MAX_SAFE_INTEGER;
          const bTime = b.openRound ? Date.parse(b.openRound.endsAt) : Number.MAX_SAFE_INTEGER;
          return aTime - bTime;
        });
      default:
        return [...result].sort(
          (a, b) => (recScore.get(b.project.id) ?? 0) - (recScore.get(a.project.id) ?? 0),
        );
    }
  }, [cards, q, category, platform, access, onlyAvailable, onlyFollowing, sort, recScore]);

  const activeFilterCount = [category, platform, access, onlyAvailable ? '1' : null, onlyFollowing ? '1' : null].filter(
    Boolean,
  ).length;

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="แคตตาล็อก"
        title="ค้นหาโปรเจกต์ Beta"
        description="กรองตามหมวดหมู่ แพลตฟอร์ม และสถานะการรับสมัคร — การแนะนำใช้กฎในเครื่อง ไม่ใช่ AI ภายนอก"
        action={
          <Badge tone="neutral">{filtered.length} โปรเจกต์</Badge>
        }
      />

      <div className="space-y-3">
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-ink-3" />
            <Input
              value={draftQuery}
              onChange={(event) => setDraftQuery(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') update('q', draftQuery);
              }}
              placeholder="ค้นชื่อโปรเจกต์ แท็ก หรือคำอธิบาย…"
              className="h-10 pl-9 pr-9"
              aria-label="ค้นหาโปรเจกต์"
            />
            {draftQuery ? (
              <button
                type="button"
                aria-label="ล้างคำค้นหา"
                onClick={() => {
                  setDraftQuery('');
                  update('q', null);
                }}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-3 hover:text-ink"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            ) : null}
          </div>
          <Button
            variant="secondary"
            onClick={() => update('q', draftQuery)}
            className="shrink-0"
          >
            ค้นหา
          </Button>
          <Button
            variant={filtersOpen ? 'soft' : 'secondary'}
            className="shrink-0 lg:hidden"
            onClick={() => setFiltersOpen((v) => !v)}
            leftIcon={<SlidersHorizontal className="h-3.5 w-3.5" />}
          >
            ตัวกรอง{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}
          </Button>
        </div>

        <div
          className={cn(
            'surface-card p-3.5',
            filtersOpen ? 'block' : 'hidden lg:block',
          )}
        >
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="mb-1.5 text-[0.6875rem] font-medium text-ink-3">หมวดหมู่</p>
              <Select
                value={category ?? ''}
                onChange={(event) => update('category', event.target.value || null)}
                aria-label="กรองตามหมวดหมู่"
              >
                <option value="">ทุกหมวดหมู่</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <p className="mb-1.5 text-[0.6875rem] font-medium text-ink-3">แพลตฟอร์ม</p>
              <Select
                value={platform ?? ''}
                onChange={(event) => update('platform', event.target.value || null)}
                aria-label="กรองตามแพลตฟอร์ม"
              >
                <option value="">ทุกแพลตฟอร์ม</option>
                {PLATFORMS.map((p) => (
                  <option key={p} value={p}>
                    {PLATFORM_LABELS[p]}
                  </option>
                ))}
              </Select>
            </div>
            <div>
              <p className="mb-1.5 text-[0.6875rem] font-medium text-ink-3">รูปแบบ Beta</p>
              <Select
                value={access ?? ''}
                onChange={(event) => update('access', event.target.value || null)}
                aria-label="กรองตามรูปแบบ Beta"
              >
                <option value="">ทั้งสองแบบ</option>
                <option value="open">Open Beta (เข้าร่วมทันที)</option>
                <option value="closed">Closed Beta (ต้องอนุมัติ)</option>
              </Select>
            </div>
            <div>
              <p className="mb-1.5 text-[0.6875rem] font-medium text-ink-3">เรียงตาม</p>
              <Select
                value={sort}
                onChange={(event) => update('sort', event.target.value)}
                aria-label="เรียงลำดับ"
              >
                <option value="recommended">แนะนำสำหรับคุณ</option>
                <option value="newest">ใหม่ที่สุด</option>
                <option value="trending">กำลังมาแรง</option>
                <option value="rating">คะแนนสูงสุด</option>
                <option value="deadline">ใกล้หมดเขต</option>
              </Select>
            </div>
          </div>
          <div className="mt-3 flex flex-wrap items-center gap-4 border-t border-line pt-3">
            <Checkbox
              checked={onlyAvailable}
              onChange={(checked) => update('available', checked ? '1' : null)}
              label="เฉพาะที่ยังเปิดรับ"
            />
            <Checkbox
              checked={onlyFollowing}
              onChange={(checked) => update('following', checked ? '1' : null)}
              label="เฉพาะที่ติดตาม"
            />
            {activeFilterCount > 0 ? (
              <button
                type="button"
                onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
                className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
              >
                <X className="h-3 w-3" /> ล้างตัวกรอง
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<Compass className="h-5 w-5" />}
          title="ไม่พบโปรเจกต์ที่ตรงเงื่อนไข"
          description="ลองลดตัวกรองหรือค้นด้วยคำอื่น — โปรเจกต์ที่ยังไม่เผยแพร่จะไม่แสดงในแคตตาล็อก"
          action={
            <Button
              variant="primary"
              onClick={() => {
                setDraftQuery('');
                setSearchParams(new URLSearchParams(), { replace: true });
              }}
            >
              ล้างตัวกรองทั้งหมด
            </Button>
          }
        />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {filtered.map((card) => (
            <ProjectCard key={card.project.id} data={card} />
          ))}
        </div>
      )}
    </div>
  );
}
