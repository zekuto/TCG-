import type { CustomDeckPreset } from './cards';
import type { CharacterConfig, FormationPreset } from './characters';
import type { MatchStats } from './types';

export const ACCOUNTS_STORAGE_KEY = 'picto_duel_accounts_v1';
export const ACTIVE_ACCOUNT_KEY = 'picto_duel_active_account_v1';

export interface AccountCurrency {
  lunacy: number;
  tickets: number;
}

export interface AccountShards {
  monster: number;
  magic: number;
  mana: number;
}

export interface AccountSaveData {
  stats: MatchStats;
  currency: AccountCurrency;
  shards: AccountShards;
  characters: CharacterConfig[];
  formations: FormationPreset[];
  activeFormationId: string;
  ownedCards: Record<string, number>;
  deckPresets: CustomDeckPreset[];
}

interface StoredAccountRecord {
  id: string; // normalized lowercase key
  displayId: string;
  saltHex: string;
  passwordHashHex: string;
  createdAt: number;
  lastLoginAt: number;
  save: AccountSaveData;
}

export interface AccountSummary {
  id: string;
  displayId: string;
  createdAt: number;
  lastLoginAt: number;
  wins: number;
  losses: number;
}

const PBKDF2_ITERATIONS = 100000;
const ID_PATTERN = /^[a-zA-Z0-9_-]{3,20}$/;

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.length % 2 === 0 ? hex : `0${hex}`;
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i += 1) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeEqualHex(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function derivePasswordHash(password: string, saltHex: string): Promise<string> {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error('お使いのブラウザ環境ではパスワードの暗号化機能が利用できません。');
  }
  const enc = new TextEncoder();
  const baseKey = await subtle.importKey(
    'raw',
    enc.encode(password),
    { name: 'PBKDF2' },
    false,
    ['deriveBits'],
  );
  const saltBytes = hexToBytes(saltHex);
  const derived = await subtle.deriveBits(
    {
      name: 'PBKDF2',
      salt: saltBytes.buffer as ArrayBuffer,
      iterations: PBKDF2_ITERATIONS,
      hash: 'SHA-256',
    },
    baseKey,
    256,
  );
  return bytesToHex(new Uint8Array(derived));
}

function generateSaltHex(): string {
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  return bytesToHex(salt);
}

function readRegistry(): Record<string, StoredAccountRecord> {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return parsed as Record<string, StoredAccountRecord>;
  } catch {
    return {};
  }
}

function writeRegistry(reg: Record<string, StoredAccountRecord>): boolean {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(reg));
    return true;
  } catch {
    return false;
  }
}

function toSummary(rec: StoredAccountRecord): AccountSummary {
  return {
    id: rec.id,
    displayId: rec.displayId,
    createdAt: rec.createdAt,
    lastLoginAt: rec.lastLoginAt,
    wins: rec.save?.stats?.wins ?? 0,
    losses: rec.save?.stats?.losses ?? 0,
  };
}

export function validateAccountId(raw: string): {
  ok: boolean;
  normalized: string;
  display: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { ok: false, normalized: '', display: '', error: 'IDを入力してください。' };
  }
  if (!ID_PATTERN.test(trimmed)) {
    return {
      ok: false,
      normalized: '',
      display: '',
      error: 'IDは3〜20文字の半角英数字・ハイフン・アンダースコアで入力してください。',
    };
  }
  return { ok: true, normalized: trimmed.toLowerCase(), display: trimmed };
}

export function validatePassword(raw: string): { ok: boolean; error?: string } {
  if (!raw) {
    return { ok: false, error: 'パスワードを入力してください。' };
  }
  if (raw.length < 4) {
    return { ok: false, error: 'パスワードは4文字以上で入力してください。' };
  }
  if (raw.length > 64) {
    return { ok: false, error: 'パスワードは64文字以内で入力してください。' };
  }
  return { ok: true };
}

export function listAccountSummaries(): AccountSummary[] {
  const reg = readRegistry();
  return Object.values(reg)
    .filter((rec) => rec && typeof rec.id === 'string' && typeof rec.displayId === 'string')
    .sort((a, b) => (b.lastLoginAt || 0) - (a.lastLoginAt || 0))
    .map(toSummary);
}

export function getActiveAccountId(): string | null {
  try {
    const id = localStorage.getItem(ACTIVE_ACCOUNT_KEY);
    if (!id) return null;
    const reg = readRegistry();
    return reg[id] ? id : null;
  } catch {
    return null;
  }
}

export function getActiveAccountSummary(): AccountSummary | null {
  const id = getActiveAccountId();
  if (!id) return null;
  const reg = readRegistry();
  const rec = reg[id];
  return rec ? toSummary(rec) : null;
}

export function getAccountSave(accountId: string): AccountSaveData | null {
  const reg = readRegistry();
  const rec = reg[accountId];
  return rec ? rec.save : null;
}

