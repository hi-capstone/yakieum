// node --test tests/api.test.cjs (Node 24). 실제 네트워크와 기기 저장소는 사용하지 않는다.
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const axios = require('axios');

const server = 'https://api.example.invalid';
process.env.EXPO_PUBLIC_API_URL = server + '/';
const storage = new Map();
require.cache[require.resolve('expo-secure-store')] = {
  loaded: true,
  exports: {
    getItemAsync: async key => storage.get(key) ?? null,
    setItemAsync: async (key, value) => storage.set(key, value),
    deleteItemAsync: async key => storage.delete(key),
  },
};
require.extensions['.ts'] = (mod, path) => {
  const { outputText } = ts.transpileModule(fs.readFileSync(path, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
  });
  mod._compile(outputText, path);
};

const { apiClient, publicClient } = require('../src/api/client');
const { login, signup, logout } = require('../src/api/auth');
const { readSession, saveSession, clearSession } = require('../src/api/tokenStorage');
const session = { access_token: 'old', refresh_token: 'mock', user_type: 'caregiver' };
const ok = (config, data, status = 200) => ({ config, status, data: { data } });
function fail(config, code = 'TOKEN_EXPIRED', status = 401) {
  const error = { code, message: '서버 안내' };
  if (code === 'VALIDATION_ERROR') error.details = [{ field: 'phone' }];
  throw new axios.AxiosError('failed', undefined, config, null, { config, status, data: { error } });
}

beforeEach(async () => {
  await saveSession(session);
  publicClient.defaults.adapter = apiClient.defaults.adapter = async () => {
    throw Error('unexpected request');
  };
});

test('회원가입 / 로그인 / 로그아웃과 기본 경로', async () => {
  await clearSession();
  const requests = [];
  publicClient.defaults.adapter = async config => {
    requests.push([config.method, publicClient.getUri(config), JSON.parse(config.data)]);
    assert.equal(config.headers.Authorization, undefined);
    if (config.url === '/auth/logout') {
      return { config, status: 204, data: '' };
    }
    return ok(config, session, config.url === '/auth/signup' ? 201 : 200);
  };
  const body = { phone: '01000000000', password: 'mock-only' };
  const registration = { ...body, name: 'mock', user_type: 'caregiver' };
  assert.equal(await signup(registration), 'caregiver');
  await logout();
  assert.equal((await readSession()).session, null);
  await login(body);
  assert.deepEqual((await readSession()).session, session);
  assert.deepEqual(requests, [
    ['post', server + '/auth/signup', registration],
    ['post', server + '/auth/logout', { refresh_token: 'mock' }],
    ['post', server + '/auth/login', body],
  ]);
});

test('동시 만료 3건과 지연된 401은 재발급 1회, 요청 본문 유지', async () => {
  const delayed = Promise.withResolvers();
  let calls = 0;
  publicClient.defaults.adapter = async config => {
    calls++;
    assert.equal(config.method, 'post');
    assert.equal(publicClient.getUri(config), server + '/auth/refresh');
    assert.equal(config.headers.Authorization, undefined);
    assert.deepEqual(JSON.parse(config.data), { refresh_token: 'mock' });
    await new Promise(resolve => setImmediate(resolve));
    return ok(config, { access_token: 'new' });
  };
  apiClient.defaults.adapter = async config => {
    if (config.headers.Authorization === 'Bearer old') {
      if (config.url === '/late') await delayed.promise;
      fail(config);
    }
    assert.equal(config.headers.Authorization, 'Bearer new');
    assert.deepEqual(JSON.parse(config.data), { id: 1 });
    return ok(config, true);
  };
  const send = path => apiClient.post(path, { id: 1 });
  const late = send('/late');
  await Promise.all(['/a','/b','/c'].map(send));
  delayed.resolve();
  await late;
  assert.equal(calls, 1);
  assert.deepEqual((await readSession()).session, { ...session, access_token: 'new' });
});

