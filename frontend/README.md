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
