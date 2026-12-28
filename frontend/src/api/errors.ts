import axios from 'axios';

type ErrorBody = {
  error: { code: string; message: string; details?: { field: string }[] };
};

export class ApiError extends Error {
  readonly status?: number;
  readonly code?: string;
  readonly details?: ErrorBody['error']['details'];

  constructor(message: string, status?: number, error?: ErrorBody['error']) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = error?.code;
    this.details = error?.details;
  }
}

// 원본 Axios 오류에는 비밀번호나 인증 헤더가 포함될 수 있다.
export function toApiError(cause: unknown): ApiError {
  if (cause instanceof ApiError) return cause;
  if (!axios.isAxiosError<ErrorBody>(cause)) {
    return new ApiError('요청을 처리할 수 없습니다.');
  }

  const error = cause.response?.data?.error;
  const fallback = cause.response
    ? '서버 요청에 실패했습니다.'
    : '네트워크 연결을 확인해 주세요.';
  return new ApiError(
    typeof error?.message === 'string' && error.message ? error.message : fallback,
    cause.response?.status,
    error,
  );
}
