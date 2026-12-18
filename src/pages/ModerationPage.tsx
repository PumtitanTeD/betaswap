import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Shield, ShieldAlert } from 'lucide-react';
import { timeAgo } from '@/lib/date';
import { reportsFor } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeading,
} from '@/components/ui/primitives';
import { Field, SegmentedControl, Textarea } from '@/components/ui/forms';
import { Modal } from '@/components/ui/overlay';

type Filter = 'open' | 'all' | 'resolved';

export function ModerationPage() {
  const db = useAppStore((state) => state.db);
  const resolve = useAppStore((state) => state.resolveReport);
  const [filter, setFilter] = useState<Filter>('open');
  const [active, setActive] = useState<string | null>(null);
  const [note, setNote] = useState('');

  const reports = reportsFor(db);
  const shown = reports.filter((report) => {
    if (filter === 'open') return report.status === 'open' || report.status === 'reviewing';
    if (filter === 'resolved') return report.status === 'resolved' || report.status === 'dismissed';
    return true;
  });
  const current = reports.find((r) => r.id === active);

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <SectionHeading
        eyebrow="ความปลอดภัย"
        title="จัดการรายงาน"
        description="รายงานที่ผู้ใช้ส่งถูกเก็บในเครื่องนี้ — หน้านี้คือพื้นผิวตรวจสอบจำลอง ไม่มีผู้ดูแลระบบจริงบนเครือข่าย"
      />

      <div className="flex flex-wrap items-center gap-2">
        <SegmentedControl
          ariaLabel="กรองรายงาน"
          size="sm"
          value={filter}
          onChange={setFilter}
          options={[
            { value: 'open', label: `รอตรวจ (${reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length})` },
            { value: 'resolved', label: 'ปิดแล้ว' },
            { value: 'all', label: `ทั้งหมด (${reports.length})` },
          ]}
        />
      </div>

      {shown.length === 0 ? (
        <EmptyState
          icon={<Shield className="h-5 w-5" />}
          title="ไม่มีรายงานในตัวกรองนี้"
          description="รายงานใหม่จะปรากฏเมื่อมีผู้ใช้กด “รายงาน” บนโปรไฟล์ โปรเจกต์ หรือข้อความ"
        />
      ) : (
        <div className="space-y-3">
          {shown.map((report) => {
            const targetLink =
              report.targetType === 'project'
                ? `/projects/${report.targetId}`
                : report.targetType === 'profile'
                  ? null
                  : null;
            return (
              <Card key={report.id} className="p-4">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] font-medium text-ink">
                      <ShieldAlert className="h-3.5 w-3.5 text-danger" />
                      {report.reason}
                      <Badge
                        tone={
                          report.status === 'open'
                            ? 'warn'
                            : report.status === 'reviewing'
                              ? 'brand'
                              : report.status === 'resolved'
                                ? 'ok'
                                : 'neutral'
                        }
                      >
                        {report.status === 'open'
                          ? 'รอตรวจสอบ'
                          : report.status === 'reviewing'
                            ? 'กำลังตรวจสอบ'
                            : report.status === 'resolved'
                              ? 'จัดการแล้ว'
                              : 'ปิดรายงาน'}
                      </Badge>
                    </p>
                    <p className="mt-0.5 text-[0.6875rem] text-ink-3">
                      {report.targetLabel} · โดย {report.reporter?.displayName} ·{' '}
                      {timeAgo(report.createdAt)}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    {targetLink ? (
                      <Link to={targetLink}>
                        <Button size="sm" variant="ghost">ดูเป้าหมาย</Button>
                      </Link>
                    ) : null}
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setActive(report.id);
                        setNote(report.resolutionNote);
                      }}
                    >
                      ตรวจสอบ
                    </Button>
                  </div>
                </div>
                {report.details ? (
                  <p className="mt-1.5 rounded-lg bg-surface-2 px-2.5 py-1.5 text-xs leading-5 text-ink-2">
                    {report.details}
                  </p>
                ) : null}
                {report.resolutionNote ? (
                  <p className="mt-1.5 text-[0.6875rem] text-ink-2">
                    <strong className="text-ink">บันทึกผล:</strong> {report.resolutionNote}
                  </p>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={!!current}
        onClose={() => setActive(null)}
        title="ตรวจสอบรายงาน"
        description={current?.targetLabel}
        footer={
          <>
            <Button variant="ghost" onClick={() => setActive(null)}>ปิด</Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (current) resolve(current.id, 'reviewing', note || 'กำลังตรวจสอบ');
                setActive(null);
              }}
            >
              กำลังตรวจสอบ
            </Button>
            <Button
              variant="secondary"
              onClick={() => {
                if (current) resolve(current.id, 'dismissed', note || 'ไม่พบการละเมิด');
                setActive(null);
              }}
            >
              ปิดรายงาน
            </Button>
            <Button
              variant="primary"
              onClick={() => {
                if (current) resolve(current.id, 'resolved', note || 'ดำเนินการแล้ว');
                setActive(null);
              }}
            >
              จัดการแล้ว
            </Button>
          </>
        }
      >
        <div className="space-y-3">
          <div className="rounded-lg bg-surface-2 p-2.5 text-xs leading-5 text-ink-2">
            <p><strong className="text-ink">เหตุผล:</strong> {current?.reason}</p>
            <p className="mt-1"><strong className="text-ink">รายละเอียด:</strong> {current?.details || '—'}</p>
            <p className="mt-1"><strong className="text-ink">ผู้รายงาน:</strong> {current?.reporter?.displayName} ({current?.reporter?.handle})</p>
          </div>
          <Field label="บันทึกผลการตรวจสอบ" hint="ข้อความนี้จะแสดงให้ผู้รายงานเห็นเป็นการแจ้งเตือน">
            <Textarea rows={3} value={note} onChange={(event) => setNote(event.target.value)} maxLength={300} />
          </Field>
          <p className="text-[0.625rem] leading-5 text-ink-3">
            การตัดสินทั้งหมดเป็นการจำลองในเครื่อง ไม่มีการแบนบัญชีจริงหรือส่งข้อมูลออกไปภายนอก
          </p>
        </div>
      </Modal>
    </div>
  );
}
