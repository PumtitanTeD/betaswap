import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';
import { AppRoutes } from '@/App';
import { useAppStore } from '@/store/useAppStore';

/**
 * Render smoke tests.
 *
 * These mount real routes against the real store + localStorage seed, so they
 * catch runtime crashes (bad imports, undefined access, hook misuse) that the
 * type checker cannot see. They are not a substitute for visual QA.
 */

const ROUTES: { path: string; expect: RegExp }[] = [
  { path: '/feed', expect: /ฟีดชุมชน/ },
  { path: '/explore', expect: /ค้นหาโปรเจกต์ Beta/ },
  { path: '/projects/p_pocketledger', expect: /PocketLedger/ },
  { path: '/users/mintqa', expect: /มิ้นท์ วรินทร์/ },
  { path: '/leaderboard', expect: /กระดานผู้นำ/ },
  { path: '/settings', expect: /การตั้งค่า & ข้อมูลในเครื่อง/ },
  { path: '/developer', expect: /แดชบอร์ดนักพัฒนา/ },
  { path: '/developer/projects', expect: /โปรเจกต์ของฉัน/ },
  { path: '/developer/feedback', expect: /กล่องฟีดแบ็ก/ },
  { path: '/tester', expect: /สวัสดี/ },
  { path: '/tester/tests', expect: /โปรเจกต์ที่ทดสอบ/ },
  { path: '/tester/progress', expect: /ความก้าวหน้าและชื่อเสียง/ },
  { path: '/messages', expect: /ข้อความ/ },
  { path: '/moderation', expect: /จัดการรายงาน/ },
  { path: '/notifications', expect: /การแจ้งเตือน/ },
  { path: '/feedback/bug_pl_201', expect: /ตัวกรองหมวดหมู่/ },
];

describe('route smoke tests', () => {
  it.each(ROUTES)('renders $path without crashing', async ({ path, expect: pattern }) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(
      <MemoryRouter
        initialEntries={[path]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <AppRoutes />
      </MemoryRouter>,
    );
    await waitFor(() => {
      expect(screen.getAllByText(pattern).length).toBeGreaterThan(0);
    });
    const reactErrors = consoleError.mock.calls.filter((call) =>
      String(call[0]).includes('React'),
    );
    expect(reactErrors).toHaveLength(0);
    consoleError.mockRestore();
  });
});

describe('store integration', () => {
  it('switches persona and keeps role/theme separate', () => {
    const store = useAppStore.getState();
    expect(store.settings.activePersonaId).toBeTruthy();
    store.setRole('developer');
    expect(useAppStore.getState().settings.role).toBe('developer');
    store.switchPersona('u_mint');
    expect(useAppStore.getState().settings.activePersonaId).toBe('u_mint');
    expect(useAppStore.getState().settings.role).toBe('developer');
    store.setTheme('dark');
    expect(useAppStore.getState().settings.theme).toBe('dark');
  });

  it('persists a new project to localStorage through the store', async () => {
    const store = useAppStore.getState();
    store.switchPersona('u_nont');
    const result = useAppStore.getState().saveProject({
      title: 'หน่วยทดสอบระบบ',
      tagline: 'โปรเจกต์สำหรับตรวจสอบการบันทึกข้อมูลในเครื่อง',
      description:
        'รายละเอียดยาวเพียงพอสำหรับการทดสอบระบบบันทึกข้อมูลลง localStorage และการเผยแพร่โปรเจกต์ใหม่',
      category: 'web-app',
      tags: ['Testing'],
      platforms: ['web'],
      media: [],
      links: { website: '', download: '', earlyAccess: '' },
      eligibility: { minLevel: 1, minReputation: 0, requiredPlatforms: [], notes: '' },
      ndaRequired: false,
      ndaText: '',
      terms: '',
      access: 'open',
    });
    expect(result.ok).toBe(true);
    expect(result.data).toBeTruthy();
    await waitFor(() => {
      const raw = window.localStorage.getItem('betaswap:v1:db');
      expect(raw).toBeTruthy();
      expect(raw).toContain('หน่วยทดสอบระบบ');
    });
  });
});
