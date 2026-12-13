# 회의록 비서

휴대폰을 쓰기 어려운 환경에서 데스크톱 Zoom 회의를 기록하고 후속 일정을 정리하는 사람을 위한 로컬 웹 앱입니다. 녹음과 기본 회의록 정리에는 API 키, 유료 구독, 추가 Python 패키지가 필요하지 않습니다.

## 실행

1. 압축을 풀고 Python 3.10 이상과 최신 Chrome 또는 Edge를 준비합니다. Windows에서 `start.cmd`를 두 번 클릭합니다. 또는 이 README가 있는 폴더에서 아래 명령을 실행합니다.
2. 브라우저가 자동으로 열립니다. 자동으로 열리지 않으면 터미널에 표시된 주소를 사용합니다. 기본 주소는 [http://127.0.0.1:8765](http://127.0.0.1:8765)입니다. 다른 프로그램이 이 포트를 쓰면 임시 포트가 열립니다.
3. 종료하려면 실행한 터미널에서 Ctrl+C를 누릅니다. 접속할 때는 같은 주소, 포트, 브라우저 프로필을 사용해야 로컬 녹음과 메모가 보입니다.

```sh
python dashboard.py
```

macOS에서는 `python3 dashboard.py`를 사용합니다. 자동으로 브라우저를 열지 않으려면 `python dashboard.py --no-browser`를 사용합니다. index.html을 직접 열면 분석과 저장 기능이 동작하지 않습니다.

## 녹음 종료 후 자동 회의록

1. 새 PC에서는 앱 폴더의 **setup_speech.cmd**를 먼저 한 번 실행합니다. 또는 `python setup_speech.py`를 실행하세요. Windows 64비트, Python 3.12에서 확인했습니다. 설치에는 인터넷이 필요하며 패키지와 약 490 MB의 한국어 지원 Whisper small 모델이 `.speech/`에 저장됩니다. 설치를 마치고 앱을 새로고침합니다. 모델과 설치 패키지는 제출 ZIP에서 제외했습니다.
2. **녹음 종료 후** 메뉴에서 방법을 고릅니다. 기본 **텍스트 변환 + GPT 정리**는 ChatGPT · Codex로 브라우저 로그인하면 됩니다. **이 PC에서 변환 + 정리**는 구독·인터넷 없이 Whisper와 로컬 문장 분류기를 씁니다. **녹음만 저장**은 분석을 시작하지 않습니다. 선택한 설정은 이 브라우저에 남습니다.
3. 회의 날짜를 확인하고 참석자 동의를 받은 뒤 녹음합니다. ‘실시간 받아쓰기’는 꺼 둬도 됩니다. 종료하면 소리를 먼저 브라우저에 보관하고 변환을 시작합니다. 처리하는 동안 창을 열어 두세요. 자동 정리에는 해당 녹음만 사용하며 기존 메모를 덮어쓰지 않습니다.
4. GPT를 선택하면 변환문과 회의 날짜를 전용 세션에 보냅니다. 계정 사용 한도가 적용됩니다. 녹음 원본은 로컬 서버에서만 처리합니다. 대화창의 기록은 자동 정리에 넣지 않습니다. 로그인하지 않았거나 GPT 요청이 실패하면 로컬 초안을 보여 줍니다. **내 녹음**에서 변환한 글을 보거나 텍스트 파일로 받고, **GPT로 다시 정리**로 재시도할 수 있습니다.
5. 브라우저 녹음 형식 중 WebM, MP4, Ogg, WAV를 지원합니다. 한 번에 256 MB, 회의록 정리는 변환문 10만 자까지입니다. 녹음 길이와 CPU에 따라 처리 시간이 달라집니다. 한국어 중심이며 발화가 겹치거나 고유명사가 나오면 잘못 인식할 수 있습니다. 담당자와 기한을 원문 및 녹음과 대조하세요. 발화자 자동 식별은 제공하지 않습니다.
6. **예시 음성 테스트**는 제작자 PC에 합성 음성 예시가 있는 경우에만 표시됩니다. 다른 PC에서는 직접 짧게 녹음하거나 아래 가상 메모로 시험합니다.

## 1분 데모

1. **녹음·정리**에서 **예시 불러오기**를 누릅니다. 가상의 팀 회의 메모입니다. 날짜를 2026년 12월 13일로 맞추면 발표 화면을 재현할 수 있습니다.
2. **AI 회의록 만들기**를 누릅니다. 요약, 결정 사항, 확인할 질문과 후보 3건이 나옵니다. 이 단계에서는 일정판에 저장하지 않습니다.
3. **원문 3행**을 눌러 근거를 확인합니다. 지민의 발표 자료 공유와 다음 회의를 선택합니다. 담당자와 기한은 직접 수정할 수 있습니다. 빈 시각은 종일, 시각이 있으면 기본 1시간입니다.
4. **선택한 2건 일정판에 담기**를 누릅니다. 12월 14일과 16일의 두 건을 확인합니다. **미완료 일정 받기 (.ics)**는 기존 미완료 일정도 함께 내보냅니다. 이 파일은 사용자가 직접 캘린더에 가져옵니다.
5. **녹음·정리**로 돌아가 다시 회의록을 엽니다. **회의록 보관** 후 보관함에서 검색, 수정, 복사, Markdown 저장을 할 수 있습니다. 예시를 끝내고 **이전 메모 복원**을 누릅니다.

## 실제 회의 녹음

- 먼저 참석자에게 알리고 동의를 받습니다. 마이크 권한을 허용하고 이어폰을 권장합니다. 혼자 시험할 때는 **마이크만**을 선택합니다.
- **Zoom + 마이크**에서 녹음 시작을 누른 뒤, 웹 회의는 Zoom 탭과 탭 오디오 공유를 선택합니다. Windows의 데스크톱 Zoom은 전체 화면과 시스템 오디오 공유를 선택합니다. 시스템 알림이나 다른 앱의 소리도 섞일 수 있습니다. 오디오 선택지가 없으면 지원되는 브라우저의 Zoom 탭을 시도합니다.
- 공유 소리 트랙이 없으면 녹음 시작을 보류합니다. 연결이 되어도 무음일 수 있어 양쪽이 말할 때 각 음량계를 확인합니다. 화면은 녹음 파일에 저장하지 않습니다. 공유가 중단되면 그 시점까지의 녹음을 마칩니다.
- **녹음 종료** 후 아래에서 재생하고 파일을 내려받습니다. 녹음 중 창을 닫으면 파일을 잃을 수 있습니다. 긴 녹음은 메모리와 브라우저 저장 공간에 영향을 받습니다.
- **실시간 받아쓰기**는 기본 꺼짐입니다. 켜면 브라우저가 음성을 외부 인식 서비스에 보낼 수 있습니다. 브라우저별로 지원과 전사 범위가 다르며 상대 발화가 빠질 수 있습니다. 받아쓰기가 실패해도 녹음은 계속됩니다. 녹음 종료 후 자동 변환은 별도로 실행됩니다. UTF-8 형식의 Zoom 자막(VTT, SRT) 또는 TXT, MD를 불러오거나 메모를 입력하세요.

## AI가 하는 일과 한계

- 로컬 분석은 `minutes.py`에서 수행합니다. 직접 구성한 한국어 예문 92개(`custom/examples.json`)로 문자 2·3그램 다항 나이브 베이즈 분류기를 처음 분석할 때 학습합니다. 할 일, 공동 일정, 결정, 질문, 기타의 다섯 범주에서 분류한 뒤 명시적인 표현과 보류·취소 규칙을 우선합니다. 원문에서 핵심 문장을 최대 세 개 고릅니다. 이 문장 분류기는 음성 변환용 Whisper와 별개입니다.
- 회의일을 기준으로 오늘, 내일, 모레, 이번 주와 다음 주 요일, 숫자 날짜와 일부 한국어 시각을 해석합니다. 짧은 문장과 한 줄에 한 가지 약속이 유리합니다. 여러 날짜, 빠진 정보, 지난 날짜는 검토가 필요합니다. 화자와 담당자가 다르거나 복잡한 문장은 틀릴 수 있습니다. 원문과 반드시 대조해 주세요. 예문 수와 테스트 수는 실제 인식 정확도가 아닙니다.
- 담당자가 없는 할 일과 날짜가 없는 항목은 보완 후 선택합니다. 한 번에 최대 50,000자, 800문장, 한 문장당 3,000자입니다. 리뷰 화면에서 제외한 후보가 원문 발췌 요약에는 남을 수 있습니다. 보관한 내용은 공유하기 전에 수정할 수 있습니다.
- [Meta의 Muse 한국 출시 소개](https://about.fb.com/ko/news/2026/12/meta-muse-launch-in-korea/)에서 다음 작업 제안과 사용자 승인 원칙을 참고했습니다. 미완료 일정과 원문이 붙은 후보를 제시합니다. 별도 Muse 연결, 메시지 자동 전송, 백그라운드 동기화는 없습니다.

## 선택 기능인 ChatGPT

기본 외부 엔진은 **ChatGPT · Codex**입니다. 앱의 톱니바퀴에서 로그인하고 연결하면 **AI 대화**와 **외부 AI로 메모 다듬기**를 쓸 수 있습니다. 설치 없이 사용하려면 설정에서 **요청문 복사**를 누르고 **ChatGPT 열기**에서 검토 후 직접 붙여 넣습니다.

- 자동 연결에는 Node.js(npx), Codex CLI, 인터넷이 필요합니다. 전용 로그인은 평소 쓰는 데스크톱 로그인과 분리됩니다. [OpenAI 로그인 안내](https://learn.chatgpt.com/docs/auth)에 따라 공식 브라우저 창에서 인증합니다. 로그인 코드를 다른 사람과 공유하지 마세요. 첫 연결 시 npx가 ACP 어댑터를 받습니다.
- GPT 자동 정리를 선택한 상태에서 로그인하면 녹음 종료 후 매번 변환문이 전송됩니다. 대화와 보낸 메모 등은 해당 서비스로 전달되고 [계정별 사용 한도](https://help.openai.com/en/articles/11369540-using-codex-with-your-chatgpt-plan)가 적용됩니다. 다른 엔진으로 바꿀 때 같은 대화의 이전 문맥이 전달될 수 있으므로 민감한 자료는 보내지 마세요.
- 대화 연결이 어려워도 기본 로컬 기능은 계속 동작합니다. 권한을 요구하는 작업은 내용을 확인한 뒤 결정하세요.

## 검증과 보관

```sh
python -m unittest discover tests
```

테스트는 임시 저장소와 모의 엔진을 씁니다. 실제 사용자 목소리와 외부 로그인은 별도로 확인해야 합니다. 프로젝트의 기존 수업용 ACP Starter에 녹음과 회의록 검토 기능을 추가했습니다. 

녹음, 변환문과 해당 녹음의 초안은 IndexedDB, 메모는 localStorage, 일정과 회의록은 서버 폴더의 JSON에 저장합니다. 브라우저 데이터 삭제 시 녹음과 미보관 메모가 사라집니다. 공개 배포용 인증은 없습니다. 서버는 127.0.0.1에만 엽니다. 다른 사람에게 전달할 때는 원본 폴더를 통째로 압축하지 마세요. `.homes`, `.env`, 대화, 메모, 녹음, 일정, 보관함, 캐시와 설치 폴더는 제외합니다. 필수 환경변수는 없습니다.

## 구조

```
사용자의 입력 (화면, 터미널)
   │   플랫폼 안내(업무, 도구 규칙, 앞의 대화)와 질문
   ▼
플랫폼                     custom_loader.py, conversations.py, dashboard.py, app/static/   ← 엔진 이름을 모른다
   │   engines.make(엔진 이름)
   ▼
엔진 어댑터                engines/kiro.py, claude.py, codex.py (공통은 engines/base.py)
   │   그 엔진에 맞는 형식으로 바꾼다(샌드박스, 세션 설정, 안전 모드, 허락 답)
   ▼
엔진                       kiro-cli, claude-agent-acp, codex-acp
   ▼
엔진 어댑터                하나의 형식으로 포장한다(ToolRequest, TurnResult)
   ▼
플랫폼                     화면 표시, 허락 규칙(custom/rules.py), 대화 기록
```

엔진이 무엇이든 플랫폼이 받는 것은 같은 꼴입니다. 그래서 **엔진을 바꿔도 앱의 기능은 그대로 돕니다.** 내가 더하는 기능도 플랫폼 쪽에 만들면 어느 엔진으로든 돕니다.

| 형식 | 뜻 | 칸 |
|---|---|---|
| `ToolRequest` | 엔진이 쓰려는 도구 하나 | `kind`(종류), `command`(명령), `path`(작업 폴더 기준 파일), `url`(인터넷 주소), `label`(화면 이름), `detail`(세부) |
| `TurnResult` | 한 차례의 결과 | `stop`(끝난 까닭: `done`, `limit`, `refusal`, `cancelled`), `text`(답), `segments`(도구 사이사이의 말), `tools`(쓴 도구), `refused`(거절한 도구), `notices`(플랫폼 알림), `usage`(쓴 양) |

| 파일 | 하는 일 |
|---|---|
| `custom/brand.json` | 앱 이름, 한 줄 소개, 강조색 |
| `custom/업무.md` | 엔진에게 먼저 알리는 내 업무와 규칙. 어느 엔진으로 연결해도 같은 글이 갑니다 |
| `custom/rules.py` | 허락 규칙. `decide(request)`가 `"allow"`, `"deny"`, `"ask"`를 돌려줍니다 |
| `app/static/` | 앱 화면(`index.html`, `style.css`, `app.js`). `dashboard.py`의 API를 부르는 클라이언트입니다 |
| `dashboard.py` | 앱 서버. JSON API만 냅니다. 엔진 목록과 로그인, 연결, 대화, 허락 카드 |
| `custom_loader.py` | `custom/`를 읽고 플랫폼 안내를 만듭니다 |
| `conversations.py` | 대화 기록을 `conversations/<번호>.json`으로 읽고 씁니다 |
| `engines/` | 엔진 층. `base.py`가 공통 통역이고, 엔진 하나에 파일 하나입니다 |
| `login.py`, `chat.py` | 터미널 예제: 로그인, 대화(`python chat.py claude`) |
| `tests/` | 가짜 엔진으로 도는 테스트. `python -m unittest discover tests`. 사용량이 들지 않습니다 |

## 앱 API

서버(`dashboard.py`)는 JSON만 냅니다. 화면(`app/static/`)은 이 API를 부르는 클라이언트입니다. 새 기능은 먼저 API를 더하고, 그다음에 화면에서 그 API를 부릅니다. 오류는 `{"error"}`로 옵니다.

| 요청 | 하는 일 | 응답 |
|---|---|---|
| `GET /api/speech` | 로컬 음성 설치, 예시 유무 및 로그인 상태 | `installed, example, ready, engine, maxBytes` |
| `GET /api/speech-example` | 예시가 있는 PC에서만 사용 | 합성 음성 WAV |
| `POST /api/transcribe` | 녹음 이진 데이터, 원본 오디오 유형, `X-Meeting-Request: recording` | 시각이 표시된 `text` |
| `POST /api/record-minutes` | `text, date, provider` (gpt 또는 local), 위와 같은 요청 헤더 | 요약, 결정, 질문과 원문에 연결된 할 일 |
| `POST /api/minutes` `{"text","date"}` | 한글 메모와 회의일을 받아 로컬에서만 분석합니다. 저장하지 않습니다. | `{"summary","decisions","questions","items","other"}` 각 할 일에 원문과 줄 번호를 포함합니다. |
| `GET /api/brand` | 이름, 한 줄 소개, 색 | `{"name", "tagline", "accent"}` |
| `GET /api/engines` | 엔진 목록, 설치·로그인 상태, 로그인 방식 | `{"engines": [{"name", "label", "installed", "loggedIn", "loginMode", "loginCommand", "canLogout"}]}` |
| `GET /api/state` | 지금 연결 상태와 답을 쓰는 중인 차례의 사건. 화면을 처음 열 때 부릅니다 | `{"state", "engine", "conversation", "live", "last", "epoch"}` |
| `GET /api/conversation` | 지금 대화. 메시지의 꼴은 `conversations.py` 머리에 있습니다 | `{"id", "engine", "created", "updated", "messages"}` |
| `POST /api/conversation/new` | 새 대화. 엔진 세션을 닫습니다 | `201`. 답을 쓰는 중이면 `409` |
| `POST /api/connect` `{"engine"}` | 엔진 연결. 엔진을 바꾸면 앞의 대화를 새 엔진에 넘깁니다 | `202`. 없는 엔진은 `400`, 답을 쓰는 중이면 `409` |
| `POST /api/prompt` `{"text"}` | 질문 보내기. 연결하지 않았으면 대화의 엔진으로 연결합니다. 답은 사건으로 옵니다 | `202`. 빈 글은 `400`, 답을 쓰거나 연결하는 중이면 `409` |
| `POST /api/calendar` `{"text"}` | 글의 일정 줄(`일정: 제목 \| 2026-12-10 14:00 \| 60분 \| 장소`)이나 `{"events"}`(일정판의 일정)를 캘린더 파일로 바꾸기 | `{"events", "ics"}`. 빈 글은 `400`, 일정 줄이 없으면 `404` |
| `GET /api/schedule` | 일정판의 일정. 시작 순 | `{"events": [{"id", "title", "start", "minutes", "allDay", "location", "memo", "done"}]}` |
| `POST /api/schedule` `{"events"}` 또는 `{"text"}` | 일정 담기. `text`면 일정 줄을 읽습니다. 제목과 시작이 같은 일정은 다시 담지 않습니다 | `201` `{"added"}`. 담을 것이 없으면 `400` |
| `POST /api/schedule/{id}` `{"done", "title", ...}` | 일정 고치기(끝냄 표시 등) | 고친 일정. 없으면 `404` |
| `DELETE /api/schedule/{id}` | 일정 지우기 | `200`. 없으면 `404` |
| `GET /api/archive` | 회의록 보관함. 새 회의 날짜가 먼저 | `{"notes": [{"id", "title", "date", "content", "created", "updated"}]}` |
| `POST /api/archive` `{"content", "title", "date"}` | 회의록 보관. 제목을 비우면 첫 줄로 짓고, 날짜를 비우면 오늘. 같은 글은 다시 담지 않습니다 | `201` `{"note", "created": true}`. 이미 있으면 `200`과 `created: false`. 빈 글은 `400` |
| `POST /api/archive/{id}` `{"title", "date", "content"}` | 회의록 고치기 | 고친 회의록. 없으면 `404` |
| `DELETE /api/archive/{id}` | 회의록 지우기 | `200`. 없으면 `404` |
| `GET /api/transforms` | 녹음·메모 화면의 글 바꾸기 버튼(`custom/변환.json`) | `{"buttons": [{"label", "prompt"}]}` |
| `POST /api/permissions/{번호}` `{"allow": true}` | 허락 카드에 답하기 | `200`. 기다리는 요청이 없으면 `404` |
| `GET /api/events?after={번호}` | 그 번호 뒤의 사건. 새 사건이 없으면 15초까지 기다립니다 | `{"events", "last", "epoch", "state", "engine"}`. `epoch`가 바뀌면 서버를 다시 켠 것이므로 `/api/state`부터 다시 읽습니다 |
| `POST /api/login/{엔진}` | 로그인 시작. 진행은 사건 `login`으로 옵니다 | `202`. 이미 로그인했으면 `409`, 터미널로 하는 엔진은 `400` |
| `POST /api/login/{엔진}/code` `{"code"}` | 코드 방식 로그인의 코드 넘기기 | `202` |
| `DELETE /api/login/{엔진}` | 진행 중인 로그인 멈추기 | `200` |
| `POST /api/logout/{엔진}` | 로그아웃 | `200` |

사건의 종류(`type`):

| 사건 | 뜻 |
|---|---|
| `status` | 연결 상태. `state`(`starting`, `ready`, `busy`, `error`), `engine`, 오류이면 `message` |
| `preamble` | 새 세션의 첫 질문 앞에 붙인 플랫폼 안내. `engine`, `text`, `history`(넣은 앞의 대화 수) |
| `user`, `text` | 보낸 질문, 답의 조각 |
| `tool`, `permission`, `rule` | 쓴 도구, 허락 요청, 규칙이 정한 허락·거절. `kind`, `label`, `detail` |
| `permission_result`, `rule_error` | 허락 결과, 규칙 오류 |
| `note`, `notice` | 플랫폼이 대화에 남긴 알림(예: 엔진을 바꿨다), 거절 뒤 이어서 하게 한 알림 |
| `conversation` | 새 대화를 열었다 |
| `record_error` | 대화 기록을 저장하지 못했다. 답은 계속 받습니다 |
| `done` | 차례 끝. `stop`, `stopLabel`, `usage`, `refused` |
| `login` | 로그인 진행. `engine`, `state`(`started`, `waiting`, `checking`, `done`, `failed`, `cancelled`, `logged_out`) |

## 주의

- 토큰, 비밀번호, 개인 정보, 회사 자료를 이 폴더에 넣어 남에게 주지 않습니다. 시크릿은 `.env`에 둡니다. `.homes/`와 `.env`는 `.gitignore`에 들어 있습니다.
- `.homes/`에는 로그인 정보가 들어 있습니다. 다른 사람에게 이 폴더를 주지 않습니다.
- 안전 모드를 Claude의 `bypassPermissions`나 Codex의 `agent-full-access`로 바꾸지 않습니다. 모든 도구를 묻지 않고 허락하게 됩니다. 허락을 넓히려면 `custom/rules.py`로 합니다.
- 구독 계정의 사용 규칙은 바뀔 수 있습니다. 쓰기 전에 각 서비스의 안내를 확인합니다.
- 앱은 내 컴퓨터(`127.0.0.1`)에서만 열립니다. 인증이 없으므로 밖으로 열지 않습니다.
- 답을 기다리는 시간 제한과 중간에 멈추기(`session/cancel`)는 아직 없습니다.

## 참고

- Agent Client Protocol: https://agentclientprotocol.com/
- Kiro ACP 문서: https://kiro.dev/docs/cli/acp/
- Claude 어댑터: https://github.com/agentclientprotocol/claude-agent-acp
- Codex 어댑터: https://github.com/agentclientprotocol/codex-acp
- Kiro Crew: https://github.com/kirodotdev/KiroCrew
