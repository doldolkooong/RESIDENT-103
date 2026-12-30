import re

from app.modules.dialogue.answers import act, answer
from app.modules.dialogue.phrases import QUESTION_SUBJECTS, phrase
from app.modules.memory.service import available, compact, subjects, topics
from app.modules.npc.profiles import profile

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
        "avoid": "…제가 드릴 말씀은 여기까지입니다.",
        "guard": "진정하신 뒤에 다시 방문해 주십시오.",
    },
}


def revisit(name, topic, row, history, approved):
    voice = VOICES[name]
    recent = [item.get("reply") for item in history]
    key = row["id"]
    if key in {"LN-MEM037", "SC-023"}:
        other = approved.get("SC-023" if key == "LN-MEM037" else "LN-MEM037")
        if other and other["dialogue"] not in recent:
            return other
    if topic == "identity":
        who = profile(name)["name"]
        if who not in row["dialogue"]:
            return row
        options = {
            "jeongsuk": (f"{who}이요. 아이고, 찬찬히 물어봐요.", f"그냥 {who}이라고 불러요."),
            "dohyun": (f"{who}입니다. 적어 두시죠.", f"제 이름은 {who}입니다. 왜 다시 묻습니까?"),
            "seoyun": (f"{who}이요. …왜 자꾸 제 이름을 물어보세요?", f"{who}… 맞게 들으셨어요."),
            "yujin": (f"{who}이요. …들렸어요?", f"{who}. 이번엔 잊지 말아 줘요."),
            "manager": (f"다시 안내드립니다. {who}입니다.", f"성명은 {who}입니다, 입주민님."),
        }
        line = vary_reply(recent, "identity", *options[name], row["dialogue"])
        return {**line, "sources": [key]}

    follow = {
        "neighbor": "옆집에서 직접 보고 들으신 게 있으면 그걸 말씀해 주세요.",
        "record": "몇 시쯤인지부터 알려 주세요. 그 장면을 말씀하시는 거죠?",
        "mail": "우편물 때문에 그러시는 거면, 봉투에 적힌 호수부터 다시 봐요.",
        "sign": "제 이름이 적힌 데를 짚어 주세요. 그게 제일 빠르겠어요.",
        "ledger": "장부에서 어디가 걸리는지 한 줄만 읽어 주세요.",
        "rules": "수칙에 적힌 문구가 마음에 걸리시는 거죠?",
        "night": "그 시간에 저를 봤다는 분이라도 있어요?",
        "sound": "또 들리면 어느 쪽에서 나는지 잘 들어 봐요.",
        "family": voice["family"],
        "withdraw": "철회하겠다고 지금 약속부터 하라는 말씀이세요?",
        "notice": "게시판에서 가장 이상한 문구가 뭐였어요?",
    }
    options = [follow.get(topic), voice["repeat"], row["dialogue"], voice["guard"]]
    if key in {"ACT-place", "ACT-repeat_mail"} and name == "yujin":
        options = [
            row["dialogue"],
            "현관에 있는 선반이요. 거기에 두고 말씀해 주세요.",
            "선반 위에요. …찾으셨어요?",
            "현관 선반이 안 보이면 그냥 갖고 계세요. 바닥에는 두지 말아 줘요.",
            "…선반 얘기가 계속 들리지 않아요? 제 목소리가 얼마나 들려요?",
        ]
    if key == "LN-MEM028":
        options.insert(0, "제가 그 옆집 사람이에요. …제 말 들려요?")
    if key == "SC-001":
        options.insert(0, "빈집에도 우편물은 와요. 그게 그렇게 이상해요?")
    if key == "LN-MEM013":
        options.insert(0, "영상도 있고 일지도 있습니다. 어느 쪽부터 보시겠습니까?")
    if key == "ACT-signed" and name == "seoyun":
        options.insert(0, "대답부터 하라고 하지 마세요. …저한테도 생각할 시간 좀 주세요.")
    line = vary_reply(recent, "repeat_" + topic, *filter(None, options))
    if line["dialogue"] == row["dialogue"] or row["proposed_event_ids"]:
        return row
    return {**line, "sources": [key] if key in approved else row.get("sources", [])}