test('재시도한 요청의 만료는 다시 갱신하지 않음', async () => {
  let attempts = 0;
  apiClient.defaults.adapter = async config => {
    attempts++;
    if (attempts > 2) throw Error('loop');
    fail(config);
  };
  publicClient.defaults.adapter = async config => ok(config, { access_token: 'new' });
  await assert.rejects(apiClient.get('/a'), { code: 'TOKEN_EXPIRED' });
  assert.equal(attempts, 2);
});

for (const [code, status] of [['INVALID_REFRESH_TOKEN', 401], ['INTERNAL_ERROR', 500]]) {
  test('재발급 실패 ' + code, async () => {
    apiClient.defaults.adapter = async config => fail(config);
    publicClient.defaults.adapter = async config => fail(config, code, status);
    await assert.rejects(apiClient.get('/a'), { code, status });
    assert.deepEqual((await readSession()).session, status === 401 ? null : session);
  });
}

test('다른 401은 재발급 없이 서버 메시지 전달', async () => {
  apiClient.defaults.adapter = async config => fail(config, 'INVALID_PASSWORD');
  await assert.rejects(apiClient.delete('/users/me', { data: { password: 'mock-only' } }), {
    status: 401, code: 'INVALID_PASSWORD', message: '서버 안내', details: undefined,
  });
});

test('재발급 도중 로그아웃하면 이전 세션을 복원하지 않음', async () => {
  apiClient.defaults.adapter = async config => fail(config);
  publicClient.defaults.adapter = async config => {
    await clearSession();
    return ok(config, { access_token: 'new' });
  };
  await assert.rejects(apiClient.get('/a'), /로그인 상태가 변경/);
  assert.equal((await readSession()).session, null);
});

test('불완전한 로그인 응답으로 기존 세션을 덮어쓰지 않음', async () => {
  publicClient.defaults.adapter = async config => ok(config, { access_token: 'incomplete' });
  await assert.rejects(login({ phone: 'mock', password: 'mock-only' }), /인증 응답/);
  assert.deepEqual((await readSession()).session, session);
});

test('입력 검증 오류의 필드와 메시지를 전달', async () => {
  publicClient.defaults.adapter = async config => fail(config, 'VALIDATION_ERROR', 400);
  await assert.rejects(login({ phone: 'invalid', password: 'mock-only' }), {
    status: 400, code: 'VALIDATION_ERROR', message: '서버 안내', details: [{ field: 'phone' }],
  });
});

test('보호된 요청도 FastAPI 서버 루트에서 시작하고 Bearer 토큰을 첨부', async () => {
  apiClient.defaults.adapter = async config => {
    assert.equal(apiClient.getUri(config), server + '/users/me');
    assert.equal(config.headers.Authorization, 'Bearer old');
    return { config, status: 204, data: '' };
  };
  await apiClient.delete('/users/me', { data: { password: 'mock-only' } });
});

const credentials = { phone: '01000000000', password: 'mock-only' };
const newer = { ...session, access_token: 'newer', refresh_token: 'newer-refresh', user_type: 'patient' };

function delayResponse(path, response) {
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  publicClient.defaults.adapter = async config => {
    if (config.url === path) {
      started.resolve();
      await release.promise;
    }
    return ok(config, response);
  };
  return { started: started.promise, release: release.resolve };
}

for (const action of ['login', 'signup']) {
  test('세션이 없는 상태에서도 logout()은 지연된 ' + action + ' 응답을 무효화', async () => {
    await clearSession();
    const gate = delayResponse('/auth/' + action, session);
    const pending = action === 'login' ? login(credentials)
      : signup({ ...credentials, user_type: 'caregiver', name: 'mock' });
    await gate.started;
    await logout();
    gate.release();
    await assert.rejects(pending, /취소/);
    assert.equal((await readSession()).session, null);
  });
}

