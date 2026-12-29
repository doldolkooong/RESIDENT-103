import re
import unicodedata

from app.engine.world import Relationship

# 대화의 대상과 이번 발화의 태도를 분리한다. 추궁이나 사과는 다음 턴에 넘기지 않는다.
SUBJECTS = {
    "identity": (
        r"성함|존함|누구세|누구시|누구야|누구신|ᄂᄀ|자기소개|몇호.*사|댁이어디|어느집.*사|"
        r"소장님?(?:이세|맞|인가|이신)|이름(?:이?뭐|이어떻|이었|을?말|좀|다시|알려|이요|은요|$)"
    ),
    "mail": r"우[편펀]|편지|택배|배달|봉투|우체통|등기|수취인|받는사람|선반",
    "neighbor": r"205|이공오|옆집|옆방|공실|빈집|유진|거긴?비어|비어있|비었다",
    "record": r"영상|cctv|씨씨|녹화|일지|녹음|카메라|화면|장면|찍혔|음성|인터폰|삭제|지[웠운우워울움]",
    "voice": r"목소리",
    "sound": r"소리|발소리|쿵|소음|노크|두드리",
    "night": r"어젯?밤|어제|새벽|간밤|알리바이|그날밤|어디(?:에)?(?:계셨|있었)",
    "family": r"가족|엄마|어머[님니]|아버지|아빠|혼자사|혼자지내",
    "daughter": r"딸|은채",
    "photo": r"사진|앨범|빈자리",
    "cup": r"찻잔|머그컵|찻?잔이두",
    "note": r"쪽지|메모지",
    "notice": r"게시판|공고|안내문|공지|벽보",
    "broadcast": r"방송|스피커",
    "rules": r"수칙|규칙|규정",
    "office": r"관리(?:사무소|실|소장)|소장님|경비실",
    "count": r"몇(?:세대|가구|명이나살)|세대수|가구수",
    "basement": r"지하|보관실",
    "ledger": r"명단|원장|장부|기록|입주자명부|대장|명부",
    "sign": r"서명|[사싸]인|확인서|동의|도장|날인",
    "recognize": r"인정|복원|되돌|기억(?:을?찾|이?돌아)|살았던",
    "withdraw": r"철회|취소|무효|물리[고면]|번복",
    "offer": r"인계|거래|제안|업무|조건|넘겨",
    "midnight": r"자정|밤열두|(?<!\d)0시|00:00",
    "report": r"신고|경찰",
    "move": r"이사가|이사하|이사갈|떠나|나가고싶",
}
ATTITUDES = {
    "promise": r"약속|비밀|발설|말하지(?:마|않)|말안할|얘기안할|안알릴|누설|우리끼리|말안해|말씀안|말할일없|말하지는않",
    "apology": r"미안|죄송|사과|잘못했|실례했|심했|ᄌᄉ",
    "support": r"믿어|믿을게|도와|안심|고마|감사|괜찮아요[.!]*$|같이|함께|걱정마",
    "pressure": r"거짓|뻥|수상|범인|속이|말이달|말이바|모순|의심|말이돼|말이된|숨기|앞뒤|다르[네잖]|라면서|다면서",
    "threat": r"죽여|죽일|가만안|협박하|다치고|해칠|두고봐|혼난|패버|해치겠",
    "follow": (
        r"그[거건걸곳때집분게럼쪽날말일]|걔|거[기긴길]|그사람|어디|아까|다시|왜|그래서|무슨뜻|"
        r"멎었|그쳤|안들려|조용해졌|아직들|방금멈|전에말|저번|지난번|현관|그장면|그대로|그다음|"
        r"방금|확실|정말|진짜|맞아|맞나|더말|좀더|계속|자세|구체적|또요|언제|누가|"
        r"뭐[가를](?:요|죠)|뭘|어떻게|잖아|라고요|생각해|기억[이나]|같이확인|바뀌|거짓|"
        r"말이달|맞죠|어떤거|무서워|직접|어느걸|어느거|문앞|그러면|달라|그얘기|언제쯤|몇시|그자료|"
        r"^(?:네|응|아뇨|아니요|맞아요|그래요|진심|그렇죠|있어요|없어요|몰라요|잘모르겠어요)$"
    ),
}


def normalize(text: str):
    return unicodedata.normalize("NFKC", text).lower().strip()


def compact(text: str):
    return re.sub(r"[\s?!.,…~。？！]+", "", normalize(text))


