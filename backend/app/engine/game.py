from dataclasses import replace
from uuid import uuid4

from app.core.errors import GameError
from app.engine import rules
from app.engine.actions import CONTACTS, available_actions, contacts
from app.engine.content import catalog
from app.engine.world import World, npc_id
from app.modules.branching.policy import RESIDENTS, chapter_ready, cooperative
from app.modules.ending.service import ending_view, finish
from app.modules.evidence.service import collect, evidence_view
from app.modules.horror.service import event, horror
from app.modules.location.service import location_view

TIMES = {
    "P02": "20:10",
    "P03": "20:15",
    "P04": "20:25",
    "P05": "20:30",
    "S13": "20:50",
    "S29": "21:55",
    "S39": "23:05",
    "S42": "23:25",
}
SCARES = {
    "P02": "H01",
    "P04": "H03",
    "C22": "H05",
    "S29": "H04",
    "A22": "H06",
    "A32": "H07",
    "C31": "H08",
    "S41": "H10",
}


def public_state(world: World, session_id, alias: str, revision: int):
    return {
        "session_id": str(session_id),
        "scenario_version": world.version,
        "revision": revision,
        "status": "completed" if world.state.ending else "active",
        "player": {"alias": alias},
        "chapter": {"id": world.chapter, "title": catalog("chapters")[world.chapter]["title"]},
        "game_time": world.time,
        "location": location_view(world),
        "available_actions": list(available_actions(world)),
        "evidence": list(evidence_view(world)),
        "discovered_npcs": [npc_id(name) for name in world.people],
        "discovered_locations": world.visited,
        "pending_events": world.pending,
        "ending": ending_view(world),
    }


def advance(world: World, events: list):
    if not chapter_ready(world):
        raise GameError("ACTION_NOT_AVAILABLE", "아직 이동할 수 없습니다.")
    world.route = world.pending_route or world.route
    world.pending_route = None
    world.state = replace(world.state, chapter=world.state.chapter + 1)
    world.time = catalog("chapters")[world.chapter]["start"]
    events.append(event("chapter_changed", chapter_id=world.chapter))
    if world.chapter == "CH05":
        horror(world, events, "H15")


def open_scene(world: World, events: list, kind: str, **payload):
    scene = event(kind, **payload)
    world.pending.append(scene)
    events.append(scene)


def begin_contact(world: World, events: list, target: str):
    if target in CONTACTS:
        name = "yujin"
        world.contact = "door_open" if target == "first_contact_door" else "intercom_only"
        world.time = max(world.time, TIMES["P03"])
    else:
        name = next(name for name in contacts(world) if npc_id(name) == target)
        if name == "yujin" and world.chapter == "CH03":
            horror(world, events, "H09")

    world.person(name)
    shareable = [
        key for key in world.evidence if catalog("evidence")[key]["private_owner"] in {None, name}
    ]
    open_scene(
        world,
        events,
        "dialogue_started",
        scene_id="P03" if target in CONTACTS else "conversation",
        npc_id=npc_id(name),
        name=catalog("characters")[name]["name"],
        contact_method=target,
        shareable_evidence=shareable,
    )


def resolve_votes(world: World, events: list):
    for name, house in zip(RESIDENTS, rules.HOUSEHOLDS):
        vote = rules.Vote.REFUSED if cooperative(world, name) else rules.Vote.SIGNED
        world.state = rules.record_vote(world.state, house, vote)
        world.document["decisions"][house] = vote
    if world.state.status == rules.Status.ERASING:
        horror(world, events, "H11")


