"""Run with python -m tests.evaluate against an isolated, migrated database."""

import argparse
import asyncio
import json
from pathlib import Path
from statistics import mean
from time import perf_counter
from uuid import UUID, uuid4

import httpx
from sqlalchemy import event, select

from app.api.v1.schemas import DialogueRequest
from app.core.config import settings
from app.db.models import DialogueTurn
from app.db.session import engine, sessions
from app.engine.content import catalog
from app.engine.game import perform
from app.engine.rules import State
from app.engine.world import World, npc_id
from app.main import app
from app.modules.dialogue.supervisor import respond

ROOT = Path(__file__).resolve().parent
QUESTIONS = (ROOT / "fixtures/questions.txt").read_text(encoding="utf-8").splitlines()
REPORT = ROOT.parents[1] / "tmp/review"


def write(name, data):
    (REPORT / name).write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")


async def conversation(name, questions, client):
    location = catalog("characters")[name]["home_location"]
    world = World(state=State(chapter=1), location=location, time="20:30")
    perform(world, "interact", npc_id(name), "봄")
    transcript = []
    for i, text in enumerate(questions):
        req = DialogueRequest(
            request_id=uuid4(), expected_revision=i, npc_id=npc_id(name), message=text
        )
        messages, selected, usage = await respond(world, req, client)
        transcript.append(
            {"turn": i + 1, "messages": messages, "selection": selected, "usage": usage}
        )
    return transcript


def summarize(name, transcript):
    answers = [row["messages"][1]["content"] for row in transcript]
    adjacent = sum(a == b for a, b in zip(answers, answers[1:]))
    print(name, len(answers), "서로 다른 답변", len(set(answers)), "연속 중복", adjacent)


def review_transcript():
    lines = ["# NPC 대화 검토본", "", "CH01 · 로컬 선택기 · 장면마다 대화 초기화", ""]
    for kind, title in (("review", "연속 질문"), ("extra", "추가 질문"), ("local", "공통 질문")):
        lines.extend([f"## {title}", ""])
        for name, character in catalog("characters").items():
            path = REPORT / f"{kind}-{name}.json"
            rows = json.loads(path.read_text(encoding="utf-8"))
            lines.extend([f"### {character['name']}", ""])
            for row in rows:
                player, npc = row["messages"]
                lines.extend(
                    [
                        f"**{row['turn']}.** {player['content'].replace('<', '&lt;')}",
                        "",
                        f"> {npc['content']}",
                        "",
                    ]
                )
    (REPORT / "dialogues.md").write_text("\n".join(lines), encoding="utf-8")


async def evaluate(live, dialogue_only=False):
    if live and not (settings.openai_model and settings.openai_api_key.get_secret_value()):
        raise SystemExit("OPENAI_MODEL과 OPENAI_API_KEY를 먼저 설정해 주세요.")
    if not live:
        settings.openai_model = ""
    REPORT.mkdir(parents=True, exist_ok=True)
    samples = []
    async with httpx.AsyncClient() as client:
        for name in catalog("characters"):
            transcript = await conversation(name, QUESTIONS[:1] if live else QUESTIONS, client)
            samples.extend(row["usage"] for row in transcript)
            write(f"{'live' if live else 'local'}-{name}.json", transcript)
            summarize(name, transcript)
        if not live:
            for kind in ("review", "extra"):
                scripts = (ROOT / f"fixtures/dialogue_{kind}.txt").read_text(encoding="utf-8")
                for script in scripts.strip().split("\n\n"):
                    name, *questions = script.splitlines()
                    transcript = await conversation(name, questions, client)
                    write(f"{kind}-{name}.json", transcript)
                    summarize(name, transcript)
            review_transcript()
    if live:
        if not all(sample["mode"] == "model" for sample in samples):
            raise SystemExit("모델 응답을 확정하지 못한 턴이 있습니다. 대화 로그를 확인해 주세요.")
        if (
            settings.input_usd_per_million is not None
            and settings.output_usd_per_million is not None
        ):
            unit_costs = [
                (
                    row["prompt_tokens"] * settings.input_usd_per_million
                    + row["completion_tokens"] * settings.output_usd_per_million
                )
                / 1_000_000
                for row in samples
            ]
            print("100턴 예상 비용(USD)", 100 * mean(unit_costs))
    elif not dialogue_only:
        await benchmark()


