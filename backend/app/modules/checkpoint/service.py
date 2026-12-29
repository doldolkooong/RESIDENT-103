from datetime import UTC, datetime
from uuid import uuid4

from sqlalchemy import select

from app.core.errors import GameError
from app.db.models import Checkpoint
from app.engine.world import World, npc_id


def save(db, session, world: World):
    key = uuid4()
    details = {
        "checkpoint_id": str(key),
        "session_id": str(session.session_id),
        "schema_version": 1,
        "scenario_version": world.version,
        "revision": session.revision,
        "created_at": datetime.now(UTC).isoformat().replace("+00:00", "Z"),
        "chapter_id": world.chapter,
        "location_id": world.location,
        "game_time": world.time,
    }
    db.add(
        Checkpoint(
            checkpoint_id=key,
            session_id=session.session_id,
            details=details,
            world=session.world,
            investigation=session.investigation,
        )
    )
    return details


async def restore(db, session, checkpoint_id):
    checkpoint = await db.scalar(
        select(Checkpoint).filter_by(
            session_id=session.session_id,
            checkpoint_id=checkpoint_id,
        )
    )
    if not checkpoint:
        raise GameError("CHECKPOINT_NOT_FOUND", "저장 기록을 찾을 수 없습니다.", 404)
    if (
        checkpoint.details["schema_version"] != 1
        or checkpoint.world["version"] != session.world["version"]
    ):
        raise GameError("SAVE_VERSION_UNSUPPORTED", "지원하지 않는 저장 버전입니다.")

    session.investigation = {
        **checkpoint.investigation,
        "revision": session.investigation["revision"] + 1,
    }
    return World.model_validate(checkpoint.world)


def save_board(session, world: World, request):
    nodes = {item.id for item in request.nodes}
    references = {
        "npc": {npc_id(name) for name in world.people},
        "evidence": world.state.evidence,
        "note": {None},
    }
    if (
        any(
            len({item.id for item in items}) != len(items)
            for items in (request.nodes, request.edges, request.notes)
        )
        or any(node.reference_id not in references[node.type] for node in request.nodes)
        or any(
            edge.source not in nodes
            or edge.target not in nodes
            or edge.source == edge.target
            or not set(edge.evidence_ids) <= world.state.evidence
            for edge in request.edges
        )
    ):
        raise GameError("VALIDATION_ERROR", "유효하지 않은 관계 또는 증거입니다.", 422)
    session.investigation = {
        **request.model_dump(include={"nodes", "edges", "notes"}),
        "revision": session.investigation["revision"] + 1,
    }
    return session.investigation
