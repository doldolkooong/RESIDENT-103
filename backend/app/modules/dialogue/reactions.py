import re

from app.modules.memory.service import normalize

# 새 사실을 주장하지 않는 대화 표현만 사용한다. 사실과 증언은 공개 심사를 거친 KB에서 가져온다.
VOICES = {
    "jeongsuk": {
        "support": "그래요, 그 말 들으니까 좀 낫네요.",
        "apology": "아유, 됐어요. 나도 괜히 목소리가 커졌네.",
        "promise": "그 말, 꼭 지켜 주세요. 아셨죠?",
        "recall": "그때 남한테 얘기 안 한다고 하셨잖아요. 그래서 다시 여쭤보는 거예요.",
        "pressure": "아니, 제가 뭘 속이겠어요. 말을 하다 보니…",
        "source": "누가 그래요? 그 말을 직접 들으셨어요?",
        "family": "집안 얘기는… 우리 다른 얘기 하면 안 될까요?",
        "repeat": "아이고, 그게 자꾸 마음에 걸리세요?",
        "clarify": "어느 집 말씀인지 좀 천천히 얘기해 봐요.",
        "topic": "그런데 {topic} 얘기는 왜 나한테 물어봐요?",
        "avoid": "글쎄요, 그건… 제가 괜한 소리 할까 봐 그래요.",
        "guard": "아까 그렇게 말씀하셔 놓고… 오늘은 이만해요.",
    },
    "dohyun": {
        "support": "좋습니다. 그럼 확인한 것부터 짚죠.",
        "apology": "알겠습니다. 다시 얘기하죠.",
        "promise": "어디까지 비밀로 하겠다는 겁니까?",
        "recall": "비밀로 하겠다는 말씀이었죠. 지금도 유효합니까?",
        "pressure": "잠깐. 제 말 중에서 앞뒤가 안 맞는 부분을 짚어 보세요.",
        "source": "직접 확인한 겁니까, 전해 들은 겁니까?",
        "family": "다른 집 사정까지 제가 어떻게 압니까.",
        "repeat": "같은 질문입니다. 다른 근거가 있습니까?",
        "clarify": "시점부터 맞추죠. 언제 말씀입니까?",
        "topic": "{topic} 얘기라면, 추측은 빼고 말씀해 주시죠.",
        "avoid": "…아직은 어느 쪽이라고 단정 못 합니다.",
        "guard": "이런 식이면 대화를 계속하기 어렵습니다.",
    },
    "seoyun": {
        "support": "진짜요? …그럼, 잠깐만요.",
        "apology": "아뇨, 저도 좀 놀라서… 괜찮아요.",
        "promise": "아무한테도요. 정말 아무한테도 말하면 안 돼요.",
        "recall": "네. 말 안 하겠다고, 분명히 그랬잖아요.",
        "pressure": "아니, 그게… 왜 자꾸 제가 그랬다고 생각하세요?",
        "source": "누가요? 누가 그런 얘기를 했어요?",
        "family": "그 얘기까지 저한테 물어보시면…",
        "repeat": "아까도 물어보셨잖아요. 제 말이 이상해요?",
        "clarify": "잠깐만요. 지금 누구 얘기 하는 거예요?",
        "topic": "…{topic} 얘기, 여기서 해도 돼요?",
        "avoid": "저, 그건 그냥 못 들은 걸로 할게요.",
        "guard": "더 못 하겠어요. 저한테 이러지 마세요.",
    },
    "yujin": {
        "support": "그렇게 말해 주셔서… 고마워요.",
        "apology": "괜찮아요. 잠깐만, 끊지 마세요.",
        "promise": "네. 우리끼리만 얘기해요.",
        "recall": "기억나요. 우리끼리만 얘기하자고… 맞죠?",
        "pressure": "제가요? …제가 아까 어떻게 말했는데요?",
        "source": "누가 그렇게 말했어요? 제 얘기도 했어요?",
        "family": "그건 제가 잘 모르는 얘기예요.",
        "repeat": "같은 말을 또 한 것 같은데… 잠깐만요.",
        "clarify": "여보세요? 방금 그 말, 다시 해 주실래요?",
        "topic": "{topic} 얘기예요? …조금만 더 말해 줘요.",
        "avoid": "분명 뭐라고 말하려고 했는데…",
        "guard": "…끊을게요. 무서워요.",
    },
    "manager": {
        "support": "협조해 주셔서 감사합니다, 입주민님.",
        "apology": "예. 그럼 용건을 말씀해 주시겠습니까?",
        "promise": "어떤 내용을 말씀하시는지 먼저 여쭙겠습니다.",
        "recall": "비밀로 하시겠다고 말씀하셨습니다만, 무슨 문제라도 있으십니까?",
        "pressure": "입주민님. 이의가 있으시면 구체적으로 말씀해 주십시오.",
        "source": "그 말씀을 하신 분은 몇 호 입주민이십니까?",
        "family": "다른 세대의 가족관계는 말씀드리기 어렵습니다.",
        "repeat": "같은 문의로군요. 어느 부분이 불분명하십니까?",
        "clarify": "어느 호실에 관한 문의인지 말씀해 주시겠습니까?",
        "topic": "{topic} 관련 문의십니까? 용건을 간단히 말씀해 주십시오.",
        "avoid": "…제가 드릴 말씀은 여기까지입니다.",
        "guard": "진정하신 뒤에 다시 방문해 주십시오.",
    },
}

SUBJECTS = {
    "mail": "우편물",
    "neighbor": "옆집",
    "record": "녹화",
    "family": "가족",
    "notice": "안내문",
    "ledger": "기록",
    "sign": "서명",
    "recognize": "기억",
    "withdraw": "철회",
    "offer": "제안",
}


def reaction(name, person, prompt, text, best):
    voice = VOICES[name]
    tags = prompt["topics"]
    key = None
    topic = next((SUBJECTS[tag] for tag in tags if tag in SUBJECTS), "")
    if prompt["repeated"]:
        key = "repeat"
    elif "apology" in tags:
        key = "apology"
    elif "promise" in tags:
        past = any("promise" in item["topics"] for item in prompt["memory"])
        key = "recall" if past and "기억" in text else "promise"
    elif "support" in tags:
        key = "support"
    elif re.search(r"다 말|그러던데|들었는데|직접 봤|usb|살인 무기|e\d\d|가짜", normalize(text)):
        key = "source"
    elif name == "yujin" and "mail" in tags and "어디" in text and "두" in text:
        return {
            "id": "ACT-shelf",
            "dialogue": "현관 선반에 놔 주실래요? …거기면 돼요.",
            "expression": "neutral",
            "source": "reaction",
            "fact_ids": [],
            "proposed_event_ids": [],
        }
    elif "pressure" in tags and best["id"].startswith("SAFE-"):
        key = "pressure"
    elif best["id"].startswith("SAFE-"):
        if "family" in tags:
            key = "family"
        elif person.trust < -10:
            key = "guard"
        elif topic:
            key = "topic"
        elif "follow" in tags:
            key = "clarify"
        else:
            key = "avoid"
    if not key:
        return None

    previous = [item["line"] for item in person.recent[-2:]]
    if "ACT-" + key in previous:
        key = next(item for item in ("clarify", "avoid", "source") if "ACT-" + item not in previous)
    return {
        "id": "ACT-" + key,
        "dialogue": voice[key].format(topic=topic),
        "expression": "neutral",
        "source": "reaction",
        "fact_ids": [],
        "proposed_event_ids": [],
    }
