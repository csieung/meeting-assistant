"""가상의 메모로 후보, 원문, 사용자 확인 전 미저장, 중복을 확인한다."""
import json
import tempfile
import threading
import unittest
import urllib.request

import dashboard
import engines
from minutes import analyze, predict
from schedule import ScheduleStore


class MinutesTest(unittest.TestCase):
    def item(self, text, base="2026-12-13"):
        return analyze(text, base)["items"][0]

    def test_classifier_examples_outside_training_set(self):
        for sample, expected in [
            ("홍보물 디자인을 검토하기", "task"), ("강의실을 사용하기로 했어요", "decision"),
            ("예산은 아직 못 정했어요", "question"), ("다음 회의는 내일 오후입니다", "meeting")
        ]:
            with self.subTest(sample=sample):
                self.assertEqual(predict(sample), expected)

    def test_classifier_supplies_implicit_action(self):
        self.assertEqual(self.item("포스터를 검토해 주세요")["kind"], "task")

    def test_source_and_owner(self):
        data = analyze("결정: 발표는 온라인으로 진행합니다.\n\n[00:01:10] 민지는 내일까지 영상 편집\n장소는 어디인가요?", "2026-12-13")
        self.assertEqual(len(data["decisions"]), 1)
        self.assertEqual(len(data["questions"]), 1)
        item = data["items"][0]
        self.assertEqual((item["line"], item["source"], item["owner"], item["title"]),
                         (3, "민지는 내일까지 영상 편집", "민지", "영상 편집"))
        self.assertEqual(item["date"], "2026-12-14")

    def test_spoken_date_and_clock(self):
        item = self.item("다음 회의는 다음 주 수요일 오후 두 시입니다.")
        self.assertEqual((item["date"], item["time"]), ("2026-12-16", "14:00"))

    def test_twelve(self):
        self.assertEqual(self.item("다음 회의는 내일 오전 열두 시 반")["time"], "00:30")
        self.assertEqual(self.item("다음 회의는 내일 오후 12시")["time"], "12:00")

    def test_ambiguous_and_invalid_dates(self):
        for hint in ["2월 31일", "내일 또는 모레", "다음 주", "내일 36시", "2026-12-01", "내일 2시"]:
            with self.subTest(hint=hint):
                self.assertTrue(self.item("다음 회의는 " + hint)["warning"])

    def test_no_person_or_deadline_invented(self):
        item = self.item("할 일: 발표 자료 공유")
        self.assertEqual((item["owner"],item["date"],item["time"]), ("","",""))
        self.assertTrue(item["warning"])

    def test_do_not_treat_cancelled_or_tentative_meetings_as_events(self):
        for line in ["내일 회의는 취소입니다.", "내일 다시 모일까요?", "회의는 잠정 보류", "다음 주에 제출하지 않기로 했습니다."]:
            self.assertFalse(analyze(line, "2026-12-13")["items"])

    def test_year_rollover(self):
        self.assertEqual(self.item("내일까지 발표 자료 공유", "2026-12-31")["date"], "2027-01-01")

    def test_duplicate_sentence(self):
        self.assertEqual(len(analyze("내일까지 자료 공유\n내일까지 자료 공유","2026-12-13")["items"]),1)

    def test_duplicate_batch(self):
        with tempfile.TemporaryDirectory() as folder:
            store = ScheduleStore(folder)
            e = dict(title="주간 미팅",start="2026-12-15T14:00")
            self.assertEqual(len(store.add([e,e])),1)
            self.assertEqual(len(store.add([e])),0)

    def test_bad_input(self):
        for text,date in [("","2026-12-13"),(7,"2026-12-13"),("a"*50001,"2026-12-13"),("회의",None),("회의","2026-99-32")]:
            with self.assertRaises(ValueError):
                analyze(text,date)

    def test_review_is_read_only(self):
        with tempfile.TemporaryDirectory() as folder:
            platform = dashboard.Platform(folder)
            with dashboard.serve(platform,port=0) as server:
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try:
                    body=json.dumps({"date":"2026-12-13","text":"지훈은 내일까지 자료 공유"}).encode()
                    url=f"http://127.0.0.1:{server.server_port}/api/minutes"
                    with urllib.request.urlopen(url,body,timeout=3) as response:
                        self.assertEqual(json.load(response)["items"][0]["owner"],"지훈")
                    self.assertEqual(platform.schedule.list(),[])
                    self.assertEqual(platform.archive.list(),[])
                    self.assertIsNone(platform.store.latest())
                finally:
                    server.shutdown()

    def test_default_adapter(self):
        self.assertEqual(engines.names()[0],"codex")
        self.assertEqual(engines.get(engines.names()[0]).safe_mode,"read-only")