export function saveAccountData(accountId: string, patch: Partial<AccountSaveData>): void {
  const reg = readRegistry();
  const rec = reg[accountId];
  if (!rec) return;
  rec.save = {
    ...rec.save,
    ...patch,
  };
  writeRegistry(reg);
}

export function logoutToGuest(): void {
  try {
    localStorage.removeItem(ACTIVE_ACCOUNT_KEY);
  } catch {
    // ignore storage errors
  }
}

function cloneSave(save: AccountSaveData): AccountSaveData {
  return JSON.parse(JSON.stringify(save)) as AccountSaveData;
}

export async function registerAccount(
  rawId: string,
  password: string,
  initialSave: AccountSaveData,
): Promise<{ ok: true; summary: AccountSummary; save: AccountSaveData } | { ok: false; error: string }> {
  const idCheck = validateAccountId(rawId);
  if (!idCheck.ok) return { ok: false, error: idCheck.error ?? 'IDが不正です。' };

  const pwCheck = validatePassword(password);
  if (!pwCheck.ok) return { ok: false, error: pwCheck.error ?? 'パスワードが不正です。' };

  const reg = readRegistry();
  if (reg[idCheck.normalized]) {
    return { ok: false, error: 'このIDはすでに登録されています。' };
  }

  try {
    const saltHex = generateSaltHex();
    const passwordHashHex = await derivePasswordHash(password, saltHex);
    const now = Date.now();
    const saveCopy = cloneSave(initialSave);
    const rec: StoredAccountRecord = {
      id: idCheck.normalized,
      displayId: idCheck.display,
      saltHex,
      passwordHashHex,
      createdAt: now,
      lastLoginAt: now,
      save: saveCopy,
    };
    reg[rec.id] = rec;
    if (!writeRegistry(reg)) {
      return { ok: false, error: '保存領域が不足しているため登録できませんでした。' };
    }
    try {
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, rec.id);
    } catch {
      // ignore storage errors
    }
    return { ok: true, summary: toSummary(rec), save: saveCopy };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'アカウント作成に失敗しました。',
    };
  }
}

export async function loginAccount(
  rawId: string,
  password: string,
): Promise<{ ok: true; summary: AccountSummary; save: AccountSaveData } | { ok: false; error: string }> {
  const idCheck = validateAccountId(rawId);
  if (!idCheck.ok) return { ok: false, error: 'IDまたはパスワードが正しくありません。' };
  if (!password) return { ok: false, error: 'パスワードを入力してください。' };

  const reg = readRegistry();
  const rec = reg[idCheck.normalized];
  if (!rec) {
    return { ok: false, error: 'IDまたはパスワードが正しくありません。' };
  }

  try {
    const derived = await derivePasswordHash(password, rec.saltHex);
    if (!timingSafeEqualHex(derived, rec.passwordHashHex)) {
      return { ok: false, error: 'IDまたはパスワードが正しくありません。' };
    }
    rec.lastLoginAt = Date.now();
    writeRegistry(reg);
    try {
      localStorage.setItem(ACTIVE_ACCOUNT_KEY, rec.id);
    } catch {
      // ignore storage errors
    }
    return { ok: true, summary: toSummary(rec), save: cloneSave(rec.save) };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'ログインに失敗しました。',
    };
  }
}

export async function changeAccountPassword(
  accountId: string,
  currentPassword: string,
  newPassword: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const pwCheck = validatePassword(newPassword);
  if (!pwCheck.ok) return { ok: false, error: pwCheck.error ?? '新しいパスワードが不正です。' };

  const reg = readRegistry();
  const rec = reg[accountId];
  if (!rec) return { ok: false, error: '対象のアカウントが見つかりません。' };

  try {
    const derived = await derivePasswordHash(currentPassword, rec.saltHex);
    if (!timingSafeEqualHex(derived, rec.passwordHashHex)) {
      return { ok: false, error: '現在のパスワードが正しくありません。' };
    }
    const newSalt = generateSaltHex();
    const newHash = await derivePasswordHash(newPassword, newSalt);
    rec.saltHex = newSalt;
    rec.passwordHashHex = newHash;
    writeRegistry(reg);
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'パスワード変更に失敗しました。',
    };
  }
}

export async function deleteAccount(
  accountId: string,
  password: string,
): Promise<{ ok: true } | { ok: false; error: string }> {
  const reg = readRegistry();
  const rec = reg[accountId];
  if (!rec) return { ok: false, error: '対象のアカウントが見つかりません。' };

  try {
    const derived = await derivePasswordHash(password, rec.saltHex);
    if (!timingSafeEqualHex(derived, rec.passwordHashHex)) {
      return { ok: false, error: 'パスワードが正しくありません。' };
    }
    delete reg[accountId];
    writeRegistry(reg);
    if (getActiveAccountId() === accountId) {
      logoutToGuest();
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'アカウント削除に失敗しました。',
    };
  }
}
