"""Validate academy content with Python's standard library."""
import json
import sqlite3
from collections import Counter
from pathlib import Path

def load(path):
    return json.loads(Path(path).read_text())

lessons = load("curriculum.json")
intro = load("introduction.json")
lesson_ids = {lesson["id"] for lesson in lessons}
assert all(item["reference"] in lesson_ids for item in intro)
all_ids = [item["id"] for item in lessons + intro]
assert len(set(all_ids)) == len(all_ids), "Duplicate lesson ID"
topics = {(item["title"], item["module"]) for item in lessons}
topics.update((item["title"], "Introduction to EAM") for item in intro)
quizzes = load("quizzes.json")
assert len({q["id"] for q in quizzes}) == len(quizzes)
for quiz in quizzes:
    assert (quiz["lesson"], quiz["module"]) in topics, quiz["id"]
    assert 0 <= quiz["answer"] < len(quiz["options"]) and quiz["explain"], quiz["id"]

diagrams = load("lesson-diagrams.json")
annotations = load("lesson-notes.json")
functional = {lesson["id"] for lesson in lessons if lesson["type"] == "functional"}
functional.update(item["id"] for item in intro)
assert diagrams.keys() == annotations.keys() == set(all_ids), "Incomplete visual curriculum"
for lid, diagram in diagrams.items():
    assert len(annotations[lid]) == len(diagram["labels"]) and all(annotations[lid]), lid

table_rows = {row["name"]: row for path in load("data/tables.json") for row in load(path)}
for lid, records in load("lesson-records.json").items():
    assert lid in functional and records, lid
    for record in records:
        source = table_rows[record["table"]]
        if key := record.get("keys"):
            assert key["columns"] == source["pk"], (lid, key)
            assert (key["kind"] == "Primary key") == (source["pk_source"] == "pk"), (lid, key)
        if edge := record.get("relationship"):
            target = table_rows[edge["target"]]
            assert all(a in {c[0] for c in source["cols"]} and b in {c[0] for c in target["cols"]} for a, b in edge["columns"]), (lid, edge)
            declared = any(fk["to"] == edge["target"] and fk["cols"] == edge["columns"] for fk in source["out_fks"])
            assert edge["kind"] == ("Declared foreign key" if declared else "Candidate join"), (lid, edge)

bank = load("challenges.json")["exercises"]
assert [x["id"] for x in bank] == list(range(1, len(bank)+1))
for index in range(2):
    db = sqlite3.connect(f"file:data/practice-{index}.db?mode=ro", uri=True)
    for task in bank:
        cursor = db.execute(task["sql"])
        actual = cursor.fetchall()
        expected = list(map(tuple, task["expected"][index]))
        assert len(cursor.description) == task["cols"], task["id"]
        if task["ordered"]:
            assert actual == expected, task["id"]
        else:
            assert Counter(actual) == Counter(expected), task["id"]
    db.close()

worker = Path("sw.js").read_text()
assets = json.loads(worker.split("const files = ", 1)[1].split(";", 1)[0])
assert all(Path(asset).is_file() for asset in assets), "Missing offline asset"

fp = load("first-principles.json")
assert set(fp.keys()) == set(all_ids), "Incomplete first-principles.json coverage"
for lid in all_ids:
    entry = fp[lid]
    assert entry.get("bedrock") and entry.get("mentalModel") and entry.get("failureMode"), lid
    assert all(entry["constraints"].get(k) for k in ("hard", "config", "myth")), lid
    assert all(entry["socratic"].get(k) for k in ("question", "hint", "reasoning")), lid
    assert all(entry["feynman"].get(k) for k in ("prompt", "strongSignal", "jargonTrap")), lid

enr = load("enrichment.json")
assert set(all_ids).issubset(enr.keys()), "Missing lesson ID enrichment coverage"
assert topics.issubset({(q["lesson"], q["module"]) for q in quizzes}), "Lessons missing quiz coverage"

print(f"Verified {len(all_ids)} lessons, {len(fp)} first-principles guides, {len(quizzes)} quizzes and {2*len(bank)} SQL results.")
