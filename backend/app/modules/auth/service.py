from collections import OrderedDict, deque
from datetime import UTC, datetime, timedelta
from time import monotonic
from uuid import UUID, uuid4

import jwt
from fastapi import Request, Response

from app.core.config import settings
from app.core.errors import GameError
from app.db.models import Player
from app.db.session import sessions

windows = OrderedDict()


def rate_limit(key: str):
    now = monotonic()
    window = windows.setdefault(key, deque())
    windows.move_to_end(key)
    while window and window[0] <= now - 60:
        window.popleft()
    if len(window) >= settings.requests_per_minute:
        raise GameError("RATE_LIMIT_EXCEEDED", "잠시 후 다시 시도해 주세요.", 429)
    window.append(now)
    if len(windows) > 10000:
        windows.popitem(last=False)


async def current_player(request: Request, response: Response) -> UUID:
    secret = settings.guest_secret.get_secret_value()
    if len(secret) < 32:
        raise GameError("UNAUTHORIZED", "게스트 인증 설정이 필요합니다.", 503)
    if request.method != "GET" and (
        request.headers.get("sec-fetch-site") == "cross-site"
        or request.headers.get("content-type", "").split(";")[0] != "application/json"
    ):
        raise GameError("SESSION_FORBIDDEN", "허용되지 않은 요청입니다.", 403)

    token = request.cookies.get("r103")
    if token:
        try:
            claims = jwt.decode(
                token,
                secret,
                algorithms=["HS256"],
                audience="resident103",
                options={"require": ["sub", "exp"]},
            )
            player_id = UUID(claims["sub"])
        except (ValueError, jwt.InvalidTokenError):
            raise GameError("UNAUTHORIZED", "게스트 인증을 확인해 주세요.", 401) from None
        rate_limit(str(player_id))
        return player_id

    if "session_id" in request.path_params:
        raise GameError("UNAUTHORIZED", "먼저 입주민을 등록해 주세요.", 401)

    rate_limit(request.client.host if request.client else "guest")
    player_id = uuid4()
    async with sessions.begin() as db:
        db.add(Player(player_id=player_id))
    expiry = datetime.now(UTC) + timedelta(days=30)
    token = jwt.encode(
        {"sub": str(player_id), "exp": expiry, "aud": "resident103"}, secret, algorithm="HS256"
    )
    response.set_cookie(
        "r103",
        token,
        httponly=True,
        secure=settings.secure_cookie,
        samesite="strict",
        expires=expiry,
    )
    return player_id
