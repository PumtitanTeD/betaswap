import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Plus,
  Rocket,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatBytes, compressImage, ImageTooLargeError } from '@/lib/image';
import { fromDateInputValue, toDateInputValue } from '@/lib/date';
import { isSafeMediaUrl } from '@/lib/url';
import { CATEGORIES, PLATFORMS, type BetaAccess, type Category, type Platform, type ProjectMedia, type SurveyQuestion, type SurveyQuestionType } from '@/domain/types';
import { CATEGORY_LABELS, PLATFORM_LABELS } from '@/domain/labels';
import { validateProjectInput, validateRoundInput, type RoundInput, type TestCaseInput } from '@/services/projects';
import { useAppStore } from '@/store/useAppStore';
import { Badge, Button, Card, Divider, SectionHeading, Stars } from '@/components/ui/primitives';
import {
  Checkbox,
  Field,
  FormAlert,
  Input,
  SegmentedControl,
  Select,
  Switch,
  TagInput,
  Textarea,
} from '@/components/ui/forms';
import { ConfirmDialog } from '@/components/ui/overlay';
import { PlatformBadges } from '@/components/brand';

const STEPS = ['ข้อมูลพื้นฐาน', 'รายละเอียด & สื่อ', 'รอบทดสอบ', 'แผนทดสอบ', 'ตรวจสอบ'] as const;

interface WizardTestCase extends TestCaseInput {
  key: string;
}

interface WizardQuestion extends SurveyQuestion {
  key: string;
}

function defaultRound(projectId: string): RoundInput {
  const start = new Date();
  const end = new Date(Date.now() + 14 * 86_400_000);
  return {
    projectId,
    name: 'รอบที่ 1 — Closed Beta',
    access: 'closed',
    slots: 20,
    startsAt: start.toISOString(),
    endsAt: end.toISOString(),
    instructions: 'อธิบายสิ่งที่ผู้ทดสอบต้องทำ ทดสอบด้านไหน และควรแจ้งผลอย่างไร',
    rewardXp: 80,
    rewardCredits: 20,
    ndaRequired: false,
    eligibility: { minLevel: 1, minReputation: 0, requiredPlatforms: [], notes: '' },
    status: 'open',
  };
}

