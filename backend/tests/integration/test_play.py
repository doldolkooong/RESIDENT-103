from concurrent.futures import ThreadPoolExecutor
from uuid import uuid4

import pytest


def request(revision=0, **values):
    return {"request_id": str(uuid4()), "expected_revision": revision, **values}


class Play:
    def __init__(self, client):
        self.client = client
        self.state = client.post("/v1/sessions", json={"player_alias": "봄"}).json()["data"]
        self.url = "/v1/sessions/" + self.state["session_id"]

    def post(self, path, **kwargs):
        body = request(self.state["revision"], **kwargs)
        response = self.client.post(self.url + path, json=body)
        assert response.status_code == 200, (body, response.text)
        return response.json()["data"]

    def run(self, steps):
        for target in steps.split():
            if target.startswith("+"):
                self.talk(target[1:])
                continue
            if target == "ok":
                target = self.state["pending_events"][0]["event_id"]
            choices = {item["target_id"]: item["type"] for item in self.state["available_actions"]}
            assert target in choices, (
                self.state["chapter"],
                self.state["location"],
                target,
                choices,
            )
            result = self.post("/actions", action={"type": choices[target], "target_id": target})
            self.state = result["state"]
        return self

    def talk(self, key=None, text="이건 어떻게 생각하세요?"):
        npc = self.state["pending_events"][0]["payload"]["npc_id"]
        result = self.post("/dialogues", npc_id=npc, message=text, evidence_id=key)
        self.state = result["state"]
        return result["message"]


START = "E01 L02 E03 E02 first_contact_intercom +E03 ok L03 E04 E06 L02 ok S11 L03 E07 "
A = "L08 E10 S14A advance L03 L06 NPC03 ok A22 A23 A21 L03 S29 advance "
B = "L09 L12 E09 L10 S14B advance B21 NPC05 ok B22 B23 B24 L12 L09 L03 S29 advance "
C = "S14C advance L07 C21 C22 C23 ok L03 L08 C24 L03 S29 advance "
JEONG = "L04 NPC01 ok A31 A32 E13 A34 L03 "
SEO = "L06 NPC03 +E17 +E18 +E10 ok A33 L03 "
DO = "L05 NPC02 ok C31 C32 L03 "
ARCHIVE = "L08 C33 L11 C34 C35 C36 L08 L03 "
OFFICE = "L09 L12 L10 "
RETURN = "L12 L09 L03 "
VOTE = "S39 advance " + RETURN + "S45 L02 S41 L03 " + OFFICE + "S42 recontact ok "
SAFE = START + A + JEONG + SEO + "E20 " + OFFICE + VOTE
TRUE = (
    START
    + A
    + JEONG
    + SEO
    + DO
    + ARCHIVE
    + "E20 "
    + OFFICE
    + VOTE
    + RETURN
    + (
        "L04 NPC01 +E28 +E29 ok M1 L03 L05 NPC02 +E28 +E29 ok M2 L03 L06 NPC03 +E28 +E29 ok M3 "
        "L03 L08 L11 S44 ok advance F01"
    )
)
MANAGER = START + B + DO + "E20 " + OFFICE + "B31 B32 B33 B34 " + VOTE + "T02 ok advance F03"


@pytest.mark.parametrize(
    ("steps", "ending"),
    [
        (TRUE, "END-01"),
        (SAFE + "advance L12 F04", "END-02"),
        (SAFE + "advance F05 F04", "END-02"),
        (START + C + DO + ARCHIVE + "E20 " + OFFICE + VOTE + "advance L12 F04", "END-02"),
        (START + B + "E20 " + OFFICE + "B31 B32 B33 B34 " + VOTE + "advance F05", "END-03"),
        (SAFE + "NPC05 ok T01 ok advance F02", "END-04"),
        (MANAGER, "END-05"),
    ],
)
def test_endings(client, steps, ending):
    game = Play(client).run(steps)
    assert game.state["ending"]["id"] == ending
    assert game.state["status"] == "completed"
    assert not game.state["available_actions"]
    assert client.get(game.url).json()["data"] == game.state


def test_erasure_and_withdrawal(client):
    game = Play(client).run(
        START + B + "L05 NPC02 ok C31 L03 E20 " + OFFICE + "B31 B32 B33 B34 " + VOTE
    )
    game.run("distortion distortion " + RETURN + "L02 L03 L05 S43 C32 NPC02 +E24 +E25 ok V2")
    evidence = {item["evidence_id"]: item for item in game.state["evidence"]}
    assert "E15" in evidence
    assert evidence["E25"]["snapshot"]["votes"]["202"] == "PENDING"
    assert evidence["E25"]["overlay_values"]["current_votes"]["202"] == "철회"
    game.run("advance F05 F04")
    assert game.state["ending"]["id"] == "END-02"


def test_repair_and_privacy(client):
    game = Play(client).run(START + A + OFFICE + "R01 " + RETURN + "L06 NPC03")
    game.talk(text="미안해요. 자료를 돌려드릴게요.")
    game.run("ok R02 L03 L04 NPC01")
    for key in ["E17", "E30"]:
        body = request(game.state["revision"], npc_id="NPC01", message="보셨나요?", evidence_id=key)
        assert client.post(game.url + "/dialogues", json=body).status_code == 422
    game.run("ok L03 L06 NPC03 +E17 +E18 +E10 ok A33")
    assert "E19" in {item["evidence_id"] for item in game.state["evidence"]}


