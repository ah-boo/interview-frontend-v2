# interview-frontend

DSInterview(면접 지원 서비스)의 화면이다. 관리자는 신입 · 경력 지원자의 정보와 면접 일정을 올리고, 질문이 제대로 만들어졌는지 보고, 에이전트(면접 종류마다의 질문 · 꼬리 질문 · 리포트 설정)를 관리한다. 면접위원은 자기 면접의 사전 리포트와 질문을 보고, 경력 면접은 **면접 전 → 면접 중(받아 적기 · 꼬리 질문) → 면접 후(AI 리포트)** 를 한 흐름으로 쓴다.

2026-11-27에 받은 새 목업(v2)을 기준으로 화면 코드를 다시 만든 것이다. 지금 상태는 공통 문서의 `README.md` "지금 상태"와 `18-db-screen-port-plan-2026-12-14.md` 에 있다.

- 스택: JavaScript, Vue 3, Vite 4, Node 24, npm 11, Tailwind CSS 3
- 짝이 되는 레포: `interview-backend`(Spring Boot), `interview-agent`(FastAPI)

## 빠른 시작

```bash
npm ci
npm run dev        # 백엔드 없이 가짜 데이터로 → http://localhost:5173
```

개발용 계정으로 로그인한다: 관리자 `E1001`, 면접위원 `E1002`. 역할에 따라 메뉴가 다르다. 신입은 채용 시즌 목록에서 시작한다. 진행 중인 견본 시즌은 처음에 비어 있으니 시즌을 열고 "지원자 파일 올리기"의 "견본 파일 넣기"로 채운다.

로컬 백엔드(8080)와 Agent(8000)에 연결하려면:

```bash
npm run dev:api
```

## 환경변수

| 이름 | 값 | 설명 |
| --- | --- | --- |
| `VITE_API_MODE` | `mock` / `api` | `mock`이면 네트워크 없이 `src/mocks`(가짜 서버)가 답한다 |
| `VITE_API_BASE_URL` | 예: `http://localhost:8080/api/v1` | 백엔드 주소. 운영은 같은 도메인의 `/api/v1` |
| `VITE_AUDIO_KEEP` | `true` / (없음) | 면접 시작 안내 문구만 바꾼다(`true`: 녹음을 보관한다는 문구). Agent 는 2026-12-30 부터 녹음을 저장하고 지우지 않는다. 문구와 보관 기간은 정하는 중이라 지금은 넣지 않는다 |
| `VITE_ROUTER` | `hash` / (없음) | `hash`면 주소의 `#` 뒤로 화면을 구분한다. 서버 없이 여는 목업용 |

파일: `.env.mock`(npm run dev), `.env.development`(npm run dev:api), `.env.production`(npm run build), `.env.demo`(npm run build:mockup).

현업 시연용 목업(서버 없이 여는 HTML 한 파일)은 `npm run build:mockup`으로 만든다. 이 레포의 한 칸 위 폴더에 `dsinterview-mockup-v2.html`이 생긴다. 만든 것은 공통 문서 레포의 `mockup/` 폴더에 넣어 둔다(지금 든 것이 언제 것인지는 그 레포의 README 에 있다). 자세한 것은 `docs/setup.md`.

## 화면

| 경로 | 화면 | 누가 |
| --- | --- | --- |
| `/login` | 개발용 로그인(사내에서는 AD SSO) | 모두 |
| `/new-grad` | 신입: 채용 시즌 목록(만들기 · 마감 · 지우기) | 관리자 |
| `/new-grad/seasons/:id` | 시즌 하나: 탭 둘. 지원자(파일 8종 올리기, 면접 종류마다 다시 만들기 · 예약, 지원자 상세에서 사전 리포트와 질문 보기 · 다시 만들기, 질문 엑셀), 면접 일정(지원자 일정 · 면접위원 두 부분에 파일 여러 개 올리기, 조 고치기) | 관리자 |
| `/experienced` | 경력(`?applicant={지원자 번호}` 로 오면 그 지원자의 상세 창을 바로 띄운다. `&kind=` 는 면접 종류 탭. 2026-12-18): 지원자(가져오기, 첨부파일 추출, 면접 종류마다 다시 만들기, 지원자 상세에서 사전 리포트와 질문 보기 · 다시 만들기), 면접 일정, AI 리포트(리포트와 메일 상태) | 관리자 |
| `/agent`, `/agent/:id` | 에이전트 관리: 유형과 면접 종류 → 질문 준비, 꼬리 질문 추천, 리포트 작성 | 관리자 |
| `/personas` | 질문 스타일 | 관리자 |
| `/admin` | 시스템 관리: 사용자와 권한, 시스템 상태(저녁 자동 생성, AI 모델 보기 포함. AI 모델 탭은 2026-12-18 에 여기로 합쳤다). 질문 은행은 2026-12-15 에 없앴다 | 관리자 |
| `/interviewer` | 면접 일정(면접위원 첫 화면): 다음 면접 한 줄 + 신입 · 경력 카드 | 면접위원 |
| `/interviewer/new-grad` | 내 조(신입) | 면접위원 |
| `/interviewer/new-grad/groups/:season/:kind/:code/room` | 조 화면(2026-12-20 조 준비 · 조 면접을 합침): 지원자를 순번대로 넘기며 사전 리포트와 질문을 본다. 면접 당일은 목록의 "조 면접 입장"이 질문 창을 띄우고 들어오며 물은 질문을 체크한다. 면접일 전에는 읽기만 한다. 끝의 `/room` 을 뺀 옛 조 준비 주소는 이 화면으로 넘긴다 | 면접위원 |
| `/interviewer/experienced` | 내 면접(경력) | 면접위원 |
| `/interviews/exp/:kind/:applicant` | 면접 전(주소는 면접 종류 코드와 지원자 번호. 2026-12-18. 옛 주소 `/interviews/:id` 로 오면 이 주소로 바꿔 준다): 사전 리포트와 준비된 질문, 질문 스타일 선택 상자(면접위원은 질문을 다시 만들지 않는다. 2026-12-15) | 면접위원 |
| `/interviews/exp/:kind/:applicant/room` | 면접 중(옛 주소 `/interviews/:id/room` 도 바꿔 준다): 질문과 꼬리 질문 나무(질문 스타일 선택 상자), 받아 적은 대화(내 메모는 2026-12-16 에 없앴다) | 면접위원 |
| `/interviews/exp/:kind/:applicant/review` | 면접 후(옛 주소 `/interviews/:id/review` 도 바꿔 준다): AI 리포트, 대화 기록, 글로벌인재포털 바로가기(내 평가 · 내 메모는 2026-12-16 에 없앴다) | 면접위원 |

## 확인

```bash
npm run check      # 린트 + 문서 검사 + 목업 빌드
```

`npm run check:docs`는 문서에 적힌 파일 이름이 실제로 있는지 본다. 파일을 옮기거나 지웠으면 문서도 같이 고친다.

## 문서

- [AGENTS.md](AGENTS.md): AI 코딩 도구(OpenCode)와 새로 온 사람이 먼저 읽는 규칙
- [docs/architecture.md](docs/architecture.md), [docs/realtime-room.md](docs/realtime-room.md), [docs/ui-guide.md](docs/ui-guide.md), [docs/setup.md](docs/setup.md), [docs/auth.md](docs/auth.md), [docs/open-questions.md](docs/open-questions.md)
- [docs/contract/api-contract.md](docs/contract/api-contract.md): 세 레포 공통 API 명세(복사본)
- [docs/licenses.md](docs/licenses.md): 오픈소스 라이선스 목록
