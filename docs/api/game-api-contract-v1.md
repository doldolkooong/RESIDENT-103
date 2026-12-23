# RESIDENT-103 Game API Contract V1.0

- Issue: #26
- Scenario: V1.1.0
- Frontend Design: V0.7
- Status: Proposed for MVP

## 1. Purpose

Mock API와 Real API가 동일한 인터페이스를 사용하도록 정의한다.
게임 규칙과 상태 변경의 최종 권한은 게임 엔진에 둔다.

## 2. API Convention

- Client Base URL: /api/v1
- Local FastAPI Route Prefix: /v1
- Content-Type: application/json
- JSON Naming: snake_case
- Session ID: UUID
- Request ID: UUID
- DateTime: ISO 8601 UTC
- Game Time: 별도의 서사 시간 문자열
- API Version: v1

개발 환경의 Vite Proxy는 /api 접두사를 제거한다.
실제 배포 환경에서도 동일한 URL 계약을 유지한다.

## 3. Endpoints

| Method | Path | Description |
| --- | --- | --- |
| POST | /sessions | 새 게임 생성 |
| GET | /sessions | 접근 가능한 게임 목록 |
| GET | /sessions/{id} | 게임 상태 조회 |
| POST | /sessions/{id}/actions | 게임 행동 실행 |
| POST | /sessions/{id}/dialogues | NPC 대화 |
| GET | /sessions/{id}/dialogues | 대화 기록 |
| POST | /sessions/{id}/checkpoints | 게임 저장 |
| GET | /sessions/{id}/checkpoints | 저장 목록 |
| POST | /sessions/{id}/checkpoints/{checkpoint_id}/restore | 게임 복원 |
| PUT | /sessions/{id}/investigation | 수사 기록 저장 |
| GET | /sessions/{id}/investigation | 수사 기록 조회 |

## 4. Success Response

~~~json
{
  "success": true,
  "data": {},
  "meta": {
    "request_id": "uuid"
  }
}
~~~

## 5. Error Response

~~~json
{
  "success": false,
  "error": {
    "code": "LOCATION_LOCKED",
    "message": "현재 이동할 수 없는 장소입니다."
  },
  "meta": {
    "request_id": "uuid"
  }
}
~~~

오류 응답의 HTTP 상태 코드는 실제 오류 종류와 일치해야 한다.
내부 예외 메시지, 프롬프트, DB 정보는 반환하지 않는다.

## 6. Create Session

POST /sessions

Request:

~~~json
{
  "player_alias": "204호 입주민"
}
~~~

- 가상 입주민 이름만 입력한다.
- 공백 입력 시 기본 이름을 사용한다.
- 이름은 최대 20자로 제한한다.
- 세션 ID 및 초기 상태는 엔진에서 생성한다.
- 초기 챕터는 CH00이다.
- 초기 게임 시간은 20:00이다.
- 초기 위치는 L01이다.
- 생성 성공 시 HTTP 201을 반환한다.

## 7. Game State

~~~json
{
  "session_id": "uuid",
  "scenario_version": "1.1.0",
  "revision": 0,
  "status": "active",
  "player": {
    "alias": "204호 입주민"
  },
  "chapter": {
    "id": "CH00",
    "title": "프롤로그"
  },
  "game_time": "20:00",
  "location": {
    "id": "L01",
    "name": "204호 거실",
    "background_asset_id": "bg/l01_normal"
  },
  "available_actions": [],
  "evidence": [],
  "discovered_npcs": [],
  "discovered_locations": [],
  "pending_events": []
}
~~~

상태 예시는 구조 설명용이다.
실제 초기화 시 사용할 수 있는 행동 목록을 함께 반환해야 한다.

## 8. Game Action

POST /sessions/{id}/actions

Request:

~~~json
{
  "request_id": "uuid",
  "expected_revision": 0,
  "action": {
    "type": "inspect",
    "target_id": "E01"
  }
}
~~~

