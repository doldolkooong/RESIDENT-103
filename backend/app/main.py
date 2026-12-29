from contextlib import asynccontextmanager

import httpx
from fastapi import FastAPI
from fastapi.exceptions import RequestValidationError

from app.api.v1.routes import router
from app.core.errors import GameError, handle_error, handle_validation_error
from app.db.session import engine


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with httpx.AsyncClient() as client:
        app.state.client = client
        yield
    await engine.dispose()


app = FastAPI(
    title="RESIDENT-103 API",
    description="Psychological Horror Investigation Game",
    version="0.1.0",
    lifespan=lifespan,
)

app.include_router(router)
app.add_exception_handler(GameError, handle_error)
app.add_exception_handler(RequestValidationError, handle_validation_error)
app.add_exception_handler(Exception, handle_error)


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    return {
        "status": "healthy",
        "service": "resident-103",
    }
