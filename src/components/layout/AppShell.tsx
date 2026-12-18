import { useEffect, useMemo, useRef, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  ClipboardCheck,
  Compass,
  Database,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  MessageSquare,
  MessageSquareWarning,
  Moon,
  Rss,
  Search,
  Settings,
  Shield,
  Sparkles,
  Sun,
  Trophy,
  UserRound,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatCompact } from '@/lib/format';
import { timeAgo } from '@/lib/date';
import { levelFromXp } from '@/domain/leveling';
import type { LocalUser, WorkspaceRole } from '@/domain/types';
import { totalUnreadMessages, unreadNotificationCount } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import { Avatar, DemoBadge, IconButton } from '@/components/ui/primitives';
import { SegmentedControl } from '@/components/ui/forms';
import { Menu, MenuItem, Modal } from '@/components/ui/overlay';
import { Logo, LogoMark } from '@/components/brand';
import { GlobalSearch } from '@/features/search/GlobalSearch';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Rss;
  badge?: number;
  end?: boolean;
}

function navFor(role: WorkspaceRole, unreadMessages: number, unreadNotices: number): NavItem[] {
  const base: NavItem[] = [
    { to: '/feed', label: 'ฟีดชุมชน', icon: Rss },
    { to: '/explore', label: 'ค้นหาโปรเจกต์', icon: Compass },
    { to: '/messages', label: 'ข้อความ', icon: MessageSquare, badge: unreadMessages },
  ];
  if (role === 'developer') {
    return [
      { to: '/developer', label: 'แดชบอร์ดนักพัฒนา', icon: LayoutDashboard, end: true },
      { to: '/developer/projects', label: 'โปรเจกต์ของฉัน', icon: FolderKanban },
      { to: '/developer/applications', label: 'ใบสมัคร & คำเชิญ', icon: Inbox },
      { to: '/developer/feedback', label: 'กล่องฟีดแบ็ก', icon: MessageSquareWarning },
      ...base,
      { to: '/notifications', label: 'การแจ้งเตือน', icon: Bell, badge: unreadNotices },
      { to: '/leaderboard', label: 'กระดานผู้นำ', icon: Trophy },
      { to: '/moderation', label: 'จัดการรายงาน', icon: Shield },
    ];
  }
  return [
    { to: '/tester', label: 'แดชบอร์ดนักทดสอบ', icon: LayoutDashboard, end: true },
    { to: '/tester/tests', label: 'โปรเจกต์ที่ทดสอบ', icon: ClipboardCheck },
    { to: '/tester/applications', label: 'ใบสมัคร & คำเชิญ', icon: Inbox },
    { to: '/tester/progress', label: 'ความก้าวหน้า', icon: Sparkles },
    ...base,
    { to: '/notifications', label: 'การแจ้งเตือน', icon: Bell, badge: unreadNotices },
    { to: '/leaderboard', label: 'กระดานผู้นำ', icon: Trophy },
    { to: '/moderation', label: 'จัดการรายงาน', icon: Shield },
  ];
}

