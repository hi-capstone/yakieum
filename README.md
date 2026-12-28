# hi-capstone
37_인공지능 팀 캡스톤디자인 프로젝트

팀원: 이채빈, 고예빈, 김주연

## 개발 환경 규칙

- 레포: 하나만 사용 (`backend/`, `frontend/`)
- Python: 3.11 / DB: PostgreSQL 16 (Docker)
- `.env`는 깃에 올리지 않기
- PR은 `develop`으로, `main`에 바로 push하지 않기
- 브랜치: `타입/작업` (예: `feat/phone-login`)
- 커밋: `타입(범위): 내용` (예: `fix(auth): 중복 가입 시 500 오류 수정`)

## 로컬 실행 방법 (Windows)

```
docker compose up -d
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
python -c "import secrets; print(secrets.token_hex(32))"
```

출력된 값을 `backend/.env`의 `JWT_SECRET=` 뒤에 넣고 저장 (`.env`가 이미 있으면 `copy`는 건너뛰기)

```
alembic upgrade head
uvicorn app.main:app --reload
```

http://localhost:8000/docs 가 열리면 성공