import type { AuthResponse, LoginRequest, RefreshRequest, SignupRequest } from '../types/auth';
import { publicClient } from './client';
import { ApiError } from './errors';
import { clearSession, isSession, readSession, saveSession } from './tokenStorage';

// 저장된 세션과 별개로, 아직 응답이 오지 않은 인증 요청도 로그아웃 시 무효화한다.
let authAttempt = 0;

async function authenticate(path: '/auth/login' | '/auth/signup', body: LoginRequest | SignupRequest) {
  const attempt = ++authAttempt;
  const { data } = await publicClient.post<AuthResponse>(path, body);
  const session = data?.data;
  if (!isSession(session)) {
    throw new ApiError('인증 응답을 확인해 주세요.');
  }
  await saveSession(session, () => attempt === authAttempt);
  if (attempt !== authAttempt) throw new ApiError('인증 요청이 취소되었습니다.');
  return session.user_type;
}

export function login(body: LoginRequest) {
  return authenticate('/auth/login', body);
}

export function signup(body: SignupRequest) {
  return authenticate('/auth/signup', body);
}

export async function logout() {
  authAttempt++;
  const { session, generation } = await readSession();
  if (!session) return;
  await clearSession(generation);
  const body: RefreshRequest = { refresh_token: session.refresh_token };
  await publicClient.post<void>('/auth/logout', body);
}