async def benchmark():
    queries = []
    delays = []
    timings = []
    clients = []

    @event.listens_for(engine.sync_engine, "before_cursor_execute")
    def count(*args):
        queries.append(1)

    async def setup():
        client = httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://test")
        clients.append(client)
        response = await client.post("/v1/sessions", json={})
        session_id = response.raise_for_status().json()["data"]["session_id"]
        url = "/v1/sessions/" + session_id
        for i, (kind, key) in enumerate(
            [
                ("inspect", "E01"),
                ("move", "L02"),
                ("inspect", "E02"),
                ("interact", "first_contact_door"),
            ]
        ):
            response = await client.post(
                url + "/actions",
                json={
                    "request_id": str(uuid4()),
                    "expected_revision": i,
                    "action": {"type": kind, "target_id": key},
                },
            )
            response.raise_for_status()
        return UUID(session_id)

    async def play(client, session_id):
        for i, text in enumerate(QUESTIONS[:25]):
            start = perf_counter()
            response = await client.post(
                f"/v1/sessions/{session_id}/dialogues",
                json={
                    "request_id": str(uuid4()),
                    "expected_revision": i + 4,
                    "npc_id": "NPC04",
                    "message": text,
                },
            )
            response.raise_for_status()
            timings.append((perf_counter() - start) * 1000)

    async with app.router.lifespan_context(app):
        sessions_created = await asyncio.gather(*(setup() for _ in range(4)))
        queries.clear()
        start = perf_counter()
        await asyncio.gather(*(play(client, key) for client, key in zip(clients, sessions_created)))
        elapsed = perf_counter() - start
        query_count = len(queries)
        async with sessions() as db:
            rows = await db.scalars(
                select(DialogueTurn.usage).where(
                    DialogueTurn.session_id.in_(sessions_created),
                    DialogueTurn.revision > 4,
                )
            )
            usage = list(rows)

        # ASGI 첫 본문 전송 시각을 측정한다. 브라우저 렌더링 및 네트워크는 제외한다.
        async def measured(scope, receive, send):
            start = perf_counter()

            async def record(message):
                if message["type"] == "http.response.body" and message.get("body") and not delays:
                    delays.append((perf_counter() - start) * 1000)
                await send(message)

            await app(scope, receive, record)

        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=measured),
            base_url="http://test",
            cookies=clients[0].cookies,
        ) as client:
            start = perf_counter()
            response = await client.post(
                f"/v1/sessions/{sessions_created[0]}/dialogues/stream",
                json={
                    "request_id": str(uuid4()),
                    "expected_revision": 29,
                    "npc_id": "NPC04",
                    "message": "이름이 뭐예요?",
                },
            )
            response.raise_for_status()
            stream_ms = (perf_counter() - start) * 1000

        for client in clients:
            await client.aclose()
        assert len(usage) == len(timings) == 100
        stats = {
            "database": engine.dialect.name,
            "mode": "local",
            "sessions": 4,
            "turns": len(timings),
            "mean_ms": mean(timings),
            "p95_ms": sorted(timings)[94],
            "generation_mean_ms": mean(item["latency_ms"] for item in usage),
            "sql_per_turn": query_count / len(timings),
            "turns_per_second": len(timings) / elapsed,
            "first_stream_body_ms": delays[0],
            "stream_total_ms": stream_ms,
            "calls": sum(item["calls"] for item in usage),
            "prompt_tokens": sum(item["prompt_tokens"] for item in usage),
            "completion_tokens": sum(item["completion_tokens"] for item in usage),
        }
        print(stats)
        write("benchmark.json", stats)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--live", action="store_true", help="NPC별 1턴 유료 평가")
    parser.add_argument("--dialogue-only", action="store_true", help="DB 벤치마크 생략")
    args = parser.parse_args()
    asyncio.run(evaluate(args.live, args.dialogue_only))
