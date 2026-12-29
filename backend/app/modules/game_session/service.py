import asyncio
import json
from hashlib import sha256
from uuid import uuid4

from sqlalchemy import select

from app.core.errors import GameError
from app.db.models import DialogueTurn, GameSession, Operation, Player
from app.db.session import sessions
from app.engine.actions import SCENES
from app.engine.game import perform, public_state
from app.engine.world import World
from app.modules.checkpoint.service import restore, save, save_board
from app.modules.dialogue.supervisor import opening, respond

locks = [asyncio.Lock() for _ in range(256)]


def view(session):
    world = World.model_validate(session.world)
    return public_state(world, session.session_id, session.player_alias, session.revision)


async def create(player_id, alias, key):
    alias = alias or "204호 입주민"
    async with sessions.begin() as db:
        await db.scalar(select(Player).filter_by(player_id=player_id).with_for_update())
        previous = await db.scalar(
            select(GameSession).filter_by(player_id=player_id, creation_id=key)
        )
        if previous:
            if previous.player_alias != alias:
                raise GameError("IDEMPOTENCY_CONFLICT", "다른 요청에 사용된 ID입니다.")
            return public_state(World(), previous.session_id, alias, 0)
        session = GameSession(
            session_id=uuid4(),
            player_id=player_id,
            creation_id=key,
            revision=0,
            player_alias=alias,
            world=World().model_dump(mode="json"),
            investigation={"revision": 0, "nodes": [], "edges": [], "notes": []},
        )
        db.add(session)
        return view(session)


async def owned(db, player_id, session_id, lock=False):
    query = select(GameSession).filter_by(session_id=session_id, player_id=player_id)
    session = await db.scalar(query.with_for_update() if lock else query)
    if not session:
        raise GameError("SESSION_NOT_FOUND", "게임 세션을 찾을 수 없습니다.", 404)
    return session


async def check(db, session, request, fingerprint, kind):
    previous = await db.get(Operation, (session.session_id, request.request_id))
    if previous:
        if previous.fingerprint != fingerprint:
            raise GameError("IDEMPOTENCY_CONFLICT", "다른 요청에 사용된 ID입니다.")
        return previous.result

    revision = session.investigation["revision"] if kind == "board" else session.revision
    if revision != request.expected_revision:
        raise GameError("REVISION_CONFLICT", "게임 상태가 변경되었습니다.")
    return None


def record_turn(db, session, world, messages, selection, usage):
    world.history.append(session.revision)
    db.add(
        DialogueTurn(
            session_id=session.session_id,
            revision=session.revision,
            npc_id=messages[-1]["npc_id"],
            messages={"items": messages},
            selection=selection,
            usage=usage,
        )
    )


async def update_game(db, session, world, kind, request, checkpoint_id, turn):
    events = []
    if kind == "action":
        events = perform(world, request.action.type, request.action.target_id, session.player_alias)
        if any(item["type"] == "dialogue_started" for item in events):
            turn = ([opening(world)], {}, {})
    elif kind == "restore":
        world = await restore(db, session, checkpoint_id)

    session.revision += 1
    if turn:
        record_turn(db, session, world, *turn)
    session.world = world.model_dump(mode="json")
    state = public_state(world, session.session_id, session.player_alias, session.revision)
    if kind == "restore":
        return state
    result = {"state": state, "events": events}
    if kind == "dialogue":
        result["message"] = turn[0][-1]
        result["suggested_actions"] = [
            {
                "type": "confirm",
                "target_id": key,
                "label": SCENES[key][1]
                if key in SCENES
                else "서명 철회 접수"
                if key.startswith("V")
                else "205호 거주 사실 확인 접수",
            }
            for key in turn[1]["proposed_event_ids"]
        ]
    return result


async def execute(player_id, session_id, kind, request, checkpoint_id=None, client=None):
    payload = [kind, str(checkpoint_id), request.model_dump(mode="json")]
    fingerprint = sha256(json.dumps(payload, sort_keys=True).encode()).hexdigest()
    async with locks[session_id.int % len(locks)]:
        turn = None
        if kind == "dialogue":
            async with sessions() as db:
                session = await owned(db, player_id, session_id)
                previous = await check(db, session, request, fingerprint, kind)
                if previous is not None:
                    return previous
                world = World.model_validate(session.world)
            # 외부 응답을 기다리는 동안 DB 연결과 행 잠금을 점유하지 않는다.
            turn = await respond(world, request, client)

        async with sessions.begin() as db:
            session = await owned(db, player_id, session_id, lock=True)
            previous = await check(db, session, request, fingerprint, kind)
            if previous is not None:
                return previous
            if kind != "dialogue":
                world = World.model_validate(session.world)

            if kind == "board":
                result = save_board(session, world, request)
            elif kind == "save":
                result = save(db, session, world)
            else:
                result = await update_game(db, session, world, kind, request, checkpoint_id, turn)

            db.add(
                Operation(
                    session_id=session_id,
                    request_id=request.request_id,
                    fingerprint=fingerprint,
                    result=result,
                )
            )
            return result
