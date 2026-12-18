import type { AchievementDef, MissionDef } from './types';

/**
 * Achievement catalogue. Unlocks are derived from measured activity (accepted
 * feedback, completed tests, level) — never from arbitrary clicks.
 */
export const ACHIEVEMENTS: AchievementDef[] = [
  {
    code: 'first-steps',
    name: 'First Steps',
    description: 'เข้าร่วมการทดสอบ Beta ครั้งแรก',
    criteria: 'เข้าร่วม 1 โปรเจกต์',
    icon: 'footprints',
    tier: 'bronze',
    xpReward: 25,
    metric: 'tests-joined',
    threshold: 1,
  },
  {
    code: 'bug-hunter',
    name: 'Bug Hunter',
    description: 'มี Bug ที่นักพัฒนาอนุมัติแล้ว 3 รายการ',
    criteria: 'Bug ได้รับอนุมัติ 3 รายการ',
    icon: 'bug',
    tier: 'bronze',
    xpReward: 40,
    metric: 'bugs-accepted',
    threshold: 3,
  },
  {
    code: 'bug-hunter-plus',
    name: 'Bug Hunter Plus',
    description: 'มี Bug ที่ได้รับอนุมัติแล้ว 10 รายการ',
    criteria: 'Bug ได้รับอนุมัติ 10 รายการ',
    icon: 'bug-play',
    tier: 'silver',
    xpReward: 100,
    metric: 'bugs-accepted',
    threshold: 10,
  },
  {
    code: 'sharp-eye',
    name: 'Sharp Eye',
    description: 'รีวิวคุณภาพที่นักพัฒนายอมรับ 3 รายการ',
    criteria: 'รีวิวได้รับอนุมัติ 3 รายการ',
    icon: 'eye',
    tier: 'silver',
    xpReward: 80,
    metric: 'reviews-accepted',
    threshold: 3,
  },
  {
    code: 'beta-veteran',
    name: 'Beta Veteran',
    description: 'ทดสอบจบรอบ 5 โปรเจกต์',
    criteria: 'จบรอบทดสอบ 5 โปรเจกต์',
    icon: 'medal',
    tier: 'gold',
    xpReward: 150,
    metric: 'tests-completed',
    threshold: 5,
  },
  {
    code: 'level-5',
    name: 'Rising Tester',
    description: 'ขึ้นถึงเลเวล 5',
    criteria: 'เลเวล 5',
    icon: 'trending-up',
    tier: 'bronze',
    xpReward: 50,
    metric: 'level',
    threshold: 5,
  },
  {
    code: 'level-10',
    name: 'Community Pillar',
    description: 'ขึ้นถึงเลเวล 10',
    criteria: 'เลเวล 10',
    icon: 'gem',
    tier: 'gold',
    xpReward: 120,
    metric: 'level',
    threshold: 10,
  },
  {
    code: 'conversationalist',
    name: 'Conversationalist',
    description: 'ส่งข้อความในชุมชน 20 ข้อความ',
    criteria: 'ส่งข้อความ 20 ข้อความ',
    icon: 'messages-square',
    tier: 'bronze',
    xpReward: 45,
    metric: 'messages',
    threshold: 20,
  },
];

export const MISSIONS: MissionDef[] = [
  {
    code: 'daily-bug',
    title: 'ส่ง Bug Report 1 รายการ',
    description: 'ส่ง Bug ที่มีขั้นตอนทำซ้ำชัดเจนภายในวันนี้',
    cadence: 'daily',
    metric: 'bug-accepted',
    target: 1,
    xpReward: 30,
    creditReward: 5,
  },
  {
    code: 'daily-checklist',
    title: 'ทำเช็กลิสต์ให้เสร็จ 3 ข้อ',
    description: 'ติ๊ก test case ที่ทดสอบแล้วในโปรเจกต์ที่เข้าร่วม',
    cadence: 'daily',
    metric: 'checklist-completed',
    target: 3,
    xpReward: 20,
    creditReward: 3,
  },
  {
    code: 'daily-message',
    title: 'พูดคุยกับชุมชน 2 ข้อความ',
    description: 'ส่งข้อความในแชทโปรเจกต์หรือ DM',
    cadence: 'daily',
    metric: 'message-sent',
    target: 2,
    xpReward: 10,
    creditReward: 1,
  },
  {
    code: 'weekly-bugs',
    title: 'Bug ที่ได้รับอนุมัติ 3 รายการ',
    description: 'สะสม Bug ที่นักพัฒนายอมรับภายในสัปดาห์นี้',
    cadence: 'weekly',
    metric: 'bug-accepted',
    target: 3,
    xpReward: 90,
    creditReward: 15,
  },
  {
    code: 'weekly-reviews',
    title: 'เขียนรีวิว 2 โปรเจกต์',
    description: 'ส่งรีวิวที่มีประโยชน์ในรอบสัปดาห์นี้',
    cadence: 'weekly',
    metric: 'review-submitted',
    target: 2,
    xpReward: 60,
    creditReward: 10,
  },
  {
    code: 'weekly-join',
    title: 'เข้าร่วมทดสอบ 1 โปรเจกต์ใหม่',
    description: 'สมัครหรือเข้าร่วมรอบ Beta ใหม่ในสัปดาห์นี้',
    cadence: 'weekly',
    metric: 'test-joined',
    target: 1,
    xpReward: 50,
    creditReward: 8,
  },
];

export function achievementByCode(code: string): AchievementDef | undefined {
  return ACHIEVEMENTS.find((a) => a.code === code);
}

export function missionByCode(code: string): MissionDef | undefined {
  return MISSIONS.find((m) => m.code === code);
}
