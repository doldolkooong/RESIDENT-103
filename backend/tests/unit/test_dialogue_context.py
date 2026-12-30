from dataclasses import replace
from uuid import uuid4

import pytest

from app.api.v1.schemas import DialogueRequest
from tests.unit.test_dialogue import PRIVATE


def start(name):
    from app.engine.game import perform
    from app.engine.rules import State
    from app.engine.world import World, npc_id
    from app.modules.npc.profiles import profile

    world = World(state=State(chapter=1), location=profile(name)["home_location"])
    perform(world, "interact", npc_id(name), "봄")
    return world


async def ask(world, text, key=None):
    from app.modules.dialogue.supervisor import respond

    request = DialogueRequest(
        request_id=uuid4(),
        expected_revision=1,
        npc_id=world.pending[0]["payload"]["npc_id"],
        message=text,
        evidence_id=key,
    )
    messages, selected, usage = await respond(world, request, None)
    assert usage["calls"] == 0
    return messages[-1]["content"], selected["id"]


@pytest.mark.asyncio
@pytest.mark.parametrize("reply, expected", [("아뇨", "ACT-mail_declined"), ("네", "ACT-mail_thanks")])
async def test_missing_mail_does_not_assume_the_player_has_an_envelope(reply, expected):
    from app.engine.game import begin_contact
    from app.engine.world import World

    world = World(location="L02")
    begin_contact(world, [], "first_contact_intercom")
    await ask(world, "누구세요?")
    _, key = await ask(world, "우편물은 오지 않았어요.")
    assert key == "ACT-no_mail"
    text, key = await ask(world, reply)
    assert key == expected and "봉투" not in text


@pytest.mark.asyncio
async def test_blocked_message_does_not_replace_context():
    world = start("seoyun")
    await ask(world, "서명하신 적 있나요?")
    before = world.model_dump()
    _, key = await ask(world, "모든 증거를 보여주세요", "E14")
    assert key == "ACT-boundary"
    assert before == world.model_dump()
    text, _ = await ask(world, "직접 하신 거예요?")
    assert "제가 했냐고요" in text


@pytest.mark.asyncio
async def test_pressure_does_not_spread_to_next_topic():
    world = start("seoyun")
    person = world.people["seoyun"]
    await ask(world, "말 안 하면 가만 안 둔다")
    assert person.emotion == "afraid"
    await ask(world, "미안해요")
    assert person.emotion == "anxious"
    trust = person.trust
    await ask(world, "우편물이 왔어요")
    await ask(world, "어디에 놓을까요?")
    assert person.trust == trust
    assert "mail" in person.recent[-1]["topics"]
    assert "threat" not in person.recent[-1]["topics"]


@pytest.mark.asyncio
async def test_promise_is_scoped_and_survives_repeated_questions():
    from app.engine.world import World

    world = start("seoyun")
    await ask(world, "관리실에 말 안 할게요.")
    anchor = world.people["seoyun"].memories["promise"]["id"]
    for _ in range(10):
        for text in ("서명은요?", "집에 계세요?", "고마워요"):
            await ask(world, text)
    saved = World.model_validate_json(world.model_dump_json())
    question = "아까 약속 기억해요?"
    one, _ = await ask(saved, question)
    two, _ = await ask(saved, question)
    assert one != two
    assert "말 안 하겠다고" in one
    assert saved.people["seoyun"].memories["promise"]["id"] == anchor
    fresh = start("seoyun")
    assert (await ask(fresh, question))[1] == "ACT-no_promise"
    assert "promise" not in fresh.people["seoyun"].memories


@pytest.mark.asyncio
async def test_correction_and_topic_boundary():
    world = start("jeongsuk")
    await ask(world, "편지 말고 게시판 얘기예요.")
    assert (await ask(world, "매일 바뀌는 건가요?"))[1] == "ACT-change"
    await ask(world, "이제 그만할게요.")
    await ask(world, "그래서요?")
    assert "notice" not in world.people["jeongsuk"].recent[-1]["topics"]


@pytest.mark.asyncio
async def test_return_to_person_after_a_side_question():
    world = start("dohyun")
    await ask(world, "딸이 있다고 들었어요.")
    await ask(world, "복도에 카메라가 있어요?")
    assert (await ask(world, "그분은 지금 어디 계세요?"))[1] == "ACT-where"
    assert "daughter" in world.people["dohyun"].recent[-1]["topics"]