Supported action types:

- move
- inspect
- interact
- confirm
- acknowledge_event
- request_assistance

Action target examples:

- move: L02
- inspect: E01
- interact: 엔진에서 제공한 인터폰 상호작용 ID
- confirm: 엔진에서 발급한 확인 행동 ID
- acknowledge_event: 현재 대기 중인 이벤트 ID
- request_assistance: 엔진이 제공한 튜토리얼 대체 행동 ID

클라이언트는 증거를 직접 등록하거나 챕터를 수정할 수 없다.

현재 상태에서 허용된 행동만 엔진에서 실행한다.
행동 처리 후 변경된 전체 공개 상태를 반환한다.

## 9. Action Response

~~~json
{
  "success": true,
  "data": {
    "state": {},
    "events": [
      {
        "event_id": "uuid",
        "type": "evidence_acquired",
        "payload": {
          "evidence_id": "E01"
        }
      }
    ]
  },
  "meta": {
    "request_id": "uuid"
  }
}
~~~

Event types:

- location_changed
- evidence_acquired
- dialogue_started
- horror_triggered
- chapter_changed
- cinematic_started
- notification
- ending_reached

게임 진행에 필요한 미완료 연출은 pending_events로 복원 가능해야 한다.

이벤트 확인 요청은 멱등성을 보장하며,
필수 연출을 건너뛰는 방식으로 사용해서는 안 된다.

## 10. Evidence

~~~json
{
  "evidence_id": "E01",
  "title": "임대차계약서",
  "kind": "required",
  "image_asset_id": "evidence/e01",
  "acquired_chapter_id": "CH00",
  "acquired_game_time": "20:00",
  "snapshot": {
    "player_alias": "204호 입주민"
  },
  "overlay_values": {
    "player_alias": "204호 입주민"
  }
}
~~~

- 증거는 조사 또는 정해진 전달 사건을 통해 자동 등록한다.
- 동일 증거의 중복 획득을 방지한다.
- 숨겨진 증거의 상세 정보는 획득 전 반환하지 않는다.
- 최초 획득 데이터와 현재 표시용 데이터를 구분한다.
- 최초 획득 스냅샷을 덮어쓰지 않는다.
- E25 동의 상태는 최초 획득 기준으로 보존한다.
- 이름 소멸에 따른 화면 표현은 엔진의 공개 상태를 따른다.
- 이미지가 없는 증거도 텍스트 또는 음성 기록으로 표현할 수 있다.

## 11. NPC Dialogue

POST /sessions/{id}/dialogues

Request:

~~~json
{
  "request_id": "uuid",
  "expected_revision": 3,
  "npc_id": "NPC04",
  "message": "205호에 사시는 분인가요?"
}
~~~

Response data:

~~~json
{
  "state": {},
  "message": {
    "message_id": "uuid",
    "npc_id": "NPC04",
    "role": "npc",
    "content": "네, 옆집에 살아요.",
    "emotion": "neutral",
    "portrait_asset_id": null
  },
  "suggested_actions": [],
  "events": []
}
~~~

응답 대사 예시는 API 구조 설명용이며 정본 시나리오가 아니다.

- 입력 메시지는 1~1000자로 제한한다.
- 접근 가능한 NPC에게만 요청할 수 있다.
- AI는 대사와 행동 제안을 생성한다.
- AI가 생성한 행동 제안은 엔진에서 검증한다.
- 제안된 행동은 명시적인 사용자 상호작용으로 확정한다.
- AI는 직접 증거 등록, 엔딩 변경, 서명 변경을 할 수 없다.
- 필수 증언은 고정 장면 또는 대체 전달 경로로 보장한다.
- 반복 대화로 게임 내 시간이 자동 소모되지 않는다.

## 12. Investigation Board

PUT /sessions/{id}/investigation

~~~json
{
  "expected_revision": 0,
  "nodes": [],
  "edges": [],
  "notes": []
}
~~~

Node fields:

