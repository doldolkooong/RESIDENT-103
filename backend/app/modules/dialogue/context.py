from dataclasses import replace

from app.core.errors import GameError
from app.engine.actions import can_confirm, contacts
from app.engine.content import catalog
from app.engine.world import World, npc_id
from app.modules.branching.policy import RESIDENTS, analog_access
from app.modules.memory.service import normalize, recall, topics
from app.modules.npc.profiles import profile
from server.scenario.kb.reference import context, rules


def authorize(world: World, target: str):
    scene = world.pending[0] if world.pending else {}
    payload = scene.get("payload", {})
    if (
        scene.get("type") != "dialogue_started" or payload.get("npc_id") != target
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
        name == "seoyun" and {"E17", "E18"} <= person.shown
        and person.shown.intersection({"E10", "E19"}) and "seoyun_promise_broken" not in flags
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
        state=replace(world.state, flags=flags), npc_id=name,
        location_id=world.location, contact_authorized=True,
        actual_contact_mode=world.contact, shared_evidence=frozenset(world.people[name].shown),
        allowed_events=frozenset(offers), analog_access=analog_access(world),
        backup_analog_access=world.location == "L11",
    )
    rows = context.build_context(turn)["approved_lines"]
    return {line["id"]: line for line in rows}


def build_context(world: World, name: str, message: str, evidence_id: str | None):
    person = world.people[name]
    approved = allowed_lines(world, name)
    tags, memory = recall(person, message, approved)
    repeated = any(normalize(item["claim"]) == normalize(message) for item in person.recent)
    facts = profile(name)

    def score(line):
        key = line["id"]
        matches = set(tags).intersection(topics(line["dialogue"]))
        value = len(matches) * 4
        if "identity" in tags and ("저는 " in line["dialogue"] or "이름" in line["dialogue"]):
            value += 3
        if evidence_id and key.startswith(f"RX-{evidence_id}-"):
            value += 30
        if evidence_id == "E14" and key in {"SC-007", "SC-008"}:
            value += 40
        if key.startswith("LOST-") and not person.recent and not evidence_id:
            value += 25
        if key.startswith("SAFE-"):
            value += 1
        if key in person.disclosures:
            value -= 1
        return value

    ranked = sorted(approved.values(), key=score, reverse=True)
    safe = approved[f"SAFE-{name}"]
    candidates = [row for row in ranked if row != safe][:7] + [safe]
    if evidence_id:
        candidates = [row for row in candidates if score(row) >= 20] or [safe]
    prompt = {
        "voice": facts["voice"], "attitude": facts["attitude"],
        "time": world.time, "place": catalog("locations")[world.location]["name"],
        "emotion": person.emotion, "relationship": "경계" if person.trust < 0 else "호의" if person.trust > 9 else "보통",
        "memory": memory, "topics": tags, "repeated": repeated,
        "lines": [{"id": row["id"], "text": row["dialogue"]} for row in candidates],
    }
    best = max(candidates, key=score)
    return prompt, {row["id"]: row for row in candidates}, best if score(best) > 0 else safe