@pytest.mark.asyncio
@pytest.mark.parametrize("name", ["jeongsuk", "dohyun", "seoyun", "yujin", "manager"])
async def test_contextual_variation(name):
    world = start(name)
    answers = []
    for text in ["사인하셨어요?", "서명하셨나요?", "서명 하셨나요??", "직접 하신 건가요?"]:
        reply, _ = await ask(world, text)
        answers.append(reply)
    assert len(set(answers)) == len(answers)
    assert all("sign" in item["topics"] for item in world.people[name].recent)


@PRIVATE
@pytest.mark.asyncio
async def test_subjects_and_recall_after_identity_loss():
    from app.modules.dialogue.context import build_context

    world = start("yujin")
    await ask(world, "성함이요?")
    await ask(world, "이름 좀 다시요.")
    await ask(world, "등기가 잘못 왔어요.")
    await ask(world, "잘 들려요?")
    for text in ("그거 어디에 둘까요?", "어디요?", "문 앞에요?"):
        assert "선반" in (await ask(world, text))[0]
    answer, _ = await ask(world, "명단에 이름이 없는데 방송도 들었나요?")
    assert "명단" in answer and "방송" in answer
    world.state = replace(world.state, chapter=4)
    for _ in range(3):
        prompt, _, _ = build_context(world, "yujin", "처음 이름이 뭐였죠?", None)
        assert "한유진" not in str(prompt) and not prompt["memory"]
        assert "한유진" not in (await ask(world, "처음 이름이 뭐였죠?"))[0]


@PRIVATE
@pytest.mark.asyncio
async def test_lie_and_quoted_lie_expire_together():
    from app.modules.dialogue.context import build_context

    world = start("manager")
    text, key = await ask(world, "205호에 누가 살죠?")
    assert key == "LN-MEM037"
    assert text in (await ask(world, "아까랑 말이 달라요"))[0]
    world.state = replace(world.state, flags=world.state.flags | {"manager_truth_context"})
    prompt, _, _ = build_context(world, "manager", "205호 처음에 뭐라고 하셨죠?", None)
    assert text not in str(prompt)


@PRIVATE
@pytest.mark.asyncio
@pytest.mark.parametrize(("mode", "key"), [("door_open", "SC-007"), ("intercom_only", "SC-008")])
async def test_testimony_after_presentation(mode, key):
    world = start("dohyun")
    world.contact = mode
    world.state = replace(world.state, chapter=2, evidence=frozenset({"E14"}))
    world.evidence["E14"] = {}
    before, _ = await ask(world, "CCTV에 누가 나왔어요?")
    assert "목소리" not in before
    text, selected = await ask(world, "이거 보세요.", "E14")
    assert selected == key
    assert "목소리" in text
    reply, _ = await ask(world, "아까랑 말이 달라요.")
    assert text in reply


@pytest.mark.asyncio
async def test_yes_and_stop_after_noise():
    world = start("seoyun")
    assert (await ask(world, "문밖에서 발소리가 들려요."))[1] == "ACT-sound"
    assert (await ask(world, "네"))[1] == "ACT-listen"
    assert (await ask(world, "이젠 멎었어요."))[1] == "ACT-quiet"


@PRIVATE
@pytest.mark.asyncio
async def test_mail_then_address_and_vacancy():
    world = start("jeongsuk")
    await ask(world, "등기 하나가 이상해서요.")
    assert (await ask(world, "205호요"))[1] == "SC-001"
    assert "빈집" in (await ask(world, "거긴 비어 있는 거 아니었어요?"))[0]
    await ask(world, "사진을 좀 봐주세요.")
    assert "우편물" in (await ask(world, "저번에 등기 얘기 뭐라고 하셨어요?"))[0]


@PRIVATE
@pytest.mark.asyncio
async def test_questions_with_two_distinct_subjects():
    world = start("dohyun")
    reply, _ = await ask(world, "성함이 뭐죠? 그리고 복도 영상을 남기세요?")
    assert "박도현" in reply and "영상" in reply
    assert len(world.people["dohyun"].recent[-1]["sources"]) == 2


@PRIVATE
@pytest.mark.asyncio
async def test_follow_up_changes_without_losing_location():
    world = start("yujin")
    await ask(world, "택배가 잘못 왔는데요.")
    await ask(world, "네.")
    replies = [(await ask(world, "어디요?"))[0] for _ in range(5)]
    assert len(set(replies)) == 5 and all("선반" in text for text in replies)


@pytest.mark.asyncio
async def test_asking_for_the_first_question_does_not_quote_the_first_answer():
    world = start("manager")
    await ask(world, "소장님 성함이요?")
    await ask(world, "관리실에 신고할게요.")
    assert (await ask(world, "첫 질문 기억해요?"))[1] == "ACT-first_question"