export function AppShell() {
  const navigate = useNavigate();
  const location = useLocation();
  const db = useAppStore((state) => state.db);
  const settings = useAppStore((state) => state.settings);
  const setRole = useAppStore((state) => state.setRole);
  const switchPersona = useAppStore((state) => state.switchPersona);
  const setTheme = useAppStore((state) => state.setTheme);
  const markAllRead = useAppStore((state) => state.readAllNotifications);
  const bootNotice = useAppStore((state) => state.bootNotice);
  const saveError = useAppStore((state) => state.saveError);
  const storageBytes = useAppStore((state) => state.storageBytes);

  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [noticeDismissed, setNoticeDismissed] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const mainRef = useRef<HTMLDivElement>(null);

  const activeUser = db.users.find((u) => u.id === settings.activePersonaId);
  const role = settings.role;
  const unreadNotices = activeUser ? unreadNotificationCount(db, activeUser.id) : 0;
  const unreadMessages = activeUser ? totalUnreadMessages(db, activeUser.id) : 0;
  const items = useMemo(
    () => navFor(role, unreadMessages, unreadNotices),
    [role, unreadMessages, unreadNotices],
  );

  const themeIsDark =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  useEffect(() => {
    mainRef.current?.scrollTo?.({ top: 0 });
    window.scrollTo?.({ top: 0 });
  }, [location.pathname]);

  const toggleTheme = () => setTheme(themeIsDark ? 'light' : 'dark');

  return (
    <div className="min-h-screen bg-surface-2">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[70] focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2 focus:text-sm focus:shadow-pop"
      >
        ข้ามไปเนื้อหาหลัก
      </a>

      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[15.5rem] flex-col border-r border-line bg-surface lg:flex">
        <div className="px-4 pb-3 pt-5">
          <NavLink to="/feed" className="block rounded-lg focus-visible:outline-none">
            <Logo />
          </NavLink>
        </div>

        <div className="px-3 pb-3">
          <RoleSwitch role={role} onChange={setRole} />
        </div>

        <nav className="flex-1 overflow-y-auto px-2 pb-4" aria-label="เมนูหลัก">
          <ul className="space-y-0.5">
            {items.map((item) => (
              <li key={item.to}>
                <SidebarLink item={item} />
              </li>
            ))}
          </ul>
        </nav>

        <div className="border-t border-line p-3">
          <PersonaCard
            user={activeUser}
            role={role}
            storageBytes={storageBytes}
            onChangePersona={(id) => {
              switchPersona(id);
              setSidebarOpen(false);
            }}
            onOpenSettings={() => navigate('/settings')}
          />
        </div>
      </aside>

      {/* Mobile drawer */}
      {sidebarOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div
            className="absolute inset-0 bg-ink/40 backdrop-blur-[1px]"
            onClick={() => setSidebarOpen(false)}
            aria-hidden
          />
          <div className="absolute inset-y-0 left-0 flex w-[17rem] flex-col border-r border-line bg-surface shadow-pop animate-slide-up">
            <div className="flex items-center justify-between px-4 py-4">
              <Logo />
              <IconButton label="ปิดเมนู" onClick={() => setSidebarOpen(false)}>
                <X className="h-4 w-4" />
              </IconButton>
            </div>
            <div className="px-3 pb-3">
              <RoleSwitch role={role} onChange={setRole} />
            </div>
            <nav className="flex-1 overflow-y-auto px-2 pb-4">
              <ul className="space-y-0.5">
                {items.map((item) => (
                  <li key={item.to}>
                    <SidebarLink item={item} onNavigate={() => setSidebarOpen(false)} />
                  </li>
                ))}
              </ul>
            </nav>
            <div className="border-t border-line p-3">
              <PersonaCard
                user={activeUser}
                role={role}
                storageBytes={storageBytes}
                onChangePersona={(id) => {
                  switchPersona(id);
                  setSidebarOpen(false);
                }}
                onOpenSettings={() => {
                  setSidebarOpen(false);
                  navigate('/settings');
                }}
              />
            </div>
          </div>
        </div>
      ) : null}

      {/* Main column */}
      <div className="lg:pl-[15.5rem]">
        <header className="sticky top-0 z-20 border-b border-line bg-surface/85 backdrop-blur-md">
          <div className="flex h-14 items-center gap-2 px-3 sm:px-5">
            <IconButton
              label="เปิดเมนู"
              className="lg:hidden"
              onClick={() => setSidebarOpen(true)}
            >
              <MenuIcon className="h-4 w-4" />
            </IconButton>
            <NavLink to="/feed" className="lg:hidden" aria-label="BetaSwap">
              <LogoMark />
            </NavLink>

            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              className="group ml-1 flex h-9 min-w-0 flex-1 items-center gap-2 rounded-lg border border-line bg-surface-2 px-3 text-left text-[0.8125rem] text-ink-3 transition-colors hover:border-brand/40 hover:bg-surface sm:max-w-sm"
              aria-label="ค้นหาทั้งหมด"
            >
              <Search className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">ค้นหาโปรเจกต์, ผู้ทดสอบ, โพสต์…</span>
              <kbd className="ml-auto hidden shrink-0 rounded border border-line bg-surface px-1.5 py-0.5 font-mono text-[0.625rem] text-ink-3 sm:block">
                Ctrl K
              </kbd>
            </button>

            <div className="ml-auto flex items-center gap-0.5">
              <div className="mr-1 hidden sm:block">
                <RoleSwitch role={role} onChange={setRole} compact />
              </div>
              <IconButton label={themeIsDark ? 'ใช้ธีมสว่าง' : 'ใช้ธีมมืด'} onClick={toggleTheme}>
                {themeIsDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </IconButton>
              <NotificationsButton unread={unreadNotices} onMarkAllRead={markAllRead} />
              <PersonaMenu
                user={activeUser}
                role={role}
                onSwitch={switchPersona}
                onSettings={() => navigate('/settings')}
              />
            </div>
          </div>
        </header>

        {saveError ? (
          <div className="border-b border-danger/30 bg-danger/5 px-4 py-2 text-xs text-danger">
            <strong className="font-semibold">บันทึกข้อมูลไม่สำเร็จ:</strong> {saveError}
          </div>
        ) : null}

        {bootNotice && !noticeDismissed ? (
          <div className="flex items-start gap-2 border-b border-brand/20 bg-brand-soft px-4 py-2 text-xs text-brand-ink">
            <Database className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <p className="flex-1 leading-5">{bootNotice}</p>
            <button
              type="button"
              onClick={() => setNoticeDismissed(true)}
              aria-label="ปิดข้อความ"
              className="text-brand-ink/70 hover:text-brand-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <main id="main" ref={mainRef} className="mx-auto w-full max-w-[88rem] px-3 pb-24 pt-4 sm:px-5 lg:pb-10">
          <Outlet />
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 backdrop-blur-md lg:hidden"
        aria-label="เมนูมือถือ"
      >
        <ul className="mx-auto flex max-w-lg items-stretch">
          {items.slice(0, 4).map((item) => (
            <li key={item.to} className="flex-1">
              <NavLink
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    'relative flex flex-col items-center gap-1 py-2.5 text-[0.625rem] font-medium transition-colors',
                    isActive ? 'text-brand' : 'text-ink-3',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <item.icon className={cn('h-[1.15rem] w-[1.15rem]', isActive && 'stroke-[2.2]')} />
                    <span className="truncate px-1">{item.label.split(' ')[0]}</span>
                    {item.badge ? (
                      <span className="absolute right-[22%] top-1.5 h-1.5 w-1.5 rounded-full bg-danger" />
                    ) : null}
                  </>
                )}
              </NavLink>
            </li>
          ))}
          <li className="flex-1">
            <button
              type="button"
              onClick={() => setMoreOpen(true)}
              className="flex w-full flex-col items-center gap-1 py-2.5 text-[0.625rem] font-medium text-ink-3"
            >
              <MenuIcon className="h-[1.15rem] w-[1.15rem]" />
              เพิ่มเติม
            </button>
          </li>
        </ul>
      </nav>

      <Modal
        open={moreOpen}
        onClose={() => setMoreOpen(false)}
        title="เมนูทั้งหมด"
        size="sm"
      >
        <div className="mb-3">
          <RoleSwitch role={role} onChange={setRole} />
        </div>
        <ul className="space-y-1">
          {items.map((item) => (
            <li key={item.to}>
              <NavLink
                to={item.to}
                end={item.end}
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-3"
              >
                <item.icon className="h-4 w-4" />
                {item.label}
              </NavLink>
            </li>
          ))}
          <li>
            <NavLink
              to="/settings"
              onClick={() => setMoreOpen(false)}
              className="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-3"
            >
              <Settings className="h-4 w-4" />
              ตั้งค่า & ข้อมูลในเครื่อง
            </NavLink>
          </li>
        </ul>
      </Modal>

      <GlobalSearch open={searchOpen} onClose={() => setSearchOpen(false)} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Shell pieces: navigation switches, persona menu, notifications      */
/* ------------------------------------------------------------------ */

function SidebarLink({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[0.8125rem] font-medium transition-colors',
          isActive
            ? 'bg-brand-soft text-brand-ink'
            : 'text-ink-2 hover:bg-surface-3 hover:text-ink',
        )
      }
    >
      {({ isActive }) => (
        <>
          <item.icon className={cn('h-4 w-4 shrink-0', isActive ? 'text-brand' : 'text-ink-3')} />
          <span className="truncate">{item.label}</span>
          {item.badge ? (
            <span className="ml-auto flex h-5 min-w-5 items-center justify-center rounded-full bg-danger px-1 text-[0.625rem] font-semibold text-white">
              {item.badge > 9 ? '9+' : item.badge}
            </span>
          ) : null}
        </>
      )}
    </NavLink>
  );
}

