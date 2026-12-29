from uuid import uuid4

from app.engine.world import World

CAPTIONS = {
    "H01": "똑, 똑. …… 똑.",
    "H02": "복도 불이 한 박자 늦게 들어온다.",
    "H03": "205호 공실. 스피커에서 잡음이 샌다.",
    "H04": "문이 있던 자리에 벽만 남았다.",
    "H05": "벽 너머에서 그릇 부딪히는 소리가 난다.",
    "H06": "서윤이 사진 속 빈자리에서 눈을 돌린다.",
    "H07": "찻잔은 두 개다.",
    "H08": "목소리는 들리는데 화면에 여자는 없다.",
    "H09": "늦은 밤, 유선 전화가 울린다.",
    "H10": "204호 앞으로 확인 요청이 도착했다.",
    "H11": "내 이름이 있던 칸이 비었다.",
    "H12": "나를 보는 눈빛이 낯설다.",
    "H13": "204호 표찰이 없다. 문이 열리지 않는다.",
    "H14": "철회가 접수됐다. 조명이 천천히 돌아온다.",
    "H15": "23:50",
    "H16": "자정입니다. 입주민 여러분께 안내드립니다.",
}


def event(kind: str, **payload):
    return {"event_id": str(uuid4()), "type": kind, "payload": payload}


def horror(world: World, events: list, key: str):
    if key in world.completed:
        return
    world.completed.add(key)
    asset = (
        f"horror/cg_{key.lower()}" if key in {"H02", "H05", "H07", "H09", "H10", "H12"} else None
    )
    events.append(event("horror_triggered", scene_id=key, text=CAPTIONS[key], asset_id=asset))
