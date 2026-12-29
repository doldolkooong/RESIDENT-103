from functools import cache

from app.engine.content import catalog, load

# 직업이 확정되지 않은 인물은 임의로 설정하지 않는다.
PROFILES = {
    "jeongsuk": {
        "job": None,
        "attitude": "살갑게 챙기되 가족 이야기는 망설인다.",
        "reaction": ("어머, 잠깐만요.", "아까도 그걸 물으셨죠?", "그렇게 몰아붙이시면 전…"),
        "question": "그런데 그건 왜 물어보세요?",
        "opening": "아이고, 이사하시느라 고생 많으셨죠.",
    },
    "dohyun": {
        "job": "재택 개발자",
        "attitude": "관찰과 추측을 분리한다. 단정하면 근거를 되묻는다.",
        "reaction": ("잠시만요.", "다시 짚어 보죠.", "목소리부터 낮추시죠."),
        "question": "직접 보신 겁니까?",
        "opening": "무슨 일이시죠? 천천히 말씀하세요.",
    },
    "seoyun": {
        "job": "대학생",
        "attitude": "조심스럽게 거리를 둔다. 비밀을 지켜 주는지 살핀다.",
        "reaction": ("아, 잠깐…", "또 그 얘기예요?", "그만해요. 그만…"),
        "question": "이 얘기, 다른 사람한테도 하셨어요?",
        "opening": "저기… 무슨 일이세요?",
    },
    "yujin": {
        "job": None,
        "attitude": "조용히 말을 건다. 기억이 흐리면 스스로 한 말을 되묻는다.",
        "reaction": ("저기요…", "제가 아까 뭐라고 했죠?", "…그렇게 말씀하지 마세요."),
        "question": "제 목소리, 잘 들려요?",
        "opening": "여보세요… 듣고 계세요?",
    },
    "manager": {
        "job": "관리소장",
        "attitude": "호수 중심으로 응대한다. 절차에 대한 질문은 사무적으로 받는다.",
        "reaction": ("입주민님.", "다시 안내드립니다.", "그런 말씀은 삼가 주십시오."),
        "question": "어느 호실에 관한 문의입니까?",
        "opening": "관리사무소입니다. 어떤 일로 오셨습니까?",
    },
}


@cache
def profile(name: str):
    return {
        **catalog("characters")[name],
        **PROFILES[name],
        "beliefs": [item for item in load("character_memories") if item["npc_id"] == name],
        "secrets": next(item for item in load("character_secrets") if item["npc_id"] == name),
    }
