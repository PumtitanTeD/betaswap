import { useEffect, useState } from 'react';
import type { ReportTargetType } from '@/domain/types';
import { useAppStore } from '@/store/useAppStore';
import { Field, FormAlert, Select, Textarea } from '@/components/ui/forms';
import { Button } from '@/components/ui/primitives';
import { Modal } from '@/components/ui/overlay';

const REASONS = [
  'เนื้อหาหมิ่นผู้อื่น',
  'สแปมหรือโฆษณา',
  'ข้อมูลไม่ตรงความเป็นจริง',
  'ละเมิดความเป็นส่วนตัว',
  'เนื้อหาไม่เหมาะสม',
  'อื่น ๆ',
];

export function ReportDialog({
  open,
  onClose,
  targetType,
  targetId,
  targetLabel,
}: {
  open: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel: string;
}) {
  const report = useAppStore((state) => state.report);
  const [reason, setReason] = useState(REASONS[0]);
  const [details, setDetails] = useState('');

  useEffect(() => {
    if (open) {
      setReason(REASONS[0]);
      setDetails('');
    }
  }, [open]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="รายงานเนื้อหานี้"
      description={`เป้าหมาย: ${targetLabel}`}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            ยกเลิก
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              const result = report({ targetType, targetId, reason, details });
              if (result.ok) onClose();
            }}
          >
            ส่งรายงาน
          </Button>
        </>
      }
    >
      <div className="space-y-3">
        <Field label="เหตุผล" required>
          <Select value={reason} onChange={(event) => setReason(event.target.value)}>
            {REASONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </Select>
        </Field>
        <Field label="รายละเอียดเพิ่มเติม" hint="อธิบายสั้น ๆ ว่าพบอะไร (ไม่บังคับ)">
          <Textarea
            rows={3}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            maxLength={500}
            placeholder="ระบุบริบทเพิ่มเติมเพื่อให้ตรวจสอบได้ง่ายขึ้น"
          />
        </Field>
        <FormAlert tone="info">
          รายงานนี้ถูกเก็บไว้ในเครื่องของคุณและตรวจได้ที่หน้า “จัดการรายงาน” — ไม่มีผู้ดูแลระบบจริงบนเครือข่าย
        </FormAlert>
      </div>
    </Modal>
  );
}
