import type { AppSettings, Database, ISODate, ThemeMode, WorkspaceRole } from '@/domain/types';
import { CURRENT_SCHEMA_VERSION, emptyDatabase, normalizeDatabase, type NormalizeReport } from './normalize';

/**
 * localStorage gateway.
 *
 * This module is the *only* place that touches `localStorage`. Components and
 * the store go through it, which keeps the versioned namespace, error handling
 * and migrations in one testable spot.
 */

export const STORAGE_NAMESPACE = 'betaswap:v1';
export const KEYS = {
  db: `${STORAGE_NAMESPACE}:db`,
  settings: `${STORAGE_NAMESPACE}:settings`,
  corruptPrefix: `${STORAGE_NAMESPACE}:corrupt`,
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  activePersonaId: '',
  role: 'tester',
  reduceMotion: false,
  seededAt: null,
};

export type StorageErrorKind = 'quota' | 'unavailable' | 'corrupt' | 'unknown';

export interface StorageNotice {
  kind: StorageErrorKind;
  message: string;
  at: ISODate;
}

type Listener = (notice: StorageNotice) => void;
const listeners = new Set<Listener>();

export function onStorageNotice(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function emit(kind: StorageErrorKind, message: string): void {
  const notice: StorageNotice = { kind, message, at: new Date().toISOString() };
  listeners.forEach((fn) => fn(notice));
}

function safeStorage(): Storage | null {
  try {
    const probeKey = `${STORAGE_NAMESPACE}:probe`;
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return window.localStorage;
  } catch {
    return null;
  }
}

export interface LoadResult {
  db: Database | null;
  settings: AppSettings;
  recovered: boolean;
  report: NormalizeReport | null;
  problem: string | null;
}

function parseSettings(raw: string | null): { settings: AppSettings; problem: string | null } {
  if (!raw) return { settings: { ...DEFAULT_SETTINGS }, problem: null };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') {
      return { settings: { ...DEFAULT_SETTINGS }, problem: 'รูปแบบการตั้งค่าไม่ถูกต้อง' };
    }
    const r = parsed as Record<string, unknown>;
    const theme: ThemeMode =
      r.theme === 'dark' || r.theme === 'light' || r.theme === 'system'
        ? r.theme
        : DEFAULT_SETTINGS.theme;
    const role: WorkspaceRole = r.role === 'developer' ? 'developer' : 'tester';
    const settings: AppSettings = {
      theme,
      activePersonaId: typeof r.activePersonaId === 'string' ? r.activePersonaId : '',
      role,
      reduceMotion: r.reduceMotion === true,
      seededAt: typeof r.seededAt === 'string' ? r.seededAt : null,
    };
    return { settings, problem: null };
  } catch {
    return { settings: { ...DEFAULT_SETTINGS }, problem: 'อ่านการตั้งค่าไม่สำเร็จ' };
  }
}

function backupCorrupt(raw: string): void {
  try {
    const storage = safeStorage();
    if (!storage) return;
    storage.setItem(`${KEYS.corruptPrefix}:${Date.now()}`, raw.slice(0, 200_000));
  } catch {
    /* backup is best-effort only */
  }
}

/** Read the database. Returns `db: null` when the store is empty or unusable. */
export function loadDatabase(): LoadResult {
  const storage = safeStorage();
  const settingsRaw = storage?.getItem(KEYS.settings) ?? null;
  const { settings, problem: settingsProblem } = parseSettings(settingsRaw);

  if (!storage) {
    emit('unavailable', 'เบราว์เซอร์นี้บล็อก localStorage — ข้อมูลจะไม่ถูกบันทึก');
    return {
      db: null,
      settings,
      recovered: false,
      report: null,
      problem: 'ไม่สามารถเข้าถึง localStorage ได้',
    };
  }

  const raw = storage.getItem(KEYS.db);
  if (!raw) {
    return { db: null, settings, recovered: false, report: null, problem: settingsProblem };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    backupCorrupt(raw);
    emit('corrupt', 'ข้อมูลที่บันทึกไว้เสียหาย — ระบบสำรองไฟล์เดิมและเริ่มชุดข้อมูลใหม่');
    return {
      db: null,
      settings,
      recovered: false,
      report: null,
      problem: 'ข้อมูลที่บันทึกไว้เสียหาย (กู้คืนสำเนาไว้แล้ว)',
    };
  }

  const { db, report } = normalizeDatabase(parsed);
  const recovered = report.droppedRecords > 0 || report.missingCollections.length > 0;
  return {
    db,
    settings,
    recovered,
    report,
    problem: recovered
      ? `ซ่อมแซมข้อมูล ${report.droppedRecords} รายการที่อ้างอิงไม่ครบ`
      : settingsProblem,
  };
}

