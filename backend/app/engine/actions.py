from app.engine import rules
from app.engine.content import catalog
from app.engine.world import World, npc_id
from app.modules.branching.policy import (
    analog_access,
    chapter_ready,
    core_complete,
    manager_ready,
    needs_fallback,
    resident_offer,
)
from app.modules.location.service import destinations

CONTACTS = {
    "first_contact_intercom": "인터폰 확인",
    "first_contact_door": "현관문 열기",
    "first_contact_recording": "연락 종료 후 녹음 확인",
}

# 플레이어에게는 작가용 이벤트 설명 대신 현재 수행할 행동만 표시한다.
SCENES = {
    "S11": ("L02", "인터폰에 남은 부탁 듣기"),
    "S12": ("L03", "복도에서 이웃들과 인사하기"),
    "S14A": ("L08", "쪽지를 보관하고 유진을 돕기로 한다"),
    "S14B": ("L10", "205호의 연락을 관리실에 신고한다"),
    "S14C": ("L03", "혼자 조사하기로 한다"),
    "A21": ("L06", "서윤과 쪽지를 함께 조사한다"),
    "A22": ("L06", "서윤에게 허락을 구하고 자료를 함께 본다"),
    "A23": ("L06", "사진과 메시지를 보호하겠다고 약속한다"),
    "A24": ("L01", "정숙의 경고 듣기"),
    "B21": ("L10", "신고 접수 확인"),
    "B22": ("L10", "관리실 업무를 맡는다"),
    "B23": ("L10", "조사 경과를 보고한다"),
    "B24": ("L10", "업무 자료를 열람한다"),
    "C21": ("L07", "문 위의 표찰 확인"),
    "C22": ("L07", "벽에 귀 기울이기"),
    "C23": ("*", "배선에서 들리는 목소리 확인"),
    "C24": ("L08", "지하 안내표 확인"),
    "S29": ("L03", "게시판 명단 다시 읽기"),
    "A31": ("L04", "정숙과 가족사진 확인"),
    "A32": ("L04", "정숙과 편지의 필적 대조"),
    "A33": ("L06", "서윤과 관리실에서 있었던 일 확인"),
    "A34": ("L04", "예비 열쇠 받기"),
    "B31": ("L10", "확인서 양식 살피기"),
    "B32": ("L10", "이전 처리 기록 열람"),
    "B33": ("L10", "최종 업무 보고"),
    "B34": ("L10", "보관실 위치 문의"),
    "C31": ("L05", "도현과 복도 영상 재생"),
    "C32": ("L05", "도현과 관찰 일지 대조"),
    "C33": ("L08", "지하 점검 통로 확인"),
    "C34": ("L11", "과거 사례철 열람"),
    "C35": ("L11", "금고 안 원장 확인"),
    "C36": ("L11", "원장 첨부 문서 읽기"),
    "S39": ("L10", "관리소장이 작성한 문서 확인"),
    "S41": ("L02", "현관에 도착한 문서 수령"),
    "S42": ("L10", "세 가구의 개별 회신 확인"),
    "S43": ("L05", "20시 15분 영상 다시 확인"),
    "S44": ("*", "회선 너머 마지막 목소리 듣기"),
    "S45": ("L03", "마지막 공지 읽기"),
    "T01": ("L10", "소장의 거래 제안을 듣는다"),
    "T02": ("L10", "소장의 업무 인계 제안을 듣는다"),
    "R01": ("L10", "보호를 약속한 자료를 무단 신고한다"),
    "R02": ("L06", "서윤에게 사과하고 자료를 돌려준다"),
    "R03": ("L06", "다음 조사는 서윤과 함께 한다"),
    "R04": ("L10", "다음 관리 업무를 수락한다"),
    "R05": ("L03", "다음 조사는 혼자 진행한다"),
    "F01": ("L11", "원장을 공동 공개하고 보관권을 넘긴다"),
    "F02": ("L10", "203호를 다음 후보로 지정하는 문서에 동의한다"),
    "F03": ("L10", "관리실 열쇠와 업무 기록을 인수한다"),
    "F04": ("L12", "공동현관 밖으로 나간다"),
    "F05": ("*", "자정까지 기다린다"),
}