- id
- type
- reference_id
- position
- label

Edge fields:

- id
- source
- target
- label
- evidence_ids
- memo

- 플레이어가 직접 작성한 추론을 저장한다.
- 실제 NPC 관계 및 정본 상태와 분리한다.
- 획득한 증거만 첨부할 수 있다.
- 사용자 정의 관계가 엔딩 판정에 영향을 주지 않는다.
- 수사 기록은 게임 상태와 독립적인 revision을 사용한다.

## 13. Checkpoint

Checkpoint metadata:

- checkpoint_id
- session_id
- schema_version
- scenario_version
- revision
- created_at
- chapter_id
- location_id
- game_time

Checkpoint data includes:

- Canonical game state
- Acquired evidence snapshots
- Completed events
- Pending presentation events
- Dialogue history
- Investigation board

저장 시점의 정본 상태를 서버가 복사하여 보존한다.

복원 시 체크포인트를 수정하지 않는다.
현재 활성 상태로 복사하고 revision은 새로 증가시킨다.

게임 연출을 이유로 실제 저장 데이터를 삭제하지 않는다.

## 14. Concurrency and Idempotency

- 모든 게임 상태 변경에는 expected_revision을 사용한다.
- 성공한 상태 변경은 revision을 증가시킨다.
- 상태 버전 충돌은 HTTP 409를 반환한다.
- 동일 request_id 및 동일 payload 재요청은 중복 실행하지 않는다.
- 동일 request_id에 다른 payload 사용은 거부한다.
- 성공한 요청의 재처리는 새로운 사건을 발생시키지 않는다.
- 클라이언트는 충돌 발생 시 최신 상태를 다시 조회한다.
- 저장 및 복원은 세션 상태 변경과 일관성을 유지한다.

## 15. Error Codes

| Code | HTTP Status |
| --- | --- |
| VALIDATION_ERROR | 422 |
| SESSION_NOT_FOUND | 404 |
| SESSION_FORBIDDEN | 403 |
| INVALID_ACTION | 422 |
| LOCATION_LOCKED | 409 |
| ACTION_NOT_AVAILABLE | 409 |
| NPC_NOT_AVAILABLE | 409 |
| REVISION_CONFLICT | 409 |
| IDEMPOTENCY_CONFLICT | 409 |
| CHECKPOINT_NOT_FOUND | 404 |
| SAVE_VERSION_UNSUPPORTED | 409 |
| RATE_LIMIT_EXCEEDED | 429 |
| AI_SERVICE_UNAVAILABLE | 503 |
| INTERNAL_ERROR | 500 |

## 16. CH00 Rules

| Event | Condition | Result |
| --- | --- | --- |
| P01 | L01 계약서 조사 | E01 |
| P02 | E01 및 L02 안내문 확인 | E02 |
| P03 | E02 및 첫 연락 장면 | 첫 연락 완료 |
| P04 | E02 및 L03 게시판 조사 | E04 |
| P05 | 필수 증거 및 공통 사건 완료 | CH01 진입 |

- CH00 필수 증거는 E01, E02, E04이다.
- E03 우편물은 선택 증거이다.
- 필수 증거 미획득 시 정본의 대체 확인 경로를 제공한다.
- 첫 연락 거절 시 정본의 인터폰 및 녹음 경로를 사용한다.
- E05는 CH01에서 확정한다.
- 실제 경과 시간에 따른 게임 종료는 없다.

## 17. Mock and Real API

Mock API:

- CH00의 공개 가능한 시나리오만 포함한다.
- 동일 요청과 상태에서 재현 가능한 응답을 제공한다.
- 세션 및 저장을 로컬에서 모의 구현한다.
- 서버 인증 및 데이터 무결성을 보장하는 실제 보안 경계는 아니다.

Real API:

