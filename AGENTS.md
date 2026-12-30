# AGENTS.md — interview-frontend

DSInterview(면접 지원 서비스)의 화면(면접관·관리자용). 세 레포 중 하나다: **frontend(여기)**, backend(Spring, 기록의 주인), agent(Python, AI·음성).

## 스택 (바꾸지 않는다)

- JavaScript(타입스크립트 아님), Vue 3 `<script setup>`, Vite 4, Node 24, npm 11
- vue-router 4, pinia, Tailwind CSS 3(PostCSS), lucide-vue-next(아이콘), Pretendard(글꼴, 패키지로 번들)
- 린트 eslint 8 + eslint-plugin-vue. 단위 테스트 도구는 지금 없다(확인은 린트, 문서 검사, 빌드와 화면에서 직접 보기다)
- 사내망에는 외부 CDN이 없다. 글꼴·아이콘·라이브러리는 모두 npm 패키지로만 쓴다. `<link>`/`<script>`로 외부 주소를 넣지 않는다.
- 새 의존성은 꼭 필요할 때만, 정확한 버전으로(`.npmrc`의 `save-exact`). 사내 미러에 있는지 먼저 확인한다.

## 명령어

| 하는 일 | 명령 |
| --- | --- |
| 화면만 띄우기(백엔드 없이, 가짜 데이터) | `npm run dev` |
| 로컬 백엔드·Agent에 연결 | `npm run dev:api` (`.env.development`) |
| 린트 · 문서 검사 · 목업 빌드 한 번에 | `npm run check` |
| 문서에 적힌 파일 이름이 실제로 있는지 | `npm run check:docs` (`scripts/check-docs.mjs`) |
| 목업(HTML 한 파일) 만들기 | `npm run build:mockup` (이 레포의 한 칸 위 폴더에 `dsinterview-mockup-v2.html` 이 생긴다) |
| 배포용 빌드 | `npm run build` |

작업을 끝내기 전에 `npm run check`를 통과시킨다. 파일을 옮기거나 지웠으면 이 문서와 `.opencode/skills/`, `docs/`의 파일 이름도 같이 고친다(문서 검사가 알려 준다).

## 폴더

