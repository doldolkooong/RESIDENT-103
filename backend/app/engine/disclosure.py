"""Server-side, fail-closed reference projection and strict dialogue selection.
Python 3.12+. Never construct Turn from a client or an LLM payload.
"""

from dataclasses import dataclass, field

from app.engine.content import catalog, lines
from app.engine.rules import Stage, State, Status, Vote, validate_state, yujin_restored

CHARACTERS = catalog("characters")
EVIDENCE = catalog("evidence")
MEMORIES = catalog("character_memories")
LINES = lines("dialogue_lines")
EVENTS = catalog("chapter_events")
LOCATIONS = set(catalog("locations"))


class ContextError(ValueError):
    pass


@dataclass(frozen=True)
class Turn:
    state: State
    npc_id: str
    location_id: str
    contact_authorized: bool = False
    shared_evidence: frozenset[str] = field(default_factory=frozenset)
    private_share_approved: frozenset[str] = field(default_factory=frozenset)
    allowed_events: frozenset[str] = field(default_factory=frozenset)
    actual_contact_mode: str | None = None
    analog_access: bool = False
    backup_analog_access: bool = False


def validate_turn(turn: Turn) -> None:
    validate_state(turn.state)
    if turn.npc_id not in CHARACTERS or turn.location_id not in LOCATIONS:
        raise ContextError("Unknown NPC or location")
    if turn.contact_authorized is not True or turn.state.midnight_committed:
        raise ContextError("Contact unavailable; use authored ending scene instead")
    if turn.actual_contact_mode not in (None, "door_open", "intercom_only"):
        raise ContextError("Invalid contact mode")
    if not turn.state.evidence <= EVIDENCE.keys():
        raise ContextError("Unknown acquired evidence")
    if not turn.shared_evidence <= turn.state.evidence:
        raise ContextError("Unacquired evidence cannot be shared")
    if not turn.private_share_approved <= turn.shared_evidence:
        raise ContextError("Invalid private share approval")
    if not turn.allowed_events <= EVENTS.keys():
        raise ContextError("Unknown proposal event")
    if any(EVIDENCE[e]["min_chapter"] > turn.state.chapter for e in turn.state.evidence):
        raise ContextError("Evidence from future chapter")
    if turn.npc_id == "yujin":
        if turn.location_id not in {"L02", "L07", "L11"} or turn.analog_access is not True:
            raise ContextError("Yujin requires a verified wired scene")
        if "yujin_contact_blocked" in turn.state.flags and turn.backup_analog_access is not True:
            raise ContextError("Primary circuit blocked")


def visible_evidence(turn: Turn) -> frozenset[str]:
    """Do not forward raw evidence/notes, even when verified as visible."""
    return frozenset(
        e
        for e in turn.shared_evidence
        if not EVIDENCE[e]["private_owner"]
        or EVIDENCE[e]["private_owner"] == turn.npc_id
        or e in turn.private_share_approved
    )


def relation_intact(state: State) -> bool:
    return not (
        state.status in (Status.ERASING, Status.ERASED)
        and state.stage in (Stage.RELATION, Stage.SPACE_RECORD)
    )


def gate_pass(gate: dict, turn: Turn, visible: frozenset[str]) -> bool:
    """Known gates only. An unsupported field fails closed."""
    allowed = {
        "min_chapter",
        "max_chapter",
        "shared_evidence",
        "any_shared",
        "flags_all",
        "flags_none",
        "restored",
        "player_relation_intact",
        "contact_mode",
        "omit_observation",
    }
    if gate.keys() - allowed:
        return False
    s = turn.state
    if not gate.get("min_chapter", 0) <= s.chapter <= gate.get("max_chapter", 5):
        return False
    if not set(gate.get("shared_evidence", [])) <= visible:
        return False
    if gate.get("any_shared") and not set(gate["any_shared"]) & visible:
        return False
    if not set(gate.get("flags_all", [])) <= s.flags or set(gate.get("flags_none", [])) & s.flags:
        return False
    if "restored" in gate and gate["restored"] != yujin_restored(s):
        return False
    if "player_relation_intact" in gate and gate["player_relation_intact"] != relation_intact(s):
        return False
    if "contact_mode" in gate and gate["contact_mode"] != turn.actual_contact_mode:
        return False
    return True


def proposal_available(event_id: str, turn: Turn) -> bool:
    """Small additional defensive check; NOT a replacement for authored event handlers."""
    if event_id not in turn.allowed_events:
        return False
    e = EVENTS[event_id]
    s = turn.state
    if e["min_chapter"] > s.chapter or not set(e["requires_evidence"]) <= s.evidence:
        return False
    if not set(e["requires_flags"]) <= s.flags:
        return False
    if event_id in {"V1", "V2", "V3"}:
        index = int(event_id[1]) - 1
        return s.status in (Status.MARKED, Status.ERASING) and s.votes[index] == Vote.SIGNED
    if event_id in {"M1", "M2", "M3"}:
        return str(200 + int(event_id[1])) not in s.yujin_recognitions
    if event_id == "T02":
        return "manager_relationship_ok" in s.flags and "manager_betrayal_unresolved" not in s.flags
    return True


def build_context(turn: Turn) -> dict:
    """Only current, approved lines enter the selection prompt. No global story dump."""
    validate_turn(turn)
    visible = visible_evidence(turn)
    memories = {
        mid: m
        for mid, m in MEMORIES.items()
        if m["npc_id"] == turn.npc_id and gate_pass(m["gate"], turn, visible)
    }
    active_facts = {m["fact_id"] for m in memories.values()}
    available = []
    for line in LINES:
        if line["npc_id"] != turn.npc_id or not gate_pass(line["gate"], turn, visible):
            continue
        if line.get("memory_rule_id") and line["memory_rule_id"] not in memories:
            continue
        if not set(line["fact_ids"]) <= active_facts:
            continue
        # An unavailable proposal also suppresses the corresponding acceptance line.
        if not all(proposal_available(e, turn) for e in line["proposed_event_ids"]):
            continue
        source = line["source"]
        if line.get("memory_rule_id"):
            source = memories[line["memory_rule_id"]]["source"]
        available.append(
            {
                key: line[key]
                for key in (
                    "id",
                    "dialogue",
                    "intent",
                    "expression",
                    "fact_ids",
                    "proposed_event_ids",
                )
            }
            | {"source": source}
        )
    # Numeric chapter or hidden world truth is unnecessary in the prompt. Voice is nonsecret.
    # Yujin's weakened self-identity is never reintroduced through profile metadata.
    return {
        "voice": CHARACTERS[turn.npc_id]["voice"],
        "approved_lines": available,
        "fallback_id": "SAFE-" + turn.npc_id,
    }
