/**
 * Cuentas locales: perfiles guardados solo en este dispositivo (localStorage).
 * Cada perfil tiene su propio progreso y su racha. Sin servidor y sin contraseñas.
 */
export interface Profile {
  id: string;
  name: string;
  createdAt: string;
}

const PROFILES_KEY = 'guitalab.profiles.v1';
const ACTIVE_KEY = 'guitalab.activeProfile.v1';
/** Progreso de quien aún no creó un perfil. */
export const GUEST_ID = 'invitado';

type DataKind = 'progress' | 'days';

export function dataKey(kind: DataKind, profileId = getActiveProfileId()): string {
  return `guitalab.${kind}.v1.${profileId}`;
}

function safeGet(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function safeSet(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* sin espacio o bloqueado */
  }
}

function safeRemove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* ignorar */
  }
}

export function listProfiles(): Profile[] {
  try {
    const parsed = JSON.parse(safeGet(PROFILES_KEY) ?? '[]');
    return Array.isArray(parsed) ? (parsed as Profile[]) : [];
  } catch {
    return [];
  }
}

function saveProfiles(list: Profile[]): void {
  safeSet(PROFILES_KEY, JSON.stringify(list));
}

export function getActiveProfileId(): string {
  const id = safeGet(ACTIVE_KEY);
  if (id && listProfiles().some((p) => p.id === id)) return id;
  return GUEST_ID;
}

export function getActiveProfile(): Profile | null {
  const id = getActiveProfileId();
  return listProfiles().find((p) => p.id === id) ?? null;
}

/** Limpia el nombre: sin espacios de más, 1 a 24 caracteres. */
export function cleanName(name: string): string {
  return name.replace(/\s+/g, ' ').trim().slice(0, 24);
}

/**
 * Crea un perfil y lo deja activo. Si hasta ahora se practicaba como invitado,
 * ese progreso pasa al perfil nuevo para no perderlo.
 */
export function createProfile(name: string): Profile {
  const clean = cleanName(name);
  if (!clean) throw new Error('Escribe un nombre');
  const profile: Profile = {
    id: `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
    name: clean,
    createdAt: new Date().toISOString(),
  };
  const wasGuest = getActiveProfileId() === GUEST_ID;
  saveProfiles([...listProfiles(), profile]);
  if (wasGuest) {
    for (const kind of ['progress', 'days'] as DataKind[]) {
      const guestData = safeGet(dataKey(kind, GUEST_ID));
      if (guestData) {
        safeSet(dataKey(kind, profile.id), guestData);
        safeRemove(dataKey(kind, GUEST_ID));
      }
    }
  }
  safeSet(ACTIVE_KEY, profile.id);
  return profile;
}

export function switchProfile(id: string): void {
  if (listProfiles().some((p) => p.id === id)) safeSet(ACTIVE_KEY, id);
}

export function renameProfile(id: string, name: string): void {
  const clean = cleanName(name);
  if (!clean) return;
  saveProfiles(listProfiles().map((p) => (p.id === id ? { ...p, name: clean } : p)));
}

/** Borra el perfil y todo su progreso. */
export function deleteProfile(id: string): void {
  saveProfiles(listProfiles().filter((p) => p.id !== id));
  safeRemove(dataKey('progress', id));
  safeRemove(dataKey('days', id));
  if (safeGet(ACTIVE_KEY) === id) {
    const next = listProfiles()[0];
    if (next) safeSet(ACTIVE_KEY, next.id);
    else safeRemove(ACTIVE_KEY);
  }
}

/**
 * La app se llamaba «Traste»: copia los datos guardados con el prefijo antiguo
 * (traste.*) al nuevo (guitalab.*) para no perder perfiles ni progreso.
 * No sobrescribe datos nuevos que ya existan.
 */
export function migrateOldPrefix(): void {
  try {
    const oldKeys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith('traste.')) oldKeys.push(key);
    }
    for (const oldKey of oldKeys) {
      const newKey = `guitalab.${oldKey.slice('traste.'.length)}`;
      const value = safeGet(oldKey);
      if (value !== null && safeGet(newKey) === null) safeSet(newKey, value);
      safeRemove(oldKey);
    }
  } catch {
    /* almacenamiento bloqueado: no hay nada que migrar */
  }
}

/** Mueve el progreso guardado por la versión anterior (sin perfiles) al invitado. */
export function migrateLegacyProgress(): void {
  migrateOldPrefix();
  const legacy = safeGet('guitalab.progress.v1');
  if (legacy && !safeGet(dataKey('progress', GUEST_ID))) safeSet(dataKey('progress', GUEST_ID), legacy);
  if (legacy) safeRemove('guitalab.progress.v1');
}
