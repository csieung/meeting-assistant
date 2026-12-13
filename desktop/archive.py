"""회의록 보관함. 회의록은 archive/보관함.json 파일 하나에 남는다. 엔진 이름을 모르는 플랫폼 층이다.

회의록 하나의 꼴:
    {"id", "title", "date": "2026-12-07", "content", "created", "updated"}
"""

import datetime
import json
import os
import pathlib
import re
import threading
import time
import uuid

MAX_CONTENT = 200_000


class ArchiveError(Exception):
    pass


def guess_title(content):
    """회의록의 제목을 짓는다. "[12/7 주간 팀 회의]"처럼 회의 이름이 있으면 그것을, 없으면 첫 글줄을 쓴다.
    "## 1. 요약"처럼 짧은 절 제목은 건너뛴다."""
    lines = [re.sub(r"^[#>*\-\s\d.]+", "", l).strip(" *[]") for l in content.splitlines()]
    for raw in content.splitlines():
        named = re.match(r"^\s*[#*\s]*\[([^\]]*회의(?!실)[^\]]*)\]", raw)   # "[12/7 주간 팀 회의]" 꼴
        if named and len(named.group(1)) <= 60:
            return named.group(1).strip()
    for raw, line in zip(content.splitlines(), lines):
        is_heading = raw.lstrip().startswith("#") or re.match(r"^\s*\d+\.\s*\S{1,8}\s*$", raw)
        if line and not is_heading and not line.startswith("일정"):
            return line[:60]
    for line in lines:
        if line:
            return line[:60]
    return "제목 없는 회의록"


def clean(note, partial=False):
    if not isinstance(note, dict):
        raise ArchiveError("회의록은 JSON 객체입니다.")
    out = {}
    if not partial or "content" in note:
        content = str(note.get("content") or "").strip()
        if not content:
            raise ArchiveError("회의록 내용이 없습니다.")
        out["content"] = content[:MAX_CONTENT]
    if not partial or "title" in note:
        title = str(note.get("title") or "").strip()
        if not title and partial:
            raise ArchiveError("제목이 비었습니다.")
        out["title"] = (title or guess_title(out["content"]))[:200]
    if not partial or "date" in note:
        date = str(note.get("date") or datetime.date.today().isoformat())
        try:
            out["date"] = datetime.date.fromisoformat(date).isoformat()
        except ValueError:
            raise ArchiveError("날짜는 2026-12-07 꼴로 씁니다.")
    return out


class ArchiveStore:
    def __init__(self, folder):
        self.path = pathlib.Path(folder) / "보관함.json"
        self.lock = threading.Lock()

    def _read(self):
        if not self.path.exists():
            return []
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            raise ArchiveError("보관함 파일을 읽지 못했습니다.")
        return data if isinstance(data, list) else []

    def _write(self, notes):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temp = self.path.with_suffix(".tmp")
        temp.write_text(json.dumps(notes, ensure_ascii=False, indent=2), encoding="utf-8")
        for attempt in range(5):   # Windows에서 다른 프로그램이 파일을 열고 있으면 잠깐 뒤에 다시 한다
            try:
                return os.replace(temp, self.path)
            except PermissionError:
                if attempt == 4:
                    raise ArchiveError("보관함 파일을 저장하지 못했습니다.")
                time.sleep(0.1)

    def list(self):
        """새 회의 날짜가 먼저 오게 돌려준다."""
        with self.lock:
            return sorted(self._read(), key=lambda n: (n["date"], n["created"]), reverse=True)

    def add(self, note):
        now = datetime.datetime.now().isoformat(timespec="seconds")
        item = dict(clean(note), id=uuid.uuid4().hex[:12], created=now, updated=now)
        with self.lock:
            notes = self._read()
            same = next((n for n in notes if n["content"] == item["content"]), None)
            if same:   # 같은 글을 두 번 눌러도 하나만 남긴다
                return same, False
            self._write(notes + [item])
        return item, True

    def update(self, note_id, fields):
        changes = clean(fields, partial=True)
        with self.lock:
            notes = self._read()
            for note in notes:
                if note["id"] == note_id:
                    note.update(changes, updated=datetime.datetime.now().isoformat(timespec="seconds"))
                    self._write(notes)
                    return note
        raise ArchiveError("없는 회의록입니다.")

    def delete(self, note_id):
        with self.lock:
            notes = self._read()
            rest = [n for n in notes if n["id"] != note_id]
            if len(rest) == len(notes):
                raise ArchiveError("없는 회의록입니다.")
            self._write(rest)
