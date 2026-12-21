# 가정으로 만든 것과 바꿀 위치 (프론트)

현업 확인이 끝나지 않아 가정으로 만든 부분이다. 답이 오면 오른쪽 칸의 파일을 고친다. 세 레포 전체의 목록과 질문 번호는 공통 문서의 `05-open-questions.md`에 있다(이 문서의 "번호"는 그 문서의 번호다).

2026-11-30에 다시 썼다. 2026-11-27에 받은 새 목업으로 화면 코드를 바꾸면서, 그 전의 화면(면접자 목록, 평가 입력, 일정 달력, 등록 · 매칭, 주차별 목업의 기능 스위치)에 관한 가정은 화면과 함께 없어졌다.

## 화면에 걸린 가정

| 주제 | 번호 | 지금의 가정 | 답이 오면 고칠 곳 |
| --- | --- | --- | --- |
| 면접 중에 띄우는 질문 창 | 60 | 두 방식을 모두 넣고 고르게 했다: 항상 위 창(다른 화면 위에 떠 있다. 세로는 화면의 80%쯤까지), 일반 창(세로를 끝까지 쓰지만 다른 화면에 가려진다) | 하나로 정해지면 `components/FloatModePick.vue`를 빼고 `lib/floatWindow.js`에서 그 방식만 남긴다. 쓰는 곳은 `features/interviewer/GroupRoomPage.vue`, `features/room/RoomPage.vue` |
| 면접일이 지난 조의 질문 창 | - | 막았다(2026-12-06. 2026-11-28 에 정한 대로): 지난 조는 질문 창을 띄우지 않고 조 면접 화면에서 볼 수만 있다. 목록의 단추는 "조 면접 보기"로 바뀐다(2026-12-20 조 준비 화면을 조 화면에 합침) | 다시 열려면 `features/interviewer/GroupRoomPage.vue`의 `PAST_OPEN`을 `true`로 |
| 신입 엑셀이 유형마다 따로 오는가 | 61 | 섞여 와도 따로 와도 받는다. 올릴 범위는 고르지 않는다: 파일에 든 유형의 줄만 바꾸고 파일에 없는 유형의 줄은 그대로 둔다 | `features/newgrad/ExcelUploadDialog.vue`, `features/newgrad/ScheduleUploadDialog.vue`, `features/newgrad/ApplicantsTab.vue`, `features/newgrad/ScheduleTab.vue` |
| 신입 면접 일정의 카드 보기 | - | 1안(지원자 명단을 편 카드)과 2안(접은 카드)을 나란히 두었다 | 하나로 정해지면 `features/newgrad/ScheduleCards.vue`와 `ScheduleCardsFolded.vue` 가운데 하나를 지우고 `ScheduleTab.vue`의 고르는 단추를 뺀다 |
| 신입 질문을 밤에 만들기 | 66 | 지원자 파일을 올려도 바로 만들지 않는다. 화면에는 "질문 n명 만들기"(아직 만들지 않은 지원자뿐일 때) · "질문 n명 다시 만들기"(지금 바로 · 시각을 정해)와 예약 표시가 있다. 2026-12-18 부터 면접 종류마다 따로 누르고 예약도 면접 종류마다 하나다 | `features/newgrad/RegenerateAllDialog.vue`, `ApplicantsTab.vue`의 예약 줄, `features/admin/SystemStatusTab.vue`의 "저녁 자동 생성" |
| 경력 리포트 메일 | 59 | 관리자 화면에서 메일이 갔는지를 보기만 한다(백엔드에서 메일은 꺼져 있다). 면접위원의 면접 후 화면에서는 메일 칸을 뺐다(2026-12-10. 응답의 `myMail` 은 오지만 읽지 않는다) | `features/experienced/ReportTab.vue`, `ReportDialog.vue` |
| 글로벌인재채용에서 들어오는 바로가기 | 78 | 주소는 만들었다(2026-12-18): 면접위원 `/interviews/exp/{면접 종류 코드}/{지원자 번호}`(끝에 `/room` · `/review`), 관리자 `/experienced?applicant={지원자 번호}`(`&kind=`). 면접 종류 코드는 뷰가 주는 값 그대로다 | 실제 코드 값이 다르면 주소만 달라진다(코드는 그대로). SSO 로 바뀌면 로그인 뒤 돌아오는 길(`stores/auth.js` 의 `next`, `router/index.js`)을 다시 본다 |
| 글로벌인재포털 주소 | 73 | 면접 후 화면에 "글로벌인재포털 바로가기" 단추만 있고 주소가 비어 있어 빈 창이 열린다(2026-12-10) | `lib/links.js` 의 `GLOBAL_TALENT_PORTAL_URL`. 사내 주소라 사내 레포에서만 채운다 |
| 면접위원이 볼 수 있는 범위 | 67 | 백엔드가 배정되지 않은 면접을 막는다(내 면접은 404 `MY_INTERVIEW_NOT_FOUND`, 면접 방은 403). 면접위원 화면은 자기 것만 부른다 | 화면 변경은 답에 따라. 지금은 `features/interviewer/`의 화면들이 면접 데이터를 `myApi`로 읽는다(경력 면접 방과 그 질문은 `features/room/` 이 `roomApi` · `interviewApi` 로 읽는다) |
| 실시간 기능을 쓰는가 | - | 신입 · 경력이 아니라 그 면접의 에이전트(면접 AI 사용 여부)로 정한다. 쓰지 않으면 면접 방을 마이크와 Agent 연결 없이 질문 화면으로만 쓴다 | `features/room/RoomPage.vue`의 `locked`, 에이전트 관리의 스위치는 `features/agent/AgentKindBar.vue` |
| 녹음 보관 | - | 저장하지 않는다(안내 문구도 그렇게 적혀 있다) | 보관으로 바뀌면 `features/room/RoomPage.vue`의 `VITE_AUDIO_KEEP` |
| AI 모델 | - | 보기만 한다(역할마다 지금 쓰는 모델) | 화면에서 바꾸게 하려면 API 부터 정한다. `features/admin/SystemStatusTab.vue` 의 'AI 모델' 구역(2026-12-18 에 AI 모델 탭을 시스템 상태에 합쳤다) |
| 로그인 | - | 개발용 Knox ID 로그인 | [auth.md](auth.md) |

