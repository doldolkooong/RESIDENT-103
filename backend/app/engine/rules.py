"""Trusted-domain reference for Scenario Bible V1.2; not a public API."""

from dataclasses import dataclass, replace
from enum import StrEnum


class RuleError(ValueError):
    pass


class Status(StrEnum):
    NORMAL = "NORMAL"
    MARKED = "MARKED"
    ERASING = "ERASING"
    CANCELLED = "CANCELLED"
    ERASED = "ERASED"
    LAPSED = "LAPSED"


class Stage(StrEnum):
    NONE = "NONE"
    NAME = "NAME"
    RELATION = "RELATION"
    SPACE_RECORD = "SPACE_RECORD"


class Vote(StrEnum):
    PENDING = "PENDING"
    SIGNED = "SIGNED"
    REFUSED = "REFUSED"
    WITHDRAWN = "WITHDRAWN"


class Action(StrEnum):
    COLLECTIVE = "collective"
    SACRIFICE = "sacrifice"
    MANAGER = "manager"
    EXIT = "exit"
    WAIT = "wait"


HOUSEHOLDS = ("201", "202", "203")


@dataclass(frozen=True)
class State:
    chapter: int = 0
    status: Status = Status.NORMAL
    stage: Stage = Stage.NONE
    votes: tuple[Vote, Vote, Vote] = (Vote.PENDING,) * 3
    evidence: frozenset[str] = frozenset()
    flags: frozenset[str] = frozenset()
    # Only the explicitly confirmed Yujin target, not votes against the player.
    yujin_recognitions: frozenset[str] = frozenset()
    midnight_committed: bool = False
    ending: str | None = None
    final_action: Action | None = None
    dawn_exit: bool = False
    # Trusted final-action transaction sets this target only for F02.
    candidate_target: str | None = None
    # Immutable first inspection; current votes are projected separately.
    e25_snapshot: tuple[Vote, Vote, Vote] | None = None


def _require(condition: bool, message: str) -> None:
    if not condition:
        raise RuleError(message)


def validate_state(state: State) -> None:
    """Defensive invariants for trusted persisted states, not an API authorization layer."""
    _require(0 <= state.chapter <= 5, "Invalid chapter")
    _require(
        isinstance(state.status, Status) and isinstance(state.stage, Stage), "Invalid state enum"
    )
    _require(
        len(state.votes) == 3 and all(isinstance(v, Vote) for v in state.votes), "Invalid votes"
    )
    signed = state.votes.count(Vote.SIGNED)
    if state.status in (Status.ERASING, Status.ERASED):
        _require(signed == 3 and state.stage != Stage.NONE, "Active case inconsistent")
    else:
        _require(signed < 3 and state.stage == Stage.NONE, "Inactive case inconsistent")
    if state.status == Status.NORMAL:
        _require(all(v == Vote.PENDING for v in state.votes), "Votes without case")
    if state.status == Status.CANCELLED:
        _require(
            signed == 2 and state.votes.count(Vote.WITHDRAWN) == 1, "Cancelled case inconsistent"
        )
    if state.status in (Status.ERASED, Status.LAPSED):
        _require(state.midnight_committed, "Terminal state before midnight")
    _require(state.yujin_recognitions <= frozenset(HOUSEHOLDS), "Invalid recognition household")
    _require(not (state.ending and not state.midnight_committed), "Ending before midnight")
    if state.dawn_exit:
        _require(
            state.midnight_committed
            and state.ending is None
            and state.final_action == Action.WAIT
            and state.status not in (Status.ERASING, Status.ERASED),
            "Invalid dawn state",
        )
    if state.e25_snapshot is not None:
        _require(
            len(state.e25_snapshot) == 3 and all(isinstance(v, Vote) for v in state.e25_snapshot),
            "Invalid snapshot",
        )


def capture_e25(state: State) -> State:
    """Server after S41 delivers the actual notice and roster."""
    validate_state(state)
    _require(
        state.chapter in (4, 5) and state.status != Status.NORMAL and not state.midnight_committed,
        "E25 unavailable",
    )
    if state.e25_snapshot is not None:
        return state
    return replace(state, e25_snapshot=state.votes, evidence=state.evidence | {"E25"})


def advance_erasure(state: State) -> State:
    """Call from the ordered authored H12/H13 fixed events; never a wall-clock timer."""
    validate_state(state)
    _require(
        state.chapter in (4, 5) and state.status == Status.ERASING and not state.midnight_committed,
        "No active erasure",
    )
    nxt = {Stage.NAME: Stage.RELATION, Stage.RELATION: Stage.SPACE_RECORD}
    _require(state.stage in nxt, "No next stage")
    return replace(state, stage=nxt[state.stage])


def e15_available(state: State) -> bool:
    validate_state(state)
    return (
        state.chapter in (4, 5)
        and state.status == Status.ERASING
        and state.stage == Stage.SPACE_RECORD
        and "E14" in state.evidence
        and not state.midnight_committed
    )


