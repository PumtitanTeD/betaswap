import { useRef, useState } from 'react';
import {
  Database,
  Download,
  HardDrive,
  Info,
  MonitorSmartphone,
  Palette,
  RotateCcw,
  Save,
  Upload,
  UserRound,
  Users,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/date';
import { formatBytes } from '@/lib/image';
import { PLATFORMS, type Platform } from '@/domain/types';
import { PLATFORM_LABELS } from '@/domain/labels';
import { levelInfo, levelTitle } from '@/domain/leveling';
import { userStats } from '@/domain/rules';
import { findUser } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardHeader,
  DemoBadge,
  ProgressBar,
  SectionHeading,
} from '@/components/ui/primitives';
import {
  Field,
  FormAlert,
  Input,
  SegmentedControl,
  Switch,
  TagInput,
  Textarea,
} from '@/components/ui/forms';
import { ConfirmDialog } from '@/components/ui/overlay';

export function SettingsPage() {
  const db = useAppStore((state) => state.db);
  const settings = useAppStore((state) => state.settings);
  const setTheme = useAppStore((state) => state.setTheme);
  const setReduceMotion = useAppStore((state) => state.setReduceMotion);
  const switchPersona = useAppStore((state) => state.switchPersona);
  const updateOwnProfile = useAppStore((state) => state.updateOwnProfile);
  const resetWorkspace = useAppStore((state) => state.resetWorkspace);
  const exportWorkspace = useAppStore((state) => state.exportWorkspace);
  const importWorkspace = useAppStore((state) => state.importWorkspace);
  const storageBytes = useAppStore((state) => state.storageBytes);
  const lastSavedAt = useAppStore((state) => state.lastSavedAt);
  const saveError = useAppStore((state) => state.saveError);
  const pushToast = useAppStore((state) => state.pushToast);

  const user = findUser(db, settings.activePersonaId);
  const stats = user ? userStats(db, user.id) : null;
  const info = levelInfo(stats?.xp ?? 0);

  const [displayName, setDisplayName] = useState(user?.displayName ?? '');
  const [headline, setHeadline] = useState(user?.headline ?? '');
  const [bio, setBio] = useState(user?.bio ?? '');
  const [location, setLocation] = useState(user?.location ?? '');
  const [skills, setSkills] = useState<string[]>(user?.skills ?? []);
  const [interests, setInterests] = useState<string[]>(user?.interests ?? []);
  const [devices, setDevices] = useState(
    user?.devices.map((d) => ({ label: d.label, platform: d.platform })) ?? [],
  );
  const [links, setLinks] = useState(user?.links ?? []);
  const [resetOpen, setResetOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const usageMb = storageBytes / 1024 / 1024;
  const usagePercent = Math.min(100, Math.round((usageMb / 5) * 100));

  const download = () => {
    const json = exportWorkspace();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `betaswap-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    pushToast('success', 'ส่งออกไฟล์สำรองแล้ว', 'ไฟล์ JSON ถูกบันทึกในเครื่องของคุณ');
  };

  const onImport = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      importWorkspace(text);
    } catch {
      pushToast('error', 'อ่านไฟล์ไม่สำเร็จ');
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionHeading
        eyebrow="การตั้งค่า"
        title="การตั้งค่า & ข้อมูลในเครื่อง"
        description="ธีม โปรไฟล์ พื้นที่จัดเก็บ และการสำรองข้อมูล — ทั้งหมดทำงานในเบราว์เซอร์นี้เท่านั้น"
      />

      <Card>
        <CardHeader title="ธีมและรูปแบบการแสดงผล" action={<Palette className="h-4 w-4 text-ink-3" />} />
        <div className="space-y-3 p-4">
          <Field label="ธีม">
            <SegmentedControl
              ariaLabel="เลือกธีม"
              value={settings.theme}
              onChange={setTheme}
              options={[
                { value: 'light', label: 'สว่าง' },
                { value: 'dark', label: 'มืด' },
                { value: 'system', label: 'ตามระบบ' },
              ]}
            />
          </Field>
          <Switch
            checked={settings.reduceMotion}
            onChange={setReduceMotion}
            label="ลดการเคลื่อนไหว (Reduce motion)"
          />
          <p className="text-[0.625rem] leading-5 text-ink-3">
            ค่าธีมถูกบันทึกใน localStorage และนำไปใช้ก่อนวาดหน้าจอเพื่อไม่ให้เกิดการกระพริบ
          </p>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="โปรไฟล์ที่ใช้งาน"
          description="แก้ไขข้อมูลของโปรไฟล์นี้ — ใช้ทั้งโหมด Developer และ Tester"
          action={<UserRound className="h-4 w-4 text-ink-3" />}
        />
        <div className="space-y-3 p-4">
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2 p-3">
            <Avatar user={user} size="md" />
            <div className="min-w-0 flex-1">
              <p className="flex items-center gap-1.5 text-sm font-medium text-ink">
                {user?.displayName} {user?.isDemo ? <DemoBadge /> : null}
              </p>
              <p className="text-[0.625rem] text-ink-3">
                @{user?.handle} · Lv.{info.level} ({levelTitle(info.level)}) · {stats?.xp ?? 0} XP
              </p>
            </div>
            <Badge tone="brand">{settings.role === 'developer' ? 'Developer mode' : 'Tester mode'}</Badge>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ชื่อที่แสดง" required>
              <Input value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={60} />
            </Field>
            <Field label="ตำแหน่ง/คำโปรย">
              <Input value={headline} onChange={(event) => setHeadline(event.target.value)} maxLength={90} />
            </Field>
          </div>
          <Field label="เกี่ยวกับฉัน">
            <Textarea rows={3} value={bio} onChange={(event) => setBio(event.target.value)} maxLength={600} />
          </Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="ที่อยู่/เมือง">
              <Input value={location} onChange={(event) => setLocation(event.target.value)} maxLength={60} />
            </Field>
            <Field label="ลิงก์โปรไฟล์ (https)">
              <div className="space-y-1.5">
                {links.map((link, index) => (
                  <div key={index} className="flex gap-1.5">
                    <Input
                      value={link.label}
                      onChange={(event) =>
                        setLinks((prev) => prev.map((l, i) => (i === index ? { ...l, label: event.target.value } : l)))
                      }
                      placeholder="ชื่อลิงก์"
                      className="h-9 w-24 shrink-0 text-xs"
                    />
                    <Input
                      value={link.url}
                      onChange={(event) =>
                        setLinks((prev) => prev.map((l, i) => (i === index ? { ...l, url: event.target.value } : l)))
                      }
                      placeholder="https://…"
                      className="h-9 flex-1 text-xs"
                    />
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setLinks((prev) => prev.filter((_, i) => i !== index))}
                    >
                      ลบ
                    </Button>
                  </div>
                ))}
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setLinks((prev) => [...prev, { label: '', url: '' }])}
                >
                  + เพิ่มลิงก์
                </Button>
              </div>
            </Field>
          </div>

          <Field label="ทักษะ">
            <TagInput value={skills} onChange={setSkills} max={10} placeholder="เช่น Manual QA, React" />
          </Field>
          <Field label="ความสนใจ">
            <TagInput
              value={interests}
              onChange={setInterests}
              max={10}
              placeholder="เช่น Fintech, Games, AI Tools"
              suggestions={['Fintech', 'Games', 'AI Tools', 'Health', 'Productivity', 'Accessibility']}
            />
          </Field>

          <Field label="อุปกรณ์ที่ใช้ทดสอบ" hint="ใช้ตรวจเงื่อนไขของรอบทดสอบ">
            <div className="space-y-1.5">
              {devices.map((device, index) => (
                <div key={index} className="flex gap-1.5">
                  <Input
                    value={device.label}
                    onChange={(event) =>
                      setDevices((prev) =>
                        prev.map((d, i) => (i === index ? { ...d, label: event.target.value } : d)),
                      )
                    }
                    placeholder="ชื่ออุปกรณ์"
                    className="h-9 flex-1 text-xs"
                  />
                  <select
                    value={device.platform}
                    onChange={(event) =>
                      setDevices((prev) =>
                        prev.map((d, i) =>
                          i === index ? { ...d, platform: event.target.value as Platform } : d,
                        ),
                      )
                    }
                    className="h-9 rounded-lg border border-line bg-surface px-2 text-xs text-ink"
                    aria-label="แพลตฟอร์มของอุปกรณ์"
                  >
                    {PLATFORMS.map((platform) => (
                      <option key={platform} value={platform}>
                        {PLATFORM_LABELS[platform]}
                      </option>
                    ))}
                  </select>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setDevices((prev) => prev.filter((_, i) => i !== index))}
                  >
                    ลบ
                  </Button>
                </div>
              ))}
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setDevices((prev) => [...prev, { label: 'อุปกรณ์ใหม่', platform: 'web' }])}
                leftIcon={<MonitorSmartphone className="h-3.5 w-3.5" />}
              >
                + เพิ่มอุปกรณ์
              </Button>
            </div>
          </Field>

          <div className="flex justify-end">
            <Button
              variant="primary"
              leftIcon={<Save className="h-4 w-4" />}
              onClick={() => {
                const result = updateOwnProfile({
                  displayName,
                  headline,
                  bio,
                  location,
                  skills,
                  interests,
                  links,
                  devices,
                });
                if (result.ok) {
                  // Keep local form state aligned with the saved record.
                  setLinks(links.filter((l) => l.url.trim()));
                }
              }}
            >
              บันทึกโปรไฟล์
            </Button>
          </div>
        </div>
      </Card>

      <Card>
        <CardHeader
          title="Local Persona Simulator"
          description="สลับผู้ใช้จำลองเพื่อทดสอบทั้งสองฝั่งในเบราว์เซอร์เดียว"
          action={<Users className="h-4 w-4 text-ink-3" />}
        />
        <ul className="divide-y divide-line">
          {db.users.map((persona) => {
            const personaStats = userStats(db, persona.id);
            const personaInfo = levelInfo(personaStats.xp);
            return (
              <li key={persona.id} className="flex items-center gap-2.5 px-4 py-2.5">
                <Avatar user={persona} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 text-[0.8125rem] font-medium text-ink">
                    {persona.displayName}
                    {persona.isDemo ? <DemoBadge /> : null}
                  </p>
                  <p className="truncate text-[0.625rem] text-ink-3">
                    @{persona.handle} · Lv.{personaInfo.level} · {personaStats.xp} XP ·{' '}
                    {persona.roles.join('/')}
                  </p>
                </div>
                {persona.id === settings.activePersonaId ? (
                  <Badge tone="ok">ใช้งานอยู่</Badge>
                ) : (
                  <Button size="sm" variant="secondary" onClick={() => switchPersona(persona.id)}>
                    สลับ
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
        <p className="border-t border-line px-4 py-2.5 text-[0.625rem] leading-5 text-ink-3">
          การสลับโปรไฟล์ไม่ใช่ระบบล็อกอินจริง — เป็นเพียงตัวช่วยทดสอบบทบาท Developer/Tester ในเครื่องเดียวกัน
        </p>
      </Card>

      <Card>
        <CardHeader
          title="พื้นที่จัดเก็บในเครื่อง"
          description="localStorage เป็นแหล่งข้อมูลเดียวของแอปนี้"
          action={<HardDrive className="h-4 w-4 text-ink-3" />}
        />
        <div className="space-y-3 p-4">
          <div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-ink-2">
                ใช้ไป {formatBytes(storageBytes)} จากเพดานประมาณ 5 MB
              </span>
              <span className="text-ink-3 tabular-nums">{usagePercent}%</span>
            </div>
            <ProgressBar
              value={usagePercent}
              tone={usagePercent > 80 ? 'warn' : 'brand'}
              className="mt-1.5"
            />
          </div>

          {saveError ? <FormAlert tone="danger" title="บันทึกไม่สำเร็จ">{saveError}</FormAlert> : null}

          <div className="grid gap-2 text-[0.6875rem] text-ink-3 sm:grid-cols-2">
            <p>บันทึกล่าสุด: {lastSavedAt ? formatDateTime(lastSavedAt) : 'ยังไม่มีการเปลี่ยนแปลง'}</p>
            <p>
              ข้อมูล: {db.projects.length} โปรเจกต์ · {db.users.length} โปรไฟล์ · {db.bugReports.length} Bug ·{' '}
              {db.messages.length} ข้อความ
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" leftIcon={<Download className="h-4 w-4" />} onClick={download}>
              ส่งออกข้อมูล (JSON)
            </Button>
            <Button
              variant="secondary"
              leftIcon={<Upload className="h-4 w-4" />}
              onClick={() => fileRef.current?.click()}
            >
              นำเข้าข้อมูล
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(event) => {
                void onImport(event.target.files?.[0] ?? null);
                event.currentTarget.value = '';
              }}
            />
            <Button variant="danger" leftIcon={<RotateCcw className="h-4 w-4" />} onClick={() => setResetOpen(true)}>
              รีเซ็ตกลับชุดตัวอย่าง
            </Button>
          </div>

          <FormAlert tone="info" title="ข้อจำกัดที่ควรทราบ">
            <ul className="mt-1 list-disc space-y-0.5 pl-4">
              <li>ล้างข้อมูลเบราว์เซอร์ = ข้อมูลหายทั้งหมด (สำรองไฟล์ไว้ก่อน)</li>
              <li>รูปที่อัปโหลดถูกย่อไม่เกิน ~140KB และนับรวมในโควตา 5 MB</li>
              <li>วิดีโอ/ไฟล์ใหญ่ใช้ลิงก์อ้างอิงเท่านั้น ไม่ได้ถูกจัดเก็บจริง</li>
              <li>ไม่มีเซิร์ฟเวอร์ ไม่มีการซิงก์ข้ามเครื่อง และไม่ใช่ระบบความปลอดภัยจริง</li>
            </ul>
          </FormAlert>
        </div>
      </Card>

      <Card className="p-4">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-ink">
          <Info className="h-3.5 w-3.5 text-brand" /> เกี่ยวกับ BetaSwap เวอร์ชันนี้
        </p>
        <p className="mt-1 text-[0.6875rem] leading-5 text-ink-2">
          BetaSwap v1.0 — local-first simulator ของตลาดทดสอบ Beta สำหรับทดลองผลิตภัณฑ์ทั้งฝั่งนักพัฒนาและนักทดสอบ
          ข้อมูลทั้งหมดอยู่ในเบราว์เซอร์ของคุณ ไม่มีการเชื่อมต่อฐานข้อมูลหรือบริการภายนอก
          สถาปัตยกรรม Supabase/PostgreSQL ในอนาคตอธิบายไว้ใน <code className="rounded bg-surface-3 px-1">docs/FUTURE_BACKEND.md</code>
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Badge tone="neutral">localStorage only</Badge>
          <Badge tone="neutral">no backend</Badge>
          <Badge tone="neutral">no real payments</Badge>
          <Badge tone="neutral">
            <Database className="mr-0.5 h-3 w-3" /> schema v1
          </Badge>
        </div>
      </Card>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        onConfirm={() => resetWorkspace()}
        title="รีเซ็ตข้อมูลทั้งหมด?"
        description="โปรเจกต์ ใบสมัคร ฟีดแบ็ก แชท และ XP ที่คุณสร้างจะถูกลบ แล้วแทนที่ด้วยชุดข้อมูลตัวอย่าง"
        confirmLabel="รีเซ็ตเลย"
      >
        <div className="space-y-2 text-sm leading-6 text-ink-2">
          <p>
            ข้อมูลปัจจุบัน: {db.projects.length} โปรเจกต์ · {db.bugReports.length} Bug ·{' '}
            {db.messages.length} ข้อความ
          </p>
          <p className={cn('text-xs', 'text-ink-3')}>
            แนะนำให้ “ส่งออกข้อมูล” เก็บไว้ก่อน หากยังต้องการข้อมูลเดิม
          </p>
        </div>
      </ConfirmDialog>
    </div>
  );
}
