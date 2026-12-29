import json
from functools import cache
from hashlib import sha256
from pathlib import Path

from app.core.errors import GameError

ROOT = Path(__file__).resolve().parents[2] / "server/scenario/kb"
MANIFEST = "339dbb169c1d6bd18f506dede6f2f6f7566335046ad58333fe2fdcb0385ecd1d"


@cache
def verify_release():
    try:
        manifest = (ROOT / "kb_manifest.json").read_bytes()
        if sha256(manifest).hexdigest() != MANIFEST:
            raise ValueError

        for item in json.loads(manifest)["files"]:
            data = (ROOT / item["path"]).read_bytes()
            if sha256(data).hexdigest() != item["sha256"]:
                raise ValueError
    except (OSError, ValueError):
        raise GameError("STORAGE_ERROR", "시나리오 파일을 확인해 주세요.", 503) from None


@cache
def load(name: str):
    verify_release()
    return json.loads((ROOT / "data" / f"{name}.json").read_text(encoding="utf-8"))


@cache
def lines(name: str):
    verify_release()
    records = (ROOT / "data" / f"{name}.jsonl").read_text(encoding="utf-8").splitlines()
    return tuple(json.loads(line) for line in records if line.strip())


@cache
def catalog(name: str):
    rows = load(name)
    result = {row["id"]: row for row in rows}
    if len(result) != len(rows):
        raise ValueError(f"{name} ID 중복")
    return result
