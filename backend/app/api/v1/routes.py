import asyncio
import json
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, Header, Request
from fastapi.responses import StreamingResponse
from sqlalchemy import select

from app.api.v1 import schemas as dto
from app.db.models import Checkpoint, DialogueTurn, GameSession
from app.db.session import sessions
from app.engine import content
from app.modules.auth.service import current_player

router = APIRouter(prefix="/v1/sessions", tags=["Game"])
PlayerId = Annotated[UUID, Depends(current_player)]


def service():
    content.verify_release()
    from app.modules.game_session import service

    return service


def success(data, request_id=None):
    return {"success": True, "data": data, "meta": {"request_id": str(request_id or uuid4())}}


@router.post("", status_code=201)
async def create_session(
    body: dto.CreateSession,
    player: PlayerId,
    idempotency_key: UUID | None = Header(None),
) -> dto.Success[dto.GameState]:
    key = idempotency_key or uuid4()
    return success(await service().create(player, body.player_alias, key), key)


@router.get("")
async def list_sessions(player: PlayerId) -> dto.Success[list[dto.GameState]]:
    async with sessions() as db:
        rows = await db.scalars(
            select(GameSession).filter_by(player_id=player).order_by(GameSession.created_at)
        )
        return success([service().view(row) for row in rows])


@router.get("/{session_id}")
async def get_session(session_id: UUID, player: PlayerId) -> dto.Success[dto.GameState]:
    async with sessions() as db:
        return success(service().view(await service().owned(db, player, session_id)))


@router.post("/{session_id}/actions")
async def perform_action(
    session_id: UUID, body: dto.ActionRequest, player: PlayerId
) -> dto.Success[dto.ActionResponse]:
    return success(await service().execute(player, session_id, "action", body), body.request_id)


@router.get("/{session_id}/dialogues")
async def list_dialogues(session_id: UUID, player: PlayerId) -> dto.Success[list[dto.Message]]:
    async with sessions() as db:
        session = await service().owned(db, player, session_id)
        revisions = set(session.world["history"])
        turns = await db.execute(
            select(DialogueTurn.revision, DialogueTurn.messages)
            .filter_by(session_id=session_id)
            .order_by(DialogueTurn.revision)
        )
        return success([item for rev, row in turns if rev in revisions for item in row["items"]])


@router.post("/{session_id}/dialogues")
async def send_dialogue(
    session_id: UUID,
    body: dto.DialogueRequest,
    player: PlayerId,
    request: Request,
) -> dto.Success[dto.DialogueResponse]:
    result = await service().execute(
        player, session_id, "dialogue", body, client=request.app.state.client
    )
    return success(result, body.request_id)


@router.post(
    "/{session_id}/dialogues/stream",
    response_class=StreamingResponse,
    responses={200: {"content": {"application/x-ndjson": {}}}},
)
async def stream_dialogue(
    session_id: UUID, body: dto.DialogueRequest, player: PlayerId, request: Request
):
    result = await send_dialogue(session_id, body, player, request)
    verified = dto.Success[dto.DialogueResponse].model_validate(result)

    async def stream():
        text = verified.data.message.content
        for index in range(0, len(text), 4):
            yield json.dumps({"delta": text[index : index + 4]}, ensure_ascii=False) + "\n"
            await asyncio.sleep(0.035)
        yield verified.model_dump_json() + "\n"

    return StreamingResponse(
        stream(),
        media_type="application/x-ndjson",
        headers={"X-Accel-Buffering": "no", "Cache-Control": "no-store"},
    )


@router.get("/{session_id}/checkpoints")
async def list_checkpoints(
    session_id: UUID, player: PlayerId
) -> dto.Success[list[dto.CheckpointInfo]]:
    async with sessions() as db:
        await service().owned(db, player, session_id)
        rows = await db.scalars(
            select(Checkpoint.details)
            .filter_by(session_id=session_id)
            .order_by(Checkpoint.created_at.desc())
        )
        return success(rows.all())


@router.post("/{session_id}/checkpoints")
async def save_checkpoint(
    session_id: UUID, body: dto.Revision, player: PlayerId
) -> dto.Success[dto.CheckpointInfo]:
    return success(await service().execute(player, session_id, "save", body), body.request_id)


@router.post("/{session_id}/checkpoints/{checkpoint_id}/restore")
async def restore_checkpoint(
    session_id: UUID,
    checkpoint_id: UUID,
    body: dto.Revision,
    player: PlayerId,
) -> dto.Success[dto.GameState]:
    return success(
        await service().execute(player, session_id, "restore", body, checkpoint_id), body.request_id
    )


@router.get("/{session_id}/investigation")
async def get_investigation(session_id: UUID, player: PlayerId) -> dto.Success[dto.Investigation]:
    async with sessions() as db:
        session = await service().owned(db, player, session_id)
        return success(session.investigation)


@router.put("/{session_id}/investigation")
async def save_investigation(
    session_id: UUID,
    body: dto.InvestigationRequest,
    player: PlayerId,
) -> dto.Success[dto.Investigation]:
    return success(await service().execute(player, session_id, "board", body), body.request_id)
