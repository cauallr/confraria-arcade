import { sessionTokenSchema } from '@confrade/shared';

const tokenKey = 'confrade.session.v1';
const nicknameKey = 'confrade.nickname.v1';
let memoryToken: string | null = null;
export function readSessionToken(): string | null {
  try {
    const parsed = sessionTokenSchema.safeParse(localStorage.getItem(tokenKey));
    return parsed.success ? parsed.data : memoryToken;
  } catch { return memoryToken; }
}
export function saveSessionToken(token: string): boolean {
  memoryToken = token;
  try { localStorage.setItem(tokenKey, token); return true; } catch { return false; }
}
export function readNickname(): string {
  try { return localStorage.getItem(nicknameKey) ?? ''; } catch { return ''; }
}
export function saveNickname(nickname: string) {
  try { localStorage.setItem(nicknameKey, nickname); } catch { /* Temporary session still works. */ }
}
