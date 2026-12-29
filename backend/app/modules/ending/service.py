from dataclasses import replace

from app.engine.content import catalog
from app.engine.world import World
from app.modules.horror.service import event, horror
from server.scenario.kb.reference import rules


def finish(world: World, key: str, events: list):
    action = {
        "F01": rules.Action.COLLECTIVE,
        "F02": rules.Action.SACRIFICE,
        "F03": rules.Action.MANAGER,
        "F04": rules.Action.EXIT,
        "F05": rules.Action.WAIT,
    }[key]
    state = world.state
    if key == "F01":
        state = replace(state, flags=state.flags | {"collective_completed"})
    if key == "F02":
        state = replace(state, flags=state.flags | {"sacrifice_completed"}, candidate_target="203")
    if key == "F03":
        state = replace(state, flags=state.flags | {"handover_completed"})

    world.state = rules.commit_final(state, action)
    world.time = "00:00"
    horror(world, events, "H16")
    if world.state.ending:
        events.append(event("ending_reached", **ending_view(world)))
    else:
        events.append(event("notification", text="동이 튼다. 공동현관을 나설 수 있다."))


def ending_view(world: World):
    if world.state.ending:
        row = catalog("ending_rules")[world.state.ending]
        return {"id": row["id"], "title": row["title"], "scenes": row["scenes"]}