function RoleSwitch({
  role,
  onChange,
  compact = false,
}: {
  role: WorkspaceRole;
  onChange: (role: WorkspaceRole) => void;
  compact?: boolean;
}) {
  return (
    <SegmentedControl
      ariaLabel="สลับโหมดการทำงาน"
      value={role}
      onChange={onChange}
      size={compact ? 'sm' : 'md'}
      className={compact ? 'bg-surface-3/70' : 'w-full justify-center bg-surface-3/70'}
      options={[
        { value: 'developer', label: compact ? 'Dev' : 'Developer' },
        { value: 'tester', label: compact ? 'Test' : 'Tester' },
      ]}
    />
  );
}

function PersonaCard({
  user,
  role,
  storageBytes,
  onChangePersona,
  onOpenSettings,
}: {
  user: LocalUser | undefined;
  role: WorkspaceRole;
  storageBytes: number;
  onChangePersona: (id: string) => void;
  onOpenSettings: () => void;
}) {
  return (
    <div className="rounded-xl border border-line bg-surface-2 p-2.5">
      <p className="mb-1.5 flex items-center gap-1 px-0.5 text-[0.625rem] font-semibold uppercase tracking-[0.1em] text-ink-3">
        Local persona simulator
      </p>
      <Menu
        align="left"
        className="bottom-full mb-1.5 left-0 right-0 w-[15rem]"
        trigger={({ toggle }) => (
          <button
            type="button"
            onClick={toggle}
            className="flex w-full items-center gap-2 rounded-lg px-1.5 py-1.5 text-left transition-colors hover:bg-surface-3"
          >
            <Avatar user={user} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1">
                <span className="truncate text-[0.8125rem] font-medium text-ink">
                  {user?.displayName ?? 'ไม่ระบุ'}
                </span>
                {user?.isDemo ? <DemoBadge /> : null}
              </span>
              <span className="block truncate text-[0.6875rem] text-ink-3">
                @{user?.handle ?? '—'} · {role === 'developer' ? 'Developer mode' : 'Tester mode'}
              </span>
            </span>
            <ChevronDown className="h-3.5 w-3.5 shrink-0 text-ink-3" />
          </button>
        )}
      >
        {({ close }) => (
          <PersonaList
            activeId={user?.id ?? ''}
            onSelect={(id) => {
              onChangePersona(id);
              close();
            }}
          />
        )}
      </Menu>
      <button
        type="button"
        onClick={onOpenSettings}
        className="mt-1 flex w-full items-center justify-between rounded-md px-1.5 py-1 text-[0.625rem] text-ink-3 hover:text-ink"
      >
        <span className="flex items-center gap-1">
          <Database className="h-3 w-3" />
          {formatCompact(Math.round(storageBytes / 1024))} KB ใน localStorage
        </span>
        <span>ตั้งค่า</span>
      </button>
    </div>
  );
}

