# RESIDENT-103 NPC Dialogue V1.0

## 구현 기능

- 실제 Game API 기반 NPC 대화
- NPC04 한유진 첫 접촉 이벤트 연동
- 인터폰 및 현관문 접촉 방식
- 읽기 전용 녹음 확인 방식
- 자유 텍스트 입력 및 메시지 전송
- Enter 전송 및 한글 IME 처리
- NPC 대사 타이핑 효과
- 감정별 초상화 자동 전환
- 고정 크기 NPC 이미지 영역
- NPC 이미지 및 대화창 높이 통일
- 배경 중심 하단 시네마틱 레이아웃
- 반투명 대화 패널
- 대화 기록 조회 및 저장
- 새로고침 이후 대화 복원
- 중복 전송 및 동시 요청 방지
- Revision 기반 동시성 제어
- 이미지 및 API 오류 처리
- P03 완료 이벤트 처리

## 검증 결과

- Vitest: PASS
- Playwright: 41/41 PASS
- Statements: 92.29%
- Branches: 86.63%
- Functions: 90.37%
- Lines: 93.47%
- Build, Lint, Prettier: PASS

## 후속 작업

- 실제 OpenAI API 기반 NPC 대화 생성 (M04)
- NPC별 시나리오 지식 및 비밀 관리 (M04)
- NPC 이미지 크롭 위치 정밀 보정
- P05 시네마틱 및 챕터 전환 연동 (#39)
- 실제 인터폰 및 녹음 음향 연출 (M07)
