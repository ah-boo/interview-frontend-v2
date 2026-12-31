# 구조

> 다루는 것: 프론트 레포의 층, 데이터가 흐르는 길, 바꿀 때 손대는 곳.

## 층

```
화면 (features/<기능>/*.vue)
   │  함수 호출
   ▼
api/index.js ── api/http.js ──┬─ fetch → 백엔드 /api/v1          (VITE_API_MODE=api)
                              └─ mocks/server.js (메모리 상태)    (VITE_API_MODE=mock)

면접 방만 추가로:
features/room/use-room.js ── room-socket.js ──┬─ WebSocket → Agent /experienced/live/{면접 키}
                                              └─ mocks/socket.js (대본 재생)
features/room/use-microphone.js ── public/audio/pcm16-worklet.js (16kHz PCM16)
features/room/use-pc-sound.js ── use-microphone.js 의 mixIn (화상 면접: 노트북에서 나는 소리를 같은 갈래에 섞는다)
```

- 화면은 `api/index.js`의 함수만 부른다. 주소·토큰·오류 모양은 `http.js` 한 곳에서 처리한다.
- 서버 상태를 전역 스토어에 쌓지 않는다. 화면이 열릴 때 읽고, 기다릴 일이 있으면 `lib/poll.js`로 다시 읽는다. 전역(pinia)은 로그인 사용자와 화면 설정뿐이다.
- 오류는 `ApiError(status, code, message)`로 통일되고, 화면은 `ui.fail(e)`로 토스트를 띄운다. 401은 `http.js`가 refresh를 한 번 시도한 뒤 로그인 화면으로 보낸다.

## 화면의 묶음

로그인한 사람의 역할에 따라 메뉴가 다르다(`components/AppShell.vue`의 `allNav`). 라우트는 `router/index.js`에 있고, 관리자 화면은 `meta.admin`, 면접위원 화면은 `meta.interviewer`로 가른다(실제 권한 검사는 백엔드). 관리자는 머리줄의 이름 오른쪽에 있는 두 칸 버튼 `관리자 | 면접위원`(`components/SegmentedButtons.vue`)으로 두 화면을 오간다. 지금 어느 화면인지는 주소가 정하고(면접위원 화면의 주소면 면접위원 화면) 왼쪽 메뉴와 DS 로고의 홈이 그 화면 것으로 바뀐다. 면접위원 화면에서는 관리자도 자기가 면접위원으로 들어가는 면접만 본다(서버가 녹스아이디로 거른다). 면접위원에게는 버튼이 없다(2026-12-09. 전에는 면접위원 권한도 있는 관리자에게 `내 신입` · `내 경력` 메뉴를 함께 보였다).

어느 화면에서나 `Ctrl+K`(맥은 `⌘K`)로 빠른 이동 창을 열어 메뉴와 지금 화면의 탭으로 가고, `?` 키로 화면의 긴 안내문(`.help-note`)을 펴고 접는다(`components/QuickNav.vue`, 위쪽 줄의 단추는 `components/QuickNavButtons.vue`). 빠른 이동 창의 목록은 화면에 그려진 왼쪽 메뉴와 본문 `<nav>` 의 탭 단추에서 읽으므로 메뉴나 탭을 더해도 따로 고칠 것이 없다. 면접 방처럼 왼쪽 메뉴가 없는 화면에서는 창에 메뉴가 나오지 않고, 로그인 전이나 팝업이 떠 있을 때는 창이 열리지 않는다.

