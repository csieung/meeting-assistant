"""한국어 회의 메모를 원문이 붙은 검토용 초안으로 변환한다. 네트워크나 사용자 기록은 쓰지 않는다."""

from collections import Counter
import datetime as dt
from functools import lru_cache
import json
import math
from pathlib import Path
import re

EXAMPLES = Path(__file__).parent / "custom" / "examples.json"


def features(sentence):
    line = "^" + re.sub(r"[\s\d,.!?]", "", sentence.lower()) + "$"
    return [line[i:i+n] for n in (2, 3) for i in range(len(line) - n + 1)]


@lru_cache(maxsize=1)
def model():
    """문자 2, 3그램의 다항 나이브 베이즈. 클래스별로 같은 사전확률을 준다."""
    samples = json.loads(EXAMPLES.read_text(encoding="utf-8"))
    counts = {k: Counter(g for line in lines for g in features(line)) for k, lines in samples.items()}
    vocab = set().union(*counts.values())
    return {k: {g: math.log((freq[g] + 0.5) / (sum(freq.values()) + len(vocab) * 0.5))
                for g in vocab} for k, freq in counts.items()}


def predict(text):
    grams = features(text)
    scores = {k: sum(weights.get(g, 0) for g in grams) for k, weights in model().items()}
    first, second = sorted(scores, key=scores.get, reverse=True)[:2]
    return first if scores[first] - scores[second] > 0.85 else "other"


DAY = re.compile(r"(?<!\d)(?:(\d{4})\s*[-./년]\s*)?(\d{1,2})\s*[-./월]\s*(\d{1,2})(?:일)?(?!\d)"
                 r"|오늘|내일|모레|(?:(?:다음|이번)\s*주\s*)?[월화수목금토일]요일")
TIME = re.compile(r"(?<!\d)(오전|오후|저녁|아침|밤)?\s*(\d{1,2})(?::(\d{2})(?!\d)|시(?!간)(?:\s*(\d{1,2})분|\s*(반))?)")
OWNER = re.compile(r"^(?:담당(?:자)?\s*[:：]\s*)?([가-힣]{2,4}|[A-Za-z]{2,16})(?:\s*님)?(?:[이가은는]\s+|\s*[:：]\s*)")
STOP = set("회의 다음 일정 내일 오늘 이번 마감 기한 자료 공유 결과 담당 담당자 장소 발표 시간 질문 확인 결정 보류 설문 조사 보고 회의록 초안 자료집 보고서 설문지 발표자 우리는 우리 일단 회의실 다음주 이번주 다음회의 디자인 녹음 파일 안내 공지 예산 준비 리허설 온라인 작업 영상".split())
PREFIX = re.compile(r"^(결정(?:\s*사항)?|합의|할\s*일|업무|마감|일정|질문|확인(?:\s*필요)?|미정)\s*[:：]\s*")
UNCERTAIN = re.compile(r"[?？]|취소|보류|미확정|잠정|검토\s*중|할까요|해볼까|어떨까|안\s*하기|않기로|않습니다|아닙|연기|하지\s*말|논의\s*필요|추후\s*논의|제안|가능할|정하지\s*않")
ACTION = re.compile(r"보내|제출|공유|정리|맡|담당|작성|예약|전달|업로드|준비|검토|배포|수정|발송|취합|완성|확인|편집|업데이트|배정|제작|등록|공지|설치|마감|완료|신청")
HOURS = "한 두 세 네 다섯 여섯 일곱 여덟 아홉 열 열한 열두".split()
SPOKEN_HOUR = re.compile(r"(?<![가-힣])(열\s*[한두]|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*시(?!간)")


def parse_when(s, base):
    dates = list(DAY.finditer(s))
    times = list(TIME.finditer(s))
    if len(dates) != 1 or len(times) > 1:
        return "", "", "날짜 확인" if not dates else "여러 시점 확인"
    d = dates[0]
    word = d.group().replace(" ", "")
    try:
        if d[2]:
            date = dt.date(int(d[1] or base.year), int(d[2]), int(d[3]))
            if not d[1] and date < base:
                return "", "", "연도 확인"
        elif word in ("오늘", "내일", "모레"):
            date = base + dt.timedelta(days=("오늘", "내일", "모레").index(word))
        else:
            delta = "월화수목금토일".index(word[-3]) - base.weekday()
            if word.startswith("다음주"):
                delta += 7
            elif not word.startswith("이번주"):
                delta %= 7
            date = base + dt.timedelta(days=delta)
        if date < base:
            return "", "", "지난 날짜 확인"
        if not times:
            fuzzy = re.search(r"오전|오후|저녁|아침|점심|새벽|밤|정오|자정", s)
            return date.isoformat(), "", "시각 확인" if fuzzy else ""
        t = times[0]
        h, m = int(t[2]), int(t[3] or t[4] or (30 if t[5] else 0))
        if t[1]:
            if not 1 <= h <= 12:
                raise ValueError
            h = h % 12 + (12 if t[1] in ("오후", "저녁", "밤") else 0)
        elif 1 <= h <= 12 and not t[3]:
            return date.isoformat(), "", "오전·오후 확인"
        return date.isoformat(), dt.time(h, m).strftime("%H:%M"), ""
    except (ValueError, OverflowError):
        return "", "", "날짜·시각 확인"


