import re
import unicodedata

from app.engine.world import Relationship

TOPICS = {
    "identity": r"성함|이름이 뭐|누구세|ᄂᄀ|소개|이름을 말",
    "mail": r"우편|우펀|편지|택배|배달|봉투",
    "neighbor": r"205|이공오|옆집|옆방|공실|빈집|유진",
    "record": r"영상|cctv|씨씨|녹화|일지|목소리|녹음|카메라",
    "family": r"가족|엄마|딸|은채|사진|생일|찻잔",
    "notice": r"수칙|규칙|안내|방송|공지|관리실|게시판",
    "ledger": r"명단|원장|장부|기록|지하|보관",
    "sign": r"서명|사인|싸인|확인서|동의|도장",
    "recognize": r"인정|복원|기억|돌아",
    "withdraw": r"철회|취소|무효",
    "offer": r"인계|거래|제안|업무",
    "promise": r"약속|비밀|말하지|지켜|안 할게",
    "apology": r"미안|죄송|사과",
    "support": r"부탁|믿어|도와|안심|고마|감사|괜찮",
    "pressure": r"거짓|뻥|수상|범인|속이|말이 달|모순|라면서|다면서|의심",
    "threat": r"죽여|가만 안|협박|다치|해치|두고 봐|혼난|패버",
    "follow": r"그거|그건|그때|걔|그 사람|그분|어디|아까|다시|왜|그래서|무슨 뜻|그럼|그게",
}


def normalize(text: str):
    return unicodedata.normalize("NFKC", text).lower().strip()


def topics(text: str):
    return [key for key, pattern in TOPICS.items() if re.search(pattern, normalize(text))]


def recall(person: Relationship, text: str, approved: dict):
    tags = topics(text)
    if person.recent and "follow" in tags:
        previous = person.recent[-1]["topics"]
        inherited = [
            key
            for key in previous
            if key not in {"follow", "pressure", "threat", "support", "apology"}
        ]
        if len(tags) == 1:
            tags += inherited[:2]

    records = (
        person.recent[-5:] + [person.memories[key] for key in tags if key in person.memories][:3]
    )
    # 이전 대사도 현재 공개 조건으로 다시 검사한다. 플레이어 주장은 사실로 승격하지 않는다.
    memory = {}
    for record in records:
        key = record["line"]
        if key in approved or key.startswith("ACT-"):
            memory[record["id"]] = {
                "claim": record["claim"],
                "reply": approved[key]["dialogue"] if key in approved else key,
                "topics": record["topics"],
            }
    return tags, list(memory.values())


def remember(person: Relationship, message: dict, tags: list, line: dict, evidence_id: str | None):
    record = {
        "id": message["message_id"],
        "claim": message["content"][:240],
        "line": line["id"],
        "topics": tags[:5],
        "source": line["source"],
        "evidence": evidence_id,
        "trust": person.trust,
    }
    person.recent = [*person.recent[-7:], record]
    for tag in tags:
        if tag != "follow":
            person.memories[tag] = record
    if evidence_id:
        person.memories[evidence_id] = record
    person.disclosures.add(line["id"])
