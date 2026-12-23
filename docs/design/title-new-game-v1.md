# RESIDENT-103 Title & New Game V1.0

## 구현 기능

- 실제 타이틀 배경 이미지 적용
- 게임 제목 및 메인 메뉴
- 입주민 이름 입력 및 등록
- Mock API 기반 게임 세션 생성
- LocalStorage 기반 저장 기록 관리
- 기존 세션 이어하기
- 세션 ID 기반 게임 화면 진입
- 세션 조회 실패 및 재시도 처리
- 설정 모달 진입
- 실제 메인 라우트 연결

## 라우트

| Path | Description |
| --- | --- |
| / | 게임 타이틀 |
| /title | 게임 타이틀 |
| /game/:sessionId | 실제 게임 화면 |
| /dev/health | 개발 환경 검증 |
| /dev/health/game | 라우팅 검증 |
| /dev/ui | 디자인 시스템 |
| /dev/game-layout | 게임 레이아웃 미리보기 |

## 검증 결과

- Vitest: 168 PASS
- Playwright: 25 PASS
- Statements: 91.89%
- Branches: 87.05%
- Functions: 87.58%
- Lines: 92.47%
- Build, Lint, Prettier: PASS

## 후속 작업

- 프롤로그 시네마틱 구현 (#31)
- 실제 공간 이동 엔진 연결 (#32)
- 게임 설정 및 저장 UI 구현 (#38)
- 실제 백엔드 API 연동
