import re

from app.modules.dialogue.phrases import phrase

# 우선순위만 정의한다. 실제 대사와 근거는 매 턴 공개 가능한 목록에서만 가져온다.
FACTS = {
    "identity": (
        "LN-MEM029",
        "SC-022",
        "LN-MEM024",
        "LN-MEM001",
        "LN-MEM003",
        "LN-MEM005",
        "LN-MEM007",
        "identity",
    ),
    "rules": ("LN-MEM002", "LN-MEM004", "LN-MEM006", "LN-MEM008"),
    "neighbor": (
        "LN-MEM019",
        "LN-MEM021",
        "LN-MEM023",
        "LN-MEM029",
        "LN-MEM028",
        "LN-MEM037",
        "SC-023",
        "SC-001",
        "LN-MEM018",
        "LN-MEM020",
        "LN-MEM022",
    ),
    "mail": ("LN-MEM010", "LN-MEM025", "SC-001"),
    "record": ("SC-007", "SC-008", "LN-MEM014", "LN-MEM013"),
    "family": ("LN-MEM010", "LN-MEM012"),
    "daughter": ("LN-MEM010", "LN-MEM011"),
    "ledger": (
        "LN-MEM011",
        "LN-MEM018",
        "LN-MEM020",
        "LN-MEM022",
        "LN-MEM031",
        "LN-MEM027",
        "LN-MEM026",
    ),
    "basement": ("LN-MEM027", "LN-MEM031"),
    "sign": ("SC-013", "LN-MEM017", "LN-MEM009", "LN-MEM016", "SC-024", "LN-MEM033", "LN-MEM038"),
    "withdraw": ("SC-004", "SC-010", "SC-016", "LN-MEM035"),
    "offer": ("SC-025",),
    "report": ("LN-MEM032",),
    "recognize": ("SC-005", "SC-011", "SC-017", "LN-MEM030", "LN-MEM036"),
    "midnight": ("LN-MEM034", "LN-MEM035"),
}


# 표현을 바꿔 답할 때도 원래 발화의 공개 조건을 유지한다.
def act(key, text, sources=()):
    return {
        "id": "ACT-" + key,
        "dialogue": text,
        "expression": "neutral",
        "source": "reaction",
        "fact_ids": [],
        "proposed_event_ids": [],
        "sources": list(sources),
    }