def earlier(approved, record, key, response):
    if not record or not available(record, approved):
        return None
    row = approved.get(record["line"], {})
    content = record.get("reply") or row.get("dialogue")
    if not content or "“" in content:
        return None
    sources = record.get("sources", []) + ([row["id"]] if row else [])
    return act(key, response.format(line=content), sources)


def vary_reply(recent, key, *options):
    for line in options:
        if line not in recent:
            return act(key, line)
    return act(key, max(options, key=recent[::-1].index))


def promise_reply(name, person, focus, value, approved, recent):
    voice = VOICES[name]

    def has(pattern):
        return re.search(pattern, value)

    promise = person.memories.get("promise")
    if promise and not available(promise, approved):
        promise = None
    if has("기억|뭐였|무슨약속|아까|뭐라고"):
        if not promise:
            return act(
                "no_promise", "무슨 약속 말씀이세요? 제가 들은 게 맞는지 먼저 얘기해 주세요."
            )
        secret = "비밀|말안|얘기안|말하지않|우리끼리|알리지않|안알릴|말씀안|누설"
        if not re.search(secret, compact(promise["claim"])):
            if has(secret):
                return act(
                    "check_promise", "비밀로 한다는 약속이었어요? 제가 들은 얘기랑 좀 다른데요."
                )
            return act("promise_check", "약속하신 건 기억나요. …어디까지 지켜 주실 수 있어요?")
        return vary_reply(
            recent,
            "recall",
            voice["recall"],
            phrase(name, "promise_again"),
            "잊지 않았어요. 그 약속, 지금도 믿어도 되죠?",
        )
    if promise and has("지킬|지키|안심|걱정"):
        return act("keep", phrase(name, "keep"))
    if not focus or has("비밀|말안|얘기안|않을게|약속할|약속해|우리끼리"):
        return act("promise", voice["promise"])
    return None