| 역할 | 메뉴 | 폴더 | 화면 |
| --- | --- | --- | --- |
| 관리자 | 신입 | `features/newgrad/` | 채용 시즌 목록(`SeasonListPage.vue`) → 시즌 하나(`NewGradPage.vue`. 주소 `/new-grad/seasons/{시즌 ID}`). 탭 둘: 지원자(`ApplicantsTab.vue`. 사전 리포트와 질문도 여기서 본다), 면접 일정(`ScheduleTab.vue`. 인성 · 기술면접마다 조가 따로) |
| 관리자 | 경력 | `features/experienced/` | 탭 셋: 지원자(`ApplicantsTab.vue`. 신입과 같은 구성. 시즌은 없다), 면접 일정(`ScheduleTab.vue`. 처음에는 오늘, 오늘 면접이 없으면 다음 면접일. 일정은 100건씩 쪽으로 받는다. 2026-12-07), AI 리포트(`ReportTab.vue`. 2026-12-05 "면접 평가"에서 이름을 바꿨다) |
| 관리자 | 에이전트 관리 | `features/agent/` | 한 화면(`AgentPage.vue`. 2026-12-14): 구분 · 유형 칩(경력은 2026-12-29 부터 신입박사(석사) · 기업체 둘) · 면접 종류 탭 → 면접 종류 줄(`AgentKindBar.vue`. 이름 · 코드는 "면접 종류 고치기" 창, 면접 AI 스위치는 경력만. 2026-12-15) → 아래 탭(질문 유형 · 생성 설정 `AgentQuestionTab.vue`(탭마다 따로 저장. 2026-12-15. 최대 질문 수의 범위는 서버가 준 `limits` 를 따른다: 신입은 순위 묶음마다 1 ~ 10, 경력은 전체 1 ~ 20. 2026-12-31) + `QuestionTypeForm.vue`, 꼬리 질문 추천, 리포트 작성). 저장은 탭마다 아래 저장 줄(`SaveBar.vue`) |
| 관리자 | 질문 스타일 | `features/personas/` | `PersonaPage.vue`(목록), `PersonaDialog.vue`(추가 · 수정, 배지 색. 사용 중 다섯 개가 차 있으면 사용 안 함으로 저장하고 안내. 2026-12-15), `PersonaCompare.vue`(테스트), `persona-examples.js`(견본 틀 · 예시 질문) |
| 관리자 | 시스템 관리 | `features/admin/` | 탭 둘: 사용자와 권한, 시스템 상태(코드 관리 · 질문 은행 탭은 2026-12-15 에 없앴다. 사용자와 권한(`UsersTab.vue`)에서 사람은 Knox ID 로, 부서는 부서 코드로 가리킨다. 부서 코드는 120자까지라 목록에서는 줄여 보이고(마우스를 올리면 전체) 창에서는 줄을 바꾼다. 부서 지우기는 코드를 주소에 넣을 때 인코딩한다. 모의 서버도 부서를 이름이 아니라 코드로 맞춘다(2026-12-19. 백엔드와 같다: 코드가 정확히 같은 부서의 사람만 그 부서 사람). AI 모델 탭은 2026-12-18 에 시스템 상태에 합쳤다) |
| 면접위원 | 첫 화면 | `features/interviewer/` | 면접 일정(`HomePage.vue`. 2026-12-16): 신입 · 경력 카드에 오늘 · 다가오는 면접을 세어 보이고, 눌러 그쪽 화면으로 간다. 카드 위의 "다음 면접" 한 줄(2026-12-19)에서 사전 리포트 · 면접 방(경력)이나 조 화면(신입. 오늘이면 "조 면접 입장"으로 질문 창을 띄우고 들어간다)으로 바로 간다(`next-interview.js`). `GET /me/new-grad/groups` · `GET /me/experienced/interviews` 를 함께 읽는다 |
| 면접위원 | 신입 | `features/interviewer/` | 내 조(`NewGradPage.vue`) → 조 화면(`GroupRoomPage.vue`. 2026-12-20 에 조 준비 · 조 면접을 하나로 합쳤다. 물었음 표시 · 질문 창 · 질문 스타일 선택 상자 · 질문에 마우스를 올리면 뜨는 상세 팝업(`components/QuestionDetailPopup.vue`. 경력도 같다). 질문 다시 만들기는 2026-12-15 에 없앴다). 면접 당일은 목록의 "조 면접 입장"이 누른 자리에서 질문 창을 띄워 넘기고(`useNewGradGroup.js` 의 `enterGroup`), 면접일 전에는 제목이 "조 준비"이고 질문을 읽기만 한다(팝업 없음). 지원자 줄은 언제나 팝업 없이 연다(경력과 같은 규칙). 조 읽기는 `useNewGradGroup.js`. 물었음 표시는 서버에 둔다(면접위원마다 따로). 면접 당일(과 지난 조)에 조 화면이 열리면 `useGroupEnter.js` 가 "지금 있다"를 20초마다 알리고(`…/presence`. 2026-12-18. 면접일이면 참석도 남겨 `…/enter` 를 따로 부르지 않는다) 받은 목록을 면접위원 칩(`components/PresenceChips.vue`)으로 보인다. 면접일 전에는 부르지 않는다. 실패해도 알리지 않고 다음 차례에 다시 부르며, 전날 열어 둔 화면은 사람이 누르거나 돌아올 때부터 다시 알린다(밤새 켜 둔 화면이 참석이 되지 않게) |
| 면접위원 | 경력 | `features/interviewer/`, `features/room/` | 내 면접(`ExperiencedPage.vue`) → 면접 전(`PrepPage.vue`) → 면접 방(`room/RoomPage.vue`) → 면접 후(`ReviewPage.vue`). 뒤의 세 화면은 들머리(`ExpInterviewEntry.vue`)를 거쳐 열린다(아래 표) |

