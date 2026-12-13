"""회의록 보관함을 확인한다. 실제 엔진을 부르지 않는다."""

import json
import pathlib
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request

sys.path.insert(0, str(pathlib.Path(__file__).parent.parent))

import dashboard  # noqa: E402
from archive import ArchiveError, ArchiveStore, guess_title  # noqa: E402

NOTE = "## 1. 요약\n- 랜딩 페이지 2안으로 결정\n\n일정: 디자인 리뷰 | 2026-12-16 15:00"


class ArchiveStoreTest(unittest.TestCase):
    def setUp(self):
        self.store = ArchiveStore(tempfile.mkdtemp())

    def test_title_from_first_line(self):
        self.assertEqual(guess_title(NOTE), "랜딩 페이지 2안으로 결정")
        self.assertEqual(guess_title("## 요약\n[12/7 주간 팀 회의]\n내용"), "12/7 주간 팀 회의")
        self.assertEqual(guess_title("일정: 리뷰 | 2026-12-16 | 2층 회의실\n결정 사항 정리"), "결정 사항 정리")
        self.assertEqual(guess_title("\n\n주간 회의 정리\n내용"), "주간 회의 정리")

    def test_add_sorts_and_skips_same_content(self):
        first, created = self.store.add({"content": NOTE, "date": "2026-12-01"})
        self.assertTrue(created)
        self.assertFalse(self.store.add({"content": NOTE})[1])
        self.store.add({"content": "다른 회의", "title": "주간 회의", "date": "2026-12-07"})
        self.assertEqual([n["title"] for n in self.store.list()], ["주간 회의", "랜딩 페이지 2안으로 결정"])

    def test_update_and_delete(self):
        note, _ = self.store.add({"content": NOTE})
        self.assertEqual(self.store.update(note["id"], {"title": "새 제목"})["title"], "새 제목")
        with self.assertRaises(ArchiveError):
            self.store.update(note["id"], {"title": ""})
        self.store.delete(note["id"])
        with self.assertRaises(ArchiveError):
            self.store.delete(note["id"])

    def test_rejects_bad_note(self):
        for bad in [{"content": "  "}, {"content": "x", "date": "어제"}]:
            with self.assertRaises(ArchiveError):
                self.store.add(bad)


class ArchiveApiTest(unittest.TestCase):
    def setUp(self):
        platform = dashboard.Platform(pathlib.Path(tempfile.mkdtemp()), status_checker=lambda name: True)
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

    def test_archive_flow(self):
        status, body = self.call("POST", "/api/archive", {"content": NOTE})
        self.assertEqual((status, body["created"]), (201, True))
        self.assertEqual(self.call("POST", "/api/archive", {"content": NOTE})[0], 200)
        note_id = body["note"]["id"]
        self.assertEqual(self.call("POST", f"/api/archive/{note_id}", {"date": "2026-11-30"})[1]["date"], "2026-11-30")
        self.assertEqual(len(self.call("GET", "/api/archive")[1]["notes"]), 1)
        self.assertEqual(self.call("POST", "/api/archive", {"content": ""})[0], 400)
        self.assertEqual(self.call("DELETE", f"/api/archive/{note_id}")[0], 200)
        self.assertEqual(self.call("DELETE", f"/api/archive/{note_id}")[0], 404)
        self.assertEqual(self.call("POST", f"/api/archive/{note_id}", {"title": "x"})[0], 404)


if __name__ == "__main__":
    unittest.main()
