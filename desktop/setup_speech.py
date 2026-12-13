"""이 PC에서 한국어 전사를 이용하기 위한 일회성 설치. 음성은 보내지 않는다."""
import os
from pathlib import Path
import subprocess
import sys

ROOT = Path(__file__).resolve().parent
STORE = ROOT / ".speech"
MODEL = STORE / "small"
LIB = STORE / "lib"


def main():
    STORE.mkdir(exist_ok=True)
    if not (LIB / "faster_whisper" / "__init__.py").is_file():
        print("1/2   음성 인식 패키지를 설치합니다.", flush=True)
        subprocess.run([sys.executable, "-m", "pip", "install", "--target", str(LIB),
                        "--disable-pip-version-check", "--only-binary=:all:", "--no-warn-script-location",
                        "-r", str(ROOT / "requirements.txt")], check=True)
    sys.path.insert(0, str(LIB))
    os.environ.update(HF_HOME=str(STORE / "hf"), HF_HUB_DISABLE_TELEMETRY="1",
                      HF_HUB_DISABLE_XET="1", HF_HUB_DOWNLOAD_TIMEOUT="120")
    from huggingface_hub import snapshot_download
    from faster_whisper import WhisperModel
    print("2/2   다국어 Whisper small 모델을 준비합니다. 약 490 MB입니다.", flush=True)
    snapshot_download("Systran/faster-whisper-small", local_dir=str(MODEL),
                      allow_patterns=["model.bin", "config.json", "tokenizer.json", "vocabulary.txt"],
                      max_workers=2)
    WhisperModel(str(MODEL), device="cpu", compute_type="int8", local_files_only=True)
    print("설치가 끝났습니다. 회의록 비서 화면을 새로고침해 주세요.")


if __name__ == "__main__":
    main()