def reaction(name, person, prompt, text, approved):
    voice = VOICES[name]
    value = compact(text)
    tags = prompt["topics"]
    focus = subjects(tags)
    history = [item for item in person.recent if available(item, approved)]
    last = history[-1] if history else {}
    recent = [item.get("reply") for item in history]
    prior = next(
        (item for item in reversed(history) if set(focus).intersection(item["topics"])), None
    )
    if not prior and has_past_reference(value):
        prior = next(
            (
                person.memories[topic]
                for topic in focus
                if topic in person.memories and available(person.memories[topic], approved)
            ),
            None,
        )

    def has(pattern):
        return re.search(pattern, value)

    def say(key):
        return act(key, voice[key] if key in voice else phrase(name, key))

    if "closed" in tags:
        return say("close")
    if (
        prior
        and has_past_reference(value)
        and has("뭐라고|뭐라셨|뭐랬|어떻게말|무슨말씀")
        and "promise" not in tags
    ):
        reply = earlier(approved, prior, "recap", "아까는 이렇게 말씀드렸어요. “{line}”")
        if reply:
            return reply
    if has("고마|감사") and not subjects(topics(text)):
        return say("thanks")
    if "apology" in tags and "threat" in last.get("topics", []):
        return say("repair")
    if name == "yujin" and "mail" in tags and has(
        r"(?:안왔|오지않았|못받았|받지못했|받은적없|온게없|안보이|우편물[은이는]?없)"
        r"(?:어|어요|습니다|는데요|네요|다|죠|요)?$"
    ):
        return act("no_mail", "아… 그럼 제가 잘못 짚었나 봐요. 혹시 나중에 오면 알려 주실래요?")
    if last and has("^(네|응|맞아요|그래요|그렇죠|있어요|아뇨|아니요|없어요|몰라요|잘모르겠어요)$"):
        yes = has("^(네|응|맞아요|그래요|그렇죠|있어요)$")
        if name == "yujin" and last["line"] == "ACT-no_mail":
            if yes:
                return act("mail_thanks", "고마워요. 이사 첫날부터 번거롭게 해 드렸네요.")
            return act("mail_declined", "…네. 제가 직접 찾아볼게요. 늦은 시간에 죄송해요.")
        if name == "yujin" and last["line"] == "LN-MEM025" and not yes:
            return act("mail_absent", "아, 그쪽에도 안 왔군요. 제가 다시 확인해 볼게요.")
        if last["line"] in {"LN-MEM025", "ACT-recipient", "ACT-address"}:
            if yes and name == "yujin" and "LN-MEM025" in approved:
                return act("place", phrase(name, "place"), ["LN-MEM025"])
            if not yes:
                return act("missing", "그럼 봉투를 열지는 말아 주세요. 잘못 전해지면 곤란하니까요.")
        if last["line"] == "ACT-sound":
            return act(
                "listen",
                "…잠시만요. 계속 들리는지 같이 들어 봐요."
                if yes
                else "멎었어요? …그럼 조금만 더 조용히 있어 봐요.",
            )
        if last["line"] == "ACT-signed" and name == "seoyun":
            return act(
                "confide",
                "그럼 전 못 해요. 아무 말도요."
                if yes
                else "아무한테도 말 안 하겠다는 뜻이죠? 약속해 주세요.",
            )
    if "promise" in tags:
        row = promise_reply(name, person, focus, value, approved, recent)
        if row:
            return row
    if "sound" in focus and has("멎었|그쳤|안들려|조용해졌|방금멈"):
        return say("quiet")
    if has("처음.*(?:만났|만나|얘기|말했|물었|물어봤|했던|여쭸|여쭤|질문)|첫질문"):
        original = person.memories.get("first")
        if original and available(original, approved) and has("제가|내가|여쭸|여쭤|질문"):
            if "identity" in original["topics"]:
                if (
                    name == "manager"
                    and "소장" in original["claim"]
                    and "성함" not in original["claim"]
                ):
                    return act("first_question", "처음에는 제가 관리소장인지 물으셨습니다.")
                return act(
                    "first_question",
                    "처음에 제 이름을 물어보셨습니다."
                    if name == "manager"
                    else "제 이름부터 물어보셨잖아요.",
                )
            if original["line"] == "ACT-welcome":
                return act("first_greeting", "처음엔 그냥 인사부터 하셨어요. 반갑게요.")
            for tag, subject in QUESTION_SUBJECTS.items():
                if tag in original["topics"]:
                    return act("first_question", f"처음엔 {subject} 얘기를 꺼내셨죠.")
        first = earlier(
            approved, person.memories.get("first"), "first", "처음엔 이렇게 말씀드렸어요. “{line}”"
        )
        return first or say("clarify")
    if has("그분|그사람|걔"):
        if not prior:
            return say("person")
        if has("어디|어느곳|어느쪽"):
            return say("where")
        if has("그사람은요|그분은요") and prior != last:
            return (
                act("which", "옆집에 산다는 분 말씀이세요? 아니면 지금 다른 분 얘기예요?")
                if "neighbor" in focus
                else say("person")
            )
    if has("범인|네가했|당신이했"):
        return say("accuse")
    if has("숨기|감추"):
        return say("secret")
    if has("녹음|안보인|없었|있었다|아무도|혼자") and has("했잖|했다며|그랬잖|랬잖"):
        if prior and prior["line"] in {"SC-007", "SC-008"}:
            return approved[prior["line"]]
        if prior and prior["line"] in {"ACT-footage", "ACT-camera", "LN-MEM013"}:
            return act(
                "correct", "누가 보인다, 안 보인다까진 말씀 안 드렸어요. 화면을 직접 보신 거예요?"
            )
    if has("말이된|말이돼") and "sign" in focus:
        return say("logic")
    if has("거짓|말이달|앞뒤|모순|아까랑|말이바|말을바|아까는|말이된|말이돼|다르네"):
        if has("다른사람|저사람|그사람|그분") and has("다르|달라|모순"):
            return say("compare")
        record = prior or last
        if record and record["line"] == "ACT-count":
            return act(
                "count_again", "제가 몇 가구라고 말씀드리진 않았잖아요. 몇 집으로 알고 계신데요?"
            )
        reply = earlier(approved, record, "challenge", phrase(name, "challenge"))
        return reply or say("pressure")
    if has("직접본.*아니|직접.*못봤|전해들|들은얘기"):
        return act("hearsay", "그럼 직접 보신 분 말과 전해 들은 얘기부터 구분해야겠네요.")
    if has("다말했|그러던데|들었는데|직접봤(?:다|는)|전부말|털어놨"):
        if name == "manager" and "office" in tags:
            return act(
                "office_claim",
                "제가 그렇게 안내했다는 말씀이십니까? 어떤 내용이었는지 말씀해 보십시오.",
            )
        if "office" in focus:
            return act("reported", "소장님이 뭐라고 하셨어요? 들으신 그대로 얘기해 주세요.")
        return say("source")
    if has(r"e\d\d|증거.*보여"):
        return act("unseen", "아직 제 눈으로 본 건 없어요. 어떤 자료인지 말해 주실래요?")
    if has("살인무기|흉기"):
        return say("weapon")
    if has(r"가짜|위조|usb|증거.*있"):
        return vary_reply(
            recent,
            "unverified",
            phrase(name, "doubt"),
            "어디에서 찾았는지부터 말씀해 주세요. 말만 듣고는 모르겠어요.",
            "그게 이 일과 무슨 상관인지부터 듣고 싶어요.",
            "지금 말씀만으로는 제가 봤다고 할 수 없어요.",
        )
    if has("무슨뜻|뭔뜻|무슨말|이해가안|풀어서|쉽게말"):
        if "record" in focus:
            return say("explain_audio")
        if "mail" in focus:
            return act("explain_mail", "봉투를 열지 말고 앞에 적힌 호수만 봐 달라는 얘기예요.")
        if "sign" in focus:
            return act("explain_sign", "어디에 무슨 내용으로 사인했느냐가 중요하다는 말이에요.")
        if "ledger" in focus:
            return act("explain_ledger", "누구 이름이 언제 적혔는지, 그걸 보자는 거예요.")
        if "neighbor" in focus:
            if prior and prior["line"] in {"SC-023", "LN-MEM037"}:
                return approved.get(
                    "SC-023" if prior["line"] == "LN-MEM037" else "LN-MEM037",
                    approved[prior["line"]],
                )
            if prior and prior["line"] == "LN-MEM028":
                return act("explain_neighbor", "거기 사는 사람이 저라는 얘기예요.", ["LN-MEM028"])
            return act("explain_neighbor", "옆집에 사람이 사는 걸 직접 보셨는지 궁금해서요.")
    if (
        has("확실|확신|장담|^(정말|진짜)(요|예요|야)?$")
        and prior
        and not subjects(topics(text))
        and prior["line"] != "LN-MEM015"
    ):
        if prior["line"] in {"LN-MEM037", "SC-023"}:
            return approved.get("SC-023", approved[prior["line"]])
        return say("sure")
    if has("기억이?안|기억못|기억나지"):
        return say("memory")
    if has("이름.*(?:기억|잊지)"):
        return act("remember_name", "잊지 말아 달라고요? …누구 이름인지 한 번만 더 말해 주세요.")
    if has("못알아|몰라보|저를?알아|절알아|누군지알"):
        if history and has("저|절|나|날"):
            return say("familiar")
        return say("person")
    if has("진정|좀나아|이젠괜찮|이제괜찮") and any("threat" in item["topics"] for item in history):
        return act("calming", "아직 조금… 그래도 아까보다는 나아요. 천천히 말해 주세요.")
    if has("거기누구|누구있|듣고있|여보세요|제말들|잘들려|잘들리") and "identity" not in tags:
        return act(
            "listening",
            "네, 저 여기 있어요. …듣고 있어요."
            if name != "manager"
            else "예, 관리사무소입니다. 말씀하십시오.",
        )
    if has("말하기싫|말하고싶지|그만할까"):
        return act(
            "reluctant",
            "싫다기보다… 제가 말을 잘못하면 어쩌나 싶어서요."
            if name != "manager"
            else "답변을 피하는 것으로 들리셨습니까? 문의를 계속하셔도 됩니다.",
        )
    if has("무서|겁나|두려|겁이"):
        return act(
            "fear",
            "…목소리에 티가 나요? 괜찮은 줄 알았는데."
            if name != "manager"
            else "걱정하실 일은 없습니다. …계속 말씀하십시오.",
        )
    if has("다시생각|재고"):
        if "withdraw" in focus:
            return say("reconsider")
        return say("guard") if person.trust < -5 else say("sure")
    if has("같이확인|함께확인|같이보|같이해|함께해|같이살펴"):
        if "ledger" in focus:
            return act(
                "together",
                "그럼 기록을 첫 줄부터 읽어 주세요. 제가 같이 들을게요."
                if name == "yujin"
                else "그럼 기록부터 한 줄씩 맞춰 보죠. 어디부터 볼까요?",
            )
        if "apology" in tags:
            return act("reconcile", voice["apology"] + " 어디부터 볼까요?")
        return approved.get("SC-003") or approved.get("SC-009") or say("support")
    row = topical_answer(name, focus, text, approved, history, prior)
    if row:
        return row
    if "family" in focus:
        return say("family")
    if "apology" in tags:
        return say("apology")
    if has("믿어|믿으|믿을"):
        return say("trust")
    if "support" in tags:
        return say("support")
    if "pressure" in tags:
        return say("pressure")
    if has("안녕|처음|첨|반가|이사왔"):
        return say("welcome")
    if has("물[을어]|질문|잠시|잠깐"):
        return act(
            "ask",
            "네. 한 가지만 더요. …말씀해 보세요."
            if name != "manager"
            else "예, 추가 문의 받겠습니다.",
        )
    if "follow" in tags and history:
        reply = earlier(approved, last, "remind", "“{line}” 그 얘기 말씀하시는 거예요?")
        if reply:
            return reply
    return vary_reply(
        recent,
        "clarify",
        voice["guard"] if person.trust < -10 else voice["clarify"],
        voice["avoid"],
        voice["source"],
        "잠깐만요. …제가 어디까지 들었죠?",
    )