def topics(text: str):
    value = compact(text)
    tags = [key for key, pattern in SUBJECTS.items() if re.search(pattern, value)]
    if "sound" in tags and {"voice", "record", "broadcast"}.intersection(tags):
        tags.remove("sound")
    if "identity" in tags and re.search(r"그(?:분|사람)|옆집.*누구|의이름|딸이름", value):
        tags.remove("identity")
    if "identity" in tags and "office" in tags and re.search("소장님?(?:이세|맞|인가|이신)", value):
        tags.remove("office")
    if "voice" in tags and "record" not in tags and re.search(r"남았|만들|녹음|들렸", value):
        tags.insert(0, "record")
    tags.extend(key for key, pattern in ATTITUDES.items() if re.search(pattern, value))
    if re.search("감사|고마|다른질문|다른얘기", value) and "follow" in tags:
        tags.remove("follow")
    return tags


def subjects(tags):
    return [tag for tag in tags if tag in SUBJECTS]


def recall(person: Relationship, text: str, approved: dict):
    value = compact(text)
    tags = topics(text)
    # 정정한 대상만 남긴다. 질문에서 빠진 대상은 가장 가까운 관련 발화에서 찾는다.
    correction = re.split("말고|아니라", value)[-1]
    if correction != value and subjects(topics(correction)):
        tags = [*subjects(topics(correction)), *(tag for tag in tags if tag in ATTITUDES)]

    records = [item for item in person.recent if available(item, approved)]
    if records:
        previous = next(
            (
                subjects(item["topics"])
                for item in reversed(records)
                if subjects(item["topics"]) or "closed" in item["topics"]
            ),
            [],
        )
        if (
            "record" in previous
            and "sound" in tags
            and not re.search("발소리|복도|방금|노크|소음", value)
        ):
            tags[tags.index("sound")] = "record"
        if (
            "record" in previous
            and not set(subjects(tags)) - {"night"}
            and re.search(
                r"(?:\d{1,2}|[한두세네다섯여섯일곱아홉열]+)시(?:반|쯤|경|정도|요|예요|에|$)", value
            )
        ):
            tags.insert(0, "record")
        if "mail" in previous and re.fullmatch(
            r"(?:네)?\d{3}호(?:요|예요|에요|라고요|입니다|라고적혀있어요)?", value
        ):
            tags.insert(0, "mail")
    if "follow" in tags and not subjects(tags) and "promise" not in tags:
        referent = None
        if re.search("그분|그사람|걔", value):
            referent = {"daughter", "neighbor", "office", "family"}
        elif re.search("거[기긴길]|그곳", value):
            referent = {
                "night",
                "neighbor",
                "basement",
                "office",
                "mail",
                "sound",
                "record",
                "notice",
            }
        for record in reversed(records if referent else records[-3:]):
            previous = subjects(record["topics"])
            if "closed" in record["topics"]:
                break
            if previous and (not referent or referent.intersection(previous)):
                tags += [tag for tag in previous if not referent or tag in referent][:1]
                break

    if re.search("그만|얘긴접|말하지말자|다른얘기", value):
        tags.append("closed")
    related = [person.memories[key] for key in tags if key in person.memories]
    if re.search("처음.*(?:만|얘기|말|했던|물|질문)|첫질문", value) and "first" in person.memories:
        related.append(person.memories["first"])

    memory = {}
    for item in [*related[:4], *records[-5:]]:
        if not available(item, approved):
            continue
        row = approved.get(item["line"], {})
        memory.pop(item["id"], None)
        memory[item["id"]] = {
            "claim": item["claim"],
            "reply": item.get("reply", row.get("dialogue", "")),
            "topics": item["topics"],
        }
    return list(dict.fromkeys(tags)), list(memory.values())


def available(record: dict, approved: dict):
    # 이전 저장 데이터에는 최종 발화가 없으므로 현재 허용된 정본만 다시 조회한다.
    key = record["line"]
    return (key in approved or key.startswith("ACT-") or key == "refusal") and all(
        source in approved for source in record.get("sources", [])
    )


def remember(person: Relationship, message: dict, tags: list, line: dict, evidence_id: str | None):
    record = {
        "id": message["message_id"],
        "claim": message["content"][:240],
        "line": line["id"],
        "topics": tags,
        "source": line["source"],
        "sources": line.get("sources", []),
        "reply": line["dialogue"],
        "evidence": evidence_id,
        "trust": person.trust,
    }
    person.recent = [*person.recent[-7:], record]
    person.memories.setdefault("first", record)
    for tag in tags:
        if tag == "promise":
            if (
                re.search(
                    "할게|않을게|지킬게|하겠|약속해|않겠|안할|안알릴|우리끼리|말안해|말씀안",
                    compact(record["claim"]),
                )
                and "기억" not in record["claim"]
            ):
                person.memories.setdefault(tag, record)
        elif tag not in {"follow", "closed"}:
            person.memories[tag] = record
    if evidence_id:
        person.memories[evidence_id] = record
    person.disclosures.add(line["id"])
