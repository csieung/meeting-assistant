"""회의록의 일정 줄을 캘린더 파일로 바꾸는 기능을 확인한다. 실제 엔진을 부르지 않는다."""

import json
import pathlib
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))

import calendar_ics  # noqa: E402
import custom_loader  # noqa: E402
import dashboard  # noqa: E402
from schedule import ScheduleError, ScheduleStore  # noqa: E402

ANSWER = """1. 요약
- 다음 스프린트 범위를 정했다.

5. 일정
일정: 디자인 리뷰 | 2026-12-10 14:00 | 90분 | 3층 회의실
- 일정: 보고서 마감 | 2026-12-15
일정: 잘못된 날짜 | 2026-13-40 10:00
일정: 날짜 없음
"""


class ParseTest(unittest.TestCase):
    def test_reads_lines(self):
        events = calendar_ics.parse(ANSWER)
        self.assertEqual(len(events), 2)
        self.assertEqual(events[0], {"title": "디자인 리뷰", "start": "2026-12-10T14:00", "minutes": 90,
                                     "allDay": False, "location": "3층 회의실"})
        self.assertTrue(events[1]["allDay"])
        self.assertEqual(events[1]["minutes"], 60)

    def test_no_lines(self):
        self.assertEqual(calendar_ics.parse("일정이 없는 답"), [])


class IcsTest(unittest.TestCase):
    def test_builds_calendar(self):
        ics = calendar_ics.to_ics(calendar_ics.parse(ANSWER))
        self.assertTrue(ics.startswith("BEGIN:VCALENDAR\r\n"))
        self.assertEqual(ics.count("BEGIN:VEVENT"), 2)
        self.assertIn("DTSTART:20261210T140000", ics)
        self.assertIn("DTEND:20261210T153000", ics)
        self.assertIn("DTSTART;VALUE=DATE:20261215", ics)
        self.assertIn("LOCATION:3층 회의실", ics)

    def test_escapes_text(self):
        ics = calendar_ics.to_ics(calendar_ics.parse("일정: 회의, 정리; 끝 | 2026-12-01"))
        self.assertIn("SUMMARY:회의\\, 정리\\; 끝", ics)


class ScheduleStoreTest(unittest.TestCase):
    def setUp(self):
        self.store = ScheduleStore(tempfile.mkdtemp())

    def test_add_sorts_and_skips_duplicates(self):
        events = calendar_ics.parse(ANSWER)
        self.assertEqual(len(self.store.add(events)), 2)
        self.assertEqual(self.store.add(events[:1]), [])
        self.assertEqual([e["title"] for e in self.store.list()], ["디자인 리뷰", "보고서 마감"])

    def test_update_and_delete(self):
        item = self.store.add([{"title": "리뷰", "start": "2026-12-10T14:00"}])[0]
        self.assertTrue(self.store.update(item["id"], {"done": True})["done"])
        self.store.delete(item["id"])
        self.assertEqual(self.store.list(), [])
        with self.assertRaises(ScheduleError):
            self.store.delete(item["id"])

    def test_rejects_bad_event(self):
        for bad in [{"start": "2026-12-10T14:00"}, {"title": "x", "start": "내일"}]:
            with self.assertRaises(ScheduleError):
                self.store.add([bad])


class ScheduleApiTest(unittest.TestCase):
    def setUp(self):
        self.root = pathlib.Path(tempfile.mkdtemp())
        platform = dashboard.Platform(self.root, status_checker=lambda name: True)
        self.server = dashboard.serve(platform, port=0)
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def tearDown(self):
        self.server.shutdown()
        self.server.server_close()

    def call(self, method, path, body=None):
        data = json.dumps(body).encode() if body is not None else None
        request = urllib.request.Request(f"http://127.0.0.1:{self.server.server_address[1]}{path}", data=data,
                                         method=method, headers={"Content-Type": "application/json"})
        try:
            with urllib.request.urlopen(request, timeout=10) as response:
                return response.status, json.loads(response.read())
        except urllib.error.HTTPError as error:
            with error:
                return error.code, json.loads(error.read())

    def test_schedule_flow(self):
        status, body = self.call("POST", "/api/schedule", {"text": ANSWER})
        self.assertEqual((status, len(body["added"])), (201, 2))
        events = self.call("GET", "/api/schedule")[1]["events"]
        first = events[0]["id"]
        self.assertTrue(self.call("POST", f"/api/schedule/{first}", {"done": True})[1]["done"])
        status, body = self.call("POST", "/api/calendar", {"events": events})
        self.assertEqual(body["ics"].count("BEGIN:VEVENT"), 2)
        self.assertEqual(self.call("DELETE", f"/api/schedule/{first}")[0], 200)
        self.assertEqual(self.call("DELETE", f"/api/schedule/{first}")[0], 404)
        self.assertEqual(self.call("POST", "/api/schedule", {"text": "일정 없음"})[0], 400)
        self.assertEqual(self.call("POST", "/api/calendar", {"events": [{"start": "틀림"}]})[0], 400)

    def test_transforms(self):
        (self.root / "custom").mkdir()
        (self.root / "custom" / "변환.json").write_text(
            json.dumps({"buttons": [{"label": "요약", "prompt": "요약해"}, {"label": "빈 것"}]}), encoding="utf-8")
        self.assertEqual(self.call("GET", "/api/transforms")[1], {"buttons": [{"label": "요약", "prompt": "요약해"}]})
        self.assertGreater(len(custom_loader.transforms()), 0)   # 실제 custom/변환.json도 읽힌다


if __name__ == "__main__":
    unittest.main()