- 탭이 있는 화면은 탭을 주소의 `?tab=`에 남긴다.
- 신입과 경력의 지원자 탭은 같은 움직임을 `lib/question-check.js`로 같이 쓴다(질문이 제대로 만들어졌는지의 요약, 다시 만들기, 지원자 팝업). **2026-12-30 에 질문 탭을 지원자 탭에 합치고 지웠다**(질문 엑셀 · 예약 줄 · 질문 상태 고르기 · 면접 종류마다 다시 만들기 · 상세에서 다시 만들기). 예전 주소 `?tab=questions` 는 지원자 탭이 나온다. 지원자 상세에서는 보고 있는 면접 종류의 리포트와 질문을 함께 다시 만들거나(`withReport`), 질문과 예상 꼬리 질문을 골라 그것만 다시 만든다. 서버가 기다리지 않고 돌려주므로(`partialRunning`) 화면은 "다시 만드는 중"을 보이며 15초마다 다시 읽다가 끝을 알린다. 화면의 부품도 `components/`의 것을 같이 쓴다(지원자 탭의 지원자 상세(사전 리포트와 질문) `ApplicantDetailDialog.vue`, 요약 줄 `ApplicantSummary.vue`, 목록의 신호등 `ApplicantLights.vue`).
- 경력 면접 한 건의 세 화면(면접 전 · 면접 방 · 면접 후) 위에는 같은 머리(`features/interviewer/InterviewHead.vue`)가 있어 지금 어느 단계인지 보인다.

## 한 면접의 세 화면 (면접위원 > 경력)

| 단계 | 화면 | 읽는 것 | 쓰는 것 |
| --- | --- | --- | --- |
| 면접 전 · 면접 중 · 면접 후의 들머리 | `features/interviewer/ExpInterviewEntry.vue` | 주소의 면접 종류 코드 + 지원자 번호로 면접 키를 찾아(API 명세 12.2 면접 키 찾기) 아래 세 화면을 연다(열 화면은 라우터가 `view` 로 준다). 주소는 `lib/expRoute.js` 의 `expTo` 로 만든다(2026-12-18. 글로벌인재채용이 같은 두 값으로 바로가기를 만든다). 아직 가져오지 않은 면접이면 안내를 보인다 | 없음 |
| 면접 전 | `features/interviewer/PrepPage.vue` | 내 면접 하나(사전 리포트, 준비된 질문, 예상 꼬리 질문) | 질문 스타일 선택 상자(`PersonaSelect.vue`. 2026-12-23 칩에서 바꿈. 고른 질문 스타일은 `experiencedPersona.js` 가 브라우저에 기억. 2026-12-15 에 내 질문 다시 만들기를 없앴다) |
| 면접 중 | `features/room/RoomPage.vue` | 방, 질문, 받아 적은 말, 꼬리 질문 + 소켓 이벤트. 질문 상세 팝업의 값은 면접 전과 같은 API 의 `questions[]` 를 질문 id 로 잇는다 | 방 시작·종료, 질문 "물음" 표시, 꼬리 질문 채택 |
| 면접 후 | `features/interviewer/ReviewPage.vue` | 탭 둘: AI 리포트(핵심 검증사항이 확인됐는지 포함), 대화 기록(API 명세 12.2 의 `transcript`). 글로벌인재포털 바로가기(`lib/links.js`) | 없음(보기만) |