def test_creation_and_invalid_input(client):
    client.get("/v1/sessions")
    headers = {"Idempotency-Key": str(uuid4())}
    first = client.post("/v1/sessions", json={}, headers=headers)
    assert first.status_code == 201
    assert first.json() == client.post("/v1/sessions", json={}, headers=headers).json()
    assert (
        client.post("/v1/sessions", json={"player_alias": "다름"}, headers=headers).status_code
        == 409
    )
    for alias in ("abc\x00", "가" * 21):
        assert client.post("/v1/sessions", json={"player_alias": alias}).status_code == 422
    assert (
        client.post("/v1/sessions", json={}, headers={"Sec-Fetch-Site": "cross-site"}).status_code
        == 403
    )
    game = Play(client).run("E01 L02 E02 first_contact_door")
    for value in ("", "   ", "가" * 1001):
        body = request(4, message=value, npc_id="NPC04")
        assert client.post(game.url + "/dialogues", json=body).status_code == 422
    assert (
        client.post(
            game.url + "/dialogues", json=request(4, message="안녕", npc_id="NPC01")
        ).status_code
        == 409
    )
    assert client.get(game.url).json()["data"]["revision"] == 4


def test_parallel_dialogue(client):
    game = Play(client).run("E01 L02 E02 first_contact_door")
    body = request(4, npc_id="NPC04", message="이름이 뭐예요?")

    def send(_):
        return client.post(game.url + "/dialogues", json=body).json()

    with ThreadPoolExecutor(3) as pool:
        replies = list(pool.map(send, range(3)))
    assert all(reply == replies[0] for reply in replies)
    history = client.get(game.url + "/dialogues").json()["data"]
    assert len(history) == 3 and replies[0]["data"]["message"] == history[-1]


def test_recording_and_assistance(client):
    game = Play(client).run("assist_E01 L02 assist_E02 first_contact_recording")
    body = request(game.state["revision"], npc_id="NPC04", message="안녕하세요")
    assert client.post(game.url + "/dialogues", json=body).status_code == 409
    game.run("ok L03 assist_E04 L02 ok S11 L03 E07 L08 E10 S14A advance L03 L06 NPC03")
    game.talk(text="거짓말이죠?")
    game.run("ok L03 common_scene ok S29 advance notice ok")
    assert game.state["chapter"]["id"] == "CH03"


def test_save_and_retry(client):
    game = Play(client).run("E01 L02 E02 first_contact_door")
    checkpoint = game.post("/checkpoints")
    assert client.get(game.url + "/checkpoints").json()["data"] == [checkpoint]
    body = request(4, npc_id="NPC04", message="거짓말이죠?")
    stream = client.post(game.url + "/dialogues/stream", json=body)
    assert '"delta"' in stream.text
    result = client.post(game.url + "/dialogues", json=body).json()["data"]
    assert result["message"]["emotion"] == "anxious"
    assert result["message"]["message_id"] in stream.text
    assert (
        client.post(game.url + "/dialogues", json={**body, "message": "다른 말"}).status_code == 409
    )
    assert len(client.get(game.url + "/dialogues").json()["data"]) == 3
    board = game.url + "/investigation"
    data = request(nodes=[], edges=[], notes=[{"id": "1", "content": "추측"}])
    assert client.put(board, json=data).json()["data"]["revision"] == 1
    assert client.put(board, json=data).json()["data"]["revision"] == 1
    invalid = request(
        1,
        nodes=[
            {
                "id": "1",
                "type": "evidence",
                "reference_id": "E30",
                "position": {"x": 0, "y": 0},
                "label": "미획득",
            }
        ],
        edges=[],
        notes=[],
    )
    assert client.put(board, json=invalid).status_code == 422
    game.state = result["state"]
    game.state = game.post("/checkpoints/" + checkpoint["checkpoint_id"] + "/restore")
    assert game.state["revision"] == 6
    assert len(client.get(game.url + "/dialogues").json()["data"]) == 1
    assert client.get(board).json()["data"] == {
        "revision": 2,
        "nodes": [],
        "edges": [],
        "notes": [],
    }
    assert game.talk(text="이름이 뭐예요?")["content"] == "제 이름은 한유진이에요."
    game.run("ok")
    assert game.state["game_time"] == "20:15"


def test_isolation(client):
    game = Play(client)
    assert client.get("/v1/sessions").json()["data"]
    client.cookies.clear()
    assert client.get(game.url).status_code == 401
    assert client.get("/v1/sessions").json()["data"] == []
    for suffix in ["", "/dialogues", "/checkpoints", "/investigation"]:
        assert client.get(game.url + suffix).status_code == 404
    assert client.post(game.url + "/checkpoints", json=request()).status_code == 404


def test_parallel_retry(client):
    game = Play(client)
    body = request(action={"type": "inspect", "target_id": "E01"})

    def inspect(_):
        return client.post(game.url + "/actions", json=body).json()

    with ThreadPoolExecutor(4) as pool:
        replies = list(pool.map(inspect, range(4)))
    assert all(result == replies[0] for result in replies)
    assert client.get(game.url).json()["data"]["revision"] == 1
    assert (
        client.post(game.url + "/actions", json=request(action=body["action"])).status_code == 409
    )
    assert (
        client.post(game.url + "/actions", json=request(1, action=body["action"])).status_code
        == 409
    )
    assert (
        client.post(
            game.url + "/actions", json=request(1, action={"type": "move", "target_id": "L11"})
        ).status_code
        == 409
    )
