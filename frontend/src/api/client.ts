import axios, { type InternalAxiosRequestConfig } from 'axios';

import { baseURL } from '../constants/api';
import type { RefreshRequest, RefreshResponse, Session } from '../types/auth';
import { ApiError, toApiError } from './errors';
import { clearSession, readSession, updateAccessToken } from './tokenStorage';

const defaults = { baseURL, timeout: 15000, allowAbsoluteUrls: false };

// 공개 요청과 재발급 요청에는 인증 인터셉터를 적용하지 않는다.
export const publicClient = axios.create(defaults);
export const apiClient = axios.create(defaults);

type AuthConfig = InternalAxiosRequestConfig & {
  generation?: number;
  revision?: number;
  retried?: boolean;
};

function checkServer(config: InternalAxiosRequestConfig) {
  if (!baseURL || !/^https?:\/\/[^/?#@\s]+$/.test(baseURL) || config.baseURL !== baseURL) {
    throw new ApiError('API 서버 주소 설정을 확인해 주세요.');
  }
  if (!config.url?.startsWith('/') || config.url.startsWith('//')) {
    throw new ApiError('API 경로는 /로 시작하는 상대 경로여야 합니다.');
  }
  return config;
}

publicClient.interceptors.request.use(checkServer);
publicClient.interceptors.response.use(undefined, (cause) => Promise.reject(toApiError(cause)));

apiClient.interceptors.request.use(async (config: AuthConfig) => {
  checkServer(config);
  const { session, generation, revision } = await readSession();
  if (config.retried && config.generation !== generation) {
    throw new ApiError('로그인 상태가 변경되었습니다.');
  }
  config.generation = generation;
  config.revision = revision;
  if (session) config.headers.set('Authorization', 'Bearer ' + session.access_token);
  return config;
});

async function refresh(session: Session, generation: number) {
  const body: RefreshRequest = { refresh_token: session.refresh_token };
  try {
    const response = await publicClient.post<RefreshResponse>('/auth/refresh', body);
    const token = response.data?.data?.access_token;
    if (typeof token !== 'string' || !token.trim()) {
      throw new ApiError('토큰 재발급 응답을 확인해 주세요.');
    }
    await updateAccessToken(generation, { ...session, access_token: token });
  } catch (cause) {
    const error = toApiError(cause);
    if (error.status === 401 && error.code === 'INVALID_REFRESH_TOKEN') {
      await clearSession(generation);
    }
    throw error;
  }
}

let refreshing: { generation: number; promise: Promise<void> } | undefined;

apiClient.interceptors.response.use(undefined, async (cause: unknown) => {
  const error = toApiError(cause);
  const config: AuthConfig | undefined = axios.isAxiosError(cause) ? cause.config : undefined;
  if (!config || config.retried || error.status !== 401 || error.code !== 'TOKEN_EXPIRED') {
    throw error;
  }

  const { session, generation, revision } = await readSession();
  if (!session || config.generation !== generation) throw error;
  config.retried = true;

  // 이미 갱신된 뒤 늦게 도착한 401은 재발급 없이 최신 토큰으로 재시도한다.
  if (revision === config.revision) {
    if (refreshing?.generation !== generation) {
      const promise = refresh(session, generation).finally(() => {
        if (refreshing?.generation === generation) refreshing = undefined;
      });
      refreshing = { generation, promise };
    }
    await refreshing.promise;
  }
  return apiClient.request(config);
});