function PersonaList({
  activeId,
  onSelect,
}: {
  activeId: string;
  onSelect: (id: string) => void;
}) {
  const db = useAppStore((state) => state.db);
  return (
    <div className="max-h-[16rem] overflow-y-auto">
      <p className="px-2 pb-1 pt-1.5 text-[0.625rem] font-medium uppercase tracking-wide text-ink-3">
        จำลองการสลับผู้ใช้ในเครื่องเดียว
      </p>
      {db.users.map((user) => {
        const xp = db.xpLedger
          .filter((e) => e.userId === user.id)
          .reduce((sum, e) => sum + e.amount, 0);
        return (
          <MenuItem
            key={user.id}
            onClick={() => onSelect(user.id)}
            icon={<Avatar user={user} size="xs" showDemoRing={false} />}
          >
            <span className="flex min-w-0 flex-1 items-center gap-1.5">
              <span className="truncate">{user.displayName}</span>
              {user.isDemo ? <DemoBadge /> : null}
            </span>
            <span className="ml-auto shrink-0 text-[0.625rem] text-ink-3">
              {user.id === activeId ? 'ใช้อยู่' : `Lv.${levelFromXp(xp)}`}
            </span>
          </MenuItem>
        );
      })}
      <p className="px-2 pb-1.5 pt-2 text-[0.625rem] leading-4 text-ink-3">
        การสลับนี้ไม่ใช่ระบบล็อกอินจริง — เป็นเพียงตัวช่วยทดสอบทั้งสองฝั่งในเบราว์เซอร์เดียว
      </p>
    </div>
  );
}