def can_confirm(world: World, key: str):
    row = catalog("chapter_events")[key]
    state = world.state
    flags = state.flags
    if row["min_chapter"] > state.chapter or (row["once"] and key in world.completed):
        return False
    if (
        not set(row["requires_flags"]) <= flags
        or not set(row["requires_evidence"]) <= state.evidence
    ):
        return False
    if key.startswith(("V", "M")):
        return resident_offer(world, key)

    location, _ = SCENES[key]
    if location not in {world.location, "*"}:
        return False
    if key.startswith("S14"):
        return state.chapter == 1 and "S13" in world.completed and not world.pending_route
    if key == "S12":
        return state.chapter == 1
    if key in {"C23", "S44"}:
        return analog_access(world)
    if key in {"A21", "A22", "A23", "A33", "R03"}:
        if "seoyun" not in world.people or "seoyun_promise_broken" in flags:
            return False
        if key in {"A21", "A23"}:
            return {"E17", "E18"} <= state.evidence and world.people["seoyun"].trust >= 0
        if key == "A33":
            return "seoyun_confession_context" in flags
        if key == "R03":
            return (
                state.chapter == 2 and "seoyun_cooperating" in flags and world.pending_route != "A"
            )
    if key in {"A31", "A32"}:
        return "jeongsuk" in world.people and world.people["jeongsuk"].trust >= 0
    if key in {"C31", "C32"}:
        return "dohyun" in world.people and world.people["dohyun"].trust >= 0
    if key in {"B31", "B32"}:
        return "management_task_accepted" in flags
    if key in {"B22", "R04", "T01", "T02"}:
        if "manager" not in world.people:
            return False
        if key == "T02":
            return manager_ready(world)
        if key == "R04":
            return state.chapter == 2 and world.pending_route != "B"
    if key == "R01":
        return bool(world.promise) and "seoyun_promise_broken" not in flags
    if key == "R02":
        return "seoyun_promise_broken" in flags and "seoyun_repair_offer" in flags
    if key == "R05":
        return state.chapter == 2 and world.pending_route != "C"
    if key in {"S29", "S39"}:
        return core_complete(world)
    if key == "S43":
        return rules.e15_available(state)
    if key in {"F01", "F02", "F03"}:
        if state.status == rules.Status.ERASING:
            return False
        if key == "F01":
            return rules.yujin_restored(state)
        if key == "F03":
            return manager_ready(world)
    return True


def action(kind: str, target: str, label: str):
    return {"type": kind, "target_id": target, "label": label}


def contacts(world: World):
    if world.state.chapter == 0:
        return
    for name, row in catalog("characters").items():
        if name == "yujin":
            if analog_access(world):
                yield name
        elif row["home_location"] == world.location:
            yield name


def available_actions(world: World):
    state = world.state
    if state.ending:
        return
    if world.pending:
        yield action("acknowledge_event", world.pending[0]["event_id"], "계속")
        return
    if state.dawn_exit:
        yield action("confirm", "F04", "새벽에 공동현관을 나선다")
        return

    for location in destinations(world):
        yield action("move", location, catalog("locations")[location]["name"])

    for key in ("P01", "P02", "P04", "I03", "I06", "S13", "I09", "I10", "I13", "I20"):
        row = catalog("chapter_events")[key]
        if key in world.completed or state.chapter < row["min_chapter"]:
            continue
        if not set(row["requires_evidence"]) <= state.evidence:
            continue
        evidence_id = row["grants_evidence"][0]
        evidence = catalog("evidence")[evidence_id]
        if world.location not in evidence["location_ids"]:
            continue
        if key == "I06" and (state.chapter > 2 or "door205_plate_missing" in state.flags):
            continue
        if key == "I13" and "jeongsuk" not in world.people:
            continue
        yield action("inspect", evidence_id, evidence["title"])
        if evidence["kind"] == "required":
            yield action(
                "request_assistance", f"assist_{evidence_id}", evidence["title"] + " 확인 도움"
            )

    if state.chapter == 0:
        if world.location == "L02" and "E02" in state.evidence and "P03" not in world.completed:
            for target, label in CONTACTS.items():
                yield action("interact", target, label)
        return

    for name in contacts(world):
        label = "유선 연락" if name == "yujin" else catalog("characters")[name]["name"] + " 대화"
        yield action("interact", npc_id(name), label)

    for key, (_, label) in SCENES.items():
        if can_confirm(world, key):
            yield action("confirm", key, label)

    for index in range(1, 4):
        for prefix, label in (("V", "서명 철회 접수"), ("M", "205호 거주 사실 확인 접수")):
            if can_confirm(world, f"{prefix}{index}"):
                yield action("confirm", f"{prefix}{index}", label)

    if needs_fallback(world) and world.location == "L03":
        yield action("request_assistance", "common_scene", "복도에서 다시 상황을 확인한다")
    if state.chapter == 3 and world.location == "L03" and "notice20_delivered" not in state.flags:
        yield action("request_assistance", "notice", "안내 방송 듣기")
    if state.chapter == 4 and "S42" in world.completed and "recontact" not in world.completed:
        yield action("confirm", "recontact", "세 가구에 다시 연락한다")
    if state.stage in {rules.Stage.NAME, rules.Stage.RELATION}:
        yield action("confirm", "distortion", "주변의 변화 확인")
    if chapter_ready(world):
        yield action("confirm", "advance", "다음 장으로")
