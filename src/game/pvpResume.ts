const PVP_RESUME_STORAGE_KEY = 'picto_duel_pvp_resume_v1';

export interface PvpResumeRecord {
  roomCode: string;
  resumeToken: string;
  savedAt: number;
}

const MAX_RESUME_AGE_MS = 2 * 60 * 1000;

export function savePvpResume(roomCode: string, resumeToken: string): void {
  if (!roomCode || !resumeToken) return;
  try {
    const record: PvpResumeRecord = {
      roomCode: roomCode.trim().toUpperCase(),
      resumeToken,
      savedAt: Date.now(),
    };
    window.sessionStorage.setItem(PVP_RESUME_STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

export function loadPvpResume(): PvpResumeRecord | null {
  try {
    const raw = window.sessionStorage.getItem(PVP_RESUME_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<PvpResumeRecord>;
    if (
      typeof parsed.roomCode !== 'string' ||
      typeof parsed.resumeToken !== 'string' ||
      !parsed.roomCode ||
      !parsed.resumeToken
    ) {
      return null;
    }
    if (typeof parsed.savedAt === 'number' && Date.now() - parsed.savedAt > MAX_RESUME_AGE_MS) {
      clearPvpResume();
      return null;
    }
    return {
      roomCode: parsed.roomCode,
      resumeToken: parsed.resumeToken,
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

export function clearPvpResume(): void {
  try {
    window.sessionStorage.removeItem(PVP_RESUME_STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}