function PersonaMenu({
  user,
  role,
  onSwitch,
  onSettings,
}: {
  user: LocalUser | undefined;
  role: WorkspaceRole;
  onSwitch: (id: string) => void;
  onSettings: () => void;
}) {
  const navigate = useNavigate();
  return (
    <Menu
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label="เมนูโปรไฟล์"
          className="ml-0.5 rounded-full p-0.5 transition-shadow hover:ring-2 hover:ring-line"
        >
          <Avatar user={user} size="sm" />
        </button>
      )}
    >
      {({ close }) => (
        <>
          <div className="border-b border-line px-2.5 py-2">
            <p className="flex items-center gap-1.5 text-[0.8125rem] font-medium text-ink">
              {user?.displayName}
              {user?.isDemo ? <DemoBadge /> : null}
            </p>
            <p className="text-[0.6875rem] text-ink-3">@{user?.handle}</p>
            <p className="mt-1 text-[0.6875rem] text-ink-3">
              {role === 'developer' ? 'โหมดนักพัฒนา' : 'โหมดนักทดสอบ'} · local only
            </p>
          </div>
          <MenuItem
            icon={<UserRound className="h-3.5 w-3.5" />}
            onClick={() => {
              if (user) navigate(`/users/${user.handle}`);
              close();
            }}
          >
            โปรไฟล์ของฉัน
          </MenuItem>
          <MenuItem
            icon={<Settings className="h-3.5 w-3.5" />}
            onClick={() => {
              onSettings();
              close();
            }}
          >
            ตั้งค่า & ข้อมูลในเครื่อง
          </MenuItem>
          <div className="my-1 border-t border-line" />
          <p className="px-2.5 pb-1 pt-1 text-[0.625rem] font-medium uppercase tracking-wide text-ink-3">
            สลับโปรไฟล์จำลอง
          </p>
          <PersonaList
            activeId={user?.id ?? ''}
            onSelect={(id) => {
              onSwitch(id);
              close();
            }}
          />
          <div className="my-1 border-t border-line" />
          <MenuItem
            icon={<LogOut className="h-3.5 w-3.5" />}
            onClick={() => {
              navigate('/settings');
              close();
            }}
          >
            รีเซ็ตหรือส่งออกข้อมูล
          </MenuItem>
        </>
      )}
    </Menu>
  );
}

function NotificationsButton({
  unread,
  onMarkAllRead,
}: {
  unread: number;
  onMarkAllRead: () => void;
}) {
  const db = useAppStore((state) => state.db);
  const settings = useAppStore((state) => state.settings);
  const readNotification = useAppStore((state) => state.readNotification);
  const navigate = useNavigate();
  const mine = db.notifications
    .filter((n) => n.userId === settings.activePersonaId)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt))
    .slice(0, 6);

  return (
    <Menu
      className="w-[19rem]"
      trigger={({ toggle }) => (
        <button
          type="button"
          onClick={toggle}
          aria-label={`การแจ้งเตือน${unread > 0 ? ` ${unread} รายการใหม่` : ''}`}
          className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-2 transition-colors hover:bg-surface-3 hover:text-ink"
        >
          <Bell className="h-4 w-4" />
          {unread > 0 ? (
            <span className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-danger px-1 text-[0.5625rem] font-bold text-white ring-2 ring-surface">
              {unread > 9 ? '9+' : unread}
            </span>
          ) : null}
        </button>
      )}
    >
      {({ close }) => (
        <>
          <div className="flex items-center justify-between px-2.5 py-1.5">
            <p className="text-[0.8125rem] font-semibold text-ink">การแจ้งเตือน</p>
            <button
              type="button"
              onClick={onMarkAllRead}
              className="text-[0.6875rem] font-medium text-brand hover:underline"
            >
              อ่านทั้งหมด
            </button>
          </div>
          {mine.length === 0 ? (
            <p className="px-2.5 py-3 text-xs text-ink-3">ยังไม่มีการแจ้งเตือน</p>
          ) : (
            <ul className="max-h-[22rem] overflow-y-auto">
              {mine.map((notification) => (
                <li key={notification.id}>
                  <button
                    type="button"
                    onClick={() => {
                      readNotification(notification.id);
                      navigate(notification.link);
                      close();
                    }}
                    className={cn(
                      'w-full rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-surface-3',
                      !notification.read && 'bg-brand-soft/50',
                    )}
                  >
                    <span className="flex items-start gap-2">
                      {!notification.read ? (
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand" />
                      ) : (
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0" />
                      )}
                      <span className="min-w-0">
                        <span className="block truncate text-[0.8125rem] font-medium text-ink">
                          {notification.title}
                        </span>
                        <span className="mt-0.5 line-clamp-2 block text-[0.6875rem] leading-4 text-ink-3">
                          {notification.body}
                        </span>
                        <span className="mt-0.5 block text-[0.625rem] text-ink-3">
                          {timeAgo(notification.createdAt)}
                        </span>
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-line p-1">
            <MenuItem
              onClick={() => {
                navigate('/notifications');
                close();
              }}
            >
              ดูทั้งหมด
            </MenuItem>
          </div>
        </>
      )}
    </Menu>
  );
}
