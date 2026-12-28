# 약이음 프론트엔드

약이음의 공식 개발 환경은 **Expo Development Build**입니다. 향후 ML Kit 기반 처방전 OCR과 네이티브 Firebase Cloud Messaging(FCM)을 앱에 포함할 수 있도록 프로젝트 전용 개발 클라이언트를 사용합니다. 두 기능의 라이브러리는 아직 설치되어 있지 않습니다.

## 기술 스택 및 개발 환경

| 구분 | 설치 버전 |
| --- | --- |
| 런타임 및 패키지 관리 | Node.js v24.16.0, npm 11.13.0 |
| 앱 프레임워크 | Expo SDK 58 (`expo` 58.1.5), React Native 0.88.2, React 19.3.0 |
| 언어 및 라우팅 | TypeScript 6.0.3, Expo Router 58.1.2 |
| 개발 클라이언트 | `expo-dev-client` 58.0.23 |
| API 통신 및 토큰 저장 | Axios 1.23.0, `expo-secure-store` 58.0.4 |

Windows PowerShell, Git, Node.js v24.16.0과 Android 실기기 또는 에뮬레이터를 준비합니다. EAS에서 빌드하려면 `yakieum` 조직의 프로젝트에 빌드 권한이 있는 Expo 계정이 필요합니다.

## 1. 의존성 설치

저장소 루트에서 실행합니다. 이후 명령은 모두 `frontend/` 기준입니다.

```powershell
cd frontend
npm ci
```

## 2. Android Studio 및 에뮬레이터 설정

EAS에서 빌드한 APK를 실기기에 직접 설치한다면 3단계로 이동합니다. 클라우드 빌드에는 로컬 JDK나 Android SDK가 필요하지 않습니다.

### Android SDK