def answer(name, topic, value, approved, previous):
    def say(key):
        return act(key, phrase(name, key))

    def fact(*keys):
        return next((approved[key] for key in keys if key in approved), None)

    def match(pattern):
        return re.search(pattern, value)

    base = fact(*FACTS.get(topic, ()))
    if topic == "identity" and match("어느집|몇호|어디.*사") and name == "yujin":
        return fact("LN-MEM029", "LN-MEM028")
    if topic == "mail":
        if previous and re.fullmatch(
            r"(?:네)?\d{3}호(?:요|예요|에요|라고요|입니다|라고적혀있어요)?", value
        ):
            if "205" in value and "SC-001" in approved:
                return approved["SC-001"]
            return act("address", "그게 봉투에 적힌 호수군요. 받는 분 이름도 적혀 있어요?")
        if (
            previous
            and previous["line"] in {"ACT-place", "ACT-repeat_mail"}
            and match("어디|문앞|거기|현관|맞죠")
        ):
            if name == "yujin" and "LN-MEM025" in approved:
                text = (
                    "문 앞 바닥 말고요. 현관 선반 위에 부탁해요."
                    if match("문앞")
                    else "현관 선반이요. 거기에 올려 주세요."
                )
                return act("repeat_mail", text, ["LN-MEM025"])
            return say("place")
        if match(
            "어디.*(?:두|둘|놔|놓|놨|맡|갖|갔다|가져)|두면|놓으면|놔도|어쩌|어떡|어떻게하|맡기|가지고있|선반"
        ):
            if name != "yujin" or "LN-MEM025" in approved:
                if name == "yujin":
                    return act("place", phrase(name, "place"), ["LN-MEM025"])
                return say("place")
        if match("누구|누가|수취인|받는사람|누굴|누구한테"):
            return say("recipient")
        if match("보셨|봤어|봤나요|보신|찾아|제우편|내우편"):
            return say("seen")
        if previous and match("편지라고|편지라구|편지랬|편지라며"):
            return act("envelope", "우편물 얘기였어요. 안에 편지가 들었는지는 몰라요.")
        if match("맞죠|맞나요|말이죠|말씀|얘기죠"):
            return act("mail_confirm", "네, 우편물 말이에요. 봉투는 아직 갖고 계시죠?")
        if name == "jeongsuk" and not match("205|옆집|빈집|공실"):
            return say("mail")
        if match("어떻게|왜") and match("빈집|공실|비어") and "SC-001" in approved:
            return act(
                "misdelivery",
                "주소를 잘못 썼을 수도 있죠. …그런데 그게 한 번 온 게 아니에요?",
                ["SC-001"],
            )
    elif topic == "neighbor":
        if (
            name == "manager"
            and match("사람이산|누가산|거주한|산다는|살고있다")
            and "LN-MEM037" in approved
        ):
            return act(
                "occupant", "205호에 사람이 산다는 말씀은 누구에게 들으셨습니까?", ["LN-MEM037"]
            )
        if match("비어|비었|빈집|공실|아무도|사람이없"):
            return fact("SC-023") or base or say("empty")
        if match("유진"):
            return base or fact("SC-012") or say("neighbor")
    elif topic == "night" and match("뭘|뭐했|뭐하|무슨일|뭐를|거기서"):
        return say("alibi")
    elif topic == "record":
        if match("지[웠운우워울움]|삭제"):
            return fact("LN-MEM014", "LN-MEM015") or say("footage")
        if previous and previous["line"] == "ACT-footage" and match(r"시쯤|시경|시반|시정도|\d시"):
            return act(
                "time", "그 시각을 기준으로 앞뒤 몇 분을 같이 봐야 합니다. 한 장면만 봐선 몰라요."
            )
        if match("확실|확신|장담") and previous and previous["line"] == "LN-MEM015":
            return act("uncertain", "네. 제가 지웠다고 확정한 건 아닙니다.", ["LN-MEM015"])
        if match("목소리만|소리만|음성만"):
            return say("voice_only")
        if match("녹음|음성|소리|목소리"):
            if (
                name == "dohyun"
                and match("있을|있나|있어|남겼|보관")
                and not fact("SC-007", "SC-008", "LN-MEM014")
            ):
                return act(
                    "audio_check",
                    "녹음이 있는지는 확인해 봐야 합니다. 영상만 보고 소리까지 있다고 단정할 순 없죠.",
                )
            return fact("SC-007", "SC-008", "LN-MEM014") or say("audio")
        if match("누가|누구|찍혔|보여|나와|나왔|보인다"):
            return fact("SC-007", "SC-008") or say("footage")
        return base or say("camera")
    elif topic == "rules":
        if match("지켜|어기|따라|꼭"):
            return say("obey")
        if not base:
            return act("rules", "어떤 수칙이에요? 적혀 있는 대로 읽어 줄래요?")
    elif topic == "photo" and match("빈자리|빠진|누구자리|누가없"):
        return say("empty_seat")
    elif topic == "notice" and match("바뀌|바뀐|바꿔|달라"):
        return say("change")
    elif topic == "ledger":
        if (
            previous
            and previous["line"] == "LN-MEM026"
            and "LN-MEM026" in approved
            and match("어느|어떤|왜|무슨")
        ):
            return act(
                "original", "가장 처음에 쓴 책이요. 지금 보고 있는 명단 말고요.", ["LN-MEM026"]
            )
        if match("읽|다봤|다보았"):
            return say("read")
        if match("달라|차이|다른|비교"):
            return say("diff")
        if match("이름.*(?:없|지|빠|사라)") and "LN-MEM039" in approved:
            return approved["LN-MEM039"]
    elif topic == "family":
        if match("어머니|엄마|아버지|아빠"):
            return None
        return base or say("household")
    elif topic == "sign" and (not base or base["id"] == "LN-MEM038"):
        if match("봤|보셨|본적"):
            return say("document")
        if match("동의|모른다"):
            return say("consent")
        if previous and "sign" in previous["topics"]:
            return say("signed")
        if not match("절차|무슨|어떤|뭔|뭐"):
            return say("sign")
    elif topic == "offer":
        if match("인계|넘겨"):
            return base or say("handover")
        if match("왜|어째서|이유") and not base:
            return say("why_offer")
    elif topic == "withdraw" and match("생각|의사|마음|해줄|하실") and not base:
        return say("willing")
    elif topic == "midnight" and match("나가|이사|떠나"):
        return say("midnight")
    if base:
        return base
    if topic in {"identity", "recognize", "family"}:
        return None
    return say(topic)
