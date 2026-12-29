import os
from tempfile import TemporaryDirectory

import pytest
from fastapi.testclient import TestClient

temp = TemporaryDirectory()
os.environ["DATABASE_URL"] = os.getenv(
    "TEST_DATABASE_URL", f"sqlite+aiosqlite:///{temp.name}/test.sqlite3"
)
os.environ["GUEST_SECRET"] = "pytest-only-" * 4
os.environ["REQUESTS_PER_MINUTE"] = "10000"
os.environ["OPENAI_API_KEY"] = ""

from app.db.models import Base
from app.db.session import engine
from app.engine import content
from app.main import app


@pytest.fixture(scope="session", autouse=True)
def scenario():
    if content.ROOT.exists() and not os.getenv("TEST_SYNTHETIC_CONTENT"):
        content.verify_release()
        yield
        return

    # 공개 CI에서만 테스트용 장소와 최소 이벤트를 주입한다. 서버는 KB 없이는 실행하지 않는다.
    from tests.fixtures.scenario import data

    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(content, "verify_release", lambda: None)
        patch.setattr(content, "load", data.__getitem__)
        patch.setattr(content, "lines", data.__getitem__)
        yield


@pytest.fixture(scope="session")
def client():
    async def setup():
        if engine.dialect.name == "sqlite":
            async with engine.begin() as connection:
                await connection.run_sync(Base.metadata.create_all)

    with TestClient(app) as api:
        api.portal.call(setup)
        yield api