- FastAPI 기반으로 구현한다.
- PostgreSQL을 정본 상태 저장소로 사용한다.
- 세션 소유권 및 모든 행동을 서버에서 검증한다.
- OpenAI API Key는 서버에서만 관리한다.
- 전체 시나리오, NPC 비밀 지식, 엔딩 조건을 공개하지 않는다.

환경변수 VITE_API_MODE를 사용하여 Adapter를 선택한다.
두 Adapter는 동일한 GameApi 인터페이스를 구현한다.

## 18. Frontend State Ownership

Zustand:

- 현재 열린 패널
- UI 설정
- 화면 전환 상태
- 저장 전 사용자 수사 기록

TanStack Query:

- 공개 게임 상태
- 대화 기록
- 저장 목록
- 저장된 수사 기록

Game Engine:

- 실제 플레이어 위치
- 챕터 및 서사 시간
- 증거 획득
- NPC 상태
- 시나리오 분기
- 엔딩 판정

## 19. Security

- 모든 세션 접근에 소유권 검증을 적용한다.
- 사용자 입력은 일반 텍스트로 렌더링한다.
- NPC 응답을 HTML로 직접 삽입하지 않는다.
- AI 출력은 신뢰할 수 없는 입력으로 취급한다.
- 프롬프트 및 전체 NPC 지식은 반환하지 않는다.
- 미공개 시나리오 파일을 클라이언트에 포함하지 않는다.
- 출시 환경에서 스포일러 에셋 접근 정책을 적용한다.

## 20. Implementation Scope

Current issue (#26):

- API 계약 및 데이터 구조 문서화

Next issue (#27):

- TypeScript DTO 및 Zod Schema
- GameApi Interface
- Mock API Adapter
- CH00 Fixture
- 단위 및 통합 테스트

Later milestones:

- FastAPI Game Core Engine
- PostgreSQL persistence
- OpenAI NPC dialogue
- 실제 인증 및 권한 검증
- 정식 OpenAPI Schema

## 21. Adapter Implementation Decisions

- GameApi 인터페이스는 총 11개 메서드를 제공한다.
- 목록 조회 API의 data는 해당 DTO 배열이다.
- 기존 Axios baseURL /api와 Adapter 경로 /v1을 결합한다.
- 요청 및 응답은 Zod 스키마로 검증한다.
- GameApi Factory는 환경변수에 따라 구현체를 선택한다.
- Singleton과 Dynamic Import를 사용한다.
- 초기화 실패 시 재시도를 허용한다.
- Real API 실패 시 Mock API로 자동 전환하지 않는다.
- 체크포인트 생성은 게임 revision을 증가시키지 않는다.
- 체크포인트 복원은 게임 및 수사 기록 revision을 증가시킨다.
- 수사 관계도 저장은 독립적인 revision을 사용한다.
- Mock 저장소는 LocalStorage 기반 개발용 구현이다.
- 동일 요청의 재시도는 최초 처리 결과를 반환한다.
- 클라이언트는 이전 revision 응답으로 최신 상태를 덮어쓰지 않는다.

## 22. Additional Adapter Errors

| Code | Meaning |
| --- | --- |
| UNAUTHORIZED | 인증 필요 |
| STORAGE_ERROR | 로컬 저장소 접근 또는 기록 실패 |
| NETWORK_ERROR | 서버 연결 실패 |
| INVALID_RESPONSE | API 응답 스키마 불일치 |
| HTTP_ERROR | 공통 오류 Envelope를 따르지 않는 HTTP 오류 |

## 23. Remaining Limitations

- 실제 FastAPI 게임 Endpoint는 후속 구현 대상이다.
- 실제 인증 및 세션 소유권 검증은 미구현이다.
- Mock 저장소의 다중 탭 동시 수정은 지원하지 않는다.
- 요청 처리 기록 및 저장 공간의 장기적인 관리는 별도로 구현한다.
- 출시 빌드에서는 Mock 시나리오 및 스포일러 에셋 노출을 방지해야 한다.
- CH01 이후의 게임 진행은 후속 마일스톤에서 구현한다.

