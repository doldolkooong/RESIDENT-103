from app.engine.content import catalog
from app.engine.world import World
from server.scenario.kb.reference.rules import Stage

CONNECTIONS = {
    "L01": ["L02"],
    "L02": ["L01", "L03"],
    "L03": ["L02", "L04", "L05", "L06", "L07", "L08", "L09"],
    "L04": ["L03"],
    "L05": ["L03"],
    "L06": ["L03"],
    "L07": ["L03"],
    "L08": ["L03", "L12", "L11"],
    "L09": ["L03", "L12", "L11"],
    "L10": ["L12"],
    "L11": ["L08", "L09"],
    "L12": ["L08", "L09", "L10"],
}


def destinations(world: World):
    for location in CONNECTIONS[world.location]:
        if world.state.chapter == 0 and location not in {"L01", "L02", "L03"}:
            continue
        if location == "L11" and not (
            world.state.chapter >= 3 and "archive_accessible" in world.state.flags
        ):
            continue
        if location == "L01" and world.state.stage == Stage.SPACE_RECORD:
            continue
        yield location


def location_view(world: World):
    location = world.location
    variant = "normal"
    flags = world.state.flags
    if location in {"L03", "L07"}:
        if "door205_vanished" in flags:
            variant = "205_wall" if location == "L03" else "wall"
        elif "door205_plate_missing" in flags:
            variant = "no_plate"
    if location == "L05" and world.state.stage == Stage.SPACE_RECORD:
        variant = "monitor_glitch"

    return {
        "id": location,
        "name": catalog("locations")[location]["name"],
        "background_asset_id": f"bg/{location.lower()}_{variant}",
    }