```
src/
  api/http.js        fetch 한 곳(토큰, 401 처리, 가짜 서버 전환). 화면에서 호출에 직접 쓰지 않는다(`isMock`만 가져다 쓴다)
  api/index.js       엔드포인트 함수(경로 문자열은 여기에만). 기능별 묶음: authApi, agentApi, experiencedApi, newGradApi, personaApi, adminApi, modelApi, myApi, systemApi, interviewApi, roomApi 등
  mocks/             가짜 백엔드(server.js), 가짜 Agent 소켓(socket.js), 견본 데이터(data.js, newgrad.js, experienced.js, question-types.js, applicant-sources.js: 대상 조건에서 고르는 지원자 정보와 항목)
  stores/            pinia: auth(로그인한 사람, 처음 화면), ui(테마, 알림, 설명 보기, 빠른 이동 창).
  lib/               labels.js(열거형→한국어·색), format.js(날짜·시각), poll.js(기다리며 다시 읽기), question-check.js(지원자 · 질문 탭의 질문 확인. 신입 · 경력이 같이 쓴다),
                     unsaved.js(저장하지 않은 변경 지키기), floatWindow.js(질문 창), presence.js(면접 방의 접속 중 · 참석을 20초마다 알리고 받는다), xlsx-lite.js(엑셀 파일 만들기), badge-colors.js(질문 스타일 배지 색의 고정 목록), links.js(다른 시스템으로 가는 주소), expRoute.js(경력 면접 화면 주소를 면접 종류 코드 + 지원자 번호로 만든다. expTo), page.js(목록 한 쪽의 줄 수. usePageLimit)
  components/        여러 화면이 같이 쓰는 것. 틀: AppShell, Modal, SegmentedButtons(머리줄의 관리자 | 면접위원 화면 전환). 상태 표시: StatusBadge, TrackBadge, YnBadge, EmptyState, LoadFailed(읽기 실패), Toasts.
                     묻는 창: ConfirmDialog(되돌릴 수 없는 일), UnsavedDialog(저장하지 않은 변경). 목록 도구: SearchBox, FilterTabs, Pager, StatStrip.
                     지원자: BriefCard(사전 리포트 카드) · PreReport(사전 리포트 내용. 관리자 지원자 상세와 면접위원 화면이 같이 쓴다), ApplicantDetailDialog(지원자 탭의 지원자 상세), ApplicantQuestionDialog(질문 탭의 질문 상세), QuestionKindStats(면접 종류 요약 카드), ApplicantSummary(지원자 탭 맨 위의 요약 한 줄), PreparedQuestionList, QuestionDetailPopup(면접위원 화면에서 메인 질문에 마우스를 올리면 뜨는 질문 상세), QuestionResultBadges, AttachmentBadge, AttachmentList, AiReportView(AI 리포트 본문. 핵심 검증사항 확인 결과 포함), PersonaBadge(질문에 적용된 질문 스타일).
                     그 밖: ToggleSwitch, NumberStepper, NameChips(참석 표시 포함), PresenceChips(면접 방의 면접위원 칩: 접속 중 · 참석 · 미접속), CardHead, FloatModePick, SystemStatusChip, SystemStatusPanel, QuickNav(빠른 이동 창과 단축키 Ctrl+K · ?), QuickNavButtons(위쪽 줄의 단추 둘)
  features/<기능>/   화면. 한 기능의 파일은 그 폴더 안에만 둔다
    auth/            LoginPage(개발용 로그인)
    newgrad/         관리자 > 신입. SeasonListPage(채용 시즌 목록 · 만들기 창 SeasonCreateDialog) → NewGradPage(시즌 하나. 탭 셋)
                     → ApplicantsTab(지원자 · 질문 두 탭. view 로 나눔), ScheduleTab(면접 일정). 올리기 창 ExcelUploadDialog · ScheduleUploadDialog(일정 파일: 지원자 일정 · 면접위원 두 부분, 파일마다 면접 종류를 고르고 같은 종류는 합쳐 올림. 2026-12-21),
                     다시 만들기 창 RegenerateAllDialog, 엑셀 내려받기 QuestionExportDialog · ScheduleExportDialog, 조 고치기 GroupEditor,
                     일정의 보기(목록은 ScheduleTab, 카드 ScheduleCards · ScheduleCardsFolded, 현황판 ScheduleBoard, 달력 ScheduleCalendar),
                     schedule-kind.js(조를 면접 종류 + 조 코드로 가리키는 열쇠와 이름),
                     useNewGradTypes.js(신입 유형 셋과 이름). 머리 NewGradHead
    experienced/     관리자 > 경력. ExperiencedPage(탭 넷) → ApplicantsTab(지원자 · 질문. view 로 나눔), ScheduleTab(면접 일정), ReportTab(AI 리포트) · ReportDialog. 머리 ExperiencedHead
    agent/           관리자 > 에이전트 관리. 한 화면 AgentPage(구분 · 유형 · 면접 종류 탭, 2026-12-14) → AgentKindBar(이름 · 코드 · 두 스위치 · 지우기),
                     아래 탭 AgentQuestionTab(질문 유형 순위 묶음 · 생성 설정) + QuestionTypeForm(오른쪽에서 고치기 · 지원자 정보 항목 칸. 실제 지원자로 테스트는 2026-12-15 에 없앴다),
                     AgentFollowUpTab, AgentReportTab, SaveBar(아래 저장 줄), QuestionTypeAddDialog(새로 만들기 · 다른 면접 종류에서 가져오기), rule-text.js(대상 조건 글 검사), AgentKindDialog, CopySettingsCard
    personas/        관리자 > 질문 스타일. PersonaPage(목록) · PersonaDialog(추가 · 수정) · PersonaCompare(테스트) · persona-examples.js
    admin/           관리자 > 시스템 관리. AdminPage(탭 둘) → UsersTab, SystemStatusTab(AI 모델 탭을 2026-12-18 에 합쳤다). 코드 관리 · 질문 은행 탭은 2026-12-15 에 없앴다(이름 · 색은 lib/labels.js 가 정본). 머리 AdminHead
    interviewer/     면접위원. HomePage(첫 화면 "면접 일정": 맨 위 "다음 면접" 한 줄 + 신입 · 경력 카드. 2026-12-16, 다음 면접은 2026-12-19. 다음 면접을 고르는 규칙은 next-interview.js 를 ExperiencedPage 와 같이 쓴다). NewGradPage(내 조) → GroupRoomPage(조 화면. 2026-12-20 에 조 준비 · 조 면접을 하나로 합쳤다: 면접 당일은 "조 면접 입장"이 질문 창을 띄우고 들어가고, 면접일 전에는 읽기만 한다). ExperiencedPage(내 면접) → PrepPage(면접 전) → ReviewPage(면접 후). 경력 면접 화면 셋은 ExpInterviewEntry(들머리)가 주소의 면접 종류 코드 + 지원자 번호로 면접 키를 찾아 연다(2026-12-18).
                     PersonaSelect · experiencedPersona.js(질문 스타일 선택 상자), InterviewHead, useNewGradGroup.js(조 읽기), useGroupEnter.js(조 면접 화면에서 "지금 있다"를 서버에 알리고 그 조 면접위원의 참석 · 접속 중을 받는다)
    room/            면접위원 > 경력 > 면접 방(면접 중). RoomPage, QuestionTreePane, TranscriptPane, use-room.js, room-state.js, room-socket.js, use-microphone.js, use-pc-sound.js(화상 면접의 지원자 소리)
  router/index.js    라우트 표
  styles/main.css    색 토큰(CSS 변수)과 공용 클래스(.btn .card .badge .input .tab …)
  styles/refresh.css 모양 다듬기(2026-12-07). main.css 뒤에 읽혀 그 위에 덮어쓴다: 상자 줄이기, 조용한 배지, 왼쪽 세로선, 글자 여섯 단계, 작은 마감. main.js 의 import 한 줄을 지우면 전 모양으로 돌아간다
public/audio/pcm16-worklet.js     마이크(+ 화상 면접의 지원자 소리) → 16kHz PCM16 (AudioWorklet)
scripts/check-docs.mjs            문서에 적힌 파일 이름이 실제로 있는지 본다
docs/                문서. docs/contract/api-contract.md가 API 명세 복사본
```

