import type {
  BetaAccess,
  BugSeverity,
  Category,
  FeedbackStatus,
  MembershipStatus,
  MissionMetric,
  Platform,
  ProjectStatus,
  RoundStatus,
} from './types';

export const CATEGORY_LABELS: Record<Category, string> = {
  'web-app': 'เว็บแอป',
  'mobile-app': 'แอปมือถือ',
  game: 'เกม',
  'desktop-app': 'แอปเดสก์ท็อป',
  'ai-tool': 'เครื่องมือ AI',
  saas: 'SaaS',
  'api-tool': 'API / เครื่องมือนักพัฒนา',
  other: 'อื่น ๆ',
};

export const PLATFORM_LABELS: Record<Platform, string> = {
  web: 'Web',
  android: 'Android',
  ios: 'iOS',
  windows: 'Windows',
  macos: 'macOS',
  linux: 'Linux',
  roblox: 'Roblox',
  console: 'Console',
  api: 'API',
};

export const PLATFORM_OPTIONS = Object.entries(PLATFORM_LABELS).map(([value, label]) => ({
  value: value as Platform,
  label,
}));

export const PROJECT_STATUS_LABELS: Record<ProjectStatus, string> = {
  draft: 'ฉบับร่าง',
  published: 'เผยแพร่แล้ว',
  paused: 'พักรับสมัคร',
  closed: 'ปิดรับ',
  archived: 'เก็บถาวร',
};

export const PROJECT_STATUS_TONE: Record<
  ProjectStatus,
  'neutral' | 'ok' | 'warn' | 'danger' | 'brand'
> = {
  draft: 'neutral',
  published: 'ok',
  paused: 'warn',
  closed: 'neutral',
  archived: 'danger',
};

export const ROUND_STATUS_LABELS: Record<RoundStatus, string> = {
  draft: 'ฉบับร่าง',
  scheduled: 'กำหนดการล่วงหน้า',
  open: 'เปิดรับ',
  closed: 'ปิดรอบ',
  archived: 'เก็บถาวร',
};

export const ACCESS_LABELS: Record<BetaAccess, string> = {
  open: 'Open Beta — เข้าร่วมได้ทันที',
  closed: 'Closed Beta — ต้องได้รับการอนุมัติ',
};

export const ACCESS_SHORT: Record<BetaAccess, string> = {
  open: 'Open Beta',
  closed: 'Closed Beta',
};

export const SEVERITY_LABELS: Record<BugSeverity, string> = {
  low: 'ต่ำ',
  medium: 'ปานกลาง',
  high: 'สูง',
  critical: 'วิกฤต',
};

export const SEVERITY_TONE: Record<BugSeverity, 'neutral' | 'warn' | 'danger'> = {
  low: 'neutral',
  medium: 'warn',
  high: 'danger',
  critical: 'danger',
};

export const FEEDBACK_STATUS_LABELS: Record<FeedbackStatus, string> = {
  submitted: 'รอตรวจ',
  'needs-revision': 'ขอให้แก้ไข',
  accepted: 'อนุมัติแล้ว',
  rejected: 'ไม่อนุมัติ',
};

export const FEEDBACK_STATUS_TONE: Record<
  FeedbackStatus,
  'neutral' | 'ok' | 'warn' | 'danger' | 'brand'
> = {
  submitted: 'brand',
  'needs-revision': 'warn',
  accepted: 'ok',
  rejected: 'danger',
};

export const MEMBERSHIP_STATUS_LABELS: Record<MembershipStatus, string> = {
  active: 'กำลังทดสอบ',
  completed: 'จบรอบแล้ว',
  removed: 'ถูกนำออก',
};

export const MISSION_METRIC_LABELS: Record<MissionMetric, string> = {
  'bug-accepted': 'Bug ที่ได้รับอนุมัติ',
  'review-submitted': 'รีวิวที่ส่ง',
  'checklist-completed': 'เช็กลิสต์ที่ทำเสร็จ',
  'message-sent': 'ข้อความที่ส่ง',
  'application-sent': 'ใบสมัครที่ส่ง',
  'test-joined': 'โปรเจกต์ที่เข้าร่วม',
};

export const MISSION_CADENCE_LABELS = {
  daily: 'รายวัน',
  weekly: 'รายสัปดาห์',
} as const;

export const AVATAR_COLORS = [
  '#5b5bd6',
  '#0f766e',
  '#b45309',
  '#9d174d',
  '#1d4ed8',
  '#4d7c0f',
  '#7c3aed',
  '#c2410c',
  '#0369a1',
  '#a21caf',
];
