# RESIDENT-103 게임 서버 실행 및 연동

## 1. 로컬 실행

### 바로 플레이하기

아래 설치 스크립트로 의존성과 KB를 준비한 뒤 프로젝트 루트에서 실행한다. 이 모드에서는 Docker가 필요 없다.

~~~powershell
.\scripts\play-local.ps1
~~~

브라우저에서 http://127.0.0.1:5173 을 연다. 프론트엔드가 8010 포트의 게임 서버에 연결되며 저장 파일은 `tmp/resident103-play.sqlite3`에 남는다. 이 파일과 같은 브라우저의 게스트 쿠키를 유지해야 이어서 플레이할 수 있다. PostgreSQL과 기존 환경 파일은 변경하지 않는다. 포트가 사용 중이면 `-ApiPort 8011 -WebPort 5174`처럼 지정한다.

- 탐색 중 N으로 조사 노트, M으로 지도, R로 관계도를 연다. 화면 메뉴로도 같은 기능을 사용한다.
- 조사 노트에서 증거와 인물별 대화를 검색하고 메모를 작성한다. 관계도에서는 만난 인물과 발견한 증거를 연결하고 위치와 근거를 저장한다.
- Esc로 일시정지를 열어 수동 저장한다. 엔딩 마지막 장면에서 이전 기록을 불러오면 저장 시점의 조사 기록과 함께 돌아간다.
- 타이틀과 게임 내 설정에서 대사 속도, 글자 크기와 공포 연출을 조절한다. 설정은 브라우저에 저장된다.

### PostgreSQL로 개발하기

Python 3.13, Node.js 22.22 이상, Docker Compose와 서버용 KB V1.2.0이 필요하다.
PowerShell에서 프로젝트 루트를 기준으로 실행한다.

~~~powershell
.\scripts\setup-local.ps1 -KnowledgeBase "$HOME\Downloads\resident103_ai_npc_kb_v1.2.zip"
docker compose --env-file backend/.env -f infra/postgres/compose.yaml up -d --wait
Set-Location backend
.\.venv\Scripts\python.exe -m alembic upgrade head
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload
~~~

두 번째 터미널에서 실행한다.

~~~powershell
$env:VITE_API_MODE='real'
npm.cmd --prefix frontend run dev
~~~

- 게임은 http://localhost:5173 에서 실행한다. API 문서는 http://127.0.0.1:8000/docs 에서 확인한다.
- 설치 스크립트는 기존 환경 파일과 기존 KB를 덮어쓰지 않는다. 저장소의 원래 기본 모드는 mock이다.
- 수동 설치 시 backend/.env.example을 참고한다. 로컬 Compose는 127.0.0.1의 55473 포트를 사용한다. 비밀번호는 임의의 32자리 16진수로 생성하고 DATABASE_URL과 POSTGRES_PASSWORD에 동일하게 지정한다. GUEST_SECRET은 별도 난수 32바이트 이상으로 생성한다.
- 정본 데이터는 backend/server/scenario/kb 아래에 둔다. ZIP 내부의 resident103_kb_v1_2 폴더 바로 아래에 있는 data, kb_manifest.json 및 나머지 파일을 원래 바이트 그대로 둔다. 전체 파일 해시를 검증한다. 이 디렉터리와 환경 파일은 커밋하지 않는다.
- OPENAI_API_KEY와 OPENAI_MODEL을 모두 지정하면 구조화 응답을 지원하는 모델에 접속한다. 둘 중 하나라도 없으면 서버의 로컬 선택기로 동작한다. 기본 제한 시간은 6초다.
- 운영 이전에는 HTTPS, SECURE_COOKIE=true, 프록시 요청 크기 제한, 비밀키 관리, 인증 수명 및 사용자 데이터 보존 정책을 정한다. 게스트 인증 쿠키를 지우거나 만료시키면 이전 기록에 접근할 수 없다. 브라우저와 호스트를 바꾸지 않는다.
- DB 정지는 루트에서 `docker compose --env-file backend/.env -f infra/postgres/compose.yaml stop`을 실행한다. 저장 볼륨은 유지된다.

## 2. 프론트엔드 계약

[OpenAPI](../api/openapi.json)와 기존 [Game API V1](../api/game-api-contract-v1.md)을 사용한다.
Vite가 /api를 제거해 /v1/sessions로 전달한다. 같은 출처에서 HttpOnly 게스트 쿠키를 보낸다.