- 면접위원이 면접 후에 평가를 적는 곳은 없다(2026-12-16 사용자 요청으로 "내 평가"를 없앴다. API 명세 12.2).
- 면접 방을 실시간으로 쓰는지는 신입 · 경력이 아니라 그 면접의 에이전트(면접 AI 사용 여부)로 정한다([realtime-room.md](realtime-room.md)).
- 신입은 면접 한 건이 아니라 조 단위다. 조 화면(`GroupRoomPage.vue`) 하나에서 지원자를 순번대로 넘기며 사전 리포트와 질문을 본다(2026-12-05 에 조 준비 · 조 면접 둘로 나눴다가 2026-12-20 에 다시 합쳤다. 면접일 전에는 읽기만 하고, 당일에는 물은 질문을 체크한다). 녹음과 실시간 꼬리 질문은 쓰지 않는다.

## AI 작업을 기다리는 방식

질문 · 사전 리포트 · 리포트는 백엔드가 작업으로 돌린다. 프론트는 결과의 상태(만드는 중 → 정상 / 실패)를 `lib/poll.js`의 `usePolling`으로 다시 읽는다.

- 지원자 탭: 만드는 중인 것이 있는 동안 15초마다(2026-12-16 에 5초에서 바꿨다) 목록(과 열린 지원자)을 함께 다시 읽고(탭이 가려진 동안은 쉰다), 끝나면 한 번 알린다(`lib/question-check.js`).
- 시스템 상태: 10초마다, 그 안의 "저녁 자동 생성"은 1분마다 다시 읽는다(`features/admin/SystemStatusTab.vue`). 위쪽 줄의 상태 표시(`components/SystemStatusChip.vue`)는 30초마다 읽는다.
- 지원자 탭의 검색 줄은 고르기(select)로 통일했다(2026-12-16). 신입: 유형(2026-12-21 되살림: 유형은 지원자마다 채용차수로 정한다) · 지원부문 · 지원 직군 · 전공계열 + 질문 상태(전체 · 정상 · 확인 필요. 면접 종류 가운데 하나라도 확인이 필요하면 확인 필요)와 사전 리포트 상태. 경력: 유형 · 지원부서 + 같은 상태 고르기. 조건이나 검색어가 있으면 "조건 지우기"가 보인다. 신입 시즌 목록의 상태도 고르기다.
- 요약 줄(`components/ApplicantSummary.vue`): 사전 리포트 · 질문 · 면접 일정 칸은 모두 면접 종류마다 한 줄이다. 칸마다 구역 제목과 가는 밑줄이 있고, "전체 다시 만들기"만 테두리 단추, 면접별 단추는 파란 글자 단추다(2026-12-30). 사전 리포트의 수는 목록 응답의 `interviewKinds[].briefs` 이고(2026-12-30), 미생성에는 실패도 들어가며, 기술면접을 기다리는 경력 HR면접은 "기술면접 뒤 n"으로 따로 보인다. 경력은 다섯째 칸 "첨부파일 추출 상태"가 있고 다시 추출 단추가 그 안에 있다(앞의 주황색 안내 줄을 대신한다). 경력의 지원자 정보는 단추로도 가져오고 서버가 매일 저녁 7시 30분에 스스로도 가져온다(2026-12-17. 그때의 마지막 가져오기 기록은 사람 이름 자리에 "시스템"이 온다. 화면은 고친 것이 없다). 경력 목록은 처음 받은 때가 최신인 순서이고, 처음 받은 날과 그다음 날까지 이름 옆에 NEW 를 보인다(`isNew`).
- 신입 면접 일정 탭: 파일마다 올린 때 · 올린 사람은 "일정 파일 올리기" 단추의 설명에, 면접위원 권한 안내는 올리기 창에 있다(2026-12-16). 알림도 보기 고르기도 없으면 위쪽 띠를 그리지 않는다.
- 신입 일정 올리기 창(`ScheduleUploadDialog.vue`. 2026-12-21 ~ 22): 지원자 일정 · 면접위원 두 부분이고 부분마다 파일을 10개까지 넣는다. 넣은 파일마다 면접 종류(기술면접 · 임원면접)를 고르고(파일 이름으로 미리 고름, 안 고르면 올리지 않음), 같은 부분 · 같은 종류 파일은 요청 하나로 보낸다. 부분 머리에 면접 종류마다 올린 기록이 보인다. 다른 부분의 파일은 창에서 미리 경고하지 않고 서버 오류(`SCHEDULE_FILE_WRONG_KIND`)로 알리며, 올리지 못한 곳의 오류 글은 자르지 않는다.
- 신입의 질문은 올린다고 바로 만들어지지 않는다(밤에 만든다). 질문 "n명 만들기"(한 번도 만들지 않은 지원자뿐일 때) · "n명 다시 만들기"(실패 · 개수 부족 · 대체 질문이 섞였을 때)는 지금 바로(차례로) 또는 시각을 정해 예약할 수 있고, 예약은 `ApplicantsTab.vue` 위쪽에 보인다.
- **모두 다시 만들기는 면접 종류마다 따로 누른다(2026-12-18 사용자 지시. 신입 · 경력)**: 사전 리포트의 면접 종류 리포트를 먼저 다시 만들고 그 리포트로 그 면접 종류의 질문을 만든다. 다른 면접 종류는 건드리지 않는다.
  - 면접 종류의 차례는 직무 → 인성, 경력은 기술면접 → HR면접이다. 만들 지원자가 없으면 단추가 없다. 묻는 창 · 알림에 면접 종류 이름을 적는다(`lib/question-check.js`의 `regenerateBulk(what, kinds, startAt)`).
  - 지원자 탭 요약(`components/ApplicantSummary.vue`)의 "사전 리포트 생성 상태" · "질문 상태" 칸에 면접 종류마다 "n명 다시 만들기"가 있다(2026-12-30). 사전 리포트는 리포트가 없거나 실패한 지원자(`briefTargets`, 서버의 `regenerate-missing`), 질문은 질문이 정상이 아닌 지원자(`regenTargets`, 서버의 `regenerate-check`)이고, 어느 쪽이든 리포트를 만들고 이어서 질문을 만든다.
  - 두 칸의 제목 옆 "전체 다시 만들기"(2026-12-30 사용자 지시)는 면접 가운데 하나라도 이상이 있는 지원자 모두다: 이상이 있는 면접 종류를 차례로 부르고(`regenerateBulk` 의 `eachKind`), 한 지원자의 면접 가운데 정상인 것은 그대로 둔다. 묻는 창은 `components/RegenerateConfirm.vue`, 신입의 질문만 시각을 고르는 `RegenerateAllDialog.vue` 다.
  - 신입의 예약은 면접 종류마다 하나다(2026-12-18 사용자 확인): `regenerate-plan` 의 `plans[]` 를 예약마다 한 줄로 보이고 그 줄의 면접 종류만 취소한다. `plans` 를 주지 않는 서버면 최상위 칸의 예약 하나를 한 줄로 본다.

