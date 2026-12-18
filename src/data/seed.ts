import type {
  Announcement,
  Application,
  AttachmentRef,
  BetaRound,
  BugReport,
  BuildVersion,
  Conversation,
  CreditEntry,
  Database,
  EnvironmentInfo,
  Follow,
  ID,
  Invitation,
  LocalUser,
  Membership,
  Message,
  MessageReaction,
  NdaAcceptance,
  Notification,
  Platform,
  Post,
  PostComment,
  PostReaction,
  Project,
  ProjectTeamMember,
  ReadReceipt,
  ReputationEvent,
  Review,
  Survey,
  SurveyResponse,
  TestCase,
  TestCaseProgress,
  UserReport,
  XpEntry,
} from '@/domain/types';
import { emptyDatabase } from './normalize';
import { REWARD_RULES, rewardKeys } from '@/domain/rewards';

/**
 * Seed dataset.
 *
 * Written only when the local store is empty. Every count shown in the UI is
 * derived from these records, never hard-coded, so the starter data is
 * internally consistent: accepted feedback grants XP, memberships consume
 * slots, and notifications point at real routes.
 *
 * All seeded people are demo personas and are labelled as such in the UI.
 */

const DAY = 86_400_000;

function makeClock(now: number) {
  return (days: number): string => new Date(now + days * DAY).toISOString();
}

