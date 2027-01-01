from collections import defaultdict
from dataclasses import replace

from app.engine import rules
from app.engine.content import catalog
from app.engine.world import World
from app.modules.evidence.story import story

VOTES = {"PENDING": "미정", "SIGNED": "동의", "REFUSED": "거부", "WITHDRAWN": "철회"}


def collect(world: World, key: str, alias: str):
    state = world.state
    row = catalog("evidence")[key]
    values = defaultdict(str)
    if key in {"E01", "E04", "E08", "E28"}:
        values["player_alias"] = alias
    if key == "E09":
        values["game_date_minus_1"] = "게임 전날"
    if key == "E25":
        state = rules.capture_e25(state)
        values["votes"] = dict(zip(rules.HOUSEHOLDS, state.e25_snapshot))
        for house, vote in values["votes"].items():
            values[f"signature_{house}"] = VOTES[vote]

    text = row["canonical_display_text"]
    if key == "E14":
        text = row["variants"][world.contact]
        values["variant"] = world.contact

    text = text.format_map(values)
    image = None if key in {"E05", "E14", "E15", "E18", "E23"} else f"evidence/{key.lower()}"
    world.evidence[key] = {
        "evidence_id": key,
        "title": row["title"],
        "kind": row["kind"],
        "image_asset_id": image,
        "acquired_chapter_id": world.chapter,
        "acquired_game_time": world.time,
        "snapshot": {**values, "text": text},
        "overlay_values": dict(values),
    }
    world.state = replace(state, evidence=state.evidence | {key})


def evidence_view(world: World):
    for key, item in world.evidence.items():
        overlay = item["overlay_values"].copy()
        if world.state.stage != rules.Stage.NONE and key in {"E01", "E04", "E08"}:
            overlay["player_alias"] = ""
        if key == "E25":
            overlay["current_votes"] = {
                house: VOTES[vote] for house, vote in zip(rules.HOUSEHOLDS, world.state.votes)
            }
        snapshot = {**item["snapshot"], "story": story(key, world.evidence)}
        yield {**item, "snapshot": snapshot, "overlay_values": overlay}