## 화면이 지키는 공통 동작

| 동작 | 부품 |
| --- | --- |
| 읽기에 실패하면 "없습니다" 대신 "불러오지 못했습니다 · 다시 읽기" | `components/LoadFailed.vue` |
| 되돌릴 수 없거나 여러 건에 미치는 일은 먼저 묻는다 | `components/ConfirmDialog.vue` |
| 저장하지 않은 변경이 있으면 나가기 전에 묻는다 | `lib/unsaved.js`, `components/UnsavedDialog.vue` |
| 떠 있는 창(Esc 와 바깥 누르기로 닫힘, 겹치면 맨 위만) | `components/Modal.vue` |
| 알림(토스트)과 오류 알림 | `stores/ui.js`의 `toast`, `fail`, `components/Toasts.vue` |
| 열거형 값을 한국어 배지로 | `components/StatusBadge.vue` + `lib/labels.js` |
| 면접 종류의 순서(직무 → 인성 → 관리자가 더한 것. 2026-12-18) | `lib/labels.js`의 `sortKinds` · `kindRank`. 두 면접 종류가 함께 나오는 탭 · 요약 · 목록 · 내려받기 창은 서버가 준 순서에 기대지 않고 이것으로 늘어놓는다 |
| 검색 칸은 0.3초 동안 치지 않으면 알린다(한글은 조합이 끝난 뒤). 화면이 따로 기다리지 않는다(2026-12-07) | `components/SearchBox.vue` |

