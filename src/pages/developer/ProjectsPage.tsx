import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Archive, Eye, FolderKanban, Pause, Play, Plus, Settings2, Trash2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { formatDate } from '@/lib/date';
import { formatRating } from '@/lib/format';
import { projectRoundStats } from '@/store/selectors';
import { useAppStore } from '@/store/useAppStore';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  SectionHeading,
} from '@/components/ui/primitives';
import { ConfirmDialog, Menu, MenuItem } from '@/components/ui/overlay';
import { ProjectCover } from '@/components/brand';

export function DeveloperProjectsPage() {
  const db = useAppStore((state) => state.db);
  const userId = useAppStore((state) => state.settings.activePersonaId);
  const changeStatus = useAppStore((state) => state.changeProjectStatus);
  const removeProject = useAppStore((state) => state.removeProject);
  const navigate = useNavigate();

  const [deleteTarget, setDeleteTarget] = useState<string | null>(null);
  const [archiveTarget, setArchiveTarget] = useState<string | null>(null);

  const projects = db.projects
    .filter((p) => p.ownerId === userId)
    .sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));

  return (
    <div className="space-y-4">
      <SectionHeading
        eyebrow="Developer workspace"
        title="โปรเจกต์ของฉัน"
        description="สร้าง แก้ไข เผยแพร่ หรือเก็บถาวร — สถานะที่ปิด/เก็บถาวรจะไม่รับใบสมัครใหม่"
        action={
          <Link to="/developer/projects/new">
            <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
              สร้างโปรเจกต์ใหม่
            </Button>
          </Link>
        }
      />

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban className="h-5 w-5" />}
          title="ยังไม่มีโปรเจกต์"
          description="สร้างโปรเจกต์แรกแล้วเพิ่มรอบทดสอบเพื่อเปิดรับผู้ทดสอบ — ฟรี ไม่ต้องใช้ credits"
          action={
            <Link to="/developer/projects/new">
              <Button variant="primary">เริ่มสร้างโปรเจกต์</Button>
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          {projects.map((project) => {
            const stats = projectRoundStats(db, project.id);
            const rounds = stats.rounds;
            return (
              <Card key={project.id} className="p-4">
                <div className="flex flex-col gap-3 sm:flex-row">
                  <ProjectCover
                    project={project}
                    showTitle={false}
                    className="h-24 w-full shrink-0 sm:h-20 sm:w-32"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Link
                        to={`/projects/${project.id}`}
                        className="text-sm font-semibold text-ink hover:text-brand"
                      >
                        {project.title}
                      </Link>
                      <Badge
                        tone={
                          project.status === 'published'
                            ? 'ok'
                            : project.status === 'paused'
                              ? 'warn'
                              : project.status === 'archived'
                                ? 'danger'
                                : 'neutral'
                        }
                      >
                        {project.status === 'published'
                          ? 'เผยแพร่'
                          : project.status === 'draft'
                            ? 'ฉบับร่าง'
                            : project.status === 'paused'
                              ? 'พักรับ'
                              : project.status === 'closed'
                                ? 'ปิดรับ'
                                : 'เก็บถาวร'}
                      </Badge>
                      <Badge tone="neutral">{project.access === 'open' ? 'Open Beta' : 'Closed Beta'}</Badge>
                      {project.ndaRequired ? <Badge tone="brand">NDA</Badge> : null}
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-xs text-ink-3">{project.tagline}</p>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 text-[0.6875rem] text-ink-3">
                      <span>{rounds.length} รอบ</span>
                      <span>ผู้ทดสอบ {stats.activeMembers}</span>
                      <span>ใบสมัครรอ {stats.pendingApplications}</span>
                      <span>Bug {stats.bugs}</span>
                      <span>รีวิว {stats.reviews}</span>
                      {stats.rating.count > 0 ? (
                        <span>
                          {formatRating(stats.rating.average)}★ ({stats.rating.count})
                        </span>
                      ) : null}
                      <span>อัปเดต {formatDate(project.updatedAt)}</span>
                    </div>
                  </div>

                  <div className="flex shrink-0 flex-wrap items-start gap-1.5">
                    <Link to={`/developer/projects/${project.id}`}>
                      <Button size="sm" variant="secondary" leftIcon={<Settings2 className="h-3.5 w-3.5" />}>
                        จัดการ
                      </Button>
                    </Link>
                    <Link to={`/projects/${project.id}`}>
                      <Button size="sm" variant="ghost" leftIcon={<Eye className="h-3.5 w-3.5" />}>
                        ดู
                      </Button>
                    </Link>
                    <Menu
                      trigger={({ toggle }) => (
                        <Button size="sm" variant="ghost" onClick={toggle}>
                          เพิ่มเติม
                        </Button>
                      )}
                    >
                      {({ close }) => (
                        <>
                          {project.status === 'draft' || project.status === 'closed' ? (
                            <MenuItem
                              icon={<Play className="h-3.5 w-3.5" />}
                              onClick={() => {
                                changeStatus(
                                  project.id,
                                  project.status === 'draft' ? 'publish' : 'reopen',
                                );
                                close();
                              }}
                            >
                              {project.status === 'draft' ? 'เผยแพร่โปรเจกต์' : 'เปิดรับอีกครั้ง'}
                            </MenuItem>
                          ) : null}
                          {project.status === 'published' ? (
                            <MenuItem
                              icon={<Pause className="h-3.5 w-3.5" />}
                              onClick={() => {
                                changeStatus(project.id, 'pause');
                                close();
                              }}
                            >
                              พักรับผู้ทดสอบ
                            </MenuItem>
                          ) : null}
                          {project.status === 'published' || project.status === 'paused' ? (
                            <MenuItem
                              onClick={() => {
                                changeStatus(project.id, 'close');
                                close();
                              }}
                            >
                              ปิดรับถาวร
                            </MenuItem>
                          ) : null}
                          {project.status !== 'archived' ? (
                            <MenuItem
                              icon={<Archive className="h-3.5 w-3.5" />}
                              onClick={() => {
                                setArchiveTarget(project.id);
                                close();
                              }}
                            >
                              เก็บถาวร
                            </MenuItem>
                          ) : (
                            <MenuItem
                              onClick={() => {
                                changeStatus(project.id, 'unarchive');
                                close();
                              }}
                            >
                              นำกลับมาเผยแพร่
                            </MenuItem>
                          )}
                          <MenuItem
                            tone="danger"
                            icon={<Trash2 className="h-3.5 w-3.5" />}
                            onClick={() => {
                              setDeleteTarget(project.id);
                              close();
                            }}
                          >
                            ลบโปรเจกต์
                          </MenuItem>
                        </>
                      )}
                    </Menu>
                  </div>
                </div>

                {rounds.length > 0 ? (
                  <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line pt-2.5">
                    {rounds.map((round) => (
                      <span
                        key={round.id}
                        className={cn(
                          'rounded-md border px-2 py-0.5 text-[0.625rem]',
                          round.status === 'open'
                            ? 'border-ok/30 bg-ok/5 text-ok'
                            : 'border-line bg-surface-2 text-ink-3',
                        )}
                      >
                        ร{round.number} · {round.name} · {round.status === 'open' ? 'เปิดรับ' : round.status}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="mt-3 border-t border-line pt-2.5 text-[0.625rem] text-warn">
                    ยังไม่มีรอบทดสอบ — ต้องมีอย่างน้อย 1 รอบก่อนเผยแพร่
                  </p>
                )}
              </Card>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) {
            removeProject(deleteTarget);
            navigate('/developer/projects');
          }
        }}
        title="ลบโปรเจกต์นี้ถาวร?"
        description="ข้อมูลรอบทดสอบ ใบสมัคร ฟีดแบ็ก และแชทที่เกี่ยวข้องจะถูกลบออกจากเครื่องนี้ทันที"
        confirmLabel="ลบทั้งหมด"
      />
      <ConfirmDialog
        open={!!archiveTarget}
        onClose={() => setArchiveTarget(null)}
        onConfirm={() => {
          if (archiveTarget) changeStatus(archiveTarget, 'archive');
        }}
        title="เก็บโปรเจกต์ถาวร?"
        description="ผู้ทดสอบจะไม่เห็นโปรเจกต์ในแคตตาล็อก และรอบทดสอบจะถูกปิด"
        confirmLabel="เก็บถาวร"
        tone="primary"
      >
        <p className="text-sm leading-6 text-ink-2">
          ข้อมูลเดิมยังอยู่ในเครื่องและสามารถนำกลับมาเผยแพร่ได้ภายหลัง
        </p>
      </ConfirmDialog>
    </div>
  );
}