export type SaveOutcome =
  | { ok: true; bytes: number }
  | { ok: false; kind: StorageErrorKind; message: string };

export function saveDatabase(db: Database): SaveOutcome {
  const storage = safeStorage();
  if (!storage) {
    emit('unavailable', 'บันทึกข้อมูลไม่สำเร็จ: เบราว์เซอร์บล็อก localStorage');
    return { ok: false, kind: 'unavailable', message: 'เบราว์เซอร์บล็อก localStorage' };
  }
  const payload = JSON.stringify({ ...db, schemaVersion: CURRENT_SCHEMA_VERSION });
  try {
    storage.setItem(KEYS.db, payload);
    return { ok: true, bytes: payload.length * 2 };
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === 'QuotaExceededError' ||
        error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
        error.code === 22);
    const kind: StorageErrorKind = isQuota ? 'quota' : 'unknown';
    const message = isQuota
      ? 'พื้นที่จัดเก็บในเครื่องเต็ม — ลบรูปแนบหรือโปรเจกต์เก่าออกแล้วลองใหม่'
      : 'บันทึกข้อมูลไม่สำเร็จ กรุณาลองใหม่';
    emit(kind, message);
    return { ok: false, kind, message };
  }
}

export function saveSettings(settings: AppSettings): void {
  const storage = safeStorage();
  if (!storage) return;
  try {
    storage.setItem(KEYS.settings, JSON.stringify(settings));
  } catch {
    emit('quota', 'บันทึกการตั้งค่าไม่สำเร็จ');
  }
}

export function clearAll(): void {
  const storage = safeStorage();
  if (!storage) return;
  storage.removeItem(KEYS.db);
  storage.removeItem(KEYS.settings);
}

/** Approximate payload size of our namespace, in bytes of UTF-16 storage. */
export function storageUsage(): { bytes: number; human: string } {
  const storage = safeStorage();
  if (!storage) return { bytes: 0, human: 'ไม่พร้อมใช้งาน' };
  let bytes = 0;
  for (let i = 0; i < storage.length; i += 1) {
    const key = storage.key(i);
    if (!key || !key.startsWith(STORAGE_NAMESPACE)) continue;
    const value = storage.getItem(key) ?? '';
    bytes += (key.length + value.length) * 2;
  }
  const human =
    bytes < 1024
      ? `${bytes} B`
      : bytes < 1024 * 1024
        ? `${Math.round(bytes / 1024)} KB`
        : `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return { bytes, human };
}

export interface ExportBundle {
  app: 'betaswap';
  version: string;
  exportedAt: ISODate;
  database: Database;
  settings: AppSettings;
}

export function exportBundle(db: Database, settings: AppSettings): string {
  const bundle: ExportBundle = {
    app: 'betaswap',
    version: String(CURRENT_SCHEMA_VERSION),
    exportedAt: new Date().toISOString(),
    database: db,
    settings,
  };
  return JSON.stringify(bundle, null, 2);
}

export function importBundle(json: string): { db: Database; report: NormalizeReport } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    throw new Error('ไฟล์ JSON ไม่ถูกต้อง');
  }
  if (!parsed || typeof parsed !== 'object') throw new Error('ไฟล์สำรองไม่มีข้อมูล');
  const bundle = parsed as Record<string, unknown>;
  const candidate = 'database' in bundle ? bundle.database : parsed;
  const { db, report } = normalizeDatabase(candidate);
  if (db.users.length === 0 && db.projects.length === 0) {
    throw new Error('ไฟล์สำรองไม่มีข้อมูลผู้ใช้หรือโปรเจกต์');
  }
  return { db, report };
}

export function emptyDb(): Database {
  return emptyDatabase();
}
