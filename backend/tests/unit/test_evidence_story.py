from app.modules.evidence.story import CONNECTIONS, STORIES, story


def test_all_records_are_readable_before_and_after_comparison():
    keys = {f"E{i:02d}" for i in range(1, 31)}
    assert set(STORIES) == keys
    all_records = {key: {"title": key, "snapshot": {}} for key in keys}
    for key in keys:
        entry = story(key, {key: all_records[key]})
        assert not entry["links"]
        assert len(entry["paragraphs"]) == 4
        assert len("".join(entry["paragraphs"])) >= 145
        assert all("{" not in text for text in entry["paragraphs"])
        connected = story(key, all_records)
        assert connected["paragraphs"] == entry["paragraphs"]
        assert all("{" not in link["text"] for link in connected["links"])
    for left, right, _ in CONNECTIONS:
        pair = {key: all_records[key] for key in (left, right)}
        assert [item["id"] for item in story(left, pair)["links"]] == [right]
        assert [item["id"] for item in story(right, pair)["links"]] == [left]


def test_footage_follows_actual_first_contact():
    evidence = {
        "E14": {"title": "최초 영상", "snapshot": {"variant": "door_open"}},
        "E15": {"title": "변경된 영상"},
    }
    assert "내 모습" in story("E14", evidence)["paragraphs"][1]
    assert "내 모습" in story("E15", evidence)["links"][0]["text"]
    evidence["E14"]["snapshot"]["variant"] = "intercom_only"
    assert "인터폰" in story("E14", evidence)["paragraphs"][1]
    assert "인터폰" in story("E15", evidence)["links"][0]["text"]