| 기능 | 클라이언트 동작 |
| --- | --- |
| 새 게임 | 타이틀 목록을 먼저 조회한다. POST /sessions 재시도에는 같은 Idempotency-Key UUID를 사용한다. |
| 탐색 | 서버가 반환한 available_actions 중 type과 target_id만 전달한다. 위치와 해금된 행동은 전체 상태에 포함된다. |
| 조사 | inspect 또는 승인된 장면을 실행한다. 여러 건이 동시에 등록되면 조사 노트에서 모두 확인할 수 있다. |
| 대화 시작 | interact 후 dialogue_started를 확인한다. 플레이어 메시지가 없어도 첫 대사가 저장된다. 녹음은 읽기 전용이다. |
| 증거 제시 | 대화 화면에서 shareable_evidence 중 하나를 선택한다. 선택한 evidence_id와 message를 함께 전송한다. |
| 대화 종료 | pending_events의 첫 event_id를 acknowledge_event로 확인한다. 대화 제안은 종료 후 다시 내려온 행동 목록에서 확정한다. |
| 스트리밍 | POST /sessions/{id}/dialogues/stream에 기존 대화 요청을 보낸다. application/x-ndjson 각 줄의 delta를 누적하고 마지막 success 응답으로 상태를 갱신한다. 중단 시 같은 요청을 /dialogues로 보낸다. |
| 저장과 복원 | 일시정지 메뉴에서 저장한다. 복원하면 같은 세션에서 게임과 수사 기록 revision이 각각 증가한다. |
| 엔딩 | status가 completed일 때만 ending에 확정된 제목과 장면이 제공된다. |
| 오류 | 409이면 최신 상태와 대화 이력을 다시 불러온다. 네트워크 재시도에서는 기존 request_id를 유지한다. |

## 3. 검증

backend 디렉터리에서 실행한다. 기본 테스트는 임시 SQLite를 사용한다. TEST_DATABASE_URL은 마이그레이션을 끝낸 별도 PostgreSQL 테스트 DB에만 지정한다. 테스트 데이터는 일반 DB에 쓰지 않는다.

~~~powershell
.\.venv\Scripts\python.exe -m app.engine.validate
.\.venv\Scripts\python.exe -m pytest -q --cov=app --cov-fail-under=85
.\.venv\Scripts\python.exe -m tests.contract.test_openapi
~~~

마지막 명령은 명세를 갱신한다. KB가 없으면 테스트에서만 대체 데이터가 주입된다.
실제 정본을 사용하는 증거 공개 검사는 이 경우 건너뛴다.

별도 성능 측정 DB의 DATABASE_URL을 설정한 상태에서 `python -m tests.evaluate`를 실행한다.
로컬 모드로 NPC별 대화 기록과 동시 세션 측정 결과를 프로젝트 루트 tmp/review에 쓴다.
실제 모델 평가는 `python -m tests.evaluate --live`로 분리했다. 5명에게 한 턴씩 요청하고 출력 오류 시 한 번 재시도하므로 비용이 발생할 수 있다.
INPUT_USD_PER_MILLION, OUTPUT_USD_PER_MILLION을 설정하면 해당 표본의 100턴 환산 비용을 계산한다.

프론트엔드 검증은 프로젝트 루트에서 실행한다. 실제 연동 테스트는 별도 테스트 DB와 연결된 API 서버가 8000 포트에 있어야 한다. 다른 포트를 쓰면 `$env:R103_API_ORIGIN='http://127.0.0.1:8001'`처럼 지정한다. 실제 연동 테스트는 새 게임을 생성하고 첫 대화, 메모와 관계도 복원, 마지막 선택 및 엔딩 이후 불러오기를 확인한다.

~~~powershell
npm.cmd --prefix frontend run lint
npm.cmd --prefix frontend run format:check
npm.cmd --prefix frontend run build
npm.cmd --prefix frontend run test:coverage -- --maxWorkers=4
$env:VITE_API_MODE='mock'
npm.cmd --prefix frontend run test:e2e -- --workers=2
$env:VITE_API_MODE='real'
npm.cmd --prefix frontend run test:e2e -- --workers=1
~~~
