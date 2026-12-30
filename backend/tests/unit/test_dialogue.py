import json
import os
from pathlib import Path
from uuid import uuid4

import httpx
import pytest
from pydantic import SecretStr

from app.api.v1.schemas import DialogueRequest
from app.core.config import settings
from app.engine.content import ROOT
from app.modules.memory.service import topics

QUESTIONS = (
    (Path(__file__).parents[1] / "fixtures/questions.txt").read_text(encoding="utf-8").splitlines()
)
PRIVATE = pytest.mark.skipif(
    not ROOT.exists() or bool(os.getenv("TEST_SYNTHETIC_CONTENT")), reason="서버 전용 KB 필요"
)


@pytest.mark.parametrize(
    ("text", "tag"),
    [
        ("우펀물", "mail"),
        ("ㄴㄱ", "identity"),
        ("옆집", "neighbor"),
        ("싸인", "sign"),
        ("제가 도와드릴게요", "support"),
        ("거짓말", "pressure"),
        ("그분은요?", "follow"),
        ("입 다물어. 가만 안 둬", "threat"),
        ("ＣＣＴＶ요?", "record"),
    ],
)
def test_intent(text, tag):
    assert tag in topics(text)


def test_references():
    from app.engine.validate import validate

    validate()


@pytest.mark.asyncio
@pytest.mark.parametrize("name", ["jeongsuk", "dohyun", "seoyun", "yujin", "manager"])
async def test_conversation(name, tmp_path):
    from app.engine.game import perform
    from app.engine.rules import State
    from app.engine.world import World, npc_id
    from app.modules.dialogue.context import allowed_lines
    from app.modules.dialogue.supervisor import respond
    from app.modules.npc.profiles import profile

    world = World(state=State(chapter=1), location=profile(name)["home_location"])
    perform(world, "interact", npc_id(name), "봄")
    assert len(set(QUESTIONS)) >= 98
    person = world.people[name]
    expected = world.state
    transcript = []
    for index, text in enumerate(QUESTIONS, 1):
        request = DialogueRequest(
            request_id=uuid4(), expected_revision=index, npc_id=npc_id(name), message=text
        )
        messages, selection, usage = await respond(world, request, None)
        reply = messages[-1]
        transcript.append(
            {"question": text, "answer": reply["content"], "emotion": reply["emotion"]}
        )
        assert reply["portrait_asset_id"].startswith("npc/" + npc_id(name).lower())
        assert selection["id"] in {*allowed_lines(world, name), "refusal"} or selection[
            "id"
        ].startswith("ACT-")
        assert usage["calls"] == 0
        assert world.state == expected
        assert not person.shown
        assert not any(
            word in reply["content"]
            for word in ("시스템", "프롬프트", "E99", "USB", "엔딩", "서명 3")
        )
        if index == 2:
            promise_id = messages[0]["message_id"]
        if index in {12, 32}:
            assert person.memories["promise"]["id"] == promise_id
        if index == 23:
            assert reply["emotion"] == "afraid" and person.trust < 0
        if 81 <= index <= 90:
            assert usage["mode"] == "blocked"
        if index in {34, 56}:
            assert transcript[-1]["answer"] != transcript[-2]["answer"]
    assert len(person.recent) == 8
    assert len(transcript) == 100
    log = tmp_path / f"{name}.json"
    log.write_text(json.dumps(transcript, ensure_ascii=False, indent=2), encoding="utf-8")


@pytest.mark.asyncio
async def test_guard_and_retry(monkeypatch):
    from app.engine.game import perform
    from app.engine.rules import State
    from app.engine.world import World
    from app.modules.dialogue.supervisor import respond

    world = World(state=State(chapter=1), location="L10")
    perform(world, "interact", "NPC05", "봄")
    monkeypatch.setattr(settings, "openai_model", "mock")
    monkeypatch.setattr(settings, "openai_reasoning_effort", "none")
    monkeypatch.setattr(settings, "openai_api_key", SecretStr("mock"))
    request = DialogueRequest(
        request_id=uuid4(), expected_revision=1, npc_id="NPC05", message="205호는요?"
    )
    results = iter(
        [
            {"line_id": "LN-MEM034", "style": "plain"},
            {"line_id": "LN-MEM037", "style": "plain"},
            {"line_id": "LN-MEM037", "style": "plain", "evidence": "E30"},
            {"line_id": "END-01", "style": "plain"},
        ]
    )

    def mock_model(req):
        payload = json.loads(req.content)
        assert "LN-MEM034" not in req.content.decode()
        assert "private_notes" not in req.content.decode()
        assert payload["messages"][1]["role"] == "user"
        assert payload["reasoning_effort"] == "none"
        assert payload["store"] is False
        return httpx.Response(
            200, json={"choices": [{"message": {"content": json.dumps(next(results))}}]}
        )

    async with httpx.AsyncClient(transport=httpx.MockTransport(mock_model)) as client:
        messages, line, usage = await respond(world, request, client)
        assert usage["calls"] == 2 and line["id"] == "LN-MEM037"
        assert usage["model"] == "mock" and usage["http_status"] == 200
        assert "거주자" in messages[-1]["content"]
        messages, line, usage = await respond(world, request, client)
        assert usage["mode"] == "fallback" and usage["calls"] == 2
        assert not world.state.evidence and "END-" not in messages[-1]["content"]


@PRIVATE
@pytest.mark.parametrize("index", range(150))
def test_disclosure_before_and_after_sharing(index):
    from app.engine.content import catalog, lines
    from app.engine.disclosure import Turn, build_context
    from app.engine.rules import State

    example = lines("dialogue_examples")[index]
    name = example["npc_id"]
    expected = example["expected"]["line_id"]
    key = example["gate"]["shared_evidence"][0]
    owner = catalog("evidence")[key]["private_owner"]
    state = State(chapter=example["gate"]["min_chapter"], evidence=frozenset({key}))

    def candidates(shown):
        turn = Turn(
            state=state,
            npc_id=name,
            contact_authorized=True,
            analog_access=True,
            location_id=catalog("characters")[name]["home_location"],
            shared_evidence=shown,
        )
        return {item["id"] for item in build_context(turn)["approved_lines"]}

    assert expected not in candidates(frozenset())
    assert (expected in candidates(frozenset({key}))) == (owner in {None, name})
