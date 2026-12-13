"""실제 사람의 음성이나 외부 계정을 사용하지 않는 자동 변환 회귀 검사."""
import datetime as dt
import io
import json
from pathlib import Path
import sys
import tempfile
import threading
from types import SimpleNamespace
import unittest
from unittest.mock import Mock, patch
import urllib.error
import urllib.request

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import dashboard
import engines
import record_minutes as rm
import speech

DAY = "2026-12-13"
TEXT = "[00:01:20] 결정: 발표 자료를 공유합니다.\n[00:03:10] 지민은 내일까지 보고서 제출\n[00:04:10] 다음 회의는 다음 주 수요일 오후 두 시입니다."
ANSWER = dict(summary=["발표 자료를 공유합니다."], decisions=["자료 공유"], questions=[],
              items=[dict(line=2, kind="task", title="보고서 제출", owner="지민"),
                     dict(line=3, kind="meeting", title="다음 회의", owner="")])


def output(data):
    return rm.parse(json.dumps(data, ensure_ascii=False), TEXT.splitlines(), dt.date.fromisoformat(DAY))


class RecordingTest(unittest.TestCase):
    def test_timestamp_and_meeting_date(self):
        self.assertEqual(speech.timestamp(3675.45), "[01:01:15]")
        one, two = output(ANSWER)["items"]
        self.assertEqual((one["owner"], one["date"], one["time"]), ("지민", "2026-12-14", ""))
        self.assertEqual((two["date"], two["time"], two["line"]), ("2026-12-16", "14:00", 3))
        self.assertEqual(two["source"], TEXT.splitlines()[2])

    def test_untrusted_owner_date_and_line(self):
        row = dict(ANSWER["items"][0], owner="영희", date="2029-01-01")
        item = output(dict(ANSWER, items=[row]))["items"][0]
        self.assertEqual((item["owner"], item["date"]), ("", "2026-12-14"))
        for line in (0, 4, -1, "3", None, True):
            with self.assertRaises(rm.DraftError):
                output(dict(ANSWER, items=[dict(row, line=line)]))

    def test_unsupported_answer(self):
        for obj in (None, {}, [], {"summary": "이름"}, dict(ANSWER, summary=[])):
            with self.assertRaises(rm.DraftError):
                output(obj)

    def test_fallback_long_lines(self):
        text = "\n".join(f"[00:00:01] 발언 {i}." for i in range(900)) + "\n" + TEXT
        result = rm.local(text, DAY)
        self.assertEqual(result["items"][-1]["line"], 903)

    def test_not_logged_in(self):
        platform = SimpleNamespace(status_checker=lambda name:False, client_factory=Mock())
        with self.assertRaisesRegex(rm.DraftError, "로그인"):
            rm.remote(platform, TEXT, DAY)
        platform.client_factory.assert_not_called()

    def test_isolated_chat(self):
        client = Mock()
        client.send.return_value = SimpleNamespace(stop="done", tools=[], text=json.dumps(ANSWER))
        platform = SimpleNamespace(status_checker=lambda name:True, client_factory=Mock(return_value=client))
        result = rm.remote(platform, TEXT, DAY)
        self.assertEqual(result["provider"], "GPT")
        args, options = platform.client_factory.call_args
        self.assertEqual(args[0], engines.MINUTES_ENGINE)
        self.assertFalse(Path(args[1]).exists())
        self.assertFalse(options["on_permission"](None))
        client.close.assert_called_once()
        payload = json.loads(client.send.call_args.args[0])
        self.assertEqual(payload, {"회의일":DAY, "녹취":{str(i):s for i,s in enumerate(TEXT.splitlines(), 1)}})

    def test_audio_validation(self):
        with self.assertRaises(speech.SpeechError):
            speech.transcribe(io.BytesIO(b"not audio"))
        with patch.object(speech, "get_model") as model, patch.object(speech, "windows", return_value=[(301, None)]):
            model.return_value.transcribe.return_value = ([], None)
            with self.assertRaisesRegex(speech.SpeechError, "말소리"):
                speech.transcribe(io.BytesIO(b"RIFF....WAVE"))
            part = SimpleNamespace(start=2.6,text=" 다음 회의",no_speech_prob=0.2,avg_logprob=-.2)
            model.return_value.transcribe.return_value = ([part], None)
            self.assertEqual(speech.transcribe(io.BytesIO(b"RIFF....WAVE")), "[00:05:03] 다음 회의")

    def test_api(self):
        with tempfile.TemporaryDirectory() as folder:
            platform = dashboard.Platform(folder, status_checker=lambda name:False)
            with dashboard.serve(platform,port=0) as server:
                threading.Thread(target=server.serve_forever,daemon=True).start()
                try:
                    url=f"http://127.0.0.1:{server.server_port}/api/"
                    def send(path, body, content="application/json", origin=url[:-5]):
                        headers={"Content-Type":content, "Origin":origin, "X-Meeting-Request":"recording"}
                        req=urllib.request.Request(url+path, body, headers)
                        with urllib.request.urlopen(req, timeout=5) as response:
                            return json.load(response)
                    for origin in ("https://example.org", "null"):
                        with self.assertRaises(urllib.error.HTTPError) as err:
                            send("transcribe", b"a", "audio/webm", origin)
                        self.assertEqual(err.exception.code, 403)
                    with patch.object(speech, "transcribe", return_value=TEXT):
                        self.assertEqual(send("transcribe", b"fake", "audio/webm")["text"],TEXT)
                    data=dict(text=TEXT,date=DAY,provider="local")
                    result=send("record-minutes",json.dumps(data).encode())
                    self.assertEqual(result["provider"],"로컬 AI")
                    self.assertEqual(len(result["items"]),2)
                    with self.assertRaises(urllib.error.HTTPError) as err:
                        send("record-minutes",json.dumps(dict(data,provider="gpt")).encode())
                    self.assertEqual(err.exception.code,422)
                    self.assertEqual(platform.schedule.list(),[])
                    self.assertIsNone(platform.store.latest())
                finally:
                    server.shutdown()