메뉴는 역할마다 다르다(`components/AppShell.vue`의 `allNav`). 관리자: 신입, 경력, 에이전트 관리, 질문 스타일, 시스템 관리. 면접위원: 면접 일정(첫 화면), 신입, 경력. 관리자는 머리줄의 "관리자 | 면접위원" 버튼으로 면접위원 메뉴로 바꿔 본다(2026-12-09).

## 규칙

1. **API 명세가 먼저다.** 필드·경로·열거형은 `docs/contract/api-contract.md`를 따른다. 화면에서 필요한 값이 API 명세에 없으면 임의로 만들지 말고 API 변경 절차(skill `change-api-contract`)를 따른다.
2. **API를 더하면 세 곳을 같이 고친다**: `api/index.js` → `mocks/server.js`(같은 경로·같은 모양) → 화면. 가짜 서버에 빠지면 `npm run dev`와 목업에서 `MOCK_ROUTE_MISSING`이 난다.
3. **열거형을 화면에 그대로 쓰지 않는다.** `lib/labels.js`의 표로 한국어와 색을 얻는다(`StatusBadge`). 한 화면에 면접 종류가 둘 이상 나오면 직무 → 인성 순서로 보인다(2026-12-18. `lib/labels.js`의 `sortKinds`. 경력은 기술면접 → HR면접).
4. **색은 토큰으로만.** `bg-surface text-ink border-line text-brand …`처럼 `tailwind.config.js`에 이어진 이름을 쓴다. `#hex`·`bg-blue-500` 같은 직접 색을 쓰지 않는다(다크 모드가 깨진다).
5. **노트북 화면이 기준이다(1366×768).** 면접 방(`features/room`)은 페이지 스크롤이 없어야 하고, 칸 안에서만 스크롤한다. 경고와 핵심 단추는 첫 화면에 보여야 한다. 화면을 고치면 그 크기로 확인한다. 자세한 것은 `docs/ui-guide.md`.
6. Tailwind 기본 유틸리티와 같은 이름의 공용 클래스를 만들지 않는다(예: `table-row`는 `display: table-row`와 겹친다).
7. 사용자에게 보이는 글은 한국어, 짧고 구체적으로. 오류는 "무엇이 안 됐고 무엇을 하면 되는지". 용어는 지원자, 면접위원, 리포트, 꼬리 질문.
8-1. **경력 면접 화면(면접 전 · 방 · 후)으로 가는 링크는 `lib/expRoute.js` 의 `expTo(이름, 면접)` 로 만든다.** 주소는 면접 키가 아니라 면접 종류 코드와 지원자 번호다(`/interviews/exp/{면접 종류 코드}/{지원자 번호}`. 글로벌인재채용이 같은 규칙으로 바로가기를 만든다). `{ name: 'room', params: { id } }` 처럼 면접 키로 가지 않는다. 화면이 받는 `id` prop 은 들머리가 찾아 준 면접 키이고 API 는 그대로 그 키를 쓴다.
8. 기능 사이의 import는 `components/`, `lib/`, `api/`, `stores/`를 거친다. `features/a`가 `features/b`의 내부 파일을 가져오지 않는다. 두 기능이 같이 쓰는 것은 `components/`나 `lib/`로 올린다(예: `lib/question-check.js`).
9. 실시간 방의 상태 변화는 `features/room/room-state.js`의 순수 함수에 넣는다(네트워크·DOM·타이머를 쓰지 않는다).
10. **읽기에 실패한 것을 "없습니다"로 보이지 않는다.** 목록을 못 읽었으면 `LoadFailed`(무엇을 못 읽었는지 + 다시 읽기)를 그리고, 그 데이터에 기대는 단추는 끈다. 빈 화면(`EmptyState`)은 정말 없을 때만 쓴다.
11. **되돌릴 수 없거나 여러 건에 미치는 일은 먼저 묻는다**(`ConfirmDialog`). `window.confirm`은 쓰지 않는다. 저장하지 않은 변경이 있는 화면은 나가기 전에 묻는다(`lib/unsaved.js`, `UnsavedDialog`).
12. 관리자 전용 화면은 라우트에 `meta: { admin: true }`, 면접위원 화면은 `meta: { interviewer: true }`를 주고, 메뉴(`allNav`)에도 같은 값을 준다(실제 권한 검사는 백엔드).
13. 토큰·사용자 정보는 `sessionStorage`에만 둔다. 지원자 개인정보를 `localStorage`·URL 쿼리에 넣지 않는다.
14. 목록은 수백 명을 가정한다. 서버가 쪽 단위로 주는 목록은 `Pager`로 넘긴다. `Pager`를 쓰면 `lib/page.js`의 `usePageLimit`도 함께 부른다(줄이 줄었을 때 빈 쪽에 갇히지 않게).