test('연속 로그인 응답 순서가 역전되어도 마지막 요청의 계정 유지', async () => {
  const gate = delayResponse('/auth/login', session);
  const pending = login(credentials);
  await gate.started;
  publicClient.defaults.adapter = async config => ok(config, newer);
  assert.equal(await login({ ...credentials, phone: '01000000001' }), 'patient');
  gate.release();
  await assert.rejects(pending, /취소/);
  assert.deepEqual((await readSession()).session, newer);
});

test('서버가 변경되면 기존 세션을 삭제하고 토큰 없이 요청', async () => {
  const config = require('../src/constants/api');
  const previous = config.baseURL;
  const path = require.resolve('../src/api/client');
  const cached = require.cache[path];
  try {
    config.baseURL = 'https://other.example.invalid';
    delete require.cache[path];
    const other = require(path).apiClient;
    other.defaults.adapter = async request => {
      assert.equal(request.headers.Authorization, undefined);
      return ok(request, true);
    };
    await other.get('/health');
    assert.equal(storage.size, 0);
  } finally {
    config.baseURL = previous;
    require.cache[path] = cached;
  }
});

for (const [name, value] of [
  ['손상된 JSON', '{'],
  ['서버 정보가 없는 구버전', JSON.stringify(session)],
  ['Access Token 누락', JSON.stringify({ server, session: { ...session, access_token: undefined } })],
  ['Refresh Token 누락', JSON.stringify({ server, session: { ...session, refresh_token: undefined } })],
  ['빈 토큰', JSON.stringify({ server, session: { ...session, access_token: ' ' } })],
  ['잘못된 역할', JSON.stringify({ server, session: { ...session, user_type: 'other' } })],
]) {
  test('저장 데이터 정리: ' + name, async () => {
    storage.set('yakieum.session', value);
    await logout();
    assert.equal(storage.size, 0);
    assert.equal((await readSession()).session, null);
  });
}

test('SecureStore 읽기 오류는 전파하고 저장된 세션은 보존', async t => {
  const store = require('expo-secure-store');
  const read = t.mock.method(store, 'getItemAsync', async () => { throw Error('read failed'); });
  await assert.rejects(logout(), /read failed/);
  read.mock.restore();
  assert.deepEqual((await readSession()).session, session);
});

test('실제 logout() 요청 중 도착한 재발급 응답이 세션을 복원하지 않음', async () => {
  apiClient.defaults.adapter = async config => fail(config);
  const refreshGate = delayResponse('/auth/refresh', { access_token: 'new' });
  const pending = apiClient.get('/a');
  await refreshGate.started;
  const logoutGate = delayResponse('/auth/logout', undefined);
  const signingOut = logout();
  await logoutGate.started;
  refreshGate.release();
  await assert.rejects(pending, /로그인 상태가 변경/);
  logoutGate.release();
  await signingOut;
  assert.equal((await readSession()).session, null);
});

test('서버 로그아웃이 실패해도 로컬 세션은 복구하지 않음', async () => {
  publicClient.defaults.adapter = async config => {
    assert.equal(config.url, '/auth/logout');
    assert.equal(storage.size, 0);
    fail(config, 'INTERNAL_ERROR', 500);
  };
  await assert.rejects(logout(), { status: 500, code: 'INTERNAL_ERROR' });
  assert.equal((await readSession()).session, null);
});

test('저장 중 시작된 새 로그인이 실패해도 취소된 로그인 결과는 남지 않음', async t => {
  await clearSession();
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  t.mock.method(require('expo-secure-store'), 'setItemAsync', async (key, value) => {
    started.resolve();
    await release.promise;
    storage.set(key, value);
  });
  publicClient.defaults.adapter = async config => ok(config, session);
  const pending = login(credentials);
  await started.promise;
  publicClient.defaults.adapter = async config => fail(config, 'INVALID_CREDENTIALS');
  await assert.rejects(login(credentials), { code: 'INVALID_CREDENTIALS' });
  release.resolve();
  await assert.rejects(pending, /취소/);
  assert.equal((await readSession()).session, null);
});
