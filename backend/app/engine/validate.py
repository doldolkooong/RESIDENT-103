from app.engine.actions import SCENES
from app.engine.content import catalog, load
from app.modules.location.service import CONNECTIONS
from server.scenario.kb.reference.context import LINES


def validate():
    events = catalog("chapter_events")
    locations = catalog("locations")
    evidence = catalog("evidence")
    characters = catalog("characters")
    facts = catalog("world_facts")
    if set(CONNECTIONS) != locations.keys() or not set(SCENES) <= events.keys():
        raise ValueError("장소 또는 행동 참조 오류")

    reachable = {"L01"}
    for _ in locations:
        for key in tuple(reachable):
            reachable.update(CONNECTIONS[key])
    if reachable != locations.keys():
        raise ValueError("도달할 수 없는 장소입니다.")

    for item in evidence.values():
        if not set(item["location_ids"]) <= locations.keys():
            raise ValueError(item["id"])
        for key in item["acquisition_event_ids"]:
            if item["id"] not in events[key]["grants_evidence"]:
                raise ValueError(key)

    for line in LINES:
        if (
            line["npc_id"] not in characters or not set(line["fact_ids"]) <= facts.keys()
            or not set(line["proposed_event_ids"]) <= events.keys()
            or not set(line["gate"].get("shared_evidence", [])) <= evidence.keys()
        ):
            raise ValueError(line["id"])

    acquired = set()
    for index, chapter in enumerate(load("chapters")):
        if not set(chapter["event_ids"]) <= events.keys():
            raise ValueError(chapter["id"])
        for _ in evidence:
            for item in events.values():
                needed = set(item["requires_evidence"])
                grants = set(item["grants_evidence"])
                if not needed | grants <= evidence.keys():
                    raise ValueError(item["id"])
                if item["min_chapter"] <= index and needed <= acquired:
                    acquired.update(grants)
        if not set(chapter["requirements"]["evidence"]) <= acquired:
            raise ValueError(f"{chapter['id']} 필수 증거 획득 불가")
    if acquired != evidence.keys():
        raise ValueError("획득할 수 없는 증거가 있습니다.")


if __name__ == "__main__":
    validate()