def classify(s):
    prefix = PREFIX.match(s)
    hint = prefix[1].replace(" ", "") if prefix else ""
    body = PREFIX.sub("", s).strip()
    guess = predict(body)
    if UNCERTAIN.search(body) or hint in ("질문", "확인", "확인필요", "미정"):
        return "question", body
    if re.search(r"(완료했|보냈|마쳤|지난주|어제|했습니다$|했어요$)", body) and not re.search(r"기로|확정|합의|결정|정했", body):
        return "other", body
    if hint in ("결정", "결정사항", "합의") or re.search(r"채택|합의|결정했|로 확정|로 통일", body):
        return "decision", body
    if hint in ("할일", "업무", "마감"):
        return "task", body
    if hint == "일정" or re.search(r"다음\s*(?:팀\s*)?(?:회의|미팅)|다시 모|다시 만", body):
        return "meeting", body
    if ACTION.search(body) and re.search(r"까지|할게|하겠|주세요|담당|하기로|마감|맡|부탁", body):
        return "task", body
    if DAY.search(body) and re.search(r"회의|미팅|리허설|세미나|점검|모임", body):
        return "meeting", body
    if DAY.search(body) and ACTION.search(body):
        return "task", body
    if "미정" in body or "필요" in body:
        return "question", body
    return guess, body


def candidate(body, kind, base, line, source):
    body = SPOKEN_HOUR.sub(lambda m: str(HOURS.index(re.sub(r"\s", "", m[1])) + 1) + "시", body)
    date, time, warning = parse_when(body, base)
    owner = ""
    cleaned = body
    if kind == "task":
        match = OWNER.match(body)
        if match and match[1] not in STOP and not DAY.match(body):
            owner = match[1]
            cleaned = body[match.end():]
    title = DAY.sub(" ", TIME.sub(" ", cleaned))
    title = re.sub(r"(^|\s)(까지는?|까지|부터|에|로|날짜|오전|오후)(?=\s|$)", " ", title)
    title = re.sub(r"\s+", " ", title).strip(" .,-:·|")
    title = re.sub(r"(합니다|하겠습니다|할게요|해 주세요|하기로 했습니다|해주세요|입니다|이에요|예요|할 것)$", "", title).strip()
    title = re.sub(r"([가-힣])[을를] (공유|제출|작성|준비|발송|정리|편집|검토|전달)$", r"\1 \2", title)
    if kind == "meeting":
        title = re.sub(r"^(다음\s*(?:회의|미팅))[은는](?:\s|$)", r"\1 ", title).strip()
    if len(title or body) > 150:
        warning = "긴 제목 확인"
    return {"kind": kind, "title": (title or body)[:150], "owner": owner, "date": date,
            "time": time, "warning": warning, "line": line, "source": source}


def analyze(text, date):
    if not isinstance(text, str) or not text.strip() or len(text) > 50000:
        raise ValueError("메모는 1자부터 50,000자까지 정리할 수 있습니다.")
    try:
        base = dt.date.fromisoformat(date)
        if not 1900 <= base.year <= 9998:
            raise ValueError
    except (ValueError, TypeError):
        raise ValueError("회의 날짜를 확인해 주세요.")
    result = {key: [] for key in ("summary", "decisions", "questions", "items", "other")}
    seen = set()
    for line, raw in enumerate(text.splitlines(), 1):
        if raw.startswith("===") or "-->" in raw or raw.strip() in ("WEBVTT", "") or raw.strip().isdecimal():
            continue
        raw = re.sub(r"^\s*(?:[-*•]\s*|\[\d{1,2}:\d{2}(?::\d{2})?\]\s*)", "", raw)
        for s in re.split(r"(?<=[!?。？])\s+|(?<=[가-힣])\.\s+|[;]+", raw):
            s = s.strip()
            if not s or s in seen:
                continue
            if len(seen) >= 800 or len(s) > 3000:
                raise ValueError("한 번에 800문장, 문장당 3,000자까지 가능합니다. 나눠서 입력해 주세요.")
            seen.add(s)
            kind, body = classify(s.rstrip("."))
            if not body:
                continue
            if kind in ("task", "meeting"):
                result["items"].append(candidate(body, kind, base, line, s))
            else:
                key = {"question": "questions", "decision": "decisions", "other": "other"}[kind]
                result[key].append(s)
    lead = result["decisions"] + [x["source"] for x in result["items"]] + result["questions"] + result["other"]
    if not lead:
        raise ValueError("정리할 문장이 없습니다. 메모나 자막을 입력해 주세요.")
    result["summary"] = lead[:3]
    return result
