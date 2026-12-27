# hi-capstone
37_인공지능 팀 캡스톤디자인 프로젝트

팀원: 이채빈, 고예빈, 김주연

## 개발 환경 규칙

- 레포: 하나만 사용 (`backend/`, `frontend/`)
- Python: 3.11
- Node: v24.16.0
- DB: PostgreSQL 16 (Docker)
- Docker: DB만 사용, 서버는 각자 직접 실행, version 29.10.2
- `.env`: 깃에 올리지 않고 비공개로 공유
- 라이브러리를 추가하면 `requirements.txt`도 업데이트해서 커밋

## 로컬 실행 방법 (Windows)

준비: VS Code, Git, Python 3.11, Docker Desktop(켜 두기)

```
docker compose up -d
cd backend
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
uvicorn app.main:app --reload
```

http://localhost:8000/health 에서 ok가 보이면 성공