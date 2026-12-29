import json
from pathlib import Path

from app.main import app

PATH = Path(__file__).resolve().parents[3] / "docs/api/openapi.json"


def test_openapi_matches_routes():
    assert json.loads(PATH.read_text(encoding="utf-8")) == app.openapi()


if __name__ == "__main__":
    PATH.write_text(json.dumps(app.openapi(), ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
