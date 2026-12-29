from typing import Annotated, Generic, Literal, TypeVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, FiniteFloat, field_validator

T = TypeVar("T")
Key = Annotated[str, Field(min_length=1, max_length=100)]
EvidenceId = Annotated[str, Field(pattern=r"^E(0[1-9]|[12][0-9]|30)$")]
NpcId = Annotated[str, Field(pattern=r"^NPC0[1-5]$")]


class RequestBody(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True, str_max_length=2000)

    @field_validator("*")
    @classmethod
    def validate_text(cls, value):
        if isinstance(value, str) and "\x00" in value:
            raise ValueError("허용되지 않는 문자입니다.")
        return value


class CreateSession(RequestBody):
    player_alias: str = Field(default="", max_length=20)


class Revision(RequestBody):
    request_id: UUID
    expected_revision: int = Field(ge=0, strict=True)


class Action(RequestBody):
    type: Literal[
        "move", "inspect", "interact", "confirm", "acknowledge_event", "request_assistance"
    ]
    target_id: Key


class ActionRequest(Revision):
    action: Action


class DialogueRequest(Revision):
    npc_id: NpcId
    message: str = Field(min_length=1, max_length=1000)
    evidence_id: EvidenceId | None = None


class Position(RequestBody):
    x: FiniteFloat
    y: FiniteFloat


class Node(RequestBody):
    id: Key
    type: Literal["npc", "evidence", "note"]
    reference_id: Key | None
    position: Position
    label: str = Field(max_length=200)


class Edge(RequestBody):
    id: Key
    source: Key
    target: Key
    label: str = Field(max_length=200)
    evidence_ids: list[EvidenceId] = Field(max_length=30)
    memo: str = Field(max_length=2000)


class Note(RequestBody):
    id: Key
    content: str = Field(max_length=2000)


class Board(RequestBody):
    nodes: list[Node] = Field(max_length=100)
    edges: list[Edge] = Field(max_length=200)
    notes: list[Note] = Field(max_length=100)


class InvestigationRequest(Board, Revision):
    pass


class Investigation(Board):
    revision: int


class AvailableAction(Action):
    label: str


class Event(BaseModel):
    event_id: UUID
    type: str
    payload: dict


class Evidence(BaseModel):
    evidence_id: EvidenceId
    title: str
    kind: Literal["required", "branch", "hidden"]
    image_asset_id: str | None
    acquired_chapter_id: str
    acquired_game_time: str
    snapshot: dict
    overlay_values: dict


class Ending(BaseModel):
    id: str
    title: str
    scenes: list[str]


class GameState(BaseModel):
    session_id: UUID
    scenario_version: str
    revision: int
    status: Literal["active", "completed"]
    player: dict[str, str]
    chapter: dict[str, str]
    game_time: str
    location: dict[str, str]
    available_actions: list[AvailableAction]
    evidence: list[Evidence]
    discovered_npcs: list[NpcId]
    discovered_locations: list[str]
    pending_events: list[Event]
    ending: Ending | None


class Message(BaseModel):
    message_id: UUID
    npc_id: NpcId
    role: Literal["player", "npc"]
    content: str
    emotion: str | None
    portrait_asset_id: str | None


class ActionResponse(BaseModel):
    state: GameState
    events: list[Event]


class DialogueResponse(ActionResponse):
    message: Message
    suggested_actions: list[AvailableAction]


class CheckpointInfo(BaseModel):
    checkpoint_id: UUID
    session_id: UUID
    schema_version: Literal[1]
    scenario_version: str
    revision: int
    created_at: str
    chapter_id: str
    location_id: str
    game_time: str


class Success(BaseModel, Generic[T]):
    success: Literal[True] = True
    data: T
    meta: dict[str, UUID]
