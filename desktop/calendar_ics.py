"""회의록의 일정 줄을 캘린더 파일(.ics)로 바꾼다. 엔진 이름을 모르는 플랫폼 층이다.

엔진은 custom/업무.md의 안내대로 답 끝에 일정 줄을 쓴다:
    일정: 제목 | 2026-12-10 14:00 | 60분 | 장소
시각을 빼면 하루 종일 일정이고, 길이를 빼면 60분, 장소는 빼도 된다.
.ics 파일은 Google 캘린더, Outlook, 애플 캘린더 어디에나 열어서 등록할 수 있다.
"""

import datetime
import re
import uuid

LINE = re.compile(r"^\s*[-*]?\s*일정\s*[:：]\s*(.+)$", re.MULTILINE)
WHEN = re.compile(r"^(\d{4})-(\d{1,2})-(\d{1,2})(?:\s+(\d{1,2}):(\d{2}))?$")
MINUTES = re.compile(r"^(\d+)\s*분$")
DEFAULT_MINUTES = 60


def parse(text):
    """글에서 일정 줄을 찾아 [{"title", "start", "minutes", "allDay", "location"}]로 돌려준다."""
    events = []
    for match in LINE.finditer(text or ""):
        fields = [f.strip() for f in match.group(1).split("|")]
        if len(fields) < 2 or not fields[0]:
            continue
        when = WHEN.match(fields[1])
        if not when:
            continue
        year, month, day, hour, minute = when.groups()
        try:
            start = datetime.datetime(int(year), int(month), int(day), int(hour or 0), int(minute or 0))
        except ValueError:
            continue
        minutes, location = DEFAULT_MINUTES, ""
        for extra in fields[2:]:
            length = MINUTES.match(extra)
            if length:
                minutes = int(length.group(1))
            elif extra:
                location = extra
        events.append({"title": fields[0], "start": start.isoformat(timespec="minutes"),
                       "minutes": minutes, "allDay": hour is None, "location": location})
    return events


def event(item):
    """일정판의 일정을 .ics에 쓸 꼴로 맞춘다. 시작이나 길이가 틀리면 ValueError를 낸다."""
    item = item if isinstance(item, dict) else {}
    try:
        start = datetime.datetime.fromisoformat(str(item.get("start") or ""))
        minutes = int(item.get("minutes") or DEFAULT_MINUTES)
    except (TypeError, ValueError):
        raise ValueError("일정의 시작이나 길이가 틀립니다.")
    return {"title": str(item.get("title") or "일정"), "start": start.isoformat(timespec="minutes"),
            "minutes": minutes, "allDay": item.get("allDay") is True,
            "location": str(item.get("location") or "")}


def _escape(value):
    return value.replace("\\", "\\\\").replace(";", "\\;").replace(",", "\\,").replace("\n", "\\n")


def to_ics(events):
    """일정 목록을 .ics 글로 만든다. 시각은 이 컴퓨터의 현지 시각(떠 있는 시각)으로 쓴다."""
    stamp = datetime.datetime.now(datetime.timezone.utc).strftime("%Y%m%dT%H%M%SZ")
    lines = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//acp-starter//meeting-notes//KO", "CALSCALE:GREGORIAN"]
    for event in events:
        start = datetime.datetime.fromisoformat(event["start"])
        lines += ["BEGIN:VEVENT", f"UID:{uuid.uuid4()}@acp-starter", f"DTSTAMP:{stamp}"]
        if event["allDay"]:
            end = start + datetime.timedelta(days=1)
            lines += [f"DTSTART;VALUE=DATE:{start:%Y%m%d}", f"DTEND;VALUE=DATE:{end:%Y%m%d}"]
        else:
            end = start + datetime.timedelta(minutes=event["minutes"])
            lines += [f"DTSTART:{start:%Y%m%dT%H%M%S}", f"DTEND:{end:%Y%m%dT%H%M%S}"]
        lines.append(f"SUMMARY:{_escape(event['title'])}")
        if event["location"]:
            lines.append(f"LOCATION:{_escape(event['location'])}")
        lines.append("END:VEVENT")
    lines.append("END:VCALENDAR")
    return "\r\n".join(lines) + "\r\n"
