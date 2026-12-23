# RESIDENT-103 Frontend

## 기술 스택

- React
- TypeScript
- Vite
- ESLint
- Prettier

## 개발 환경 실행

npm ci
npm run dev

## 코드 검증

npm run lint
npm run format:check
npm run build

## 공통 모듈

- React Router: 페이지 라우팅
- Zustand: 게임 UI 상태 관리
- TanStack Query: 서버 상태 관리
- Axios: HTTP API Client
- Zod: 환경변수 및 API 응답 검증
- Motion: 게임 애니메이션
- React Flow: 인물 관계도
- Lucide React: UI 아이콘

## API 실행 모드

.env.example을 복사하여 .env.local을 생성한다.

- VITE_API_MODE=mock: 백엔드 없이 개발
- VITE_API_MODE=real: FastAPI 서버 연동

## 자동화 테스트

### Frontend

- Vitest: 단위 및 통합 테스트
- React Testing Library: UI 테스트
- Playwright: Chromium E2E 테스트
- V8: 코드 커버리지 측정

### Commands

- npm run test
- npm run test:watch
- npm run test:coverage
- npm run test:e2e
- npm run test:e2e:ui

### Coverage Thresholds

- Statements: 85%
- Branches: 75%
- Functions: 85%
- Lines: 85%

### Backend

- pytest
- pytest-asyncio
- pytest-cov
- 개발 의존성 설치: pip install -e ".[dev]"
- 테스트 실행: python -m pytest
- 커버리지: python -m pytest --cov=app