## Agent가 주는 것(실제 모델로는 확인하지 못했다)

API 문서 4.1과 5장의 선택 항목이다. Agent는 2026-12-06에 모두 반영했지만 가짜 모델로만 확인했다. 화면과 가짜 서버는 API 문서의 모양대로 되어 있어, 가짜 데이터에서는 보이고 실제 백엔드에 붙으면 모델에 따라 다르게 보일 수 있다. 기록은 Agent 레포의 `docs/open-questions.md` 6장이 원본이다.

| 무엇이 | 가짜 데이터에서 | 실제 백엔드에 붙으면 |
| --- | --- | --- |
| 예상 꼬리 질문(질문마다 미리 만들어 두는 꼬리 질문) | 견본에 들어 있어 질문 아래에 보인다 | Agent가 만든다(2026-11-30. 가짜 모델로만 확인했다). 못 만들면 비어 있다. 그리는 곳은 `components/PreparedQuestionList.vue`, `features/interviewer/GroupRoomPage.vue`, `features/room/QuestionTreePane.vue` |
| 질문 스타일과 지원자 유형을 질문의 표현에 반영 | 견본 질문에 질문 스타일 이름이 붙어 보인다 | 질문 스타일은 면접 전 질문과 예상 꼬리 질문에 반영한다(2026-11-30. 가짜 모델로만 확인했다). 지원자 유형은 요약과 질문의 참고 정보로 싣는다(2026-12-06. 유형마다 다른 규칙은 그 유형의 에이전트가 가진 질문 유형으로 온다). 면접 중에 추천하는 꼬리 질문에도 질문 스타일을 반영한다(2026-12-06). 질문 유형과 금지 질문은 반영한다(2026-11-29) |

## 사전 리포트 모양(2026-12-18)

- 모양은 `src/components/PreReport.vue` 에 있다: 최종학력 | 총 경력, 학력 · 경력 요약, 면접 종류별 요약, 면접 중 핵심 검증 사항, (경력 HR면접만) 기술면접 결과 요약.
- 요약과 검증 사항의 항목 이름(예: 공정 전문성, 공정개선 역량 / 성과 기여도 및 전문성, 공정 개발 경험의 깊이)은 직무마다 다르다. 사내에서 JD 에 맞춰 만든다(사용자 설명). 지금은 질문 유형 이름이 그 자리에 들어간다.
- 기술면접 결과 요약(2026-12-21. API 명세 11.3 `previousInterview`)은 경력 HR면접의 사전 리포트에, 그 지원자의 끝난 기술면접 AI 리포트를 요약해 보여 주는 칸이다: 한 줄 총평 · 잘 드러난 점 · 더 확인할 점. 면접위원 이름과 개인 평은 없다(이 서비스는 면접위원의 평가를 저장하지 않는다). 값이 없으면 칸이 나오지 않는다. 2026-12-18 의 "면접위원 평가 요약"(가짜 서버만 주던 제안 값 `kindSummary.evaluations`)을 이것으로 바꿨다. 신입 임원면접에는 이 칸이 없다.
- 경력 HR면접은 기술면접 뒤에 만든다(2026-12-21. API 명세 11.3 `waitingFor`): 기다리는 동안(`waitingFor: "JOB"` · `status: NONE`) 질문 상세의 배지는 "기술면접 뒤"(`lib/labels.js` 의 `questionResultKey`)이고, 요약 · 검증 사항 · 질문 자리에 "기술면접이 끝나면 만들어집니다"를 적는다(관리자 지원자 상세 · 질문 상세, 면접위원의 면접 전 화면). 관리자는 질문 상세의 "질문 만들기"로 기다리지 않고 만들 수 있다. 미정: 목록의 줄(`items[].questions[]`)과 면접 종류 요약(`interviewKinds[].byStatus`)에는 명세에 `waitingFor` 가 없다. 화면은 줄에 `waitingFor` 가 오면 "기술면접 뒤"로 보이고, 오지 않으면 "만들기 전"으로 보인다.

## 가짜 서버가 실제 백엔드와 다른 곳

[setup.md](setup.md)의 "가짜 서버가 실제 백엔드와 다른 곳"에 있다.
