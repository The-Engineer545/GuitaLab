import { beforeEach, describe, expect, it } from 'vitest';

// localStorage de mentira para las pruebas (en el navegador es el real).
class MemoryStorage {
  private data = new Map<string, string>();
  getItem(k: string) {
    return this.data.has(k) ? this.data.get(k)! : null;
  }
  setItem(k: string, v: string) {
    this.data.set(k, String(v));
  }
  removeItem(k: string) {
    this.data.delete(k);
  }
  get length() {
    return this.data.size;
  }
  key(i: number) {
    return [...this.data.keys()][i] ?? null;
  }
  clear() {
    this.data.clear();
  }
}
const memory = new MemoryStorage();
(globalThis as unknown as { localStorage: MemoryStorage }).localStorage = memory;

const { computeStreak, shiftDay, recordPracticeDay, getStreak, localDateKey } = await import('./streak');
const profiles = await import('./profiles');
const { saveResult, getBest } = await import('./progress');

describe('racha diaria', () => {
  it('cuenta días seguidos hasta hoy', () => {
    const s = computeStreak(['2026-11-20', '2026-11-21', '2026-11-22'], '2026-11-22');
    expect(s).toEqual({ current: 3, best: 3, practicedToday: true });
  });
  it('si hoy aún no practicas, la racha de ayer sigue viva', () => {
    const s = computeStreak(['2026-11-20', '2026-11-21'], '2026-11-22');
    expect(s.current).toBe(2);
    expect(s.practicedToday).toBe(false);
  });
  it('un día sin practicar corta la racha, pero se recuerda la mejor', () => {
    const s = computeStreak(['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-20'], '2026-11-22');
    expect(s.current).toBe(0);
    expect(s.best).toBe(4);
  });
  it('cruza meses y años sin errores', () => {
    expect(shiftDay('2026-03-01', -1)).toBe('2026-02-28');
    expect(shiftDay('2026-12-31', 1)).toBe('2027-01-01');
    expect(computeStreak(['2026-12-31', '2027-01-01'], '2027-01-01').current).toBe(2);
  });
});

describe('perfiles locales', () => {
  beforeEach(() => memory.clear());

  it('el progreso de invitado pasa al primer perfil creado', () => {
    saveResult('mi-y-la', 2, 75);
    expect(profiles.getActiveProfileId()).toBe(profiles.GUEST_ID);
    const p = profiles.createProfile('  Ana   María ');
    expect(p.name).toBe('Ana María');
    expect(profiles.getActiveProfileId()).toBe(p.id);
    expect(getBest('mi-y-la')?.stars).toBe(2);
    expect(getStreak().practicedToday).toBe(true);
  });

  it('cada perfil tiene su propio progreso', () => {
    const a = profiles.createProfile('Ana');
    saveResult('mi-y-la', 3, 95);
    const b = profiles.createProfile('Luis');
    expect(profiles.getActiveProfileId()).toBe(b.id);
    expect(getBest('mi-y-la')).toBeNull();
    profiles.switchProfile(a.id);
    expect(getBest('mi-y-la')?.percent).toBe(95);
  });

  it('solo guarda el mejor resultado', () => {
    profiles.createProfile('Ana');
    saveResult('mi-y-la', 2, 80);
    saveResult('mi-y-la', 1, 50);
    expect(getBest('mi-y-la')?.percent).toBe(80);
  });

  it('borrar un perfil borra su progreso y activa otro', () => {
    const a = profiles.createProfile('Ana');
    saveResult('mi-y-la', 3, 95);
    const b = profiles.createProfile('Luis');
    profiles.switchProfile(a.id);
    profiles.deleteProfile(a.id);
    expect(profiles.listProfiles().map((p) => p.id)).toEqual([b.id]);
    expect(profiles.getActiveProfileId()).toBe(b.id);
    expect(memory.getItem(profiles.dataKey('progress', a.id))).toBeNull();
  });

  it('no acepta nombres vacíos', () => {
    expect(() => profiles.createProfile('   ')).toThrow();
  });

  it('practicar dos veces el mismo día cuenta una sola vez', () => {
    profiles.createProfile('Ana');
    recordPracticeDay();
    recordPracticeDay();
    expect(getStreak().current).toBe(1);
    expect(localDateKey()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe('cambio de nombre Traste → GuitaLab', () => {
  beforeEach(() => memory.clear());

  it('copia los datos con prefijo antiguo al nuevo sin pisar los nuevos', () => {
    memory.setItem('traste.profiles.v1', '[{"id":"p1","name":"Ana","createdAt":"x"}]');
    memory.setItem('traste.settings.v1', '{"latencyMs":10}');
    memory.setItem('guitalab.settings.v1', '{"latencyMs":99}');
    profiles.migrateOldPrefix();
    expect(memory.getItem('guitalab.profiles.v1')).toContain('Ana');
    expect(memory.getItem('guitalab.settings.v1')).toBe('{"latencyMs":99}');
    expect(memory.getItem('traste.profiles.v1')).toBeNull();
  });
});
