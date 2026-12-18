import { Link } from 'react-router-dom';
import { Compass, Home } from 'lucide-react';
import { Button, EmptyState } from '@/components/ui/primitives';

export function NotFoundPage() {
  return (
    <div className="mx-auto max-w-lg py-16">
      <EmptyState
        icon={<Compass className="h-5 w-5" />}
        title="ไม่พบหน้านี้"
        description="ลิงก์อาจไม่ถูกต้อง หรือข้อมูลที่อ้างถึงถูกลบออกจากเครื่องนี้แล้ว"
        action={
          <div className="flex gap-2">
            <Link to="/feed">
              <Button variant="primary" leftIcon={<Home className="h-4 w-4" />}>
                กลับไปฟีด
              </Button>
            </Link>
            <Link to="/explore">
              <Button variant="secondary">ค้นหาโปรเจกต์</Button>
            </Link>
          </div>
        }
      />
    </div>
  );
}
