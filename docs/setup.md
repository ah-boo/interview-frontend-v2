# 설치와 실행

## 필요한 것

- Node.js 24 (npm 11 포함). 확인: `node -v`, `npm -v`

## 설치

```bash
npm ci
```

사내망에서는 npm 레지스트리를 사내 미러로 바꾼 뒤 실행한다(`.npmrc`에 `registry=` 한 줄). `package-lock.json`을 함께 반입해 같은 버전이 깔리게 한다.

## 실행 방식 네 가지

| 명령 | 데이터 | 필요한 것 | 주소 |
| --- | --- | --- | --- |
| `npm run dev` | 가짜 서버(`.env.mock`) | 없음 | http://localhost:5173 |
| `npm run dev:api` | 실제 백엔드(`.env.development`) | 백엔드 8080, Agent 8000 | http://localhost:5173 |
| `npm run build` → `dist/` | 실제 백엔드(`.env.production`) | 웹 서버(같은 도메인에서 `/api/v1`을 백엔드로 넘김) | 배포 주소 |
| `npm run build:mockup` → 이 레포의 한 칸 위 폴더의 `dsinterview-mockup-v2.html` | 가짜 서버(`.env.demo`) | 없음(서버도 필요 없다) | 파일을 더블클릭 |

- 네 방식이 같은 화면 코드를 쓴다. 다른 것은 뒤의 데이터뿐이다. 화면을 켜고 끄는 스위치는 없다(예전의 주차별 목업과 기능 스위치는 v2 에서 없앴다).
- 어느 데이터로 도는지는 `VITE_API_MODE`(`mock` | `api`)가 정하고, `src/api/http.js`가 그 값으로 가짜 서버(`src/mocks/server.js`)와 실제 백엔드를 가른다.
- 로그인은 개발용이다(Knox ID 를 고른다). 관리자는 E1001, 면접위원은 E1002 · E1003 이다. 관리자와 면접위원은 메뉴가 다르다.

### 목업 (`build:mockup`)

화면 전체를 HTML 한 파일로 만든다. 스크립트·스타일·글꼴이 모두 들어 있어 서버 없이 브라우저로 바로 열리고, 메일이나 메신저로 보낼 수 있다(약 5MB). 현업 회의에서 보여 주는 화면이 이것이다.

- 데이터는 전부 지어낸 견본이고 `src/mocks/`가 답한다. 새로 고침하면 처음 상태로 돌아간다.
- 신입은 견본 시즌 셋으로 시작한다(마감한 둘에는 견본이 들어 있다). 진행 중인 시즌은 처음에 비어 있다. 관리자로 들어가 그 시즌을 열고 "지원자 파일 올리기"와 "일정 파일 올리기"에서 "견본 파일 넣기"로 채운다(파일을 고르지 않아도 된다). 면접위원으로 처음 들어가면 그 사람의 조가 보이도록 견본이 채워진다.
- 주소는 `#` 뒤로 화면을 구분한다(`.env.demo`의 `VITE_ROUTER=hash`). 서버가 없어서다.
- 면접 방은 가짜 Agent 소켓(`src/mocks/socket.js`)이 대본을 흘려보낸다. 실제 마이크와 받아 적기는 이 파일로 확인할 수 없다.
- 파일을 만드는 설정은 `vite.config.js`의 `demo` 부분과 `.env.demo`에 있다. `npm run check`를 돌려도 이 파일이 다시 만들어진다.
- 이 파일은 레포 밖(한 칸 위 폴더)에 생기므로 git 에 올라가지 않는다. 다른 사람에게 보여 주려면 파일을 따로 전한다.

### 가짜 서버가 실제 백엔드와 다른 곳

가짜 서버는 API 문서와 같은 경로 · 같은 모양으로 답한다. 다만 서버가 시간을 두고 하는 일은 흉내 내지 않는 것이 있다.

- 신입의 "질문 n명 만들기 · 다시 만들기 → 지금 바로"를 한꺼번에 만든다(실제 백엔드는 차례로 만든다). "사전 리포트 · 질문 n명 만들기"는 서버처럼 한 명씩 차례로 만든다(2026-12-16. 한 명에 4초, 목록을 다시 읽을 때 다음 사람으로 넘어간다).
- 시각을 정한 다시 만들기는 예약을 적어만 둔다(그 시각에 스스로 만들지 않는다).
- 시스템 상태의 "저녁 자동 생성" 숫자는 밤에 만든 결과가 아니라 지금 견본의 정상 · 실패 수다.
- AI 모델 탭과 시스템 상태의 값은 `src/mocks/data.js`의 고정된 견본이다.

### 세 레포를 함께 띄우기

순서: 백엔드(`./gradlew bootRun`) → Agent(`.venv/Scripts/python -m uvicorn app.main:app --port 8000`, 리눅스는 `.venv/bin/python`) → 프론트(`npm run dev:api`). Agent는 환경변수 `BACKEND_MODE=http`로 띄워야 전사·꼬리 질문이 백엔드에 저장된다(Agent `docs/setup.md`).

## 마이크

- 브라우저의 마이크 권한이 필요하다. `localhost`와 HTTPS에서만 동작한다(사내 배포는 HTTPS여야 한다).
- Chrome·Edge 기준으로 만들었다.
- 화상 면접의 지원자 소리(`features/room/use-pc-sound.js`)는 브라우저의 소리 공유(`getDisplayMedia`)를 쓴다. 윈도우의 Chrome·Edge에서 "전체 화면 + 소리 공유"를 고르는 것을 기준으로 만들었다. 가짜 데이터 화면(`npm run dev`)은 공유 창을 띄우지 않고 막대만 움직이므로, 실제 소리는 `npm run dev:api`로 확인한다.

## 배포할 때 웹 서버가 해 줘야 하는 것

- `dist/`를 정적 파일로 제공하고, 없는 경로는 `index.html`로 돌려준다(history 라우팅).
- `/api/v1/**` → 백엔드로 프록시.
- Agent WebSocket 주소는 백엔드가 입장권과 함께 알려 준다(백엔드 환경변수 `AGENT_WS_BASE_URL`). 프록시가 WebSocket 업그레이드를 허용해야 한다.

## 자주 나는 문제

| 증상 | 원인과 해결 |
| --- | --- |
| `MOCK_ROUTE_MISSING` 토스트 | `api/index.js`에 더한 경로가 `mocks/server.js`에 없다 |
| 로그인 뒤 바로 로그인 화면으로 | 백엔드가 401. `VITE_API_BASE_URL`과 백엔드 CORS 허용 주소(5173) 확인 |
| `npm run build`가 "modules transformed" 뒤에 아무 말 없이 끝난다(두 번째 빌드부터) | 프로젝트가 OneDrive 동기화 폴더 안에 있을 때 Node가 기존 `dist/`를 지우다 죽는다. `dist/` 폴더를 탐색기나 셸에서 지우고 다시 빌드하거나, 프로젝트를 OneDrive 밖(예: `C:\work`)에 둔다. 사내 PC·서버에서는 해당 없음 |
| 면접 방에서 "연결 중"이 계속 | Agent가 꺼져 있거나 입장권 비밀키(`ROOM_TICKET_SECRET`)가 백엔드와 다르다 |
| `The 'bg-…' class does not exist` | Tailwind 설정을 못 찾음. `postcss.config.js`가 설정 경로를 절대 경로로 넘기는지 확인 |
