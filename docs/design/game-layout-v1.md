# RESIDENT-103 Game Layout V1.0

## 구현 기능

- 16:9 시네마틱 스테이지 및 레터박스
- 실제 WebP 배경 에셋 렌더링
- 이미지 Preload 및 Crossfade
- 챕터, 시간, 현재 위치 HUD
- 조사 노트, 지도, 관계도, 설정, 일시정지 메뉴
- Zustand 기반 오버레이 관리
- 이미지 내부 핫스팟 직접 클릭
- 반투명 검은색 이동 라벨 상시 표시
- 이미지 로딩 실패 및 재시도 UI
- 키보드 입력 충돌 방지

## 단축키

| Key | Action |
| --- | --- |
| N | 조사 노트 |
| M | 지도 |
| R | 인물 관계도 |
| ESC | 일시정지 및 모달 닫기 |

## 핫스팟 규격

- 이미지 기준 상대 좌표 사용
- 기본 라벨 배경: 검정색 60%
- Hover 배경: 검정색 90%
- 기본 글씨: 아이보리
- Hover 글씨: 황금색
- 상시 표시
- 전체 클릭 영역 테두리 제거

## 개발용 미리보기

/dev/game-layout

## 검증 결과

- Vitest: 159 PASS
- Playwright: 19 PASS
- Statements: 90.67%
- Branches: 87.17%
- Functions: 85.15%
- Lines: 91.61%
- Build, Lint, Prettier: PASS

## 후속 작업

- 실제 게임 엔진 연동
- 공간별 핫스팟 좌표 정밀 보정
- 증거 및 NPC 상호작용
- Fallback 이미지 재시도 정책 보완
- 오버레이별 실제 기능 구현
