from dataclasses import replace

from app.core.errors import GameError
from app.engine import disclosure as context
from app.engine import rules
from app.engine.actions import can_confirm, contacts
from app.engine.content import catalog
from app.engine.world import World, npc_id
from app.modules.branching.policy import RESIDENTS, analog_access
from app.modules.dialogue.answers import act
from app.modules.dialogue.reactions import VOICES, reaction, vary_reply
from app.modules.memory.service import available, compact, recall
from app.modules.npc.profiles import profile

ALTERNATIVES = {
    "ACT-neighbor": ("SC-001", "LN-MEM028"),
    "ACT-recipient": ("LN-MEM025",),
    "ACT-footage": ("LN-MEM013",),
    "ACT-camera": ("LN-MEM013",),
}


def authorize(world: World, target: str):
    scene = world.pending[0] if world.pending else {}
    payload = scene.get("payload", {})
    if (
        scene.get("type") != "dialogue_started"
        or payload.get("npc_id") != target
        or payload.get("contact_method") == "first_contact_recording"
    ):
        raise GameError("NPC_NOT_AVAILABLE", "현재 대화할 수 없는 인물입니다.")
    if payload["scene_id"] == "P03":
        return "yujin"
    for name in contacts(world):
        if npc_id(name) == target:
            return name
    raise GameError("NPC_NOT_AVAILABLE", "대화가 종료되었습니다.")


def show_evidence(world: World, name: str, key: str):
    if key not in world.evidence or catalog("evidence")[key]["private_owner"] not in {None, name}:
        raise GameError("INVALID_ACTION", "제시할 수 없는 자료입니다.", 422)
    person = world.people[name]
    if key not in person.shown:
        person.trust = min(100, person.trust + 3)
    person.shown.add(key)
    flags = world.state.flags
    if key == "E28":
        flags |= {f"ledger_record_shown:{name}"}
    if name == "manager" and key in {"E22", "E23", "E26", "E28", "E29"}:
        flags |= {"manager_truth_context"}
    if (
        name == "seoyun"
        and {"E17", "E18"} <= person.shown
        and person.shown.intersection({"E10", "E19"})
        and "seoyun_promise_broken" not in flags
    ):
        flags |= {"seoyun_confession_context"}
    world.state = replace(world.state, flags=flags)


def allowed_lines(world: World, name: str):
    flags = world.state.flags
    offers = set()
    if name in RESIDENTS:
        index = RESIDENTS.index(name) + 1
        for prefix, tag in (("V", "withdrawal_offer"), ("M", "recognition_offer")):
            if can_confirm(world, f"{prefix}{index}"):
                offers.add(f"{prefix}{index}")
                flags |= {f"{tag}:{name}"}
    for key in ("T01", "T02", "R02", "R03"):
        if can_confirm(world, key):
            offers.add(key)
    if "T01" in offers:
        flags |= {"manager_offer_available"}

    turn = context.Turn(
        state=replace(world.state, flags=flags),
        npc_id=name,
        location_id=world.location,
        contact_authorized=True,
        actual_contact_mode=world.contact,
        shared_evidence=frozenset(world.people[name].shown),
        allowed_events=frozenset(offers),
        analog_access=analog_access(world),
        backup_analog_access=world.location == "L11",
    )
    rows = context.build_context(turn)["approved_lines"]
    return {line["id"]: line for line in rows if world.state.chapter or line["id"] != "LN-MEM026"}


def build_context(world: World, name: str, message: str, evidence_id: str | None):
    person = world.people[name]
    approved = allowed_lines(world, name)
    tags, memory = recall(person, message, approved)
    repeated = any(
        compact(item["claim"]) == compact(message) and available(item, approved)
        for item in person.recent
    )
    facts = profile(name)
    prompt = {
        "voice": facts["voice"],
        "attitude": facts["attitude"],
        "time": world.time,
        "place": catalog("locations")[world.location]["name"],
        "emotion": person.emotion,
        "relationship": "경계" if person.trust < 0 else "호의" if person.trust > 9 else "보통",
        "memory": memory,
        "topics": tags,
        "repeated": repeated,
    }
    safe = approved[f"SAFE-{name}"]
    weak = name == "yujin" and world.state.chapter >= 4 and not rules.yujin_restored(world.state)
    lost = approved.get(f"LOST-{name}")
    candidates = {}
    if weak:
        prompt["memory"] = []
    if evidence_id:
        if evidence_id == "E14":
            candidates = {key: approved[key] for key in ("SC-007", "SC-008") if key in approved}
            if candidates and "record" not in tags:
                tags.append("record")
        if not candidates:
            candidates = {
                key: row for key, row in approved.items() if key.startswith(f"RX-{evidence_id}-")
            }
    elif lost and (not person.recent or "identity" in tags):
        candidates[lost["id"]] = lost
    elif weak:
        line = approved.get("SC-021", safe)
        if person.recent and person.recent[-1]["line"] == "SC-021":
            line = act(
                "fading", "여보세요? …잠깐만요. 아까 하던 얘기가 생각이 안 나요.", ["SC-021"]
            )
        candidates[line["id"]] = line
    elif name == "seoyun" and "SC-014" in approved:
        line = approved["SC-014"]
        if "apology" in tags or "SC-015" in approved:
            line = approved.get("SC-015") or act(
                "repair", "미안하다는 말만으로는… 이번엔 정말 지켜 줄 수 있어요?"
            )
        candidates[line["id"]] = line
    else:
        line = reaction(name, person, prompt, message, approved)
        if (
            line["id"].startswith("ACT-")
            and person.recent
            and person.recent[-1].get("reply") == line["dialogue"]
        ):
            voice = VOICES[name]
            line = vary_reply(
                [item["reply"] for item in memory],
                "repeat",
                voice["repeat"],
                voice["guard"],
                voice["avoid"],
            )
        candidates[line["id"]] = line
        if line["id"] in {"SC-023", "LN-MEM037"} and not repeated and not line.get("sources"):
            for key in ("SC-023", "LN-MEM037"):
                if key in approved:
                    candidates.setdefault(key, approved[key])
        if line["id"] == "ACT-clarify":
            # 분류되지 않은 질문은 모델이 말투와 이전 주제에 맞춰 되묻도록 한다.
            for key in ("clarify", "avoid", "source"):
                row = act(key, VOICES[name][key])
                if row["dialogue"] not in [item["reply"] for item in memory]:
                    candidates.setdefault(row["id"], row)
            candidates[safe["id"]] = safe
        elif not repeated and not line.get("sources"):
            for key in ALTERNATIVES.get(line["id"], ()):
                if key in approved and key not in person.disclosures:
                    candidates[key] = approved[key]
    if not candidates:
        candidates[safe["id"]] = safe
    prompt["lines"] = [{"id": key, "text": row["dialogue"]} for key, row in candidates.items()]
    return prompt, candidates, next(iter(candidates.values()))