def confirm(world: World, key: str, alias: str, events: list):
    row = catalog("chapter_events")[key]
    world.completed.add(key)
    world.time = max(world.time, TIMES.get(key, world.time))
    flags = world.state.flags | set(row["sets_flags"])

    if row["pending_route"] and world.state.chapter <= 2:
        world.pending_route = row["pending_route"]
    if key in {"B22", "R04"}:
        flags |= {"manager_relationship_ok"}
    if key == "A23":
        world.promise = {"E17", "E18"}
    if key == "R01":
        flags -= {"seoyun_cooperating", "seoyun_confession_context", "seoyun_repair_offer"}
        world.person("seoyun").trust = -25
    if key == "R02":
        flags -= {"seoyun_promise_broken", "seoyun_repair_offer"}
        world.person("seoyun").trust = 0
        world.promise.clear()
    if key == "I20":
        flags |= {"notice20_delivered"}
    world.state = replace(world.state, flags=flags)

    if key == "S39":
        world.state = rules.mark_player(world.state)
        world.document = {"id": str(uuid4()), "target": "204", "day": 0, "decisions": {}}
    if key == "S42":
        resolve_votes(world, events)
    if key.startswith("V"):
        house = rules.HOUSEHOLDS[int(key[1]) - 1]
        world.state = rules.record_vote(world.state, house, rules.Vote.WITHDRAWN)
        world.document["decisions"][house] = rules.Vote.WITHDRAWN
        if world.state.status == rules.Status.CANCELLED:
            horror(world, events, "H14")
    if key.startswith("M"):
        house = rules.HOUSEHOLDS[int(key[1]) - 1]
        world.state = rules.recognize_yujin(world.state, house, authorized=True)
    if key.startswith("F"):
        finish(world, key, events)
    if key in {"C23", "S44"}:
        begin_contact(world, events, "NPC04")
    if key in {"T01", "T02"}:
        begin_contact(world, events, "NPC05")

    for evidence_id in row["grants_evidence"]:
        if evidence_id not in world.evidence:
            collect(world, evidence_id, alias)
            events.append(event("evidence_acquired", evidence_id=evidence_id))
    if key in SCARES:
        horror(world, events, SCARES[key])
    if key == "C22":
        horror(world, events, "H04")
    if {"P03", "P04"} <= world.completed:
        horror(world, events, "H02")


def acknowledge(world: World, events: list, alias: str):
    scene = world.pending.pop(0)["payload"]["scene_id"]
    if scene in {"P03", "P05"}:
        confirm(world, scene, alias, events)
        if scene == "P05":
            advance(world, events)
    if scene.startswith("fallback_"):
        world.completed.add(scene)


def perform(world: World, kind: str, target: str, alias: str):
    if not any(
        item["type"] == kind and item["target_id"] == target for item in available_actions(world)
    ):
        if kind == "move":
            raise GameError("LOCATION_LOCKED", "현재 이동할 수 없는 장소입니다.")
        raise GameError("ACTION_NOT_AVAILABLE", "현재 실행할 수 없는 행동입니다.")

    events = []
    if kind == "move":
        world.location = target
        if target not in world.visited:
            world.visited.append(target)
        events.append(event("location_changed", location_id=target))
        if target == "L02" and world.state.stage == rules.Stage.SPACE_RECORD:
            horror(world, events, "H13")
    elif kind == "interact":
        begin_contact(world, events, target)
    elif kind == "acknowledge_event":
        acknowledge(world, events, alias)
    elif target == "advance":
        advance(world, events)
    elif target == "notice":
        world.state = replace(world.state, flags=world.state.flags | {"notice20_delivered"})
        open_scene(
            world,
            events,
            "cinematic_started",
            scene_id="NOTICE-03",
            text=catalog("notices")["NOTICE-03"]["text"],
        )
    elif target == "common_scene":
        notice = "NOTICE-02" if world.chapter == "CH02" else "NOTICE-03"
        open_scene(
            world,
            events,
            "cinematic_started",
            scene_id=f"fallback_{world.chapter}",
            text=catalog("notices")[notice]["text"],
        )
    elif target == "recontact":
        world.completed.add(target)
        open_scene(
            world,
            events,
            "cinematic_started",
            scene_id=target,
            text="201호, 202호, 203호. 자정 전까지 다시 찾아갈 수 있다.",
        )
    elif target == "distortion":
        world.state = rules.advance_erasure(world.state)
        if world.state.stage == rules.Stage.RELATION:
            horror(world, events, "H12")
            for person in world.people.values():
                person.shown.clear()
                person.memories.clear()
                person.disclosures.clear()
                person.recent.clear()
                person.trust = 0
                person.emotion = "neutral"
            flags = {
                item for item in world.state.flags if not item.startswith("ledger_record_shown:")
            }
            world.state = replace(world.state, flags=frozenset(flags))
    else:
        if kind in {"inspect", "request_assistance"}:
            evidence = catalog("evidence")[target.removeprefix("assist_")]
            target = evidence["acquisition_event_ids"][0]
        confirm(world, target, alias, events)

    if world.chapter == "CH00" and world.location == "L02" and not world.pending:
        if {"P01", "P02", "P03", "P04"} <= world.completed:
            world.time = TIMES["P05"]
            open_scene(
                world,
                events,
                "cinematic_started",
                scene_id="P05",
                text="20:30  ·  인터폰에 다시 불이 들어온다.",
            )
    rules.validate_state(world.state)
    return events