export function ProjectWizardPage() {
  const { projectId } = useParams<{ projectId?: string }>();
  const navigate = useNavigate();
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const saveProject = useAppStore((state) => state.saveProject);
  const saveRound = useAppStore((state) => state.saveRound);
  const saveTestPlan = useAppStore((state) => state.saveTestPlan);
  const changeStatus = useAppStore((state) => state.changeProjectStatus);
  const pushToast = useAppStore((state) => state.pushToast);

  const existing = projectId ? db.projects.find((p) => p.id === projectId) : undefined;
  const existingRound = existing
    ? db.rounds.filter((r) => r.projectId === existing.id).sort((a, b) => a.number - b.number)[0]
    : undefined;

  const [step, setStep] = useState(0);
  const [title, setTitle] = useState(existing?.title ?? '');
  const [tagline, setTagline] = useState(existing?.tagline ?? '');
  const [category, setCategory] = useState<Category>(existing?.category ?? 'web-app');
  const [access, setAccess] = useState<BetaAccess>(existing?.access ?? 'closed');
  const [tags, setTags] = useState<string[]>(existing?.tags ?? []);
  const [description, setDescription] = useState(existing?.description ?? '');
  const [platforms, setPlatforms] = useState<Platform[]>(existing?.platforms ?? []);
  const [website, setWebsite] = useState(existing?.links.website ?? '');
  const [download, setDownload] = useState(existing?.links.download ?? '');
  const [earlyAccess, setEarlyAccess] = useState(existing?.links.earlyAccess ?? '');
  const [media, setMedia] = useState<ProjectMedia[]>(existing?.media ?? []);
  const [mediaUrl, setMediaUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [ndaText, setNdaText] = useState(
    existing?.ndaText ||
      'ข้อมูลที่เห็นในรอบ Beta นี้เป็นความลับ ขอให้ไม่เผยแพร่ภาพหน้าจอหรือรายละเอียดฟีเจอร์ที่ยังไม่เปิดตัวสู่สาธารณะ การยอมรับนี้บันทึกไว้ในเครื่องของคุณเท่านั้น ไม่ใช่สัญญาทางกฎหมายที่บังคับใช้ได้จริง',
  );

  const [round, setRound] = useState<RoundInput>(
    existingRound
      ? { ...existingRound }
      : defaultRound(existing?.id ?? 'pending'),
  );
  const [testCases, setTestCases] = useState<WizardTestCase[]>(
    existing
      ? db.testCases
          .filter((tc) => tc.roundId === existingRound?.id)
          .sort((a, b) => a.order - b.order)
          .map((tc) => ({
            key: tc.id,
            id: tc.id,
            title: tc.title,
            description: tc.description,
            required: tc.required,
          }))
      : [
          { key: 'new-1', title: '', description: '', required: true },
        ],
  );
  const [surveyEnabled, setSurveyEnabled] = useState(
    !!existing && db.surveys.some((s) => s.roundId === existingRound?.id),
  );
  const [surveyTitle, setSurveyTitle] = useState(
    db.surveys.find((s) => s.roundId === existingRound?.id)?.title ?? 'แบบสอบถามท้ายรอบ',
  );
  const [questions, setQuestions] = useState<WizardQuestion[]>(() => {
    const survey = db.surveys.find((s) => s.roundId === existingRound?.id);
    if (survey && survey.questions.length > 0) {
      return survey.questions.map((q) => ({ ...q, key: q.id }));
    }
    return [
      {
        key: 'q-1',
        id: 'q1',
        type: 'rating' as SurveyQuestionType,
        label: 'ความพึงพอใจโดยรวม',
        help: '1 = น้อยที่สุด, 5 = มากที่สุด',
        required: true,
        options: [],
      },
      {
        key: 'q-2',
        id: 'q2',
        type: 'text' as SurveyQuestionType,
        label: 'สิ่งที่ควรปรับปรุงมากที่สุด',
        help: '',
        required: false,
        options: [],
      },
    ];
  });
  const [issues, setIssues] = useState<string[]>([]);
  const [confirmPublish, setConfirmPublish] = useState(false);

  useEffect(() => {
    if (existing) setNdaText((prev) => prev || existing.ndaText);
  }, [existing]);

  const projectIssues = useMemo(
    () =>
      validateProjectInput({
        ownerId: userId,
        title,
        tagline,
        description,
        category,
        tags,
        platforms,
        media,
        links: { website, download, earlyAccess },
        eligibility: round.eligibility,
        ndaRequired: round.ndaRequired,
        ndaText,
        terms: existing?.terms ?? '',
        access,
      }),
    [
      userId,
      title,
      tagline,
      description,
      category,
      tags,
      platforms,
      media,
      website,
      download,
      earlyAccess,
      round.eligibility,
      round.ndaRequired,
      ndaText,
      existing?.terms,
      access,
    ],
  );

  const roundIssues = validateRoundInput({ ...round, projectId: existing?.id ?? 'pending' });

  const validateStep = (index: number): boolean => {
    const problems: string[] = [];
    if (index === 0) {
      if (title.trim().length < 3) problems.push('ชื่อโปรเจกต์ต้องมีอย่างน้อย 3 ตัวอักษร');
      if (tagline.trim().length < 10) problems.push('คำโปรยต้องมีอย่างน้อย 10 ตัวอักษร');
      if (tags.length === 0) problems.push('เพิ่มแท็กอย่างน้อย 1 รายการเพื่อช่วยให้ค้นพบ');
    }
    if (index === 1) {
      if (description.trim().length < 60) problems.push('รายละเอียดต้องมีอย่างน้อย 60 ตัวอักษร');
      if (platforms.length === 0) problems.push('เลือกแพลตฟอร์มอย่างน้อย 1 รายการ');
      if (website && !isSafeMediaUrl(website)) problems.push('ลิงก์เว็บไซต์ไม่ถูกต้อง');
      if (download && !isSafeMediaUrl(download)) problems.push('ลิงก์ดาวน์โหลดไม่ถูกต้อง');
      if (earlyAccess && !isSafeMediaUrl(earlyAccess)) problems.push('ลิงก์ Early access ไม่ถูกต้อง');
    }
    if (index === 2) {
      roundIssues.forEach((issue) => problems.push(issue.message));
      if (round.ndaRequired && ndaText.trim().length < 20) {
        problems.push('ต้องระบุข้อความ NDA อย่างน้อย 20 ตัวอักษร');
      }
    }
    if (index === 3) {
      const invalid = testCases.filter((tc) => tc.title.trim().length < 3);
      if (invalid.length > 0) problems.push('ทุกข้อทดสอบต้องมีชื่ออย่างน้อย 3 ตัวอักษร (หรือลบออก)');
      if (surveyEnabled) {
        const badQuestions = questions.filter((q) => q.label.trim().length < 3);
        if (badQuestions.length > 0) problems.push('คำถามในแบบสอบถามต้องมีข้อความอย่างน้อย 3 ตัวอักษร');
      }
    }
    setIssues(problems);
    return problems.length === 0;
  };

  const next = () => {
    if (!validateStep(step)) return;
    setIssues([]);
    setStep((s) => Math.min(STEPS.length - 1, s + 1));
  };

  const persist = (publish: boolean): string | null => {
    const projectResult = saveProject({
      id: existing?.id,
      title,
      tagline,
      description,
      category,
      tags,
      platforms,
      media,
      links: { website, download, earlyAccess },
      eligibility: round.eligibility,
      ndaRequired: round.ndaRequired,
      ndaText,
      terms: existing?.terms ?? '',
      access,
    });
    if (!projectResult.ok || !projectResult.data) return null;
    const newProjectId = projectResult.data;

    const roundResult = saveRound({
      id: existingRound?.id,
      ...round,
      projectId: newProjectId,
      status: existingRound?.status ?? 'open',
    });
    if (!roundResult.ok || !roundResult.data) return null;

    const planResult = saveTestPlan(
      newProjectId,
      roundResult.data,
      testCases
        .filter((tc) => tc.title.trim().length > 0)
        .map((tc) => ({
          id: tc.id,
          title: tc.title,
          description: tc.description,
          required: tc.required,
        })),
      surveyEnabled
        ? {
            title: surveyTitle,
            description: 'คำตอบของคุณช่วยจัดลำดับงานก่อนเปิดตัว',
            questions: questions.map((q, index) => ({
              id: q.id || `q${index + 1}`,
              type: q.type,
              label: q.label,
              help: q.help,
              required: q.required,
              options: q.options,
            })),
          }
        : null,
    );
    if (!planResult.ok) return null;

    if (publish && existing?.status !== 'published') {
      changeStatus(newProjectId, 'publish');
    }
    return newProjectId;
  };

  const addTestCase = () => {
    setTestCases((prev) => [
      ...prev,
      { key: `new-${Date.now()}`, title: '', description: '', required: true },
    ]);
  };

  const onCoverUpload = async (file: File | null) => {
    if (!file) return;
    setUploading(true);
    try {
      const compressed = await compressImage(file);
      setMedia((prev) => [
        ...prev.filter((m) => m.kind !== 'image' || !m.embedded),
        {
          id: `media_${Date.now()}`,
          kind: 'image',
          url: compressed.dataUrl,
          caption: 'ภาพหน้าปก',
          embedded: true,
        },
      ]);
      pushToast('success', 'อัปโหลดภาพหน้าปกแล้ว', formatBytes(compressed.bytes) + ' เก็บใน localStorage');
    } catch (error) {
      pushToast(
        'error',
        'อัปโหลดไม่สำเร็จ',
        error instanceof ImageTooLargeError ? error.message : 'อ่านไฟล์ไม่ได้',
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <SectionHeading
        eyebrow={existing ? 'แก้ไขโปรเจกต์' : 'สร้างโปรเจกต์ใหม่'}
        title={existing ? existing.title : 'เปิดรับ Beta ใหม่'}
        description="กรอกทีละขั้น ระบบตรวจสอบข้อมูลก่อนเผยแพร่ — บันทึกฉบับร่างได้ทุกเมื่อ"
        action={
          <Link to="/developer/projects">
            <Button variant="ghost" leftIcon={<ArrowLeft className="h-4 w-4" />}>
              กลับ
            </Button>
          </Link>
        }
      />

      <ol className="flex flex-wrap items-center gap-1.5 text-[0.6875rem]">
        {STEPS.map((label, index) => (
          <li key={label} className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (index < step) setStep(index);
              }}
              disabled={index > step}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-medium transition-colors',
                index === step
                  ? 'border-brand bg-brand-soft text-brand-ink'
                  : index < step
                    ? 'border-ok/30 bg-ok/5 text-ok'
                    : 'border-line bg-surface text-ink-3',
              )}
            >
              <span
                className={cn(
                  'flex h-4 w-4 items-center justify-center rounded-full text-[0.5625rem]',
                  index === step
                    ? 'bg-brand text-white'
                    : index < step
                      ? 'bg-ok text-white'
                      : 'bg-surface-3 text-ink-3',
                )}
              >
                {index < step ? <Check className="h-2.5 w-2.5" /> : index + 1}
              </span>
              <span className="hidden sm:inline">{label}</span>
            </button>
            {index < STEPS.length - 1 ? <span className="text-ink-3/50">→</span> : null}
          </li>
        ))}
      </ol>

      {issues.length > 0 ? (
        <FormAlert tone="danger" title="ตรวจสอบข้อมูลก่อนไปต่อ">
          <ul className="mt-1 list-disc space-y-0.5 pl-4">
            {issues.map((issue) => (
              <li key={issue}>{issue}</li>
            ))}
          </ul>
        </FormAlert>
      ) : null}

      <Card className="p-4 sm:p-5">
        {step === 0 ? (
          <div className="space-y-4">
            <Field label="ชื่อโปรเจกต์" required hint="3–80 ตัวอักษร">
              <Input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={80} />
            </Field>
            <Field label="คำโปรย" required hint="อธิบายสั้น ๆ ว่าผลิตภัณฑ์ทำอะไร (อย่างน้อย 10 ตัวอักษร)">
              <Input value={tagline} onChange={(event) => setTagline(event.target.value)} maxLength={120} />
            </Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="หมวดหมู่" required>
                <Select value={category} onChange={(event) => setCategory(event.target.value as Category)}>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {CATEGORY_LABELS[c]}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="รูปแบบ Beta" required>
                <SegmentedControl
                  ariaLabel="รูปแบบ Beta"
                  value={access}
                  onChange={setAccess}
                  options={[
                    { value: 'open', label: 'Open' },
                    { value: 'closed', label: 'Closed' },
                  ]}
                />
                <p className="mt-1.5 text-[0.6875rem] text-ink-3">
                  {access === 'open'
                    ? 'ผู้ทดสอบที่ผ่านเงื่อนไขเข้าร่วมได้ทันที'
                    : 'ผู้ทดสอบต้องส่งใบสมัครและคุณอนุมัติ'}
                </p>
              </Field>
            </div>
            <Field label="แท็ก" required hint="สูงสุด 8 แท็ก ช่วยให้ระบบแนะนำผู้ทดสอบที่สนใจตรงกัน">
              <TagInput
                value={tags}
                onChange={setTags}
                max={8}
                placeholder="พิมพ์แล้วกด Enter"
                suggestions={['Productivity', 'Mobile', 'Game', 'AI Tools', 'Fintech', 'Developer Tools']}
              />
            </Field>
            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <p className="text-[0.6875rem] font-medium text-ink">ตัวอย่างการ์ด</p>
              <div className="mt-2 flex items-center gap-2">
                <Badge tone="neutral">{CATEGORY_LABELS[category]}</Badge>
                <Badge tone={access === 'open' ? 'ok' : 'brand'}>
                  {access === 'open' ? 'Open Beta' : 'Closed Beta'}
                </Badge>
              </div>
              <p className="mt-1 text-sm font-semibold text-ink">{title || 'ชื่อโปรเจกต์ของคุณ'}</p>
              <p className="text-xs text-ink-3">{tagline || 'คำโปรยจะแสดงตรงนี้'}</p>
            </div>
          </div>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <Field label="รายละเอียด" required hint="อย่างน้อย 60 ตัวอักษร — อธิบายฟีเจอร์ เป้าหมายของรอบ Beta และสิ่งที่อยากให้โฟกัส">
              <Textarea
                rows={6}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                maxLength={5000}
              />
              <p className="mt-1 text-right text-[0.625rem] text-ink-3">{description.length}/5000</p>
            </Field>

            <Field label="แพลตฟอร์มที่รองรับ" required>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {PLATFORMS.map((platform) => {
                  const checked = platforms.includes(platform);
                  return (
                    <label
                      key={platform}
                      className={cn(
                        'flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs',
                        checked
                          ? 'border-brand bg-brand-soft text-brand-ink'
                          : 'border-line bg-surface text-ink-2',
                      )}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setPlatforms((prev) =>
                            checked ? prev.filter((p) => p !== platform) : [...prev, platform],
                          )
                        }
                        className="accent-[rgb(var(--brand))]"
                      />
                      {PLATFORM_LABELS[platform]}
                    </label>
                  );
                })}
              </div>
            </Field>

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="เว็บไซต์">
                <Input
                  value={website}
                  onChange={(event) => setWebsite(event.target.value)}
                  placeholder="https://…"
                />
              </Field>
              <Field label="ลิงก์ดาวน์โหลด">
                <Input
                  value={download}
                  onChange={(event) => setDownload(event.target.value)}
                  placeholder="https://…"
                />
              </Field>
              <Field label="ลิงก์ Early access">
                <Input
                  value={earlyAccess}
                  onChange={(event) => setEarlyAccess(event.target.value)}
                  placeholder="https://…"
                />
              </Field>
            </div>
            <p className="text-[0.625rem] leading-4 text-ink-3">
              ลิงก์จะเปิดในแท็บใหม่เมื่อผู้ใช้กดเองเท่านั้น — แอปไม่ได้เรียกเครือข่ายหรือตรวจสอบว่าลิงก์ใช้งานได้
            </p>

            <Divider />

            <Field
              label="ภาพหน้าปก"
              hint="ถ้าไม่อัปโหลด ระบบจะสร้างภาพประกอบให้อัตโนมัติจากชื่อโปรเจกต์ (ไม่ต้องพึ่งอินเทอร์เน็ต)"
            >
              <div className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink-2 hover:bg-surface-3">
                    <ImagePlus className="h-3.5 w-3.5" />
                    {uploading ? 'กำลังประมวลผล…' : 'อัปโหลดรูป'}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={(event) => {
                        void onCoverUpload(event.target.files?.[0] ?? null);
                        event.currentTarget.value = '';
                      }}
                    />
                  </label>
                  <Input
                    value={mediaUrl}
                    onChange={(event) => setMediaUrl(event.target.value)}
                    placeholder="หรือวางลิงก์รูป https://…"
                    className="h-9 max-w-xs flex-1 text-xs"
                  />
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!mediaUrl}
                    onClick={() => {
                      if (!isSafeMediaUrl(mediaUrl)) {
                        pushToast('error', 'ลิงก์รูปไม่ถูกต้อง', 'ใช้ https:// หรืออัปโหลดรูป');
                        return;
                      }
                      setMedia((prev) => [
                        ...prev,
                        {
                          id: `media_${Date.now()}`,
                          kind: 'image',
                          url: mediaUrl,
                          caption: 'ภาพประกอบ',
                          embedded: false,
                        },
                      ]);
                      setMediaUrl('');
                    }}
                  >
                    เพิ่มลิงก์
                  </Button>
                </div>
                {media.length > 0 ? (
                  <ul className="flex flex-wrap gap-2">
                    {media.map((item) => (
                      <li key={item.id} className="relative">
                        <img
                          src={item.url}
                          alt=""
                          className="h-16 w-24 rounded-lg border border-line object-cover"
                        />
                        <button
                          type="button"
                          aria-label="ลบภาพ"
                          onClick={() => setMedia((prev) => prev.filter((m) => m.id !== item.id))}
                          className="absolute -right-1.5 -top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-danger text-white"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-[0.625rem] text-ink-3">ยังไม่มีภาพ — ระบบจะใช้ภาพประกอบที่สร้างอัตโนมัติ</p>
                )}
              </div>
            </Field>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="ชื่อรอบทดสอบ" required>
                <Input
                  value={round.name}
                  onChange={(event) => setRound((prev) => ({ ...prev, name: event.target.value }))}
                  maxLength={80}
                />
              </Field>
              <Field label="ที่นั่งผู้ทดสอบ" required hint="1–500">
                <Input
                  type="number"
                  min={1}
                  max={500}
                  value={round.slots}
                  onChange={(event) =>
                    setRound((prev) => ({ ...prev, slots: Number(event.target.value) }))
                  }
                />
              </Field>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="วันเริ่ม" required>
                <Input
                  type="date"
                  value={toDateInputValue(round.startsAt)}
                  onChange={(event) =>
                    setRound((prev) => ({
                      ...prev,
                      startsAt: fromDateInputValue(event.target.value) || prev.startsAt,
                    }))
                  }
                />
              </Field>
              <Field label="วันสิ้นสุด" required>
                <Input
                  type="date"
                  value={toDateInputValue(round.endsAt)}
                  onChange={(event) =>
                    setRound((prev) => ({
                      ...prev,
                      endsAt: fromDateInputValue(event.target.value, true) || prev.endsAt,
                    }))
                  }
                />
              </Field>
            </div>

            <Field label="คำแนะนำการทดสอบ" required hint="อย่างน้อย 20 ตัวอักษร">
              <Textarea
                rows={4}
                value={round.instructions}
                onChange={(event) =>
                  setRound((prev) => ({ ...prev, instructions: event.target.value }))
                }
                maxLength={2000}
              />
            </Field>

            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="XP รางวัลเมื่อจบรอบ" hint="0–1000">
                <Input
                  type="number"
                  min={0}
                  max={1000}
                  value={round.rewardXp}
                  onChange={(event) =>
                    setRound((prev) => ({ ...prev, rewardXp: Number(event.target.value) }))
                  }
                />
              </Field>
              <Field label="Credits รางวัล" hint="0–500 · ไม่ใช้แลกเป็นเงิน">
                <Input
                  type="number"
                  min={0}
                  max={500}
                  value={round.rewardCredits}
                  onChange={(event) =>
                    setRound((prev) => ({ ...prev, rewardCredits: Number(event.target.value) }))
                  }
                />
              </Field>
            </div>

            <Divider />

            <div className="grid gap-3 sm:grid-cols-3">
              <Field label="เลเวลขั้นต่ำ">
                <Input
                  type="number"
                  min={1}
                  max={50}
                  value={round.eligibility.minLevel}
                  onChange={(event) =>
                    setRound((prev) => ({
                      ...prev,
                      eligibility: { ...prev.eligibility, minLevel: Number(event.target.value) },
                    }))
                  }
                />
              </Field>
              <Field label="ชื่อเสียงขั้นต่ำ">
                <Input
                  type="number"
                  min={0}
                  max={500}
                  value={round.eligibility.minReputation}
                  onChange={(event) =>
                    setRound((prev) => ({
                      ...prev,
                      eligibility: {
                        ...prev.eligibility,
                        minReputation: Number(event.target.value),
                      },
                    }))
                  }
                />
              </Field>
              <Field label="ต้องมีอุปกรณ์ (ถ้ามี)">
                <Select
                  value={round.eligibility.requiredPlatforms[0] ?? ''}
                  onChange={(event) =>
                    setRound((prev) => ({
                      ...prev,
                      eligibility: {
                        ...prev.eligibility,
                        requiredPlatforms: event.target.value
                          ? [event.target.value as Platform]
                          : [],
                      },
                    }))
                  }
                >
                  <option value="">ไม่กำหนด</option>
                  {PLATFORMS.map((platform) => (
                    <option key={platform} value={platform}>
                      {PLATFORM_LABELS[platform]}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>

            <div className="rounded-xl border border-line bg-surface-2 p-3">
              <Switch
                checked={round.ndaRequired}
                onChange={(checked) =>
                  setRound((prev) => ({ ...prev, ndaRequired: checked, access: prev.access }))
                }
                label="ต้องยอมรับ NDA ก่อนเข้าร่วม"
              />
              <p className="mt-1.5 text-[0.625rem] leading-4 text-ink-3">
                การยอมรับถูกบันทึกเป็นหลักฐานในเครื่องเท่านั้น ไม่ใช่สัญญาที่บังคับใช้ทางกฎหมาย
              </p>
              {round.ndaRequired ? (
                <div className="mt-2.5">
                  <Field label="ข้อความ NDA" required hint="อย่างน้อย 20 ตัวอักษร">
                    <Textarea
                      rows={4}
                      value={ndaText}
                      onChange={(event) => setNdaText(event.target.value)}
                      maxLength={2000}
                    />
                  </Field>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-ink">เช็กลิสต์ทดสอบ</p>
                <Button size="sm" variant="secondary" onClick={addTestCase} leftIcon={<Plus className="h-3.5 w-3.5" />}>
                  เพิ่มข้อทดสอบ
                </Button>
              </div>
              <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                ผู้ทดสอบจะติ๊กทีละข้อ · ข้อที่ทำเครื่องหมาย “จำเป็น” ต้องครบก่อนจบรอบ
              </p>
              <ul className="mt-2 space-y-2">
                {testCases.map((testCase, index) => (
                  <li key={testCase.key} className="rounded-xl border border-line bg-surface p-2.5">
                    <div className="flex items-start gap-2">
                      <span className="mt-1.5 w-4 shrink-0 text-center text-[0.625rem] text-ink-3">
                        {index + 1}
                      </span>
                      <div className="min-w-0 flex-1 space-y-1.5">
                        <Input
                          value={testCase.title}
                          onChange={(event) =>
                            setTestCases((prev) =>
                              prev.map((tc) =>
                                tc.key === testCase.key ? { ...tc, title: event.target.value } : tc,
                              ),
                            )
                          }
                          placeholder="ชื่อข้อทดสอบ เช่น “นำเข้าไฟล์ CSV”"
                          className="h-9 text-xs"
                        />
                        <Input
                          value={testCase.description}
                          onChange={(event) =>
                            setTestCases((prev) =>
                              prev.map((tc) =>
                                tc.key === testCase.key
                                  ? { ...tc, description: event.target.value }
                                  : tc,
                              ),
                            )
                          }
                          placeholder="สิ่งที่ต้องตรวจสอบ (ไม่บังคับ)"
                          className="h-9 text-xs"
                        />
                        <Checkbox
                          checked={testCase.required}
                          onChange={(checked) =>
                            setTestCases((prev) =>
                              prev.map((tc) =>
                                tc.key === testCase.key ? { ...tc, required: checked } : tc,
                              ),
                            )
                          }
                          label="จำเป็น"
                        />
                      </div>
                      <button
                        type="button"
                        aria-label="ลบข้อทดสอบ"
                        onClick={() =>
                          setTestCases((prev) => prev.filter((tc) => tc.key !== testCase.key))
                        }
                        className="mt-1 text-ink-3 hover:text-danger"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <Divider />

            <div>
              <Switch checked={surveyEnabled} onChange={setSurveyEnabled} label="เพิ่มแบบสอบถามท้ายรอบ" />
              {surveyEnabled ? (
                <div className="mt-2.5 space-y-2.5">
                  <Field label="ชื่อแบบสอบถาม">
                    <Input
                      value={surveyTitle}
                      onChange={(event) => setSurveyTitle(event.target.value)}
                      className="h-9 text-xs"
                    />
                  </Field>
                  <ul className="space-y-2">
                    {questions.map((question) => (
                      <li key={question.key} className="rounded-xl border border-line bg-surface p-2.5">
                        <div className="flex items-start gap-2">
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <Input
                              value={question.label}
                              onChange={(event) =>
                                setQuestions((prev) =>
                                  prev.map((q) =>
                                    q.key === question.key ? { ...q, label: event.target.value } : q,
                                  ),
                                )
                              }
                              placeholder="คำถาม"
                              className="h-9 text-xs"
                            />
                            <div className="flex flex-wrap gap-1.5">
                              <Select
                                value={question.type}
                                onChange={(event) =>
                                  setQuestions((prev) =>
                                    prev.map((q) =>
                                      q.key === question.key
                                        ? { ...q, type: event.target.value as SurveyQuestionType }
                                        : q,
                                    ),
                                  )
                                }
                                className="h-8 w-32 text-xs"
                              >
                                <option value="rating">ให้คะแนน 1–5</option>
                                <option value="scale">สเกลตัวเลข</option>
                                <option value="single">เลือก 1 ข้อ</option>
                                <option value="multi">เลือกหลายข้อ</option>
                                <option value="text">ข้อความ</option>
                              </Select>
                              {question.type === 'single' || question.type === 'multi' ? (
                                <Input
                                  value={question.options.join(', ')}
                                  onChange={(event) =>
                                    setQuestions((prev) =>
                                      prev.map((q) =>
                                        q.key === question.key
                                          ? {
                                              ...q,
                                              options: event.target.value
                                                .split(',')
                                                .map((v) => v.trim())
                                                .filter(Boolean),
                                            }
                                          : q,
                                      ),
                                    )
                                  }
                                  placeholder="ตัวเลือก คั่นด้วย ,"
                                  className="h-8 min-w-[10rem] flex-1 text-xs"
                                />
                              ) : null}
                              <label className="inline-flex items-center gap-1 text-[0.6875rem] text-ink-2">
                                <input
                                  type="checkbox"
                                  checked={question.required}
                                  onChange={(event) =>
                                    setQuestions((prev) =>
                                      prev.map((q) =>
                                        q.key === question.key
                                          ? { ...q, required: event.target.checked }
                                          : q,
                                      ),
                                    )
                                  }
                                  className="accent-[rgb(var(--brand))]"
                                />
                                จำเป็น
                              </label>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label="ลบคำถาม"
                            onClick={() =>
                              setQuestions((prev) => prev.filter((q) => q.key !== question.key))
                            }
                            className="mt-1 text-ink-3 hover:text-danger"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      setQuestions((prev) => [
                        ...prev,
                        {
                          key: `q-${Date.now()}`,
                          id: `q${prev.length + 1}`,
                          type: 'text',
                          label: '',
                          help: '',
                          required: false,
                          options: [],
                        },
                      ])
                    }
                    leftIcon={<Plus className="h-3.5 w-3.5" />}
                  >
                    เพิ่มคำถาม
                  </Button>
                </div>
              ) : null}
            </div>
          </div>
        ) : null}

        {step === 4 ? (
          <div className="space-y-4">
            <div className="rounded-xl border border-line bg-surface-2 p-4">
              <div className="flex flex-wrap items-center gap-1.5">
                <Badge tone="neutral">{CATEGORY_LABELS[category]}</Badge>
                <Badge tone={access === 'open' ? 'ok' : 'brand'}>
                  {access === 'open' ? 'Open Beta' : 'Closed Beta'}
                </Badge>
                {round.ndaRequired ? <Badge tone="warn">NDA</Badge> : null}
              </div>
              <h3 className="mt-1.5 text-lg font-semibold text-ink">{title}</h3>
              <p className="text-xs text-ink-3">{tagline}</p>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <PlatformBadges platforms={platforms} />
                <span className="text-[0.625rem] text-ink-3">
                  {round.slots} ที่นั่ง · {round.rewardXp} XP · {round.rewardCredits} credits
                </span>
              </div>
              <div className="mt-2 flex flex-wrap gap-1">
                {tags.map((tag) => (
                  <span key={tag} className="rounded bg-surface px-1.5 py-0.5 text-[0.625rem] text-ink-2">
                    #{tag}
                  </span>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <Summary label="รอบทดสอบ" value={round.name} />
              <Summary label="ช่วงเวลา" value={`${toDateInputValue(round.startsAt)} → ${toDateInputValue(round.endsAt)}`} />
              <Summary label="เช็กลิสต์" value={`${testCases.filter((t) => t.title.trim()).length} ข้อ`} />
              <Summary label="แบบสอบถาม" value={surveyEnabled ? `${questions.length} คำถาม` : 'ไม่มี'} />
              <Summary
                label="เงื่อนไข"
                value={`Lv.${round.eligibility.minLevel}+ · ชื่อเสียง ${round.eligibility.minReputation}+`}
              />
              <Summary label="ความยาวรายละเอียด" value={`${Math.round(description.length / 500)}% ของ 5,000 ตัวอักษร`} />
            </div>

            <div className="rounded-xl border border-brand/25 bg-brand-soft p-3">
              <p className="flex items-center gap-1.5 text-xs font-medium text-brand-ink">
                <ShieldCheck className="h-3.5 w-3.5" /> พร้อมเผยแพร่?
              </p>
              <p className="mt-1 text-[0.6875rem] leading-5 text-brand-ink/90">
                เมื่อเผยแพร่ โปรเจกต์จะปรากฏในฟีดและแคตตาล็อกทันที ผู้ทดสอบที่ผ่านเงื่อนไขจะเห็นและเข้าร่วมได้
                การเผยแพร่ฟรีและไม่ต้องใช้ credits
              </p>
            </div>

            {projectIssues.length > 0 ? (
              <FormAlert tone="warn" title="ข้อควรทราบ">
                <ul className="mt-1 list-disc space-y-0.5 pl-4">
                  {projectIssues.slice(0, 3).map((issue) => (
                    <li key={issue.field}>{issue.message}</li>
                  ))}
                </ul>
              </FormAlert>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
              <Button variant="ghost" onClick={() => setStep(3)}>
                ย้อนกลับ
              </Button>
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="secondary"
                  leftIcon={<Save className="h-4 w-4" />}
                  onClick={() => {
                    const id = persist(false);
                    if (id) {
                      navigate('/developer/projects');
                    }
                  }}
                >
                  บันทึกฉบับร่าง
                </Button>
                <Button
                  variant="primary"
                  leftIcon={<Rocket className="h-4 w-4" />}
                  onClick={() => setConfirmPublish(true)}
                >
                  เผยแพร่โปรเจกต์
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {step < 4 ? (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            <Button
              variant="ghost"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
            >
              ย้อนกลับ
            </Button>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                leftIcon={<Save className="h-4 w-4" />}
                onClick={() => {
                  const id = persist(false);
                  if (id) navigate('/developer/projects');
                }}
              >
                บันทึกฉบับร่าง
              </Button>
              <Button variant="primary" onClick={next} rightIcon={<ArrowRight className="h-4 w-4" />}>
                ต่อไป
              </Button>
            </div>
          </div>
        ) : null}
      </Card>

      <ConfirmDialog
        open={confirmPublish}
        onClose={() => setConfirmPublish(false)}
        onConfirm={() => {
          const id = persist(true);
          if (id) {
            pushToast('success', 'เผยแพร่โปรเจกต์แล้ว 🎉', 'โปรเจกต์ปรากฏในแคตตาล็อกทันที');
            navigate(`/developer/projects/${id}`);
          }
        }}
        title="เผยแพร่โปรเจกต์นี้?"
        description="โปรเจกต์จะเปิดรับผู้ทดสอบทันทีตามเงื่อนไขที่ตั้งไว้"
        confirmLabel="เผยแพร่เลย"
        tone="primary"
      >
        <div className="space-y-2 text-sm leading-6 text-ink-2">
          <p>
            <strong className="text-ink">{title}</strong> · {round.slots} ที่นั่ง ·{' '}
            {access === 'open' ? 'Open Beta' : 'Closed Beta'}
          </p>
          <p className="text-xs text-ink-3">
            คุณสามารถพักรับ ปิดรับ หรือเก็บถาวรได้ภายหลัง — ข้อมูลทั้งหมดเก็บในเบราว์เซอร์นี้
          </p>
          <div className="flex items-center gap-1 text-xs text-ink-3">
            <Stars rating={0} /> ยังไม่มีรีวิว
          </div>
        </div>
      </ConfirmDialog>
    </div>
  );
}

function Summary({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg border border-line bg-surface p-2.5">
      <p className="text-[0.625rem] text-ink-3">{label}</p>
      <p className="mt-0.5 text-xs font-medium text-ink">{value}</p>
    </div>
  );
}
