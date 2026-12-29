from uuid import uuid4

from fastapi import Request
from fastapi.responses import JSONResponse


class GameError(Exception):
    def __init__(self, code: str, message: str, status: int = 409):
        self.code = code
        self.message = message
        self.status = status


async def handle_error(request: Request, error: Exception):
    if not isinstance(error, GameError):
        error = GameError("INTERNAL_ERROR", "게임 처리 중 오류가 발생했습니다.", 500)

    return JSONResponse(
        status_code=error.status,
        content={
            "success": False,
            "error": {"code": error.code, "message": error.message},
            "meta": {"request_id": str(uuid4())},
        },
    )


async def handle_validation_error(request: Request, error: Exception):
    return await handle_error(
        request, GameError("VALIDATION_ERROR", "입력값을 확인해 주세요.", 422)
    )
