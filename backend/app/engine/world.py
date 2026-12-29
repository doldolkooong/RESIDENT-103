from pydantic import BaseModel, Field

from app.engine.content import catalog, verify_release

verify_release()

from server.scenario.kb.reference import rules


class Relationship(BaseModel):
    trust: int = Field(default=0, ge=-100, le=100)
    emotion: str = "neutral"
    shown: set[str] = set()
    recent: list[dict] = []
    memories: dict[str, dict] = {}
    disclosures: set[str] = set()


class World(BaseModel):
    version: str = "1.2.0"
    state: rules.State = rules.State()
    location: str = "L01"
    time: str = "20:00"
    route: str | None = None
    pending_route: str | None = None
    contact: str | None = None
    visited: list[str] = ["L01"]
    completed: set[str] = {"P00"}
    evidence: dict[str, dict] = {}
    people: dict[str, Relationship] = {}
    pending: list[dict] = []
    history: list[int] = []
    document: dict = {}
    promise: set[str] = set()

    @property
    def chapter(self):
        return f"CH{self.state.chapter:02}"

    def person(self, name: str):
        return self.people.setdefault(name, Relationship())


def npc_id(name: str):
    return catalog("characters")[name]["asset_id"].upper()
