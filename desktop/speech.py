"""브라우저가 만든 녹음만 받는다. 모델과 음성 처리는 로컬 전용이다."""
import os
import sys
import threading

from setup_speech import LIB, MODEL

LIMIT = 256 * 1024 * 1024
_model = None
_busy = threading.Lock()


class SpeechError(Exception):
    pass


def installed():
    return (LIB / "faster_whisper" / "__init__.py").is_file() and all(
        (MODEL / name).is_file() for name in ("config.json", "model.bin", "tokenizer.json", "vocabulary.txt"))


def get_model():
    global _model
    if _model is None:
        if not installed():
            raise SpeechError("음성 변환을 설치하려면 앱 폴더에서 setup_speech.cmd를 한 번 실행해 주세요.")
        if str(LIB) not in sys.path:
            sys.path.insert(0, str(LIB))
        os.environ["HF_HUB_OFFLINE"] = "1"
        try:
            from faster_whisper import WhisperModel
            _model = WhisperModel(str(MODEL), device="cpu", compute_type="int8",
                                  cpu_threads=min(6, os.cpu_count() or 2), local_files_only=True)
        except Exception as exc:
            raise SpeechError("음성 모델을 열지 못했습니다. setup_speech.cmd로 설치를 확인해 주세요.") from exc
    return _model


def timestamp(seconds):
    total = max(0, int(seconds))
    return f"[{total // 3600:02}:{total // 60 % 60:02}:{total % 60:02}]"


def windows(stream, fmt):
    """16 kHz 모노로 바꾼다. 긴 회의도 약 5분씩 낮은 음량 지점에서 나눈다."""
    import av
    import itertools
    import numpy as np

    resampler = av.AudioResampler(format="flt", layout="mono", rate=16000)
    samples = bytearray()
    offset = 0
    with av.open(stream, mode="r", format=fmt) as source:
        for raw in itertools.chain(source.decode(audio=0), (None,)):
            if raw is not None:
                raw.pts = None
            for frame in resampler.resample(raw):
                samples.extend(frame.to_ndarray().tobytes())
                if len(samples) >= 300 * 64000:
                    tail = np.frombuffer(samples[-5 * 64000:], dtype=np.float32).reshape(-1, 1600)
                    cut = len(samples) - 5 * 64000 + int(np.argmin(np.mean(tail**2, axis=1))) * 6400 + 3200
                    yield offset, np.frombuffer(samples[:cut], dtype=np.float32)
                    offset += cut / 64000
                    del samples[:cut]
    if samples:
        yield offset, np.frombuffer(samples, dtype=np.float32)


def transcribe(stream):
    header = stream.read(12)
    stream.seek(0)
    if header.startswith(b"\x1aE\xdf\xa3"):
        fmt = "matroska"
    elif header[4:8] == b"ftyp":
        fmt = "mov"
    elif header.startswith(b"RIFF") and header[8:] == b"WAVE":
        fmt = "wav"
    elif header.startswith(b"OggS"):
        fmt = "ogg"
    else:
        raise SpeechError("브라우저 녹음 형식을 인식하지 못했습니다. 원본 파일을 확인해 주세요.")
    if not _busy.acquire(False):
        raise SpeechError("다른 녹음을 변환하고 있습니다. 잠시 후 다시 시도해 주세요.")
    try:
        model = get_model()
        try:
            lines = []
            for offset, audio in windows(stream, fmt):
                parts, _ = model.transcribe(audio, language="ko", task="transcribe",
                                            beam_size=4, condition_on_previous_text=False,
                                            vad_filter=True, vad_parameters={"min_silence_duration_ms": 550})
                for part in parts:
                    text = " ".join(part.text.split())
                    if text and not (part.no_speech_prob > 0.6 and part.avg_logprob < -1):
                        lines.append(f"{timestamp(offset + part.start)} {text}")
        except Exception as exc:
            raise SpeechError("녹음을 읽지 못했습니다. 원본을 재생해 본 뒤 다시 시도해 주세요.") from exc
        if not lines:
            raise SpeechError("말소리를 찾지 못했습니다. 녹음을 재생해 음량을 확인해 주세요.")
        return "\n".join(lines)
    finally:
        _busy.release()

