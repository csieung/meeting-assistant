"""앱 안의 일정판. 일정은 schedule/일정.json 파일 하나에 남는다. 엔진 이름을 모르는 플랫폼 층이다.

일정 하나의 꼴:
    {"id", "title", "start": "2026-12-10T14:00", "minutes", "allDay", "location", "memo", "done"}
"""

import datetime
import json
import os
import pathlib
import threading
import time
import uuid

FIELDS = {"title", "start", "minutes", "allDay", "location", "memo", "done"}


class ScheduleError(Exception):
    pass


def clean(event, partial=False):
    """받은 일정을 검사해 저장할 꼴로 만든다. partial이면 온 칸만 본다."""
    if not isinstance(event, dict):
        raise ScheduleError("일정은 JSON 객체입니다.")
    out = {}
    if not partial or "title" in event:
        title = str(event.get("title") or "").strip()
        if not title:
            raise ScheduleError("일정의 제목이 없습니다.")
        out["title"] = title[:200]
    if not partial or "start" in event:
        try:
            start = datetime.datetime.fromisoformat(str(event.get("start") or ""))
        except ValueError:
            raise ScheduleError("시작은 2026-12-10T14:00 꼴로 씁니다.")
        out["start"] = start.isoformat(timespec="minutes")
    if not partial or "minutes" in event:
        try:
            out["minutes"] = max(1, min(int(event.get("minutes") or 60), 24 * 60))
        except (TypeError, ValueError):
            raise ScheduleError("길이는 분 단위 숫자입니다.")
    for key in ("allDay", "done"):
        if not partial or key in event:
            out[key] = event.get(key) is True
    for key in ("location", "memo"):
        if not partial or key in event:
            out[key] = str(event.get(key) or "").strip()[:500]
    return out


class ScheduleStore:
    def __init__(self, folder):
        self.path = pathlib.Path(folder) / "일정.json"
        self.lock = threading.Lock()

    def _read(self):
        if not self.path.exists():
            return []
        try:
            data = json.loads(self.path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            raise ScheduleError("일정 파일을 읽지 못했습니다.")
        return data if isinstance(data, list) else []

    def _write(self, events):
        self.path.parent.mkdir(parents=True, exist_ok=True)
        temp = self.path.with_suffix(".tmp")
        temp.write_text(json.dumps(events, ensure_ascii=False, indent=2), encoding="utf-8")
        for attempt in range(5):   # Windows에서 다른 프로그램이 파일을 열고 있으면 잠깐 뒤에 다시 한다
            try:
                return os.replace(temp, self.path)
            except PermissionError:
                if attempt == 4:
                    raise ScheduleError("일정 파일을 저장하지 못했습니다.")
                time.sleep(0.1)

    def list(self):
        with self.lock:
            return sorted(self._read(), key=lambda e: e["start"])

    def add(self, events):
        items = [dict(clean(e), id=uuid.uuid4().hex[:12]) for e in events]
        with self.lock:
            all_events = self._read()
            known = {(e["title"], e["start"]) for e in all_events}
            added = []
            for item in items:
                key = (item["title"], item["start"])
                if key not in known:
                    known.add(key)
                    added.append(item)
            self._write(all_events + added)
        return added

    def update(self, event_id, fields):
        changes = clean(fields, partial=True)
        with self.lock:
            events = self._read()
            for event in events:
                if event["id"] == event_id:
                    event.update(changes)
                    self._write(events)
                    return event
        raise ScheduleError("없는 일정입니다.")

    def delete(self, event_id):
        with self.lock:
            events = self._read()
            rest = [e for e in events if e["id"] != event_id]
            if len(rest) == len(events):
                raise ScheduleError("없는 일정입니다.")
            self._write(rest)