export function createSeedDatabase(): Database {
  const db = emptyDatabase();
  const now = Date.now();
  const at = makeClock(now);

  /* ---------------------------------------------------------------- */
  /* People                                                           */
  /* ---------------------------------------------------------------- */

  const users: LocalUser[] = [
    {
      id: 'u_you',
      handle: 'you',
      displayName: 'คุณ',
      isDemo: false,
      headline: 'นักพัฒนาและนักทดสอบมือใหม่',
      bio: 'บัญชีทดลองในเครื่องนี้ — สลับโหมด Developer/Tester ได้ทันทีโดยไม่ต้องมีบัญชีจริง ข้อมูลทั้งหมดเก็บใน localStorage ของเบราว์เซอร์คุณเท่านั้น',
      avatarColor: '#5b5bd6',
      location: 'กรุงเทพฯ',
      skills: ['React', 'TypeScript', 'UX Writing'],
      interests: ['Productivity', 'AI Tools', 'Web App'],
      devices: [
        { id: 'dev_you_1', label: 'Notebook ส่วนตัว', platform: 'windows', os: 'Windows 11' },
        { id: 'dev_you_2', label: 'Pixel 7', platform: 'android', os: 'Android 15' },
      ],
      links: [],
      roles: ['developer', 'tester'],
      joinedAt: at(-40),
      createdAt: at(-40),
      updatedAt: at(-3),
    },
    {
      id: 'u_nont',
      handle: 'nontbuilds',
      displayName: 'นนท์ ธนวัฒน์',
      isDemo: true,
      headline: 'Indie developer · Web & Roblox',
      bio: 'สร้างเครื่องมือการเงินสำหรับคนไทยและเกมอาร์เคดเล็ก ๆ ชอบฟีดแบ็กที่บอกขั้นตอนทำซ้ำชัดเจน',
      avatarColor: '#0f766e',
      location: 'เชียงใหม่',
      skills: ['React', 'Node.js', 'ฟิสิกส์เกม'],
      interests: ['Fintech', 'Roblox', 'Developer Tools'],
      devices: [
        { id: 'dev_nont_1', label: 'MacBook Pro', platform: 'macos', os: 'macOS 15' },
        { id: 'dev_nont_2', label: 'iPad Air', platform: 'ios', os: 'iPadOS 18' },
      ],
      links: [{ label: 'เว็บส่วนตัว', url: 'https://example.com/nont' }],
      roles: ['developer'],
      joinedAt: at(-180),
      createdAt: at(-180),
      updatedAt: at(-9),
    },
    {
      id: 'u_praew',
      handle: 'praewmakes',
      displayName: 'แพรว ศิริกานต์',
      isDemo: true,
      headline: 'Product designer & maker',
      bio: 'ทำแอปสุขภาพและเครื่องมือ AI สำหรับงานเขียน เปิดรับฟีดแบ็กจากผู้ใช้จริงเสมอ',
      avatarColor: '#9d174d',
      location: 'ขอนแก่น',
      skills: ['Product Design', 'Flutter', 'Research'],
      interests: ['Health', 'AI Tools', 'Mobile'],
      devices: [
        { id: 'dev_praew_1', label: 'iPhone 15', platform: 'ios', os: 'iOS 18' },
        { id: 'dev_praew_2', label: 'Galaxy S24', platform: 'android', os: 'Android 15' },
      ],
      links: [],
      roles: ['developer', 'tester'],
      joinedAt: at(-150),
      createdAt: at(-150),
      updatedAt: at(-6),
    },
    {
      id: 'u_mint',
      handle: 'mintqa',
      displayName: 'มิ้นท์ วรินทร์',
      isDemo: true,
      headline: 'QA specialist · Mobile & Web',
      bio: 'ทดสอบซอฟต์แวร์มา 4 ปี ถนัดการเขียนขั้นตอนทำซ้ำที่นักพัฒนาอ่านแล้วแก้ได้ทันที',
      avatarColor: '#7c3aed',
      location: 'กรุงเทพฯ',
      skills: ['Manual QA', 'API Testing', 'Accessibility'],
      interests: ['SaaS', 'Accessibility', 'Fintech'],
      devices: [
        { id: 'dev_mint_1', label: 'MacBook Air', platform: 'macos', os: 'macOS 15' },
        { id: 'dev_mint_2', label: 'iPhone 13', platform: 'ios', os: 'iOS 18' },
        { id: 'dev_mint_3', label: 'Pixel 6a', platform: 'android', os: 'Android 14' },
      ],
      links: [],
      roles: ['tester'],
      joinedAt: at(-120),
      createdAt: at(-120),
      updatedAt: at(-1),
    },
    {
      id: 'u_korn',
      handle: 'korntester',
      displayName: 'กร ณัฐพล',
      isDemo: true,
      headline: 'Mobile tester · Game enthusiast',
      bio: 'ชอบทดสอบแอปมือถือและเกมที่ยังอยู่ในช่วง Beta',
      avatarColor: '#b45309',
      location: 'ชลบุรี',
      skills: ['Mobile QA', 'Game Testing'],
      interests: ['Games', 'Mobile', 'Roblox'],
      devices: [
        { id: 'dev_korn_1', label: 'ROG Phone 8', platform: 'android', os: 'Android 15' },
        { id: 'dev_korn_2', label: 'Windows PC', platform: 'windows', os: 'Windows 11' },
      ],
      links: [],
      roles: ['tester'],
      joinedAt: at(-95),
      createdAt: at(-95),
      updatedAt: at(-2),
    },
    {
      id: 'u_fern',
      handle: 'fernplays',
      displayName: 'เฟิร์น อารียา',
      isDemo: true,
      headline: 'Game tester · Roblox & PC',
      bio: 'เล่นเกมทุกวันและจดบั๊กที่เจอทันที ถนัดบั๊กด้านกราฟิกและ performance',
      avatarColor: '#0369a1',
      location: 'ภูเก็ต',
      skills: ['Game Testing', 'Performance', 'Video capture'],
      interests: ['Games', 'Roblox', 'Esports'],
      devices: [
        { id: 'dev_fern_1', label: 'Gaming PC', platform: 'windows', os: 'Windows 11' },
        { id: 'dev_fern_2', label: 'iPad', platform: 'ios', os: 'iPadOS 18' },
      ],
      links: [],
      roles: ['tester'],
      joinedAt: at(-75),
      createdAt: at(-75),
      updatedAt: at(-4),
    },
    {
      id: 'u_tan',
      handle: 'tanwatch',
      displayName: 'ธันวา ภูมิ',
      isDemo: true,
      headline: 'Beta tester · Data & dashboards',
      bio: 'สนใจเครื่องมือวิเคราะห์ข้อมูลและแดชบอร์ด',
      avatarColor: '#4d7c0f',
      location: 'นครราชสีมา',
      skills: ['Data Analysis', 'Excel', 'SQL'],
      interests: ['Data', 'SaaS', 'Productivity'],
      devices: [{ id: 'dev_tan_1', label: 'ThinkPad', platform: 'linux', os: 'Ubuntu 24.04' }],
      links: [],
      roles: ['tester'],
      joinedAt: at(-60),
      createdAt: at(-60),
      updatedAt: at(-5),
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Projects                                                         */
  /* ---------------------------------------------------------------- */

  const baseEligibility = {
    minLevel: 1,
    minReputation: 0,
    requiredPlatforms: [] as Platform[],
    notes: '',
  };

  const projects: Project[] = [
    {
      id: 'p_pocketledger',
      ownerId: 'u_nont',
      title: 'PocketLedger',
      tagline: 'สมุดบัญชีรายรับรายจ่ายแบบ Private-first สำหรับคนไทย',
      description:
        'PocketLedger คือแอปบันทึกรายรับรายจ่ายที่ทำงานบนเบราว์เซอร์และซิงก์เฉพาะเมื่อผู้ใช้เลือก เป้าหมายของรอบ Beta นี้คือการทดสอบการนำเข้าข้อมูลจากไฟล์ CSV การจัดหมวดหมู่อัตโนมัติ และหน้าสรุปรายเดือน\n\nสิ่งที่อยากให้โฟกัสในรอบนี้:\n• นำเข้าไฟล์ CSV จากธนาคาร 3 แบบ\n• ตรวจสอบยอดคงเหลือหลังแก้ไขรายการ\n• ทดสอบหน้าสรุปรายเดือนบนจอเล็ก\n• ดูว่าข้อความแจ้งเตือนเข้าใจง่ายพอหรือไม่',
      category: 'web-app',
      tags: ['Fintech', 'Productivity', 'Privacy', 'PWA'],
      platforms: ['web', 'android'],
      media: [],
      links: {
        website: 'https://example.com/pocketledger',
        download: '',
        earlyAccess: 'https://example.com/pocketledger/beta',
      },
      eligibility: { ...baseEligibility, minLevel: 1, minReputation: 0 },
      ndaRequired: true,
      ndaText:
        'ข้อมูลทางการเงินที่เห็นในรอบ Beta นี้เป็นข้อมูลตัวอย่าง ขอให้ไม่เผยแพร่ภาพหน้าจอหรือรายละเอียดฟีเจอร์ที่ยังไม่เปิดตัวสู่สาธารณะ การยอมรับนี้บันทึกไว้ในเครื่องของคุณเท่านั้น ไม่ใช่สัญญาทางกฎหมายที่บังคับใช้ได้จริง',
      terms:
        'การเข้าร่วมถือว่าคุณยินยอมให้ผู้พัฒนานำฟีดแบ็กไปปรับปรุงผลิตภัณฑ์ โดยให้เครดิตผู้ทดสอบในหน้า Release Notes',
      status: 'published',
      access: 'closed',
      createdAt: at(-52),
      updatedAt: at(-2),
      publishedAt: at(-50),
      archivedAt: null,
    },
    {
      id: 'p_orbitdash',
      ownerId: 'u_nont',
      title: 'Orbit Dash',
      tagline: 'เกมอาร์เคดแนวไต่ระดับในอวกาศ เล่นรอบละ 90 วินาที',
      description:
        'Orbit Dash เป็นเกมบน Roblox ที่ผู้เล่นกระโดดระหว่างดาวเคราะห์เพื่อทำคะแนนให้ได้มากที่สุดใน 90 วินาที\n\nรอบ Open Beta นี้เปิดให้ทุกคนทดลองได้ทันที สิ่งที่อยากได้ฟีดแบ็ก:\n• ความรู้สึกควบคุมตัวละครด้วยคีย์บอร์ดและทัชสกรีน\n• ความยากของด่าน 3–5\n• เสียงและกราฟิกที่อาจทำให้เฟรมเรตตก\n• ระบบคะแนนที่ดีที่สุด (leaderboard)',
      category: 'game',
      tags: ['Roblox', 'Arcade', 'Multiplayer', 'Casual'],
      platforms: ['roblox', 'web'],
      media: [],
      links: {
        website: '',
        download: '',
        earlyAccess: 'https://example.com/orbitdash',
      },
      eligibility: { ...baseEligibility },
      ndaRequired: false,
      ndaText: '',
      terms: 'เกมนี้อยู่ในช่วง Beta ระบบคะแนนอาจถูกรีเซ็ตก่อนเปิดตัวจริง',
      status: 'published',
      access: 'open',
      createdAt: at(-30),
      updatedAt: at(-1),
      publishedAt: at(-28),
      archivedAt: null,
    },
    {
      id: 'p_siamfit',
      ownerId: 'u_praew',
      title: 'SiamFit',
      tagline: 'แอปออกกำลังกายที่ปรับแผนให้เข้ากับตารางชีวิตคนไทย',
      description:
        'SiamFit ช่วยวางแผนออกกำลังกายรายสัปดาห์โดยอิงเวลาว่างจริงของผู้ใช้ รอบ Beta นี้เน้นทดสอบการสร้างแผนครั้งแรก การแจ้งเตือน และการบันทึกกิจกรรม\n\nสิ่งที่อยากให้ลอง:\n• สร้างแผนออกกำลังกายใหม่ใน 2 นาที\n• บันทึกกิจกรรมและดูสถิติย้อนหลัง\n• ทดสอบการแจ้งเตือนบน Android 14 และ iOS 18\n• ตรวจสอบว่าข้อความให้กำลังใจอ่านแล้วรู้สึกอย่างไร',
      category: 'mobile-app',
      tags: ['Health', 'Fitness', 'Mobile', 'Habit'],
      platforms: ['android', 'ios'],
      media: [],
      links: {
        website: 'https://example.com/siamfit',
        download: 'https://example.com/siamfit/download',
        earlyAccess: '',
      },
      eligibility: { ...baseEligibility, requiredPlatforms: ['android'] },
      ndaRequired: false,
      ndaText: '',
      terms: 'ข้อมูลสุขภาพที่กรอกในรอบ Beta ถูกเก็บในเครื่องของผู้ทดสอบเท่านั้น',
      status: 'published',
      access: 'open',
      createdAt: at(-22),
      updatedAt: at(-1),
      publishedAt: at(-21),
      archivedAt: null,
    },
    {
      id: 'p_promptsmith',
      ownerId: 'u_praew',
      title: 'PromptSmith',
      tagline: 'คลังพรอมป์ต์สำหรับทีมเขียนคอนเทนต์',
      description:
        'PromptSmith ช่วยให้ทีมเขียนคอนเทนต์เก็บพรอมป์ต์ที่ใช้ได้ผลไว้ในที่เดียว พร้อมตัวแปรที่เติมอัตโนมัติ\n\nรอบ Closed Beta นี้รับผู้ทดสอบที่มีประสบการณ์ใช้งานเครื่องมือ AI มาก่อน สิ่งที่อยากได้:\n• ทดสอบการสร้างพรอมป์ต์ที่มีตัวแปร\n• ตรวจสอบการแชร์พรอมป์ต์ภายในทีม\n• ดูว่าหน้าค้นหาช้าเกินไปหรือไม่\n• เสนอวิธีจัดหมวดหมู่ที่เข้าใจง่าย',
      category: 'ai-tool',
      tags: ['AI Tools', 'Writing', 'SaaS', 'Team'],
      platforms: ['web', 'api'],
      media: [],
      links: {
        website: 'https://example.com/promptsmith',
        download: '',
        earlyAccess: 'https://example.com/promptsmith/invite',
      },
      eligibility: { ...baseEligibility, minLevel: 3, minReputation: 10 },
      ndaRequired: true,
      ndaText:
        'พรอมป์ต์และข้อมูลทีมที่เห็นในรอบนี้เป็นข้อมูลตัวอย่าง ห้ามคัดลอกออกนอกระบบ การยอมรับนี้เป็นการรับทราบในเครื่องของคุณเท่านั้น',
      terms: 'ผู้ทดสอบที่ให้ฟีดแบ็กมีคุณภาพจะได้รับสิทธิ์ใช้งานเวอร์ชัน Pro ฟรี 3 เดือนหลังเปิดตัว',
      status: 'published',
      access: 'closed',
      createdAt: at(-14),
      updatedAt: at(0),
      publishedAt: at(-12),
      archivedAt: null,
    },
    {
      id: 'p_focusdock',
      ownerId: 'u_nont',
      title: 'FocusDock',
      tagline: 'ตัวจับเวลาโฟกัสที่อยู่บนขอบจอ',
      description:
        'ฉบับร่าง — กำลังออกแบบตัวจับเวลาแบบ floating บน Windows/macOS พร้อมสถิติรายวัน ยังไม่เปิดรับผู้ทดสอบ',
      category: 'desktop-app',
      tags: ['Productivity', 'Desktop'],
      platforms: ['windows', 'macos'],
      media: [],
      links: { website: '', download: '', earlyAccess: '' },
      eligibility: { ...baseEligibility },
      ndaRequired: false,
      ndaText: '',
      terms: '',
      status: 'draft',
      access: 'closed',
      createdAt: at(-6),
      updatedAt: at(-2),
      publishedAt: null,
      archivedAt: null,
    },
  ];

  const team: ProjectTeamMember[] = projects.map((p, i) => ({
    id: `team_${i + 1}`,
    projectId: p.id,
    userId: p.ownerId,
    role: 'owner',
    addedAt: p.createdAt,
  }));
  // One maintainer so the "team" surface has something real in it.
  team.push({
    id: 'team_m1',
    projectId: 'p_pocketledger',
    userId: 'u_praew',
    role: 'maintainer',
    addedAt: at(-40),
  });

  /* ---------------------------------------------------------------- */
  /* Rounds & builds                                                  */
  /* ---------------------------------------------------------------- */

  const rounds: BetaRound[] = [
    {
      id: 'r_pl_1',
      projectId: 'p_pocketledger',
      number: 1,
      name: 'รอบที่ 1 — นำเข้าข้อมูล CSV',
      access: 'closed',
      status: 'closed',
      slots: 20,
      startsAt: at(-40),
      endsAt: at(-12),
      instructions:
        'นำเข้าไฟล์ CSV ตัวอย่าง 3 ไฟล์ที่แนบไว้ในลิงก์ Build 0.8 แล้วตรวจสอบยอดคงเหลือ จากนั้นทำแบบสอบถามท้ายรอบ',
      rewardXp: 80,
      rewardCredits: 20,
      ndaRequired: true,
      eligibility: { ...baseEligibility },
      createdAt: at(-42),
      updatedAt: at(-12),
    },
    {
      id: 'r_pl_2',
      projectId: 'p_pocketledger',
      number: 2,
      name: 'รอบที่ 2 — หน้าสรุปรายเดือน',
      access: 'closed',
      status: 'open',
      slots: 12,
      startsAt: at(-9),
      endsAt: at(9),
      instructions:
        'ทดสอบหน้าสรุปรายเดือนและการแก้ไขรายการย้อนหลัง ทำเช็กลิสต์ให้ครบ แล้วส่ง Bug ที่มีขั้นตอนทำซ้ำชัดเจน',
      rewardXp: 100,
      rewardCredits: 25,
      ndaRequired: true,
      eligibility: { ...baseEligibility, minLevel: 1 },
      createdAt: at(-10),
      updatedAt: at(-1),
    },
    {
      id: 'r_pl_3',
      projectId: 'p_pocketledger',
      number: 3,
      name: 'รอบที่ 3 — Performance pass (จำกัด 2 ที่นั่ง)',
      access: 'closed',
      status: 'open',
      slots: 2,
      startsAt: at(-4),
      endsAt: at(6),
      instructions:
        'รอบทดสอบประสิทธิภาพสำหรับผู้ทดสอบที่มีประสบการณ์ ทำ profiling หน้าสรุปรายเดือนที่มีข้อมูล 5,000 รายการ',
      rewardXp: 120,
      rewardCredits: 30,
      ndaRequired: true,
      eligibility: { ...baseEligibility, minLevel: 2 },
      createdAt: at(-5),
      updatedAt: at(-1),
    },
    {
      id: 'r_od_1',
      projectId: 'p_orbitdash',
      number: 1,
      name: 'รอบที่ 1 — Open Beta',
      access: 'open',
      status: 'open',
      slots: 30,
      startsAt: at(-18),
      endsAt: at(20),
      instructions:
        'เล่นด่าน 1–5 แล้วบันทึกความรู้สึกที่มีต่อการควบคุมตัวละคร ใส่คะแนนสูงสุดของคุณในรีวิว',
      rewardXp: 60,
      rewardCredits: 12,
      ndaRequired: false,
      eligibility: { ...baseEligibility },
      createdAt: at(-20),
      updatedAt: at(-2),
    },
    {
      id: 'r_sf_1',
      projectId: 'p_siamfit',
      number: 1,
      name: 'รอบที่ 1 — สร้างแผนครั้งแรก',
      access: 'open',
      status: 'open',
      slots: 15,
      startsAt: at(-12),
      endsAt: at(3),
      instructions:
        'สร้างแผนออกกำลังกายใหม่ บันทึกกิจกรรม 2 ครั้ง และตอบแบบสอบถามท้ายรอบ อย่าลืมระบุรุ่นมือถือและระบบปฏิบัติการ',
      rewardXp: 70,
      rewardCredits: 15,
      ndaRequired: false,
      eligibility: { ...baseEligibility, requiredPlatforms: ['android'] },
      createdAt: at(-13),
      updatedAt: at(-1),
    },
    {
      id: 'r_sf_2',
      projectId: 'p_siamfit',
      number: 2,
      name: 'รอบที่ 2 — ตารางซ้อมกับเพื่อน',
      access: 'open',
      status: 'scheduled',
      slots: 25,
      startsAt: at(5),
      endsAt: at(26),
      instructions: 'รอบถัดไปจะเปิดหลังปรับจากฟีดแบ็กรอบที่ 1 เปิดให้จองคิวก่อนได้',
      rewardXp: 80,
      rewardCredits: 18,
      ndaRequired: false,
      eligibility: { ...baseEligibility },
      createdAt: at(-3),
      updatedAt: at(-3),
    },
    {
      id: 'r_ps_1',
      projectId: 'p_promptsmith',
      number: 1,
      name: 'รอบที่ 1 — Closed Beta',
      access: 'closed',
      status: 'open',
      slots: 8,
      startsAt: at(-7),
      endsAt: at(14),
      instructions:
        'สร้างพรอมป์ต์ 3 รายการที่มีตัวแปร แชร์ให้เพื่อนร่วมทีมจำลอง และรายงานปัญหาที่พบ',
      rewardXp: 90,
      rewardCredits: 20,
      ndaRequired: true,
      eligibility: { ...baseEligibility, minLevel: 3, minReputation: 10 },
      createdAt: at(-8),
      updatedAt: at(-1),
    },
    {
      id: 'r_fd_1',
      projectId: 'p_focusdock',
      number: 1,
      name: 'รอบที่ 1 — ฉบับร่าง',
      access: 'closed',
      status: 'draft',
      slots: 10,
      startsAt: at(14),
      endsAt: at(40),
      instructions: 'ยังไม่เปิดรับ',
      rewardXp: 50,
      rewardCredits: 10,
      ndaRequired: false,
      eligibility: { ...baseEligibility },
      createdAt: at(-6),
      updatedAt: at(-2),
    },
  ];

  const builds: BuildVersion[] = [
    {
      id: 'b_pl_080',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_1',
      version: '0.8.1',
      notes: 'เพิ่มการนำเข้า CSV จาก 3 ธนาคาร, แก้ยอดคงเหลือคลาดเคลื่อน',
      releasedAt: at(-40),
      createdAt: at(-40),
    },
    {
      id: 'b_pl_091',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      version: '0.9.1',
      notes: 'หน้าสรุปรายเดือนใหม่, แก้ปัญหาแก้ไขรายการแล้วยอดไม่รีเฟรช',
      releasedAt: at(-9),
      createdAt: at(-9),
    },
    {
      id: 'b_pl_092',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      version: '0.9.2',
      notes: 'ปรับ performance หน้าสรุปรายเดือน, เพิ่มตัวกรองหมวดหมู่',
      releasedAt: at(-2),
      createdAt: at(-2),
    },
    {
      id: 'b_pl_100b',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_3',
      version: '1.0.0-beta.1',
      notes: 'build สำหรับ profiling ข้อมูล 5,000 รายการ',
      releasedAt: at(-4),
      createdAt: at(-4),
    },
    {
      id: 'b_od_040',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      version: '0.4.0',
      notes: 'ด่าน 1–5, ระบบคะแนน, ปรับ gravity',
      releasedAt: at(-18),
      createdAt: at(-18),
    },
    {
      id: 'b_od_041',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      version: '0.4.1',
      notes: 'แก้บั๊กตัวละครค้างบนขอบดาว, ปรับเสียง',
      releasedAt: at(-6),
      createdAt: at(-6),
    },
    {
      id: 'b_sf_020',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      version: '0.2.0',
      notes: 'สร้างแผนอัตโนมัติ, แจ้งเตือนรายวัน',
      releasedAt: at(-12),
      createdAt: at(-12),
    },
    {
      id: 'b_ps_010',
      projectId: 'p_promptsmith',
      roundId: 'r_ps_1',
      version: '0.1.0',
      notes: 'รุ่นแรกสำหรับ Closed Beta',
      releasedAt: at(-7),
      createdAt: at(-7),
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Test cases & surveys                                             */
  /* ---------------------------------------------------------------- */

  const testCases: TestCase[] = [];
  const addCases = (roundId: string, projectId: string, items: [string, string, boolean][]) => {
    items.forEach(([title, description, required], i) => {
      testCases.push({
        id: `tc_${roundId}_${i + 1}`,
        projectId,
        roundId,
        title,
        description,
        order: i,
        required,
        createdAt: at(-20),
      });
    });
  };
  addCases('r_pl_2', 'p_pocketledger', [
    ['นำเข้าไฟล์ CSV จากธนาคาร A', 'ตรวจสอบว่าจำนวนรายการตรงกับไฟล์ต้นฉบับ', true],
    ['แก้ไขรายการย้อนหลัง', 'แก้จำนวนเงินแล้วยอดคงเหลือต้องอัปเดตทันที', true],
    ['สลับเดือนในหน้าสรุปรายเดือน', 'กราฟและยอดรวมต้องเปลี่ยนตามเดือนที่เลือก', true],
    ['ทดสอบบนจอ 375px', 'ตารางต้องเลื่อนแนวนอนได้โดยไม่ตัดข้อความ', true],
    ['ส่งออกข้อมูลเป็น CSV', 'ไฟล์ที่ส่งออกต้องเปิดใน Excel ได้', false],
  ]);
  addCases('r_pl_3', 'p_pocketledger', [
    ['โหลดหน้าสรุปรายเดือนที่มี 5,000 รายการ', 'ต้องแสดงผลภายใน 3 วินาทีบนอุปกรณ์ทั่วไป', true],
    ['วัดเฟรมเรตขณะเลื่อนกราฟ', 'ต้องไม่ต่ำกว่า 45fps', true],
    ['ตรวจหน่วยความจำหลังใช้งาน 10 นาที', 'ไม่ควรเกิน 400MB', false],
  ]);
  addCases('r_od_1', 'p_orbitdash', [
    ['เล่นด่าน 1 ด้วยคีย์บอร์ด', 'ตัวละครต้องตอบสนองทันที ไม่มีดีเลย์', true],
    ['เล่นด่าน 3 ด้วยทัชสกรีน', 'ปุ่มกระโดดต้องกดติดทุกครั้ง', true],
    ['ทำคะแนนสูงสุดและตรวจ leaderboard', 'คะแนนต้องขึ้นอันดับถูกต้อง', true],
    ['ปิดเสียงแล้วเล่นต่อ', 'เกมต้องไม่ค้าง', false],
  ]);
  addCases('r_sf_1', 'p_siamfit', [
    ['สร้างแผนออกกำลังกายใหม่', 'ทำได้ภายใน 2 นาทีโดยไม่ต้องอ่านคำแนะนำ', true],
    ['บันทึกกิจกรรม 1 ครั้ง', 'สถิติรายสัปดาห์ต้องอัปเดต', true],
    ['ทดสอบการแจ้งเตือน', 'แจ้งเตือนต้องมาถึงตามเวลาที่ตั้ง', true],
    ['เปิดโหมดตัวอักษรใหญ่', 'ข้อความต้องไม่ถูกตัด', false],
  ]);
  addCases('r_ps_1', 'p_promptsmith', [
    ['สร้างพรอมป์ต์ที่มี 2 ตัวแปร', 'บันทึกและเรียกใช้ซ้ำได้', true],
    ['แชร์พรอมป์ต์ให้สมาชิกทีม', 'สมาชิกเห็นพรอมป์ต์ภายใน 5 วินาที', true],
    ['ค้นหาพรอมป์ต์ด้วยคำสำคัญ', 'ผลลัพธ์ต้องตรงกับคำค้น', true],
  ]);

  const surveys: Survey[] = [
    {
      id: 'sv_pl_2',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      title: 'แบบสอบถามท้ายรอบที่ 2',
      description: 'ใช้เวลาประมาณ 2 นาที คำตอบช่วยให้เราจัดลำดับงานก่อนเปิดตัว',
      questions: [
        {
          id: 'q1',
          type: 'rating',
          label: 'ความง่ายในการนำเข้าข้อมูลให้คะแนนเท่าไร',
          help: '1 = ยากมาก, 5 = ง่ายมาก',
          required: true,
          options: [],
        },
        {
          id: 'q2',
          type: 'single',
          label: 'หน้าจอใดที่คุณใช้บ่อยที่สุด',
          help: '',
          required: true,
          options: ['หน้าสรุปรายเดือน', 'หน้ารายการ', 'หน้าตั้งค่า', 'หน้าเพิ่มรายการ'],
        },
        {
          id: 'q3',
          type: 'multi',
          label: 'อะไรทำให้คุณติดขัดระหว่างทดสอบ (เลือกได้หลายข้อ)',
          help: '',
          required: false,
          options: ['ไม่เข้าใจปุ่ม', 'ข้อมูลตัวอย่างไม่พอ', 'ช้า', 'ข้อความผิดพลาดไม่ชัดเจน'],
        },
        {
          id: 'q4',
          type: 'text',
          label: 'ถ้าปรับได้หนึ่งอย่าง คุณจะปรับอะไร',
          help: 'ตอบสั้น ๆ ก็ได้',
          required: true,
          options: [],
        },
      ],
      createdAt: at(-9),
      updatedAt: at(-9),
    },
    {
      id: 'sv_sf_1',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      title: 'แบบสอบถามประสบการณ์ครั้งแรก',
      description: 'ถามถึงการสร้างแผนครั้งแรกและการแจ้งเตือน',
      questions: [
        {
          id: 'q1',
          type: 'rating',
          label: 'การสร้างแผนครั้งแรกง่ายแค่ไหน',
          help: '1 = ยากมาก, 5 = ง่ายมาก',
          required: true,
          options: [],
        },
        {
          id: 'q2',
          type: 'single',
          label: 'คุณจะแนะนำแอปนี้ให้เพื่อนไหม',
          help: '',
          required: true,
          options: ['แนะนำแน่นอน', 'อาจจะ', 'ไม่แนะนำ'],
        },
        {
          id: 'q3',
          type: 'text',
          label: 'ข้อความให้กำลังใจในแอปอ่านแล้วรู้สึกอย่างไร',
          help: '',
          required: false,
          options: [],
        },
      ],
      createdAt: at(-12),
      updatedAt: at(-12),
    },
    {
      id: 'sv_od_1',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      title: 'ความรู้สึกหลังเล่น 10 นาที',
      description: 'ตอบสั้น ๆ 3 ข้อ',
      questions: [
        {
          id: 'q1',
          type: 'scale',
          label: 'ความสนุก',
          help: '1–10',
          required: true,
          options: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
        },
        {
          id: 'q2',
          type: 'single',
          label: 'ด่านที่ชอบที่สุด',
          help: '',
          required: true,
          options: ['ด่าน 1', 'ด่าน 2', 'ด่าน 3', 'ด่าน 4', 'ด่าน 5'],
        },
        {
          id: 'q3',
          type: 'text',
          label: 'อะไรทำให้เลิกเล่น',
          help: 'ถ้าไม่มี ตอบ "ไม่มี"',
          required: false,
          options: [],
        },
      ],
      createdAt: at(-18),
      updatedAt: at(-18),
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Memberships, NDA, applications, invitations                      */
  /* ---------------------------------------------------------------- */

  const memberships: Membership[] = [];
  const ndaAcceptances: NdaAcceptance[] = [];

  const addNda = (userId: string, projectId: string, roundId: string, days: number) => {
    const nda: NdaAcceptance = {
      id: `nda_${userId}_${roundId}`,
      userId,
      projectId,
      roundId,
      ndaVersion: 'v1',
      acceptedAt: at(days),
    };
    ndaAcceptances.push(nda);
    return nda;
  };

  const addMembership = (
    userId: string,
    projectId: string,
    roundId: string,
    source: Membership['source'],
    status: Membership['status'],
    joinedDays: number,
    completedDays: number | null,
    ndaId: string | null,
  ) => {
    memberships.push({
      id: `m_${userId}_${roundId}`,
      projectId,
      roundId,
      userId,
      status,
      source,
      joinedAt: at(joinedDays),
      updatedAt: at(completedDays ?? joinedDays),
      completedAt: completedDays === null ? null : at(completedDays),
      ndaAcceptanceId: ndaId,
    });
  };

  // PocketLedger round 1 (finished) — closed beta with NDA.
  const ndaMint1 = addNda('u_mint', 'p_pocketledger', 'r_pl_1', -38);
  const ndaKorn1 = addNda('u_korn', 'p_pocketledger', 'r_pl_1', -37);
  addMembership('u_mint', 'p_pocketledger', 'r_pl_1', 'invitation', 'completed', -38, -14, ndaMint1.id);
  addMembership('u_korn', 'p_pocketledger', 'r_pl_1', 'application', 'completed', -37, -15, ndaKorn1.id);

  // Round 2 (current) — tan joined, mint has a pending invitation, korn applied.
  const ndaTan2 = addNda('u_tan', 'p_pocketledger', 'r_pl_2', -6);
  addMembership('u_tan', 'p_pocketledger', 'r_pl_2', 'application', 'active', -6, null, ndaTan2.id);

  // Round 3 (full: 2/2 slots).
  const ndaMint3 = addNda('u_mint', 'p_pocketledger', 'r_pl_3', -4);
  const ndaKorn3 = addNda('u_korn', 'p_pocketledger', 'r_pl_3', -4);
  addMembership('u_mint', 'p_pocketledger', 'r_pl_3', 'open-join', 'active', -4, null, ndaMint3.id);
  addMembership('u_korn', 'p_pocketledger', 'r_pl_3', 'invitation', 'active', -4, null, ndaKorn3.id);

  // Orbit Dash open beta.
  addMembership('u_fern', 'p_orbitdash', 'r_od_1', 'open-join', 'active', -17, null, null);
  addMembership('u_korn', 'p_orbitdash', 'r_od_1', 'open-join', 'active', -16, null, null);
  addMembership('u_tan', 'p_orbitdash', 'r_od_1', 'open-join', 'active', -15, null, null);
  addMembership('u_you', 'p_orbitdash', 'r_od_1', 'open-join', 'active', -10, null, null);

  // SiamFit open beta.
  addMembership('u_fern', 'p_siamfit', 'r_sf_1', 'open-join', 'active', -11, null, null);
  addMembership('u_mint', 'p_siamfit', 'r_sf_1', 'open-join', 'active', -10, null, null);

  // PromptSmith closed beta with NDA.
  const ndaMintPs = addNda('u_mint', 'p_promptsmith', 'r_ps_1', -6);
  addMembership('u_mint', 'p_promptsmith', 'r_ps_1', 'application', 'active', -6, null, ndaMintPs.id);

  const invitations: Invitation[] = [
    {
      id: 'inv_mint_pl2',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      userId: 'u_mint',
      invitedBy: 'u_nont',
      message: 'รอบนี้เน้นหน้าสรุปรายเดือน น่าจะตรงกับประสบการณ์ของคุณ 🙂',
      status: 'pending',
      createdAt: at(-2),
      updatedAt: at(-2),
      respondedAt: null,
    },
    {
      id: 'inv_fern_ps1',
      projectId: 'p_promptsmith',
      roundId: 'r_ps_1',
      userId: 'u_fern',
      invitedBy: 'u_praew',
      message: 'อยากให้ลองมุมมองคนทำงานคอนเทนต์ดูครับ',
      status: 'pending',
      createdAt: at(-3),
      updatedAt: at(-3),
      respondedAt: null,
    },
    {
      id: 'inv_korn_pl3',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_3',
      userId: 'u_korn',
      invitedBy: 'u_nont',
      message: 'รอบ performance ต้องการอุปกรณ์ Android ที่แรง',
      status: 'accepted',
      createdAt: at(-5),
      updatedAt: at(-4),
      respondedAt: at(-4),
    },
  ];

  const applications: Application[] = [
    {
      id: 'app_korn_pl2',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      userId: 'u_korn',
      message:
        'สนใจรอบนี้ครับ ผมทดสอบแอปการเงินบน Android มาหลายตัว และมีอุปกรณ์ ROG Phone 8 กับ Windows PC',
      status: 'pending',
      createdAt: at(-1),
      updatedAt: at(-1),
      decidedAt: null,
      decidedBy: null,
      decisionNote: '',
    },
    {
      id: 'app_tan_sf1',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      userId: 'u_tan',
      message: 'อยากลองทดสอบการบันทึกกิจกรรมและสถิติครับ แต่อุปกรณ์เป็น Linux — ไม่แน่ใจว่าเข้ากันได้ไหม',
      status: 'pending',
      createdAt: at(-2),
      updatedAt: at(-2),
      decidedAt: null,
      decidedBy: null,
      decisionNote: '',
    },
    {
      id: 'app_you_ps1',
      projectId: 'p_promptsmith',
      roundId: 'r_ps_1',
      userId: 'u_you',
      message: 'ผมใช้เครื่องมือ AI เขียนคอนเทนต์ทุกวัน อยากช่วยทดสอบเรื่องตัวแปรในพรอมป์ต์ครับ',
      status: 'pending',
      createdAt: at(-1),
      updatedAt: at(-1),
      decidedAt: null,
      decidedBy: null,
      decisionNote: '',
    },
    {
      id: 'app_mint_pl1',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_1',
      userId: 'u_mint',
      message: 'ขอลองทดสอบรอบนำเข้าข้อมูลครับ',
      status: 'approved',
      createdAt: at(-39),
      updatedAt: at(-38),
      decidedAt: at(-38),
      decidedBy: 'u_nont',
      decisionNote: 'เชิญเข้าร่วมแล้ว',
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Feedback                                                         */
  /* ---------------------------------------------------------------- */

  const env = (os: string, browser: string, device: string, build: string): EnvironmentInfo => ({
    os,
    browser,
    device,
    build,
  });

  const attach = (
    id: string,
    kind: AttachmentRef['kind'],
    name: string,
    url: string,
    bytes = 0,
  ): AttachmentRef => ({ id, kind, name, url, bytes, embedded: false });

  const acceptedByDev = (by: string, days: number, bonusXp = 0) => ({
    status: 'accepted' as const,
    reason: 'ขั้นตอนทำซ้ำชัดเจนและมีข้อมูลอุปกรณ์ครบ ขอบคุณครับ',
    decidedBy: by,
    decidedAt: at(days),
    bonusXp,
  });

  const bugReports: BugReport[] = [
    {
      id: 'bug_pl_101',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_1',
      buildId: 'b_pl_080',
      authorId: 'u_mint',
      title: 'ยอดคงเหลือไม่รีเฟรชหลังลบรายการล่าสุด',
      description:
        'เมื่อลบรายการล่าสุดออกจากรายการธุรกรรม ยอดคงเหลือด้านบนยังแสดงค่าเดิมจนกว่าจะรีโหลดหน้า',
      severity: 'high',
      steps:
        '1. เปิดหน้า "รายการ" ของเดือน พ.ย.\n2. ลบรายการที่มีจำนวนเงิน 250 บาท\n3. สังเกตยอดคงเหลือด้านบน',
      expected: 'ยอดคงเหลือควรลดลงทันที 250 บาท',
      actual: 'ยอดคงเหลือยังเป็นค่าเดิม ต้องรีโหลดหน้าถึงจะอัปเดต',
      environment: env('Windows 11', 'Chrome 141', 'Notebook', '0.8.1'),
      attachments: [attach('att_1', 'link', 'บันทึกหน้าจอ', 'https://example.com/screens/pocketledger-balance.webm')],
      status: 'accepted',
      decision: acceptedByDev('u_nont', -24, 20),
      history: [
        { id: 'fh_1', at: at(-26), by: 'u_mint', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_2', at: at(-24), by: 'u_nont', status: 'accepted', note: 'ยืนยันแล้ว แก้ใน 0.9.0' },
      ],
      createdAt: at(-26),
      updatedAt: at(-24),
      submittedAt: at(-26),
    },
    {
      id: 'bug_pl_102',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_1',
      buildId: 'b_pl_080',
      authorId: 'u_mint',
      title: 'นำเข้า CSV ของธนาคาร B แล้ววันที่สลับวัน/เดือน',
      description:
        'ไฟล์ CSV ที่มีรูปแบบ dd/MM/yyyy ถูกอ่านเป็น MM/dd/yyyy ทำให้รายการวันที่ 05/11/2026 กลายเป็น 11 พ.ค.',
      severity: 'critical',
      steps:
        '1. เตรียมไฟล์ CSV รูปแบบ dd/MM/yyyy\n2. นำเข้าที่หน้า "นำเข้า"\n3. ตรวจวันที่ในรายการ',
      expected: 'วันที่ต้องตรงกับต้นฉบับ',
      actual: 'วันและเดือนสลับกันเมื่อเลขวัน ≤ 12',
      environment: env('Windows 11', 'Firefox 140', 'Notebook', '0.8.1'),
      attachments: [],
      status: 'accepted',
      decision: acceptedByDev('u_nont', -20, 30),
      history: [
        { id: 'fh_3', at: at(-22), by: 'u_mint', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_4', at: at(-20), by: 'u_nont', status: 'accepted', note: 'ยืนยัน แก้ parser แล้ว' },
      ],
      createdAt: at(-22),
      updatedAt: at(-20),
      submittedAt: at(-22),
    },
    {
      id: 'bug_pl_103',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_1',
      buildId: 'b_pl_080',
      authorId: 'u_mint',
      title: 'ปุ่ม "บันทึก" ยังกดได้หลังบันทึกสำเร็จ ทำให้เกิดรายการซ้ำ',
      description: 'กดปุ่มบันทึกรัว ๆ แล้วเกิดรายการซ้ำ 2 รายการ',
      severity: 'medium',
      steps: '1. เพิ่มรายการใหม่\n2. กดปุ่มบันทึก 2 ครั้งติดกัน\n3. ดูรายการ',
      expected: 'ควรบันทึกครั้งเดียว',
      actual: 'เกิดรายการซ้ำ',
      environment: env('macOS 15', 'Safari 18', 'MacBook Air', '0.8.1'),
      attachments: [],
      status: 'accepted',
      decision: acceptedByDev('u_nont', -16, 0),
      history: [
        { id: 'fh_5', at: at(-18), by: 'u_mint', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_6', at: at(-16), by: 'u_nont', status: 'accepted', note: 'แก้ด้วย debounce' },
      ],
      createdAt: at(-18),
      updatedAt: at(-16),
      submittedAt: at(-18),
    },
    {
      id: 'bug_pl_104',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_1',
      buildId: 'b_pl_080',
      authorId: 'u_korn',
      title: 'หน้าจอ 360px แล้วตารางรายการถูกตัดขอบขวา',
      description: 'บนจอเล็ก ตารางไม่สามารถเลื่อนแนวนอนได้ ทำให้เห็นจำนวนเงินไม่ครบ',
      severity: 'medium',
      steps: '1. เปิด Chrome DevTools โหมด 360x740\n2. เปิดหน้า "รายการ"\n3. เลื่อนแนวนอน',
      expected: 'ตารางเลื่อนได้',
      actual: 'เนื้อหาถูกตัดและไม่มี scrollbar',
      environment: env('Android 15', 'Chrome 141', 'ROG Phone 8', '0.8.1'),
      attachments: [],
      status: 'accepted',
      decision: acceptedByDev('u_nont', -22, 10),
      history: [
        { id: 'fh_7', at: at(-23), by: 'u_korn', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_8', at: at(-22), by: 'u_nont', status: 'accepted', note: 'ยืนยัน แก้ CSS แล้ว' },
      ],
      createdAt: at(-23),
      updatedAt: at(-22),
      submittedAt: at(-23),
    },
    {
      id: 'bug_pl_201',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      buildId: 'b_pl_092',
      authorId: 'u_tan',
      title: 'ตัวกรองหมวดหมู่ในหน้าสรุปรายเดือนไม่จำค่าที่เลือก',
      description:
        'เลือกหมวด "อาหาร" แล้วเปลี่ยนไปหน้าอื่น กลับมาแล้วตัวกรองรีเซ็ตเป็น "ทั้งหมด" ทุกครั้ง',
      severity: 'low',
      steps: '1. เปิดหน้าสรุปรายเดือน\n2. เลือกหมวด "อาหาร"\n3. ไปหน้า "เพิ่มรายการ" แล้วกลับมา',
      expected: 'ตัวกรองควรคงอยู่',
      actual: 'ตัวกรองรีเซ็ต',
      environment: env('Ubuntu 24.04', 'Firefox 141', 'ThinkPad', '0.9.2'),
      attachments: [],
      status: 'submitted',
      decision: null,
      history: [{ id: 'fh_9', at: at(-1), by: 'u_tan', status: 'submitted', note: 'ส่ง Bug ใหม่' }],
      createdAt: at(-1),
      updatedAt: at(-1),
      submittedAt: at(-1),
    },
    {
      id: 'bug_pl_301',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_3',
      buildId: 'b_pl_100b',
      authorId: 'u_mint',
      title: 'หน้าสรุปรายเดือนค้าง 6 วินาทีเมื่อมี 5,000 รายการ',
      description: 'โหลดหน้าสรุปรายเดือนที่มีข้อมูล 5,000 รายการแล้วหน้าค้าง นานราว 6 วินาทีก่อนกราฟแสดง',
      severity: 'high',
      steps: '1. นำเข้าข้อมูล 5,000 รายการ\n2. เปิดหน้าสรุปรายเดือน\n3. จับเวลาจนกราฟแสดงผล',
      expected: 'แสดงผลภายใน 3 วินาที',
      actual: 'ใช้เวลา 6.2 วินาที',
      environment: env('macOS 15', 'Chrome 141', 'MacBook Air M2', '1.0.0-beta.1'),
      attachments: [],
      status: 'needs-revision',
      decision: {
        status: 'needs-revision',
        reason: 'ช่วยแนบข้อมูลจำนวนแถวและอุปกรณ์ที่แน่ชัดอีกครั้งได้ไหมครับ และถ้ามี screen recording จะดีมาก',
        decidedBy: 'u_nont',
        decidedAt: at(-2),
        bonusXp: 0,
      },
      history: [
        { id: 'fh_10', at: at(-3), by: 'u_mint', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_11', at: at(-2), by: 'u_nont', status: 'needs-revision', note: 'ขอข้อมูลเพิ่ม' },
      ],
      createdAt: at(-3),
      updatedAt: at(-2),
      submittedAt: at(-3),
    },
    {
      id: 'bug_pl_302',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_3',
      buildId: 'b_pl_100b',
      authorId: 'u_korn',
      title: 'รู้สึกว่าหน้าจอช้า',
      description: 'เปิดหน้าแรกแล้วรู้สึกช้า ไม่แน่ใจว่าเกี่ยวกับข้อมูลเยอะหรือเปล่า',
      severity: 'low',
      steps: 'เปิดแอป',
      expected: 'เร็วขึ้น',
      actual: 'ช้า',
      environment: env('Android 15', 'Chrome', 'ROG Phone 8', '1.0.0-beta.1'),
      attachments: [],
      status: 'rejected',
      decision: {
        status: 'rejected',
        reason: 'ยังไม่มีข้อมูลเพียงพอให้ตรวจสอบได้ กรุณาแจ้งหน้าที่เกิดปัญหาและเวลาที่วัดได้',
        decidedBy: 'u_nont',
        decidedAt: at(-1),
        bonusXp: 0,
      },
      history: [
        { id: 'fh_12', at: at(-2), by: 'u_korn', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_13', at: at(-1), by: 'u_nont', status: 'rejected', note: 'ข้อมูลไม่พอ' },
      ],
      createdAt: at(-2),
      updatedAt: at(-1),
      submittedAt: at(-2),
    },
    {
      id: 'bug_od_101',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      buildId: 'b_od_041',
      authorId: 'u_you',
      title: 'ตัวละครค้างบนขอบดาวดวงที่ 3 เมื่อกระโดดพร้อมกันสองครั้ง',
      description: 'ถ้ากดกระโดดสองครั้งติดกันตอนอยู่ขอบดาว ตัวละครจะค้างและต้องรอ 5 วินาที',
      severity: 'medium',
      steps: '1. ไปด่าน 3\n2. ยืนที่ขอบดาวแล้วกด Space สองครั้งติดกัน\n3. รอ',
      expected: 'ตัวละครกระโดดปกติ',
      actual: 'ตัวละครค้างประมาณ 5 วินาที',
      environment: env('Windows 11', 'Chrome 141', 'Gaming PC', '0.4.1'),
      attachments: [],
      status: 'submitted',
      decision: null,
      history: [{ id: 'fh_14', at: at(-2), by: 'u_you', status: 'submitted', note: 'ส่ง Bug ใหม่' }],
      createdAt: at(-2),
      updatedAt: at(-2),
      submittedAt: at(-2),
    },
    {
      id: 'bug_od_102',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      buildId: 'b_od_040',
      authorId: 'u_fern',
      title: 'เสียงเพลงพื้นหลังเล่นซ้อนกันหลังกลับจากหน้าคะแนน',
      description: 'กลับจากหน้าคะแนนแล้วเพลงพื้นหลังเล่นซ้อนเป็นสองชั้น',
      severity: 'medium',
      steps: '1. เล่นจนจบรอบ\n2. อยู่ที่หน้าคะแนน\n3. กดเล่นอีกครั้ง',
      expected: 'เพลงเล่นชั้นเดียว',
      actual: 'เพลงซ้อนกัน 2 ชั้น',
      environment: env('Windows 11', 'Chrome 141', 'Gaming PC', '0.4.0'),
      attachments: [],
      status: 'accepted',
      decision: acceptedByDev('u_nont', -8, 15),
      history: [
        { id: 'fh_15', at: at(-10), by: 'u_fern', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_16', at: at(-8), by: 'u_nont', status: 'accepted', note: 'ยืนยัน แก้ใน 0.4.1' },
      ],
      createdAt: at(-10),
      updatedAt: at(-8),
      submittedAt: at(-10),
    },
    {
      id: 'bug_sf_101',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      buildId: 'b_sf_020',
      authorId: 'u_fern',
      title: 'แจ้งเตือนออกกำลังกายไม่ดังเมื่อตั้งเวลา 06:30',
      description: 'ตั้งแจ้งเตือน 06:30 แล้วแต่ไม่มีการแจ้งเตือนเลยในเช้าวันถัดมา',
      severity: 'high',
      steps: '1. ตั้งแผนออกกำลังกายเวลา 06:30\n2. อนุญาตการแจ้งเตือน\n3. รอถึงเวลา',
      expected: 'มีแจ้งเตือน',
      actual: 'ไม่มีแจ้งเตือน',
      environment: env('iOS 18', 'Safari', 'iPhone 14', '0.2.0'),
      attachments: [],
      status: 'accepted',
      decision: acceptedByDev('u_praew', -5, 20),
      history: [
        { id: 'fh_17', at: at(-7), by: 'u_fern', status: 'submitted', note: 'ส่ง Bug ใหม่' },
        { id: 'fh_18', at: at(-5), by: 'u_praew', status: 'accepted', note: 'ยืนยัน แก้ timezone แล้ว' },
      ],
      createdAt: at(-7),
      updatedAt: at(-5),
      submittedAt: at(-7),
    },
  ];

  const reviews: Review[] = [
    {
      id: 'rev_pl_101',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_1',
      authorId: 'u_mint',
      rating: 4,
      title: 'ใช้งานง่าย แต่ต้องแก้วันที่ใน CSV',
      body: 'ภาพรวมดีมาก การจัดหมวดหมู่อัตโนมัติแม่นกว่าที่คิด หน้าสรุปอ่านง่าย ส่วนที่ต้องแก้คือการอ่านวันที่จากไฟล์ CSV ของธนาคาร B และปุ่มบันทึกที่กดซ้ำได้',
      status: 'accepted',
      decision: acceptedByDev('u_nont', -13, 10),
      history: [
        { id: 'fh_19', at: at(-15), by: 'u_mint', status: 'submitted', note: 'ส่งรีวิว' },
        { id: 'fh_20', at: at(-13), by: 'u_nont', status: 'accepted', note: 'ขอบคุณสำหรับรีวิว' },
      ],
      createdAt: at(-15),
      updatedAt: at(-13),
      submittedAt: at(-15),
    },
    {
      id: 'rev_od_101',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      authorId: 'u_fern',
      rating: 5,
      title: 'ควบคุมลื่นมากบน PC',
      body: 'ด่าน 3 คือดีที่สุด รู้สึกว่าคะแนนยุติธรรม เสียงเพลงเพราะ แต่เจอเสียงซ้อนหลังจบรอบ (แจ้ง Bug ไว้แล้ว)',
      status: 'accepted',
      decision: acceptedByDev('u_nont', -7, 5),
      history: [
        { id: 'fh_21', at: at(-9), by: 'u_fern', status: 'submitted', note: 'ส่งรีวิว' },
        { id: 'fh_22', at: at(-7), by: 'u_nont', status: 'accepted', note: 'ดีมาก ขอบคุณ' },
      ],
      createdAt: at(-9),
      updatedAt: at(-7),
      submittedAt: at(-9),
    },
    {
      id: 'rev_sf_101',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      authorId: 'u_mint',
      rating: 4,
      title: 'แผนอ่านง่าย แต่ยังไม่ค่อยยืดหยุ่น',
      body: 'การสร้างแผนใน 2 นาทีทำได้จริง แต่อยากให้เลื่อนวันพักได้เองโดยไม่ต้องสร้างใหม่',
      status: 'submitted',
      decision: null,
      history: [{ id: 'fh_23', at: at(-2), by: 'u_mint', status: 'submitted', note: 'ส่งรีวิว' }],
      createdAt: at(-2),
      updatedAt: at(-2),
      submittedAt: at(-2),
    },
    {
      id: 'rev_ps_101',
      projectId: 'p_promptsmith',
      roundId: 'r_ps_1',
      authorId: 'u_mint',
      rating: 3,
      title: 'แนวคิดดี แต่ค้นหาช้า',
      body: 'การสร้างพรอมป์ต์ที่มีตัวแปรทำได้ แต่ช่องค้นหาต้องรอราว 2 วินาทีถึงจะแสดงผล',
      status: 'needs-revision',
      decision: {
        status: 'needs-revision',
        reason: 'รบกวนระบุจำนวนพรอมป์ต์ในคลังตอนทดสอบ และอุปกรณ์ที่ใช้ด้วยครับ',
        decidedBy: 'u_praew',
        decidedAt: at(-1),
        bonusXp: 0,
      },
      history: [
        { id: 'fh_24', at: at(-2), by: 'u_mint', status: 'submitted', note: 'ส่งรีวิว' },
        { id: 'fh_25', at: at(-1), by: 'u_praew', status: 'needs-revision', note: 'ขอข้อมูลเพิ่ม' },
      ],
      createdAt: at(-2),
      updatedAt: at(-1),
      submittedAt: at(-2),
    },
  ];

  const surveyResponses: SurveyResponse[] = [
    {
      id: 'sr_od_you',
      surveyId: 'sv_od_1',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      userId: 'u_you',
      answers: { q1: 8, q2: 'ด่าน 3', q3: 'ยังไม่มี' },
      status: 'submitted',
      createdAt: at(-2),
      updatedAt: at(-2),
      submittedAt: at(-2),
      decision: null,
      history: [],
    },
    {
      id: 'sr_sf_mint',
      surveyId: 'sv_sf_1',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      userId: 'u_mint',
      answers: {
        q1: 4,
        q2: 'แนะนำแน่นอน',
        q3: 'ข้อความให้กำลังใจอ่านแล้วอบอุ่นดี แต่ยาวไปนิดในหน้าจอเล็ก',
      },
      status: 'submitted',
      createdAt: at(-4),
      updatedAt: at(-4),
      submittedAt: at(-4),
      decision: null,
      history: [],
    },
    {
      id: 'sr_pl_tan',
      surveyId: 'sv_pl_2',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      userId: 'u_tan',
      answers: { q1: 3, q2: 'หน้าสรุปรายเดือน', q3: ['ข้อมูลตัวอย่างไม่พอ'] },
      status: 'draft',
      createdAt: at(-1),
      updatedAt: at(-1),
      submittedAt: null,
      decision: null,
      history: [],
    },
  ];

  const testProgress: TestCaseProgress[] = [
    {
      id: 'tp_you_od_1',
      testCaseId: 'tc_r_od_1_1',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      userId: 'u_you',
      done: true,
      note: 'คีย์บอร์ดตอบสนองดี',
      updatedAt: at(-9),
    },
    {
      id: 'tp_you_od_2',
      testCaseId: 'tc_r_od_1_2',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      userId: 'u_you',
      done: true,
      note: 'ทัชสกรีนติดทุกครั้ง',
      updatedAt: at(-8),
    },
    {
      id: 'tp_tan_pl2_1',
      testCaseId: 'tc_r_pl_2_1',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      userId: 'u_tan',
      done: true,
      note: 'นำเข้าได้ครบ 128 รายการ',
      updatedAt: at(-3),
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Ledgers derived from the records above                           */
  /* ---------------------------------------------------------------- */

  const xpLedger: XpEntry[] = [];
  const creditLedger: CreditEntry[] = [];
  const reputationEvents: ReputationEvent[] = [];
  let seq = 0;

  const grant = (
    userId: ID,
    key: string,
    rule: { xp: number; credits: number; reputation: number },
    reason: string,
    sourceId: ID | null,
    when: string,
    source: XpEntry['source'] = 'bonus',
  ) => {
    if (xpLedger.some((e) => e.key === key)) return;
    seq += 1;
    if (rule.xp !== 0) {
      xpLedger.push({
        id: `xp_${seq}`,
        userId,
        key,
        amount: rule.xp,
        source,
        reason,
        sourceId,
        createdAt: when,
      });
    }
    if (rule.credits !== 0) {
      creditLedger.push({
        id: `cr_${seq}`,
        userId,
        key,
        amount: rule.credits,
        reason,
        sourceId,
        createdAt: when,
      });
    }
    if (rule.reputation !== 0) {
      reputationEvents.push({
        id: `rep_${seq}`,
        userId,
        delta: rule.reputation,
        reason,
        sourceId,
        createdAt: when,
      });
    }
  };

  // Memberships: joining grants a small reward, completion grants the round reward.
  memberships.forEach((m) => {
    const round = rounds.find((r) => r.id === m.roundId);
    grant(
      m.userId,
      rewardKeys.join(m.userId, m.roundId),
      REWARD_RULES.join,
      `เข้าร่วม ${round?.name ?? 'รอบทดสอบ'}`,
      m.roundId,
      m.joinedAt,
      'test-joined',
    );
    if (m.status === 'completed') {
      grant(
        m.userId,
        rewardKeys.testCompleted(m.userId, m.roundId),
        {
          xp: round?.rewardXp ?? REWARD_RULES.testCompleted.xp,
          credits: round?.rewardCredits ?? REWARD_RULES.testCompleted.credits,
          reputation: REWARD_RULES.testCompleted.reputation,
        },
        `จบรอบทดสอบ ${round?.name ?? ''}`.trim(),
        m.roundId,
        m.completedAt ?? m.updatedAt,
        'test-joined',
      );
    }
  });

  bugReports.forEach((bug) => {
    if (bug.status === 'accepted' && bug.decision) {
      grant(
        bug.authorId,
        rewardKeys.bugAccepted(bug.id),
        REWARD_RULES.bugAccepted,
        `Bug ได้รับอนุมัติ: ${bug.title}`,
        bug.id,
        bug.decision.decidedAt,
        'bug-accepted',
      );
      if (bug.decision.bonusXp > 0) {
        grant(
          bug.authorId,
          rewardKeys.bonus(bug.authorId, bug.id),
          { xp: bug.decision.bonusXp, credits: 0, reputation: 3 },
          `โบนัสจากนักพัฒนา: ${bug.title}`,
          bug.id,
          bug.decision.decidedAt,
          'bonus',
        );
      }
    } else if (bug.status === 'needs-revision') {
      grant(
        bug.authorId,
        rewardKeys.revision(bug.authorId, bug.id),
        REWARD_RULES.revisionRequested,
        `ถูกขอให้แก้ไข: ${bug.title}`,
        bug.id,
        bug.decision?.decidedAt ?? bug.updatedAt,
        'bonus',
      );
    } else if (bug.status === 'rejected') {
      grant(
        bug.authorId,
        rewardKeys.rejected(bug.authorId, bug.id),
        REWARD_RULES.rejected,
        `ไม่ได้รับอนุมัติ: ${bug.title}`,
        bug.id,
        bug.decision?.decidedAt ?? bug.updatedAt,
        'bonus',
      );
    }
  });

  reviews.forEach((review) => {
    if (review.status === 'accepted' && review.decision) {
      grant(
        review.authorId,
        rewardKeys.reviewAccepted(review.id),
        REWARD_RULES.reviewAccepted,
        `รีวิวได้รับอนุมัติ: ${review.title}`,
        review.id,
        review.decision.decidedAt,
        'review-accepted',
      );
      if (review.decision.bonusXp > 0) {
        grant(
          review.authorId,
          rewardKeys.bonus(review.authorId, review.id),
          { xp: review.decision.bonusXp, credits: 0, reputation: 3 },
          `โบนัสจากนักพัฒนา: ${review.title}`,
          review.id,
          review.decision.decidedAt,
          'bonus',
        );
      }
    } else if (review.status === 'needs-revision') {
      grant(
        review.authorId,
        rewardKeys.revision(review.authorId, review.id),
        REWARD_RULES.revisionRequested,
        `ถูกขอให้แก้ไข: ${review.title}`,
        review.id,
        review.decision?.decidedAt ?? review.updatedAt,
        'bonus',
      );
    }
  });

  surveyResponses
    .filter((r) => r.status === 'submitted')
    .forEach((r) => {
      grant(
        r.userId,
        rewardKeys.surveySubmitted(r.id),
        REWARD_RULES.surveySubmitted,
        'ตอบแบบสอบถามท้ายรอบ',
        r.id,
        r.submittedAt ?? r.updatedAt,
        'survey-submitted',
      );
    });

  // Checklist-completion rewards for finished rounds.
  testProgress
    .filter((p) => p.done)
    .forEach((p) => {
      const id = rewardKeys.checklistCompleted(p.userId, p.roundId);
      grant(
        p.userId,
        id,
        REWARD_RULES.checklistCompleted,
        'ทำเช็กลิสต์ทดสอบครบ',
        p.roundId,
        p.updatedAt,
        'checklist-completed',
      );
    });

  /* ---------------------------------------------------------------- */
  /* Conversations                                                    */
  /* ---------------------------------------------------------------- */

  const conversations: Conversation[] = [
    {
      id: 'c_dm_nont_mint',
      kind: 'dm',
      projectId: null,
      roundId: null,
      title: 'นนท์ ↔ มิ้นท์',
      participantIds: ['u_nont', 'u_mint'],
      createdAt: at(-20),
      updatedAt: at(-1),
      lastMessageAt: at(-1),
    },
    {
      id: 'c_dm_you_mint',
      kind: 'dm',
      projectId: null,
      roundId: null,
      title: 'คุณ ↔ มิ้นท์',
      participantIds: ['u_you', 'u_mint'],
      createdAt: at(-6),
      updatedAt: at(-1),
      lastMessageAt: at(-1),
    },
    {
      id: 'c_proj_pl_2',
      kind: 'project',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      title: 'PocketLedger · รอบที่ 2',
      participantIds: ['u_nont', 'u_tan', 'u_korn', 'u_mint'],
      createdAt: at(-9),
      updatedAt: at(-1),
      lastMessageAt: at(-1),
    },
    {
      id: 'c_proj_od_1',
      kind: 'project',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      title: 'Orbit Dash · รอบที่ 1',
      participantIds: ['u_nont', 'u_fern', 'u_korn', 'u_tan', 'u_you'],
      createdAt: at(-18),
      updatedAt: at(-3),
      lastMessageAt: at(-3),
    },
  ];

  const messages: Message[] = [
    {
      id: 'msg_1',
      conversationId: 'c_dm_nont_mint',
      authorId: 'u_nont',
      body: 'สวัสดีครับมิ้นท์ ขอบคุณสำหรับบั๊กวันที่ใน CSV นะครับ แก้แล้วใน 0.9.1',
      replyToId: null,
      mentions: [],
      createdAt: at(-19),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_2',
      conversationId: 'c_dm_nont_mint',
      authorId: 'u_mint',
      body: 'ดีเลยครับ เดี๋ยวลองอีกรอบแล้วจะรายงานผลให้ฟัง',
      replyToId: 'msg_1',
      mentions: [],
      createdAt: at(-18),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_3',
      conversationId: 'c_dm_nont_mint',
      authorId: 'u_nont',
      body: 'รอบที่ 2 เน้นหน้าสรุปรายเดือน ถ้าสนใจผมส่งคำเชิญไปแล้วนะครับ',
      replyToId: null,
      mentions: [],
      createdAt: at(-2),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_4',
      conversationId: 'c_dm_nont_mint',
      authorId: 'u_mint',
      body: 'เห็นแล้วครับ ขอเวลาดูรายละเอียดสักนิดแล้วจะตอบในระบบนะ',
      replyToId: 'msg_3',
      mentions: [],
      createdAt: at(-1),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_5',
      conversationId: 'c_dm_you_mint',
      authorId: 'u_mint',
      body: 'ยินดีที่ได้รู้จักครับ! ถ้าเจอบั๊กใน Orbit Dash ส่งมาแชทได้เลย',
      replyToId: null,
      mentions: [],
      createdAt: at(-5),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_6',
      conversationId: 'c_dm_you_mint',
      authorId: 'u_you',
      body: 'ขอบคุณครับ ผมเจอตัวละครค้างที่ขอบดาวด่าน 3 ส่งเป็น Bug ไว้แล้ว',
      replyToId: 'msg_5',
      mentions: [],
      createdAt: at(-2),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_7',
      conversationId: 'c_dm_you_mint',
      authorId: 'u_mint',
      body: 'เยี่ยมเลยครับ ขั้นตอนทำซ้ำละเอียดดีมาก 👏',
      replyToId: 'msg_6',
      mentions: [],
      createdAt: at(-1),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_8',
      conversationId: 'c_proj_pl_2',
      authorId: 'u_nont',
      body: 'Build 0.9.2 พร้อมทดสอบแล้วครับ ใครยังไม่เริ่มสามารถทำเช็กลิสต์ได้เลย',
      replyToId: null,
      mentions: [],
      createdAt: at(-9),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_9',
      conversationId: 'c_proj_pl_2',
      authorId: 'u_tan',
      body: 'นำเข้าไฟล์ได้ครบ 128 รายการแล้วครับ แต่ตัวกรองหมวดหมู่ไม่จำค่า ตั้งใจว่าเป็นบั๊กไหมครับ?',
      replyToId: 'msg_8',
      mentions: [],
      createdAt: at(-3),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_10',
      conversationId: 'c_proj_pl_2',
      authorId: 'u_nont',
      body: 'ใช่ครับ เป็นบั๊กที่เรากำลังแก้ @tanwatch ส่งเป็น Bug report ให้หน่อยได้ไหมครับ จะได้ track ในระบบ',
      replyToId: 'msg_9',
      mentions: ['u_tan'],
      createdAt: at(-1),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_11',
      conversationId: 'c_proj_od_1',
      authorId: 'u_fern',
      body: 'เพิ่งเล่นจบด่าน 5 คะแนนสูงสุด 12,400 ครับ สนุกมาก',
      replyToId: null,
      mentions: [],
      createdAt: at(-4),
      editedAt: null,
      deletedAt: null,
    },
    {
      id: 'msg_12',
      conversationId: 'c_proj_od_1',
      authorId: 'u_nont',
      body: 'โห เร็วมาก! ขอบคุณครับ ถ้าเจออะไรแปลก ๆ พิมพ์บอกได้เลย',
      replyToId: 'msg_11',
      mentions: [],
      createdAt: at(-3),
      editedAt: null,
      deletedAt: null,
    },
  ];

  const messageReactions: MessageReaction[] = [
    {
      id: 'mr_1',
      messageId: 'msg_7',
      userId: 'u_you',
      emoji: '❤️',
      createdAt: at(-1),
    },
    {
      id: 'mr_2',
      messageId: 'msg_11',
      userId: 'u_korn',
      emoji: '🔥',
      createdAt: at(-3),
    },
    {
      id: 'mr_3',
      messageId: 'msg_9',
      userId: 'u_nont',
      emoji: '👀',
      createdAt: at(-2),
    },
  ];

  const readReceipts: ReadReceipt[] = [
    {
      id: 'rr_you_od',
      conversationId: 'c_proj_od_1',
      userId: 'u_you',
      lastReadAt: at(-2),
    },
    {
      id: 'rr_mint_dm',
      conversationId: 'c_dm_you_mint',
      userId: 'u_mint',
      lastReadAt: at(-1),
    },
  ];

  /* ---------------------------------------------------------------- */
  /* Announcements, notifications, follows                            */
  /* ---------------------------------------------------------------- */

  const announcements: Announcement[] = [
    {
      id: 'ann_1',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      authorId: 'u_nont',
      title: 'Build 0.9.2 ออกแล้ว — เพิ่มตัวกรองหมวดหมู่',
      body: 'อัปเดตล่าสุดแก้เรื่องยอดคงเหลือไม่รีเฟรช และเพิ่มตัวกรองหมวดหมู่ในหน้าสรุปรายเดือน หากเจอปัญหายังกรุณาแจ้งในรูปแบบ Bug report เพื่อให้ track ได้',
      pinned: true,
      createdAt: at(-2),
    },
    {
      id: 'ann_2',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      authorId: 'u_nont',
      title: 'ขอบคุณผู้ทดสอบ 4 คนแรก!',
      body: 'ฟีดแบ็กเรื่องเสียงซ้อนช่วยได้มาก รอบหน้าจะปรับระบบคะแนนและเพิ่มด่านใหม่อีก 2 ด่าน',
      pinned: false,
      createdAt: at(-5),
    },
  ];

  const notifications: Notification[] = [
    {
      id: 'n_mint_inv',
      userId: 'u_mint',
      kind: 'invitation',
      title: 'ได้รับคำเชิญเข้าร่วม PocketLedger รอบที่ 2',
      body: 'นนท์ ธนวัฒน์ เชิญคุณเข้าร่วมรอบทดสอบหน้าสรุปรายเดือน',
      link: '/projects/p_pocketledger',
      read: false,
      createdAt: at(-2),
    },
    {
      id: 'n_mint_decision',
      userId: 'u_mint',
      kind: 'decision',
      title: 'รีวิวของคุณถูกขอให้แก้ไข',
      body: 'แพรว ศิริกานต์ ขอข้อมูลเพิ่มในรีวิว PromptSmith',
      link: '/feedback/rev_ps_101',
      read: false,
      createdAt: at(-1),
    },
    {
      id: 'n_mint_msg',
      userId: 'u_mint',
      kind: 'message',
      title: 'ข้อความใหม่จากนนท์',
      body: 'รอบที่ 2 เน้นหน้าสรุปรายเดือน ถ้าสนใจผมส่งคำเชิญไปแล้วนะครับ',
      link: '/messages/c_dm_nont_mint',
      read: false,
      createdAt: at(-2),
    },
    {
      id: 'n_nont_app',
      userId: 'u_nont',
      kind: 'application',
      title: 'มีใบสมัครใหม่ 1 ใบ',
      body: 'กร ณัฐพล สมัครเข้าร่วม PocketLedger รอบที่ 2',
      link: '/developer/applications',
      read: false,
      createdAt: at(-1),
    },
    {
      id: 'n_nont_bug',
      userId: 'u_nont',
      kind: 'feedback',
      title: 'Bug ใหม่ใน PocketLedger',
      body: 'ธันวา ภูมิ รายงานตัวกรองหมวดหมู่ไม่จำค่า',
      link: '/feedback/bug_pl_201',
      read: false,
      createdAt: at(-1),
    },
    {
      id: 'n_praew_review',
      userId: 'u_praew',
      kind: 'feedback',
      title: 'รีวิวใหม่ใน SiamFit',
      body: 'มิ้นท์ วรินทร์ ให้ 4 ดาว พร้อมข้อเสนอเรื่องวันพัก',
      link: '/feedback/rev_sf_101',
      read: false,
      createdAt: at(-2),
    },
    {
      id: 'n_you_welcome',
      userId: 'u_you',
      kind: 'system',
      title: 'ยินดีต้อนรับสู่ BetaSwap',
      body: 'นี่คือสภาพแวดล้อมทดลองในเครื่องคุณ ข้อมูลทั้งหมดเก็บใน localStorage',
      link: '/feed',
      read: false,
      createdAt: at(-40),
    },
    {
      id: 'n_you_decision',
      userId: 'u_you',
      kind: 'feedback',
      title: 'Bug ของคุณอยู่ในคิวตรวจ',
      body: 'นนท์จะตรวจ Bug "ตัวละครค้างบนขอบดาว" ใน Orbit Dash',
      link: '/feedback/bug_od_101',
      read: false,
      createdAt: at(-2),
    },
    {
      id: 'n_fern_inv',
      userId: 'u_fern',
      kind: 'invitation',
      title: 'ได้รับคำเชิญเข้าร่วม PromptSmith',
      body: 'แพรว ศิริกานต์ เชิญคุณเข้าร่วม Closed Beta',
      link: '/projects/p_promptsmith',
      read: false,
      createdAt: at(-3),
    },
  ];

  const follows: Follow[] = [
    { id: 'f_1', userId: 'u_you', targetType: 'project', targetId: 'p_pocketledger', createdAt: at(-20) },
    { id: 'f_2', userId: 'u_you', targetType: 'project', targetId: 'p_orbitdash', createdAt: at(-15) },
    { id: 'f_3', userId: 'u_mint', targetType: 'project', targetId: 'p_pocketledger', createdAt: at(-30) },
    { id: 'f_4', userId: 'u_mint', targetType: 'user', targetId: 'u_nont', createdAt: at(-30) },
    { id: 'f_5', userId: 'u_korn', targetType: 'project', targetId: 'p_orbitdash', createdAt: at(-14) },
    { id: 'f_6', userId: 'u_fern', targetType: 'user', targetId: 'u_nont', createdAt: at(-12) },
  ];

  /* ---------------------------------------------------------------- */
  /* Community feed                                                   */
  /* ---------------------------------------------------------------- */

  const posts: Post[] = [
    {
      id: 'post_1',
      authorId: 'u_nont',
      projectId: 'p_pocketledger',
      roundId: 'r_pl_2',
      kind: 'update',
      body: 'Build 0.9.2 ของ PocketLedger ออกแล้วครับ 🎉 แก้ยอดคงเหลือไม่รีเฟรช + เพิ่มตัวกรองหมวดหมู่ ใครกำลังทดสอบรอบที่ 2 รบกวนอัปเดตเป็น build นี้ก่อนนะครับ',
      createdAt: at(-2),
      updatedAt: at(-2),
      pinned: true,
    },
    {
      id: 'post_2',
      authorId: 'u_fern',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      kind: 'milestone',
      body: 'ทำคะแนน Orbit Dash ได้ 12,400 แต้ม ใครทำได้มากกว่านี้บ้าง 🙌',
      createdAt: at(-4),
      updatedAt: at(-4),
      pinned: false,
    },
    {
      id: 'post_3',
      authorId: 'u_praew',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      kind: 'question',
      body: 'อยากถามผู้ทดสอบ SiamFit ครับ: การแจ้งเตือนตอนเช้าควรมีปุ่ม "เลื่อน 10 นาที" ไหม? ตอนนี้มีแค่ปิด',
      createdAt: at(-3),
      updatedAt: at(-3),
      pinned: false,
    },
    {
      id: 'post_4',
      authorId: 'u_mint',
      projectId: null,
      roundId: null,
      kind: 'discussion',
      body: 'เทคนิคเขียน Bug ที่นักพัฒนาแก้ได้ไว: บอกขั้นตอนแบบกดตามได้จริง ระบุ build และแนบเวลาที่วัดได้ อย่าเขียนแค่ "ช้า"',
      createdAt: at(-6),
      updatedAt: at(-6),
      pinned: false,
    },
    {
      id: 'post_5',
      authorId: 'u_nont',
      projectId: 'p_orbitdash',
      roundId: 'r_od_1',
      kind: 'launch',
      body: 'Orbit Dash เปิด Open Beta แล้ว! เข้าร่วมได้ทันทีไม่ต้องรออนุมัติ เล่นด่าน 1–5 แล้วบอกความรู้สึกที่มีต่อการควบคุมตัวละคร',
      createdAt: at(-18),
      updatedAt: at(-18),
      pinned: false,
    },
    {
      id: 'post_6',
      authorId: 'u_korn',
      projectId: 'p_siamfit',
      roundId: 'r_sf_1',
      kind: 'update',
      body: 'SiamFit บน Android 15 แจ้งเตือนมาครบตามเวลา แต่ตัวอักษรในหน้าแผนเล็กไปนิดนึงเวลาขับรถ',
      createdAt: at(-1),
      updatedAt: at(-1),
      pinned: false,
    },
  ];

  const postComments: PostComment[] = [
    {
      id: 'pc_1',
      postId: 'post_1',
      authorId: 'u_tan',
      body: 'ลองแล้วครับ ตัวกรองยังไม่จำค่าอยู่ดี ส่ง Bug ไว้แล้วที่ bug_pl_201',
      replyToId: null,
      mentions: [],
      createdAt: at(-1),
    },
    {
      id: 'pc_2',
      postId: 'post_1',
      authorId: 'u_nont',
      body: '@tanwatch ขอบคุณครับ กำลังดูอยู่',
      replyToId: 'pc_1',
      mentions: ['u_tan'],
      createdAt: at(-1),
    },
    {
      id: 'pc_3',
      postId: 'post_2',
      authorId: 'u_korn',
      body: '11,900 ครับ ยังตามไม่ทัน 😅',
      replyToId: null,
      mentions: [],
      createdAt: at(-3),
    },
    {
      id: 'pc_4',
      postId: 'post_3',
      authorId: 'u_mint',
      body: 'อยากได้ปุ่มเลื่อนครับ ตอนเช้ามักจะยังไม่พร้อม',
      replyToId: null,
      mentions: [],
      createdAt: at(-2),
    },
  ];

  const postReactions: PostReaction[] = [
    { id: 'pr_1', postId: 'post_1', userId: 'u_tan', emoji: '🎉', createdAt: at(-1) },
    { id: 'pr_2', postId: 'post_1', userId: 'u_mint', emoji: '🎉', createdAt: at(-1) },
    { id: 'pr_3', postId: 'post_2', userId: 'u_korn', emoji: '🔥', createdAt: at(-3) },
    { id: 'pr_4', postId: 'post_2', userId: 'u_you', emoji: '🔥', createdAt: at(-3) },
    { id: 'pr_5', postId: 'post_3', userId: 'u_mint', emoji: '👍', createdAt: at(-2) },
    { id: 'pr_6', postId: 'post_4', userId: 'u_fern', emoji: '💡', createdAt: at(-5) },
    { id: 'pr_7', postId: 'post_4', userId: 'u_nont', emoji: '💡', createdAt: at(-5) },
  ];

  const reports: UserReport[] = [
    {
      id: 'report_1',
      reporterId: 'u_mint',
      targetType: 'post',
      targetId: 'post_6',
      targetLabel: 'โพสต์ของ กร ณัฐพล ใน SiamFit',
      reason: 'เนื้อหาหมิ่นผู้อื่น',
      details: 'ข้อความเชิงดูถูกผู้ทดสอบท่านอื่นในคอมเมนต์ (ข้อมูลตัวอย่างสำหรับทดสอบหน้าจัดการรายงาน)',
      status: 'open',
      createdAt: at(-1),
      resolvedAt: null,
      resolvedBy: null,
      resolutionNote: '',
    },
    {
      id: 'report_2',
      reporterId: 'u_korn',
      targetType: 'profile',
      targetId: 'u_tan',
      targetLabel: 'โปรไฟล์ @tanwatch',
      reason: 'ข้อมูลไม่ตรงความเป็นจริง',
      details: 'ประวัติการทดสอบในโปรไฟล์ดูเหมือนจะซ้ำกัน (ตัวอย่างที่ปิดแล้ว)',
      status: 'resolved',
      createdAt: at(-8),
      resolvedAt: at(-6),
      resolvedBy: 'u_nont',
      resolutionNote: 'ตรวจสอบแล้วไม่พบการละเมิด ปิดรายงาน',
    },
  ];

  return {
    ...db,
    users,
    projects,
    team,
    rounds,
    builds,
    applications,
    invitations,
    memberships,
    ndaAcceptances,
    testCases,
    testProgress,
    surveys,
    surveyResponses,
    bugReports,
    reviews,
    xpLedger,
    creditLedger,
    reputationEvents,
    userAchievements: [],
    missionClaims: [],
    conversations,
    messages,
    messageReactions,
    readReceipts,
    announcements,
    notifications,
    follows,
    posts,
    postComments,
    postReactions,
    reports,
  };
}