def recognize_yujin(state: State, household: str, *, authorized: bool) -> State:
    """M1-M3 only after server validates per-NPC evidence and voluntary consent."""
    validate_state(state)
    _require(authorized is True and household in HOUSEHOLDS, "Recognition not authorized")
    _require(
        state.chapter in (4, 5)
        and not state.midnight_committed
        and {"E28", "E29"} <= state.evidence,
        "Recognition unavailable",
    )
    return replace(state, yujin_recognitions=state.yujin_recognitions | {household})


def mark_player(state: State) -> State:
    """Called by server after the actual manager-document event."""
    validate_state(state)
    _require(
        state.chapter == 3 and state.status == Status.NORMAL and not state.midnight_committed,
        "Cannot open deletion case",
    )
    return replace(state, status=Status.MARKED)


def record_vote(state: State, household: str, vote: Vote) -> State:
    """Only called after the server confirms an authorized NPC action."""
    validate_state(state)
    _require(
        state.chapter in (4, 5) and not state.midnight_committed, "Vote outside active chapter"
    )
    _require(state.status in (Status.MARKED, Status.ERASING), "Case is not open")
    _require(household in HOUSEHOLDS and isinstance(vote, Vote), "Invalid vote")
    index = HOUSEHOLDS.index(household)
    previous = state.votes[index]
    allowed = {Vote.PENDING: (Vote.SIGNED, Vote.REFUSED), Vote.SIGNED: (Vote.WITHDRAWN,)}
    _require(vote in allowed.get(previous, ()), "Invalid vote transition")
    votes = tuple(vote if i == index else v for i, v in enumerate(state.votes))
    status = state.status
    stage = state.stage
    if status == Status.ERASING and vote == Vote.WITHDRAWN:
        status = Status.CANCELLED
        stage = Stage.NONE
    elif votes.count(Vote.SIGNED) == 3:
        status = Status.ERASING
        stage = Stage.NAME
    return replace(state, votes=votes, status=status, stage=stage)


def yujin_restored(state: State) -> bool:
    validate_state(state)
    return {"E28", "E29"} <= state.evidence and set(HOUSEHOLDS) <= state.yujin_recognitions


def commit_final(state: State, action: Action) -> State:
    """Resolve one trusted final action; invalid actions leave state unchanged."""
    validate_state(state)
    _require(isinstance(action, Action), "Invalid final action")
    _require(state.chapter == 5 and state.ending is None, "Ending unavailable")
    if state.dawn_exit:
        _require(state.midnight_committed and action == Action.EXIT, "Exit at dawn required")
        return replace(state, ending="END-02", final_action=Action.EXIT, dawn_exit=False)
    _require(not state.midnight_committed, "Midnight already committed")
    _require(
        state.status in (Status.NORMAL, Status.MARKED, Status.ERASING, Status.CANCELLED),
        "Invalid pre-midnight status",
    )
    if state.status == Status.ERASING:
        _require(state.votes.count(Vote.SIGNED) == 3, "Inconsistent active case")
        _require(
            action in (Action.EXIT, Action.WAIT),
            "Cancel active erasure before completing this action",
        )
        return replace(
            state,
            status=Status.ERASED,
            stage=Stage.SPACE_RECORD,
            midnight_committed=True,
            ending="END-03",
            final_action=action,
        )
    flags = state.flags
    completed = {
        Action.COLLECTIVE: "collective_completed",
        Action.SACRIFICE: "sacrifice_completed",
        Action.MANAGER: "handover_completed",
    }
    # A final transaction cannot be committed under a different action.
    _require(
        not any(flag in flags and a != action for a, flag in completed.items()),
        "Conflicting completed final action",
    )
    ending = None
    if action == Action.COLLECTIVE:
        _require(
            yujin_restored(state) and "collective_completed" in flags,
            "Collective conditions not satisfied",
        )
        ending = "END-01"
    elif action == Action.SACRIFICE:
        _require(
            {"sacrifice_offer", "sacrifice_completed"} <= flags
            and state.candidate_target == "203"
            and "handover_completed" not in flags,
            "Sacrifice conditions not satisfied",
        )
        ending = "END-04"
    elif action == Action.MANAGER:
        _require(
            {
                "management_task_completed",
                "management_offer_received",
                "handover_completed",
                "manager_relationship_ok",
            }
            <= flags
            and "manager_betrayal_unresolved" not in flags
            and {"E21", "E22", "E23"} <= state.evidence
            and "sacrifice_completed" not in flags,
            "Management conditions not satisfied",
        )
        ending = "END-05"
    elif action == Action.EXIT:
        ending = "END-02"
    status = Status.LAPSED if state.status == Status.MARKED else state.status
    return replace(
        state,
        status=status,
        midnight_committed=True,
        final_action=action,
        ending=ending,
        dawn_exit=action == Action.WAIT,
    )