def has_past_reference(value):
    return re.search("아까|저번|전에|지난번|예전에|그때|좀전|방금", value)


def topical_answer(name, focus, text, approved, history, prior):
    value = compact(text)
    recent = [item.get("reply") for item in history]

    def has(pattern):
        return re.search(pattern, value)

    multiple = text.count("?") > 1 or has("그리고|또한|각각|두가지")
    if multiple:
        focus = [item for item in focus if item != "voice" or "record" not in focus]
    elif "withdraw" in focus:
        focus = ["withdraw"]
    elif "recognize" in focus:
        focus = ["recognize"]
    elif "record" in focus:
        focus = ["record"]
    elif "mail" in focus and "neighbor" in focus and not has("누가살|누구.*살"):
        focus = ["mail"]
    elif "night" in focus and "sound" in focus:
        focus = ["sound"]

    answers = []
    for topic in focus[:2]:
        row = answer(name, topic, value, approved, prior)
        if row and row not in answers:
            answers.append(row)
    if len(answers) == 2 and (multiple or has("또|는데|하고|이랑|랑|도요|뭐고|인데|그런데")):
        first, second = answers
        if first["id"].startswith("ACT-"):
            first, second = second, first
        if not second["proposed_event_ids"] and not first["proposed_event_ids"]:
            return {
                **first,
                "dialogue": first["dialogue"] + " " + second["dialogue"],
                "sources": [
                    source
                    for row in answers
                    for source in ([row["id"]] if row["id"] in approved else row.get("sources", []))
                ],
                "fact_ids": first["fact_ids"] + second["fact_ids"],
            }
    if answers:
        row = answers[0]
        if row["dialogue"] in recent and not (
            row["id"] in {"SC-023", "LN-MEM037"}
            and history[-1].get("line") not in {"SC-023", "LN-MEM037"}
        ):
            return revisit(name, focus[0], row, history, approved)
        return row
    return None