## 화면을 더하는 순서

1. `features/<기능>/<Name>Page.vue`(탭이면 `<Name>Tab.vue`) 작성. 파일 맨 위에 이 화면이 무엇을 하는지 주석.
2. `router/index.js`에 한 줄, 메뉴에 보여야 하면 `components/AppShell.vue`의 `allNav`에 한 줄
3. 필요한 API가 있으면 규칙 2대로
4. `npm run dev`로 1366×768에서 확인, `npm run check`

자세한 절차는 skill `add-screen`.

## 협업 (`main` 하나)

- 길게 사는 브랜치는 `main` 하나다. `dev` 브랜치와 주마다 붙이는 태그는 쓰지 않는다(2026-12-18 실제에 맞춰 고침).
- 작업 브랜치는 `main`에서 따서 PR로 `main`에 합친다(일반 병합). 오래 사는 작업 브랜치를 두지 않는다.
- `main`에는 직접 커밋하지 않는다.
- `main`은 항상 `npm run check`(린트 · 문서 검사 · 목업 빌드)가 통과해야 한다. 단위 테스트는 없다. 깨졌으면 새 작업보다 복구가 먼저다.
- 작업 브랜치 이름은 정해진 꼴이 없다. 무엇을 하는지 알 수 있게 짓고 한글도 쓴다(예: `경력-면접-바로가기-주소`).
- PR은 작게 올린다(리뷰하는 사람이 15분 안에 읽을 크기, 한 가지 목적). PR에 `npm run check` 결과를 붙인다.
- 커밋 메시지는 `<영역>: <무엇을 왜>` 한 줄, 한국어. 예: `speaker: 되묻기 구간 규칙 추가`. 영역은 기능 폴더나 패키지 이름이다. API 명세를 바꾸면 앞에 `[API 변경]`을 붙인다. PR의 커밋은 일반 병합으로 그대로 남는다.
- 리뷰는 1명, 영역이 다른 사람이 본다. API 명세를 바꾸는 PR은 세 명 모두 확인한다.
- 덜 끝난 화면은 라우트·메뉴에 연결하지 않은 채 합친다. 기능을 켜고 끄는 스위치(예전의 주차별 목업 스위치, `VITE_FEATURE_*`)는 지금 없다.
- 작업 중에 범위 밖의 아이디어나 개선점이 나오면 그 자리에서 만들지 않고 세 레포 공통 문서의 `09-backlog.md`(할 목록)에 적는다. 적는 법은 그 문서 맨 위에 있다.
- 여러 사람이 동시에 건드리기 쉬운 파일: `router/index.js`, `api/index.js`, `mocks/server.js`, `lib/labels.js`, `components/AppShell.vue`. 여기는 **한 줄 추가** 위주로 고치고, 정렬·포맷 바꾸기 같은 무관한 변경을 섞지 않는다.
- API 명세를 바꿀 때: API 명세 네 개(원본과 세 레포의 복사본)를 같은 날 같은 내용으로, 문서만 담은 PR로 먼저 올린다(제목에 `[API 변경]`, 세 명 모두 확인). 코드는 그 뒤에 레포마다 따로 올리고, 같은 날이 아니어도 된다(skill `change-api-contract`).

## 다른 레포와의 관계

- 백엔드 REST: `VITE_API_BASE_URL`(기본 `http://localhost:8080/api/v1`), JWT Bearer.
- Agent WebSocket: 주소와 입장권은 백엔드 `POST /rooms/{id}/ticket`이 준다. 프론트는 Agent 주소를 설정으로 갖지 않는다.
- 로그인: 지금은 개발용(Knox ID 선택). 사내에서는 AD SSO → `docs/auth.md`.

## 문서와 skill

- `docs/architecture.md` 구조와 데이터 흐름 · `docs/realtime-room.md` 면접 방 · `docs/ui-guide.md` 디자인 규칙 · `docs/setup.md` 실행 · `docs/open-questions.md` 가정과 미확정
- `.opencode/skills/`: `add-screen`, `add-api-call`, `change-api-contract`, `work-on-live-room`, `port-legacy-feature`, `dsinterview-ui`(이미 있는 화면을 다듬거나 검토할 때), `dsinterview-skills`(하려는 일에 맞는 skill 고르기)
- 세 레포를 아우르는 문서는 반입 시 함께 들어오는 `docs/`(상위 폴더)에 있다.
