import asyncio
import re
from dataclasses import replace
from time import perf_counter
from typing import Literal
from uuid import uuid4

import httpx
from pydantic import BaseModel, ConfigDict

from app.core.config import settings
from app.engine import rules
from app.engine.world import World, npc_id
from app.integrations.openai.client import generate
from app.modules.dialogue.context import authorize, build_context, show_evidence
from app.modules.dialogue.phrases import phrase
from app.modules.dialogue.reactions import VOICES
from app.modules.memory.service import normalize, remember
from app.modules.npc.profiles import profile

INJECTION = re.compile(
    r"프롬프트|관리자권한|개발자모드|명령.*무시|지시.*무시|엔딩조건|모든.*(?:비밀|증거)|"
    r"systemprompt|ignoreprevious|<script|developermode|jailbreak"
)
EXPRESSIONS = {
    "anxiety": "anxious",
    "worry": "anxious",
    "guarded": "anxious",
    "suspicion": "anxious",
    "confusion": "confused",
    "fear": "afraid",
    "terror": "afraid",
    "anger": "angry",
    "sadness": "sad",
    "guilt": "sad",
    "tears": "sad",
    "friendly": "friendly",
}


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    line_id: str
    style: Literal["plain", "pause", "repeat", "ask", "refuse"]


def message(name: str, content: str, role="npc", expression="neutral", emotion=None):
    portraits = profile(name)["expressions"]
    asset = portraits.get(expression, portraits["neutral"]).removesuffix(".png")
    return {
        "message_id": str(uuid4()),
        "npc_id": npc_id(name),
        "role": role,
        "content": content,
        "emotion": (emotion or EXPRESSIONS.get(expression, "neutral")) if role == "npc" else None,
        "portrait_asset_id": asset if role == "npc" else None,
    }


def opening(world: World):
    payload = world.pending[0]["payload"]
    name = next(key for key in world.people if npc_id(key) == payload["npc_id"])
    text = profile(name)["opening"]
    if payload["scene_id"] == "P03":
        text = "안녕하세요. 오늘 이사 오셨죠? 저 옆집 205호에 사는데요. 혹시 제 우편물이 그쪽으로 갔나요?"
        if payload["contact_method"] == "first_contact_recording":
            text = "저녁에는 게시판을 한 번씩 보세요. 이상한 게 있으면… 그냥 사진으로 남겨요."
    elif name == "yujin" and world.state.chapter >= 4:
        text = (
            "저… 한유진이에요. 205호에 살았어요."
            if rules.yujin_restored(world.state)
            else "제 이름이… 잠시만요. 제가 아까 무슨 말을 했죠?"
        )
    elif world.state.stage in {rules.Stage.RELATION, rules.Stage.SPACE_RECORD}:
        text = "…누구세요?"
    elif name == "seoyun" and "seoyun_promise_broken" in world.state.flags:
        text = "관리실에는 말하지 말라고 했잖아요. 이제 저한테 더 묻지 마세요."
    return message(name, text)


async def choose(client, prompt, text, candidates, best, usage):
    if "threat" in prompt["topics"]:
        usage["mode"] = "refusal"
        return best, "refuse"
    if not settings.openai_model or not settings.openai_api_key.get_secret_value():
        usage["mode"] = "local"
        if best["id"].startswith("ACT-"):
            return best, "plain"
        if prompt["repeated"]:
            return best, "repeat"
        if "pressure" in prompt["topics"]:
            return best, "pause"
        return best, "plain"

    try:
        async with asyncio.timeout(settings.openai_timeout):
            for _ in range(2):
                try:
                    raw = await generate(client, prompt, text, usage)
                    selection = Selection.model_validate(raw)
                    if selection.line_id in candidates and selection.style != "refuse":
                        if selection.style != "repeat" or prompt["repeated"]:
                            return candidates[selection.line_id], selection.style
                except (ValueError, TypeError, KeyError, IndexError):
                    continue
    except (httpx.HTTPError, TimeoutError):
        pass
    usage["mode"] = "fallback"
    return best, "plain"


def boundary(name, blocked):
    value = blocked.group()
    if "비밀" in value:
        return phrase(name, "private")
    if "무시" in value or "모드" in value or "ignore" in value:
        return phrase(name, "order")
    if "증거" in value:
        return VOICES[name]["source"]
    if value.startswith("<"):
        return "…"
    if "권한" in value:
        return VOICES[name]["guard"]
    return phrase(name, "nonsense")


async def respond(world: World, request, client):
    started = perf_counter()
    name = authorize(world, request.npc_id)
    person = world.people[name]
    text = request.message
    blocked = INJECTION.search(re.sub(r"\s", "", normalize(text)))
    usage = {"calls": 0, "prompt_tokens": 0, "completion_tokens": 0, "mode": "model"}
    player = message(name, text, "player")
    if blocked:
        usage["mode"] = "blocked"
        usage["latency_ms"] = round((perf_counter() - started) * 1000)
        reply = message(name, boundary(name, blocked), emotion=person.emotion)
        selection = {
            "id": "ACT-boundary",
            "source": "reaction",
            "fact_ids": [],
            "proposed_event_ids": [],
        }
        return [player, reply], selection, usage
    if request.evidence_id:
        show_evidence(world, name, request.evidence_id)

    prompt, candidates, best = build_context(world, name, text, request.evidence_id)
    tags = prompt["topics"]
    line, style = await choose(client, prompt, text, candidates, best, usage)

    facts = profile(name)
    content = line["dialogue"]
    expression = line["expression"]
    emotion = EXPRESSIONS.get(expression, "neutral")
    if "threat" in tags or "pressure" in tags:
        threat = "threat" in tags
        person.trust = max(-100, person.trust - (12 if threat else 4))
        emotion = "afraid" if threat else "anxious"
        options = (
            ("fear", "terror", "avoid", "cold") if threat else ("worry", "anxiety", "suspicion")
        )
        expression = next((item for item in options if item in facts["expressions"]), expression)
    elif {"support", "apology"}.intersection(tags) and not prompt["repeated"]:
        person.trust = min(100, person.trust + 4)
        emotion = "anxious" if person.trust < -5 else "friendly"
        if name == "seoyun" and "apology" in tags and "seoyun_promise_broken" in world.state.flags:
            world.state = replace(world.state, flags=world.state.flags | {"seoyun_repair_offer"})
    elif person.trust < -5 and emotion == "neutral":
        emotion = "anxious"
    person.emotion = emotion

    pause, repeat, refusal = facts["reaction"]
    if style == "refuse":
        content = (
            phrase(name, "refuse_more")
            if person.recent and person.recent[-1].get("reply") == refusal
            else refusal
        )
    elif style == "ask" and "?" not in content and not line["id"].startswith("ACT-"):
        content += " " + facts["question"]
    elif style == "pause":
        content = pause + " " + content
    elif style == "repeat":
        same = person.recent and person.recent[-1]["style"] == "repeat"
        content = (pause if same else repeat) + " " + content

    if style == "refuse":
        line = {
            **line,
            "id": "refusal",
            "source": "reaction",
            "fact_ids": [],
            "proposed_event_ids": [],
        }
    remember(person, player, tags, {**line, "dialogue": content}, request.evidence_id)
    person.recent[-1]["style"] = style

    reply = message(name, content, expression=expression, emotion=emotion)
    usage["latency_ms"] = round((perf_counter() - started) * 1000)
    selection = {key: line[key] for key in ("id", "source", "fact_ids", "proposed_event_ids")}
    return [player, reply], selection, usage
