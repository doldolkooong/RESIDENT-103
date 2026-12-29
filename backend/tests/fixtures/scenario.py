"""Synthetic event graph for CI. Contains no story text, private memories or transcripts."""

import json
from pathlib import Path

from app.modules.npc.profiles import PROFILES

data = json.loads(Path(__file__).with_name("graph.json").read_text(encoding="utf-8"))

data["characters"] = []
data["locations"] = [{"id": f"L{i:02}", "name": str(i)} for i in range(1, 13)]
data["ending_rules"] = [{"id": f"END-{i:02}", "title": str(i), "scenes": []} for i in range(1, 6)]
data["character_secrets"] = []
data["character_memories"] = []
data["world_facts"] = []
data["dialogue_lines"] = []
data["notices"] = [{"id": f"NOTICE-{i:02}", "text": "test"} for i in range(1, 5)]
for i, name in enumerate(PROFILES, 1):
    asset = f"npc0{i}"
    data["characters"].append(
        {
            "id": name,
            "name": "한유진" if i == 4 else name,
            "voice": name,
            "home_location": "L10" if i == 5 else f"L0{i + 3}",
            "asset_id": asset,
            "expressions": {"neutral": f"npc/{asset}/{asset}_neutral.png"},
        }
    )
    data["character_secrets"].append({"npc_id": name})
    line = {
        "id": f"SAFE-{name}",
        "npc_id": name,
        "gate": {},
        "dialogue": "글쎄요.",
        "source": "test",
        "intent": "unknown",
        "expression": "neutral",
        "proposed_event_ids": [],
        "fact_ids": [],
    }
    data["dialogue_lines"].append(line)
    if i == 4:
        data["dialogue_lines"].append(
            {**line, "id": "identity", "dialogue": "제 이름은 한유진이에요."}
        )
    if name == "manager":
        data["dialogue_lines"].append(
            {
                **line,
                "id": "LN-MEM037",
                "dialogue": "거주자 확인 중입니다.",
                "source": "authorized_lie",
            }
        )

for item in data["evidence"]:
    item.update(
        title=item["id"],
        canonical_display_text="test",
        variants={"door_open": "A", "intercom_only": "B"},
    )
for item in data["chapters"]:
    item["title"] = item["id"]
