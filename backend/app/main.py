from fastapi import FastAPI

app = FastAPI(
    title="RESIDENT-103 API",
    description="Psychological Horror Investigation Game",
    version="0.1.0",
)


@app.get("/health", tags=["Health"])
async def health_check() -> dict[str, str]:
    return {
        "status": "healthy",
        "service": "resident-103",
    }