## 바꿀 때 손대는 곳

| 하려는 일 | 파일 |
| --- | --- |
| 화면 추가 | `features/<기능>/`, `router/index.js`, (메뉴) `components/AppShell.vue` |
| API 추가·변경 | `docs/contract/api-contract.md`, `api/index.js`, `mocks/server.js` |
| 열거형 값 추가 | `lib/labels.js` |
| 색·글자 크기 | `styles/main.css`의 `:root` / `.dark` 변수. 글자 크기의 여섯 단계와 다듬은 모양은 `styles/refresh.css` |
| 실시간 이벤트 추가 | `features/room/room-state.js`, `mocks/socket.js` |
| 꼬리 질문이 어느 질문 아래에 붙는지 | `features/room/room-state.js`의 `questionTree` |
| 탭이 있는 화면에 탭 추가 | 그 화면의 머리(`features/newgrad/NewGradHead.vue`, `features/experienced/ExperiencedHead.vue`, `features/admin/AdminHead.vue`, 에이전트 관리는 `features/agent/AgentPage.vue` 의 아래 탭)와 그 화면의 Page 파일 |
| 견본 데이터 | `mocks/newgrad.js`(신입 지원자), `mocks/experienced.js`(경력 지원자), `mocks/question-types.js`(질문 유형), `mocks/data.js`(그 밖) |
| 로그인 방식(AD SSO) | `features/auth/LoginPage.vue`, `stores/auth.js` ([auth.md](auth.md)) |
| 질문 창(항상 위 창 · 일반 창) | `lib/floatWindow.js`, `components/FloatModePick.vue` |
| 면접 방의 접속 중 · 참석(면접위원 칩, 관리자 일정의 참석 표시) | `lib/presence.js`, `components/PresenceChips.vue`, `features/interviewer/useGroupEnter.js`, `features/room/RoomPage.vue`, `components/NameChips.vue`(경력 일정), `features/newgrad/ScheduleTab.vue` · `GroupEditor.vue`(신입 일정) |
| 엑셀 파일로 내려받기 | `lib/xlsx-lite.js` |

## 가짜 서버가 있는 이유

세 사람이 세 레포를 동시에 고친다. 프론트는 백엔드·Agent가 덜 됐어도 화면을 만들 수 있어야 하고, API 문서만 맞으면 나중에 그대로 붙는다. 그래서 가짜 서버(`mocks/server.js`)는 "API 문서와 같은 경로 · 같은 모양"을 지키는 것이 유일한 규칙이다. 가짜 서버 전용 필드를 만들지 않는다.

- 목업(HTML 한 파일)도 같은 가짜 서버로 돈다([setup.md](setup.md)).
- 가짜 서버가 실제 백엔드와 다르게 도는 곳(서버가 시간을 두고 하는 일)은 [setup.md](setup.md)의 "가짜 서버가 실제 백엔드와 다른 곳"에 있다.
- API 문서에는 있지만 Agent가 아직 주지 않는 것은 [open-questions.md](open-questions.md)에 있다.
