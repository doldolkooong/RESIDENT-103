# RESIDENT-103 First-Person Exploration V1.0

## 구현 기능

- 실제 Game API 기반 1인칭 공간 이동
- 배경 에셋별 이동 핫스팟 좌표 관리
- API available_actions 기반 이동 가능 조건 처리
- 반투명 이동 라벨 상시 표시
- Crossfade 기반 공간 전환
- API 응답 기반 위치 및 시간 갱신
- 세션별 현재 위치 저장 및 복원
- 이동 중 중복 요청 방지
- UUID 기반 요청 식별
- Revision 기반 동시성 제어
- 오래된 API 응답의 캐시 덮어쓰기 방지
- 이동 실패 시 오류 표시 및 상태 재조회

## 지원 공간

| ID | 장소 | 이동 가능 장소 |
|---|---|---|
| L01 | 204호 거실 | L02 |
| L02 | 204호 현관 | L01, L03 |
| L03 | 2층 복도 및 게시판 | L02 |

## 상태 관리

- Game API: 게임 상태 및 이동 권한
- TanStack Query: 서버 상태 캐싱
- Zustand: UI 오버레이 상태
- SessionRepository: Mock 세션 영속화

## 검증 결과

- 신규 공간 탐색 단위 테스트 통과
- Playwright: 32/32 PASS
- Coverage Quality Gate: PASS
- Build, Lint, Prettier: PASS

## 후속 작업

- 증거 조사 및 자동 수집 (#33)
- NPC 상호작용 및 대화 UI (#34)
- 아파트 지도 연동 (#36)
- 이상 현상별 배경 및 핫스팟 확장
- 전체 공간 핫스팟 좌표 정밀 보정
