import { describe, expect, it, vi } from 'vitest';
import {
  KEYS,
  exportBundle,
  importBundle,
  loadDatabase,
  saveDatabase,
  storageUsage,
} from '@/data/storage';
import { normalizeDatabase } from '@/data/normalize';
import { createSeedDatabase } from '@/data/seed';
import type { Database } from '@/domain/types';

describe('persistence', () => {
  it('saves and reloads the whole database without loss', () => {
    const db = createSeedDatabase();
    const outcome = saveDatabase(db);
    expect(outcome.ok).toBe(true);

    const loaded = loadDatabase();
    expect(loaded.db).not.toBeNull();
    expect(loaded.db!.projects).toHaveLength(db.projects.length);
    expect(loaded.db!.users).toHaveLength(db.users.length);
    expect(loaded.db!.bugReports).toHaveLength(db.bugReports.length);
    expect(loaded.problem).toBeNull();
  });

  it('reports usage from the versioned namespace', () => {
    saveDatabase(createSeedDatabase());
    const usage = storageUsage();
    expect(usage.bytes).toBeGreaterThan(0);
    expect(usage.human).toMatch(/KB|MB|B/);
  });

  it('falls back to a corrupt backup instead of crashing on invalid JSON', () => {
    window.localStorage.setItem(KEYS.db, '{ this is not json');
    const loaded = loadDatabase();
    expect(loaded.db).toBeNull();
    expect(loaded.problem).toContain('เสียหาย');

    const backupKeys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith(KEYS.corruptPrefix)) backupKeys.push(key);
    }
    expect(backupKeys.length).toBeGreaterThan(0);
  });

  it('surfaces quota errors honestly instead of pretending to save', () => {
    const original = Storage.prototype.setItem;
    const spy = vi
      .spyOn(Storage.prototype, 'setItem')
      .mockImplementation(function (this: Storage, key: string, value: string) {
        if (key === KEYS.db) {
          throw new DOMException('quota exceeded', 'QuotaExceededError');
        }
        return original.call(this, key, value);
      });

    const outcome = saveDatabase(createSeedDatabase());
    expect(outcome.ok).toBe(false);
    if (!outcome.ok) {
      expect(outcome.kind).toBe('quota');
      expect(outcome.message).toContain('เต็ม');
    }
    spy.mockRestore();
  });
});

describe('normalisation and repair', () => {
  it('drops orphaned records and fills missing collections', () => {
    const db = createSeedDatabase();
    const raw = JSON.parse(JSON.stringify(db)) as Record<string, unknown>;
    delete raw.ndaAcceptances;
    const projects = raw.projects as Record<string, unknown>[];
    projects.push({
      id: 'p_orphan',
      ownerId: 'missing_user',
      title: 'Orphan',
      status: 'published',
    });
    const users = raw.users as Record<string, unknown>[];
    delete users[0].bio;

    const { db: repaired, report } = normalizeDatabase(raw);
    expect(report.missingCollections).toContain('ndaAcceptances');
    expect(repaired.projects.some((p) => p.id === 'p_orphan')).toBe(false);
    expect(repaired.ndaAcceptances).toHaveLength(0);
    expect(repaired.users[0].bio).toBe('');
  });

  it('drops children whose parent project no longer exists', () => {
    const db = createSeedDatabase();
    db.projects = db.projects.filter((p) => p.id !== 'p_orbitdash');
    const { db: repaired } = normalizeDatabase(JSON.parse(JSON.stringify(db)));
    expect(repaired.rounds.some((r) => r.projectId === 'p_orbitdash')).toBe(false);
    expect(repaired.bugReports.some((b) => b.projectId === 'p_orbitdash')).toBe(false);
    expect(repaired.posts.some((p) => p.projectId === 'p_orbitdash')).toBe(false);
  });

  it('resets an unknown older schema version to the current shape', () => {
    const db = createSeedDatabase();
    const raw = { ...JSON.parse(JSON.stringify(db)), schemaVersion: 0 } as Database;
    const { db: repaired, report } = normalizeDatabase(raw);
    expect(repaired.schemaVersion).toBe(1);
    expect(report.fixedRecords).toBeGreaterThan(0);
  });
});

describe('export / import', () => {
  it('round-trips through a JSON backup bundle', () => {
    const db = createSeedDatabase();
    const json = exportBundle(db, {
      theme: 'dark',
      activePersonaId: 'u_mint',
      role: 'developer',
      reduceMotion: true,
      seededAt: new Date().toISOString(),
    });
    const { db: imported } = importBundle(json);
    expect(imported.projects).toHaveLength(db.projects.length);
    expect(imported.messages).toHaveLength(db.messages.length);
  });

  it('rejects junk input with a clear error', () => {
    expect(() => importBundle('not json')).toThrow('JSON');
    expect(() => importBundle(JSON.stringify({ database: { users: [], projects: [] } }))).toThrow();
  });
});
