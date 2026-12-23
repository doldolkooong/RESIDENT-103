# RESIDENT-103 개발 환경 가이드

## 1. 프로젝트 개요

- 게임명: 입주민 여러분께 안내드립니다
- 프로젝트 코드: RESIDENT-103
- 장르: 심리 공포, 미스터리, 추리 어드벤처
- 개발 방식: 프론트엔드 우선 개발 후 백엔드 연동

## 2. 개발 환경

| 구분 | 기술 |
| --- | --- |
| Frontend | React 19, TypeScript 6, Vite 8 |
| Backend | Python 3.13, FastAPI |
| Runtime | Node.js 22.22 이상 (22.x) |
| Client State | Zustand |
| Server State | TanStack Query |
| HTTP Client | Axios |
| Validation | Zod |
| Animation | Motion |
| Relationship Graph | React Flow |
| Database (예정) | PostgreSQL |
| AI (예정) | OpenAI API |
| CI | GitHub Actions |

## 3. 프로젝트 구조

- frontend/: 프론트엔드 애플리케이션
- frontend/src/features/: 게임 기능별 모듈
- frontend/src/services/: API 및 에셋 서비스
- frontend/public/assets/: 개발용 게임 에셋
- frontend/tests/: 단위, 통합, E2E 테스트
- backend/app/: FastAPI 애플리케이션
- backend/tests/: 백엔드 테스트
- docs/: 프로젝트 설계 및 개발 문서
- infra/: 인프라 구성
- scripts/: 프로젝트 자동화 스크립트
- .github/workflows/: CI Workflow

## 4. Frontend 설치 및 실행

프로젝트 루트에서 실행한다.

~~~powershell
npm --prefix frontend ci
Copy-Item frontend/.env.example frontend/.env.local
npm --prefix frontend run dev
~~~

접속 주소: http://localhost:5173

## 5. 환경변수

| 변수 | 기본값 |
| --- | --- |
| VITE_APP_NAME | RESIDENT-103 |
| VITE_API_MODE | mock |
| VITE_API_BASE_URL | /api |
| VITE_API_TIMEOUT | 10000 |

- mock: 백엔드 없이 프론트엔드 개발
- real: 실제 FastAPI 서버 연동
- .env.local은 Git에 커밋하지 않는다.
- OpenAI API Key는 프론트엔드 환경변수에 저장하지 않는다.

## 6. Backend 설치 및 실행

~~~powershell
cd backend
py -3.13 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -e ".[dev]"
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
~~~

- API: http://127.0.0.1:8000
- Swagger: http://127.0.0.1:8000/docs
- Health Check: http://127.0.0.1:8000/health

## 7. 이미지 에셋 관리

- 서비스 후보 이미지: WebP 120장
- 원본 PNG는 별도 보관
- 증거 이미지에는 무손실 압축 적용
- Asset Manifest 기반 경로 관리
- SHA-256 기반 무결성 검증
- Preload 및 Fallback 지원
- Archive 이미지는 서비스에서 제외

~~~powershell
npm --prefix frontend run assets:import -- "원본 에셋 경로"
npm --prefix frontend run assets:generate
~~~

이미지 변경 후 Manifest를 반드시 재생성한다.

엔딩 이미지 및 증거 오버레이는 출시 전 시각 검수가 필요하다.

## 8. Frontend 테스트

~~~powershell
npm --prefix frontend exec -- playwright install chromium
npm --prefix frontend run format:check
npm --prefix frontend run lint
npm --prefix frontend run test
npm --prefix frontend run test:coverage
npm --prefix frontend run test:e2e
npm --prefix frontend run build
~~~

## 9. Backend 테스트

~~~powershell
cd backend
.\.venv\Scripts\python.exe -m pytest -v
.\.venv\Scripts\python.exe -m pytest --cov=app
~~~

## 10. 코드 커버리지 기준

| 항목 | 최소 기준 |
| --- | --- |
| Frontend Statements | 85% |
| Frontend Branches | 75% |
| Frontend Functions | 85% |
| Frontend Lines | 85% |
| Backend Coverage | 85% |

## 11. Git 협업 정책

- main: 출시 브랜치
- develop: 개발 통합 브랜치
- feature/: 기능 개발
- fix/: 오류 수정
- chore/: 환경 및 설정
- test/: 테스트
- docs/: 문서

작업 순서:

Issue 생성 → Branch 생성 → 구현 → 테스트 → Commit
→ Push → PR → CI 검증 → Merge

## 12. CI 정책

- Frontend CI
- Backend CI
- E2E CI
- 의존성 캐싱
- 테스트 보고서 Artifact 저장
- 모든 필수 검증 통과 후 머지

## 13. 트러블슈팅

### npm ENOENT

프로젝트 루트에서 npm 명령어를 실행할 경우
npm --prefix frontend 옵션을 사용한다.

### Git repository not found

현재 경로가 RESIDENT-103 프로젝트 내부인지 확인한다.

### Vite command-lock 충돌

기존 개발 서버를 종료한 후 Playwright를 실행한다.

### PowerShell 한글 깨짐

Get-Content 명령어에 -Encoding UTF8 옵션을 사용한다.

### 이미지 로딩 실패

파일 존재 여부, SHA-256, HTTP 응답 및 MIME Type을 확인한다.

## 14. 보안 정책

- API Key 및 환경변수 비밀값 커밋 금지
- 게임 상태와 엔딩 판정은 백엔드에서 관리
- AI NPC 응답과 게임 상태 변경 권한 분리
- 스포일러 에셋은 출시 전 접근 제어 적용
- 의존성 및 테스트 결과물 커밋 금지