1. [Android Studio](https://developer.android.com/studio)를 설치하고 시작 화면에서 **More Actions → SDK Manager**를 엽니다.
2. **SDK Platforms**에서 Android SDK Platform 37을 선택합니다. **SDK Tools**에서 Android SDK Platform-Tools, Android Emulator, Android SDK Build-Tools 37.0.0을 설치합니다. 개별 버전은 **Show Package Details**에서 선택합니다.
3. Windows의 **사용자 환경 변수**에 `ANDROID_HOME`을 추가하고 SDK Manager의 **Android SDK Location** 경로를 입력합니다. 기본 경로는 `%LOCALAPPDATA%\Android\Sdk`입니다.
4. 사용자 `Path`에 `%ANDROID_HOME%\platform-tools`와 `%ANDROID_HOME%\emulator`를 추가하고 새 PowerShell에서 확인합니다.

```powershell
adb version
emulator -version
```

### Android Emulator

1. Android Studio 시작 화면에서 **More Actions → Virtual Device Manager**를 열고 **+ → Create Virtual Device**를 선택합니다.
2. 휴대폰 모델과 Google Play가 포함된 시스템 이미지(예: API 36)를 선택하고 다운로드한 뒤 **Finish**를 누릅니다.
3. 생성된 가상 기기의 ▶ 버튼을 눌러 부팅합니다. `adb devices`에서 에뮬레이터 상태가 `device`인지 확인합니다.

## 3. EAS 로그인 및 기존 프로젝트 확인

```powershell
npx eas-cli@latest login
npx eas-cli@latest whoami
npx eas-cli@latest project:info
```

로그인 계정과 프로젝트 정보를 확인합니다. [app.json](./app.json)에 연결된 프로젝트는 `@yakieum/yakieum`이며 ID는 `67d3571a-20f3-4b2c-b084-f2ba2c9892e9`입니다. 정보가 다르면 새 프로젝트를 만들지 말고 작업 경로와 조직 접근 권한을 확인합니다.

## 4. Android Development Build 생성

[eas.json](./eas.json)의 `development` 프로필은 개발 클라이언트를 포함한 내부 배포용 APK를 생성합니다.

```powershell
npx eas-cli@latest build --platform android --profile development
```

## 5. APK 설치

- **실기기** — 휴대폰에서 EAS 빌드 결과 링크를 열고 APK를 다운로드해 설치합니다. Android에서 요청하면 해당 브라우저의 앱 설치 권한을 허용합니다.
- **에뮬레이터** — PC에서 APK를 다운로드한 뒤 실행 중인 에뮬레이터 창에 파일을 끌어다 놓습니다.

ADB로도 설치할 수 있습니다. 실기기는 USB 디버깅을 켜고 PC 연결을 승인합니다. 아래 경로는 실제 APK 경로로 바꿉니다.

```powershell
adb devices
adb install -r "$env:USERPROFILE\Downloads\yakieum.apk"
```

## 6. 개발 서버 실행

```powershell
npx expo start --dev-client
```

- **실기기** — PC와 같은 Wi-Fi에 연결하고 설치한 약이음 개발 앱에서 터미널의 QR 코드를 스캔합니다.
- **에뮬레이터** — 가상 기기가 실행된 상태에서 개발 서버 터미널의 `a` 키를 누릅니다.

화면이나 TypeScript 로직만 변경하면 기존 앱을 계속 사용할 수 있습니다. **네이티브 라이브러리를 추가·삭제·업데이트하거나 네이티브 설정을 변경하면 4~5단계를 다시 진행해 새 APK를 설치합니다.**

## API 연결

`frontend/`에서 `Copy-Item .env.example .env.local`로 개인 설정을 만들고 서버에 맞게 수정합니다. 기존 파일이 있으면 해당 파일을 편집합니다.

- `EXPO_PUBLIC_API_URL`에는 경로 없이 서버 주소만 입력합니다. Android 에뮬레이터에서 PC에 실행한 FastAPI는 `http://10.0.2.2:8000`으로 접근합니다. 실기기는 접근 가능한 서버 주소를 사용합니다.
- 공개 환경 변수에는 비밀값을 넣지 않습니다. 설정 변경 후 앱을 다시 로드합니다. SecureStore가 포함되지 않은 개발 앱은 다시 빌드해 설치합니다.

| POST 경로 | 처리 |
| --- | --- |
| `/auth/signup`, `/auth/login` | 두 토큰을 SecureStore에 저장하고 `patient` 또는 `caregiver`를 반환합니다. 환자 가입 시 `birth_date`가 필수입니다. |
| `/auth/refresh` | 본문에 `refresh_token`을 보내고 응답의 `data.access_token`만 갱신합니다. |
| `/auth/logout` | 로컬 세션을 먼저 지운 뒤 본문에 `refresh_token`을 보냅니다. 성공 응답(204)은 본문이 없습니다. |

서버 로그아웃 요청이 실패해도 로컬 세션은 복구하지 않습니다. 호출자는 로그아웃 상태를 유지하고 서버에서 토큰 폐기를 확인하지 못했다는 오류를 처리합니다.

서버 주소가 바뀌거나 저장된 세션이 손상된 경우 해당 세션을 삭제합니다. 서버 주소가 없는 구버전 세션도 다시 로그인해야 합니다. SecureStore 자체의 읽기 오류는 데이터를 지우지 않고 호출자에게 전달합니다.

인증 함수는 `src/api/auth.ts`에 있습니다. 보호된 요청은 `src/api/client.ts`의 `apiClient`가 Bearer 토큰을 첨부합니다. 401 `TOKEN_EXPIRED`에만 재발급 후 한 번 재시도하고, 재발급이 401 `INVALID_REFRESH_TOKEN`으로 실패하면 세션을 삭제합니다. 화면에서는 `ApiError.message`와 입력 검증 오류의 `details`를 사용할 수 있습니다.

모의 테스트는 `node --test tests/api.test.cjs`로 실행합니다.

## 주요 폴더

| 경로 | 역할 |
| --- | --- |
| `assets/expo.icon/`, `assets/images/` | 앱 아이콘 및 스플래시 이미지 |
| `src/app/` | Expo Router 화면 및 레이아웃 |
| `src/components/`, `src/constants/`, `src/hooks/` | 공통 UI, 테마·상수, 재사용 훅 |
| `src/api/`, `src/features/`, `src/stores/` | API 통신, 기능별 로직, 전역 상태 관리용 |
| `src/types/`, `src/utils/`, `src/mocks/` | 공통 타입, 유틸리티, 모의 데이터용 |

## 라우팅

`src/app/_layout.tsx`에서 루트 Stack을 구성합니다. 각 그룹은 자체 `_layout.tsx`를 가지며 괄호 안의 그룹명은 URL에 포함되지 않습니다.

| 화면 | 파일 (`src/app/` 기준) | 경로 |
| --- | --- | --- |
| 앱 진입 | `index.tsx` | `/` |
| 인증 · 로그인 | `(auth)/login.tsx` | `/login` |
| 인증 · 회원가입 | `(auth)/signup.tsx` | `/signup` |
| 환자 홈 | `(patient)/patient-home.tsx` | `/patient-home` |
| 보호자 홈 | `(guardian)/guardian-home.tsx` | `/guardian-home` |
