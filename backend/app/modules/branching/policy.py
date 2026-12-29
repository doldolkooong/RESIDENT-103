from app.engine import rules
from app.engine.content import catalog, load
from app.engine.world import World

RESIDENTS = ("jeongsuk", "dohyun", "seoyun")


def cooperative(world: World, name: str):
    policy = load("branch_rules")["cooperation"][name]
    evidence = world.state.evidence
    if not set(policy["requires_evidence"]) <= evidence:
        return False
    if not set(policy["requires_flags"]) <= world.state.flags:
        return False
    if policy.get("any_evidence") and not evidence.intersection(policy["any_evidence"]):
        return False
    if name == "seoyun" and "seoyun_promise_broken" in world.state.flags:
        return False
    return name in world.people and world.people[name].trust >= 0


def manager_ready(world: World):
    policy = load("branch_rules")["manager_offer"]
    return (
        set(policy["requires_evidence"]) <= world.state.evidence
        and set(policy["requires_flags"]) <= world.state.flags
        and not world.state.flags.intersection(policy["flags_none"])
        and world.people["manager"].trust >= 0
    )


def core_complete(world: World):
    routes = load("branch_rules")["core_events"].get(world.chapter)
    if not routes:
        return True
    return (
        set(routes[world.route]) <= world.completed
        or f"fallback_{world.chapter}" in world.completed
    )


def needs_fallback(world: World):
    if core_complete(world):
        return False
    if world.route == "A":
        return "seoyun_promise_broken" in world.state.flags or any(
            world.people[name].trust < 0 for name in ("seoyun", "jeongsuk") if name in world.people
        )
    if world.route == "C":
        return (
            world.chapter == "CH02"
            and "yujin_contact_blocked" in world.state.flags
            or world.chapter == "CH03"
            and "dohyun" in world.people
            and world.people["dohyun"].trust < 0
        )
    return False


def chapter_ready(world: World):
    requirements = catalog("chapters")[world.chapter]["requirements"]
    choices = requirements.get("route_choice_any")
    return (
        world.state.chapter < 5
        and set(requirements["evidence"]) <= world.state.evidence
        and set(requirements.get("common", [])) <= world.completed
        and (not choices or world.completed.intersection(choices))
        and core_complete(world)
        and (world.chapter != "CH04" or "recontact" in world.completed)
    )


def resident_offer(world: World, event: str):
    index = int(event[1]) - 1
    name = RESIDENTS[index]
    if world.location != catalog("characters")[name]["home_location"]:
        return False
    if name not in world.people or not cooperative(world, name):
        return False

    shown = world.people[name].shown
    if event.startswith("V"):
        return (
            world.state.status in {rules.Status.MARKED, rules.Status.ERASING}
            and world.state.votes[index] == rules.Vote.SIGNED
            and {"E24", "E25"} <= shown
        )
    return {"E28", "E29"} <= shown and rules.HOUSEHOLDS[index] not in world.state.yujin_recognitions


def analog_access(world: World):
    if world.location == "L11":
        return "archive_accessible" in world.state.flags
    return world.location in {"L02", "L07"} and "yujin_contact_blocked" not in world.state.flags
