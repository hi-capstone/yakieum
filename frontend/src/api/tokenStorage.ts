import * as SecureStore from 'expo-secure-store';

import { baseURL } from '../constants/api';
import type { Session } from '../types/auth';

const key = 'yakieum.session';
let generation = 0;
let revision = 0;

export function isSession(value: unknown): value is Session {
  if (!value || typeof value !== 'object') return false;
  const { access_token, refresh_token, user_type } = value as Partial<Session>;
  return (
    typeof access_token === 'string' && access_token.trim().length > 0 &&
    typeof refresh_token === 'string' && refresh_token.trim().length > 0 &&
    (user_type === 'patient' || user_type === 'caregiver')
  );
}

function parseSession(value: string): Session | null {
  try {
    const stored = JSON.parse(value);
    return stored?.server === baseURL && isSession(stored?.session) ? stored.session : null;
  } catch {
    return null;
  }
}

function writeSession(session: Session) {
  return SecureStore.setItemAsync(key, JSON.stringify({ server: baseURL, session }));
}

async function removeSession() {
  await SecureStore.deleteItemAsync(key);
  generation++;
  revision++;
}

// 저장과 삭제가 서로 추월하지 않도록 직렬화한다. 네트워크 요청은 잠그지 않는다.
let pending = Promise.resolve();
function serialize<T>(operation: () => Promise<T>): Promise<T> {
  const result = pending.then(operation);
  pending = result.then(() => undefined, () => undefined);
  return result;
}

export function readSession() {
  return serialize(async () => {
    const value = await SecureStore.getItemAsync(key);
    // 읽기 실패는 위에서 전파한다. 정상 조회한 값이 손상됐거나 다른 서버용일 때만 삭제한다.
    const session = value === null || !baseURL ? null : parseSession(value);
    if (value !== null && !session) await removeSession();
    return { session, generation, revision };
  });
}

export function saveSession(session: Session, isCurrent = () => true) {
  return serialize(async () => {
    if (!isCurrent()) return;
    await writeSession(session);
    // 네이티브 저장 중 새 인증 요청이 시작된 경우 큐를 풀기 전에 이전 결과를 폐기한다.
    if (!isCurrent()) return removeSession();
    generation++;
    revision++;
  });
}

// 재발급 중 로그아웃하거나 계정을 바꾼 경우 새 세션을 덮어쓰지 않는다.
export function updateAccessToken(expected: number, session: Session) {
  return serialize(async () => {
    if (expected !== generation) return;
    await writeSession(session);
    revision++;
  });
}

export function clearSession(expected?: number) {
  return serialize(async () => {
    if (expected !== undefined && expected !== generation) return;
    await removeSession();
  });
}
