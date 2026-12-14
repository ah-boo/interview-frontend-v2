// API 명세의 엔드포인트를 기능별로 묶은 함수들. 경로 문자열은 이 파일에만 둔다.
// 엔드포인트를 더할 때: 여기 → src/mocks/server.js(같은 경로) → 화면 순서로 고친다.
// 목업에는 가져온 화면이 쓰는 것만 둔다. 개발팀 interview-frontend 의 api/index.js 와 이름 · 경로를 맞춘다.
import { http } from './http.js'

// 모의 데이터로 돌고 있는가(화면이 http.js 를 직접 가져오지 않게 여기서 내보낸다)
export { isMock } from './http.js'

export const authApi = {
  devLogin: (employeeNo) => http.post('/auth/dev-login', { employeeNo }),
  logout: () => http.post('/auth/logout'),
  me: () => http.get('/me'),
}

// 경력 면접(API 명세 17장). id 는 면접 키(EIV…), 질문 id 는 EQI…(채택한 답변 추천은 EFR…)
export const interviewApi = {
  // 경력 면접 방의 내 질문(API 명세 17장의 Question). 준비된 질문 · 예상 꼬리 질문 · 채택한 꼬리 질문이 한 목록이다
  questions: (id) => http.get(`/interviews/${id}/questions`),
  patchQuestion: (questionId, body) => http.patch(`/questions/${encodeURIComponent(questionId)}`, body), // { interviewId(꼭. 면접 키 EIV), asked, askedAtSeq? } 내 물었음만
  // 면접 방의 내 메모(API 명세 8장). 적은 사람만 읽고 쓴다. 자르지 않는다
  myMemo: (id) => http.get(`/interviews/${id}/my-memo`), // { memo, savedAt }
  saveMyMemo: (id, memo) => http.put(`/interviews/${id}/my-memo`, { memo }),
}

// 경력 면접 방(API 명세 17장 · 3장). id 는 방 ERM…
export const roomApi = {
  open: (interviewId) => http.post(`/interviews/${interviewId}/room`), // { id, interviewId, status(CREATED · LIVE · ENDED), startedAt, startedBy, endedAt, endedBy } (시작 · 끝낸 사람은 이름)
  get: (id) => http.get(`/rooms/${id}`),
  start: (id) => http.post(`/rooms/${id}/start`), // 면접일이 아니면 409 INTERVIEW_NOT_TODAY
  end: (id) => http.post(`/rooms/${id}/end`),
  ticket: (id, audio) => http.post(`/rooms/${id}/ticket`, { audio }), // 면접 AI를 쓰지 않는 면접이면 409 LIVE_DISABLED
  utterances: (id, afterSeq) => http.get(`/rooms/${id}/utterances`, { afterSeq }),
  followUps: (id) => http.get(`/rooms/${id}/follow-ups`),
  // 꼬리 질문 채택. method: CLICK(눌러서 · 숫자 키) | SPOKEN(말로 물어 저절로). API 명세 9.7
  useFollowUp: (followUpId, method = 'CLICK') => http.post(`/follow-ups/${followUpId}/use`, { method }),
}

// 에이전트(구분 · 유형 · 면접 종류마다 하나). API 명세 7장(제안. 세 레포 합의 전).
export const agentApi = {
  // 에이전트 = 면접 종류 하나(구분 · 유형 · 면접 종류). 유형 하나에 면접 종류 여러 개(1대N. 2026-11-27).
  // 줄마다 { id, track, applicantType, interviewType(면접 종류 코드), name(이름), order, liveEnabled, enabled, everUsed, questionTypes[], maxQuestions(최대 질문 수), maxFollowUps(예상 꼬리 질문 수), followUpCount(실시간 꼬리 질문을 한 번에 추천하는 수), reportItemCount(리포트 항목 수), use{ applicants, interviews, reports, any }, last(유형의 마지막 면접 종류인가) }
  list: () => http.get('/agents'),
  get: (id) => http.get(`/agents/${id}`),
  // 면접 종류 추가: { track, applicantType, name, code(경력만. 채용 시스템의 면접 종류 코드), liveEnabled?, copyFrom: { agentId, parts['QUESTION'|'FOLLOW_UP'|'REPORT'] } | null } → 추가한 면접 종류(사용 여부 N)
  create: (body) => http.post('/agents', body),
  update: (id, body) => http.patch(`/agents/${id}`, body), // { liveEnabled?, enabled?, name?, code?(경력만, 쓰인 곳이 없을 때만) }
  remove: (id) => http.del(`/agents/${id}`), // 쓰인 곳이 있으면 409 AGENT_IN_USE, 유형의 마지막이면 409 AGENT_LAST
  // 질문 준비: 공통 금지 질문과 질문 유형(우선순위 순)
  // 질문 유형: { name, description, criteria, target(RULE · ALL), rule(「지원자 정보.항목」을 넣은 대상 조건 글), unsure(SKIP · ASK), testedRule, examples, fallback, ban, enabled }
  //   2026-12-14(API 명세 7절): purpose(확인하려는 것) · group(묶음 이름. 같은 순위는 같은 값) · onlyFill(모자랄 때만)을 주고받고, rank(순위. 같은 수면 같은 묶음)는 받기만 한다(순서 저장으로 정한다)
  //   대상 조건은 글 한 덩이다(API 명세 7절. 2026-12-05). 예전 conditionMode · conditions 는 쓰지 않는다. ID 는 모두 글자다(AGT · QTP · RPI + 날짜 + 번호)
  questionTypes: (id) => http.get(`/agents/${id}/question-types`),
  addQuestionType: (id, body) => http.post(`/agents/${id}/question-types`, body),
  saveQuestionType: (id, questionTypeId, body) => http.put(`/agents/${id}/question-types/${questionTypeId}`, body),
  removeQuestionType: (id, questionTypeId) => http.del(`/agents/${id}/question-types/${questionTypeId}`),
  // ranks(2026-12-14 같은 순위 묶음): { 질문 유형 id: 순위 }. 같은 묶음은 같은 수, 첫 줄 1, 다음 줄은 앞과 같거나 하나 크게. 없으면 한 줄에 한 순위
  orderQuestionTypes: (id, ids, ranks) => http.post(`/agents/${id}/question-types/order`, { ids, ranks }),
  // 대상 조건에서 고를 수 있는 지원자 정보와 항목: { items[{ key, name, rows, fields[{ key, name, type, hint }] }] }
  applicantSources: (id) => http.get(`/agents/${id}/applicant-sources`),
  // 대상 조건을 실제 지원자로 테스트: { rule, seed, extra[번호] } → { rows[{ id, name, result(HIT · MISS · UNKNOWN), reason }], total, testedRule }. 판단에 쓸 항목은 서버가 rule 에서 읽는다
  testQuestionRule: (id, body) => http.post(`/agents/${id}/question-types/test`, body),
  // 다른 면접 종류에서 가져오기: 같은 구분의 다른 면접 종류에 있는 질문 유형 → { groups[{ agentId, label, items[{ id, name, description, target, rule }] }] }
  importableQuestionTypes: (id) => http.get(`/agents/${id}/question-types/importable`),
  importQuestionTypes: (id, items) => http.post(`/agents/${id}/question-types/import`, { items }), // items[{ agentId, id }] → questionTypes 와 같은 모양 + added
  saveQuestionBan: (id, ban) => http.put(`/agents/${id}/question-ban`, { ban }),
  // 질문 생성 설정: { maxQuestions(1~10), maxFollowUps(0~4. 질문마다 예상 꼬리 질문) }. 기본 페르소나(personaId)는 2026-12-05에 뺐다. 답은 questionTypes 와 같은 모양(setting · limits 가 들어 있다)
  saveQuestionSetting: (id, body) => http.put(`/agents/${id}/question-setting`, body),
  // 꼬리 질문 추천: 면접 중 실시간 꼬리 질문의 지침
  followUp: (id) => http.get(`/agents/${id}/follow-up`),
  followUpDefault: (id) => http.get(`/agents/${id}/follow-up/default`),
  saveFollowUp: (id, body) => http.put(`/agents/${id}/follow-up`, body),
  testFollowUp: (id, body) => http.post(`/agents/${id}/follow-up/test`, body), // { answer, setting }
  // 리포트 작성: 리포트 항목과 작성 기준
  report: (id) => http.get(`/agents/${id}/report`),
  reportDefault: (id) => http.get(`/agents/${id}/report/default`),
  saveReport: (id, body) => http.put(`/agents/${id}/report`, body),
}

// 파일은 요청 한 번에 하나씩 올린다(개발팀의 엑셀 업로드와 같은 방식). 신입의 지원자 파일 · 면접 일정 파일이 쓴다
const fileForm = (fields, file) => {
  const form = new FormData()
  Object.entries(fields).forEach(([k, v]) => form.append(k, v))
  form.append('file', file)
  return form
}
// 경력: 지원자 정보와 면접 정보를 채용 시스템에서 API로 가져온다(API 명세 11장. 제안, 세 레포 합의 전)
export const experiencedApi = {
  applicantSync: () => http.get('/experienced/applicant-sync'), // { items[{ table, name, rows }], lastSync{ importId, at, by, applicants, added, existing, untyped, attachments, interviews, scheduleAlerts, kept }, applicantCount, results[{ applicantId, name, result(NEW), applicantType }](새로 받은 지원자만. 2026-12-07), lastFailure, running }
  runApplicantSync: () => http.post('/experienced/applicant-sync'), // 지금 불러온다(새 지원자만 받고 면접 일정은 갱신한다). 끝나면 위와 같은 모양. 불러오는 중이면 409 IMPORT_RUNNING
  // { q, applicantType, needsCheck('Y' 면 질문이나 첨부파일에 확인이 필요한 지원자만), page, size } → 줄마다 questions[] · questionState · attachments{ total, ok, low, failed, running, check, state }, 응답에 questionSummary · attachmentSummary · checkCount
  applicants: (params) => http.get('/experienced/applicants', params),
  applicant: (applicantId) => http.get(`/experienced/applicants/${applicantId}`), // 지원자 팝업: { applicant, brief, interviews[면접 종류마다 생성 결과와 질문], questionState, attachments[첨부파일마다 추출 결과와 뽑힌 글], attachmentState }
  // 그 지원자의 질문을 다시 만든다. interviewType 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두. 답은 applicant 와 같은 모양
  // questionIds 를 주면 그 면접 종류에서 고른 질문만 요청 안에서 다시 만든다(사전 리포트는 그대로. API 명세 11.3. 2026-12-06). 지금 질문이 아니면 409 QUESTION_CHANGED
  regenerateBrief: (applicantId) => http.post(`/experienced/applicants/${applicantId}/pre-interview-report/regenerate`), // 사전 리포트만 다시 만든다(질문은 그대로. 2026-12-09). 답은 지원자 팝업과 같은 모양. 409 BRIEF_LOCKED · BRIEF_RUNNING
  regenerateQuestions: (applicantId, interviewType, questionIds) => http.post(`/experienced/applicants/${applicantId}/questions/regenerate`, interviewType ? { interviewType, ...(questionIds?.length ? { questionIds } : {}) } : {}),
  regenerateCheckQuestions: () => http.post('/experienced/questions/regenerate-check'), // 확인이 필요한 지원자 모두 → { applicants, sets }
  // 첨부파일의 글자를 다시 추출한다. seq 를 주면 그 파일(정상이어도), 안 주면 그 지원자의 확인이 필요한 파일 모두. 답은 applicant 와 같은 모양
  reextractAttachments: (applicantId, seq) => http.post(`/experienced/applicants/${applicantId}/attachments/re-extract`, seq ? { seq } : {}),
  reextractCheckAttachments: () => http.post('/experienced/attachments/re-extract-check'), // 확인이 필요한 첨부파일 모두 → { applicants, files }
  schedule: (params) => http.get('/experienced/schedule', params), // { q, date, from, to, page, size } → 가져온 면접 일정(보기만). page · size 를 주면 그 쪽만, matched = 거른 수(2026-12-07)
  reports: (params) => http.get('/experienced/reports', params), // { q, state, page, size } → 끝난 면접마다 AI 리포트 · 메일 작업의 상태
  report: (interviewId) => http.get(`/experienced/reports/${interviewId}`), // 리포트 내용과 면접위원별 메일 발송
}

// 신입: 채용 시즌 아래에 지원자 파일 8개(정보마다 하나)와 면접 일정 파일 네 칸(면접 종류 × 지원자 일정 · 면접위원)이 있다(API 명세 10장).
// 주소는 /new-grad/seasons/{시즌 ID}/… 다. 시즌 화면(features/newgrad/NewGradPage.vue)이 주소의 시즌 ID 를 setNewGradSeason 으로 알려 주면, 아래 newGradApi 는 그 시즌의 주소로 부른다
let ngSeason = null
export const setNewGradSeason = (id) => (ngSeason = id)
const ng = (path) => `/new-grad/seasons/${ngSeason}${path}`
// 채용 시즌(API 명세 10.4). 시즌 ID 는 글자다(NGR…). 다시 열기는 없다
export const seasonApi = {
  list: () => http.get('/new-grad/seasons'), // { items[{ id, name, year, half, halfName, status(READY 준비 중 · OPEN 진행 중 · CLOSED 마감), statusName, closedAt(마감일 = 마지막 면접일 + 3일), autoClosed, listUntil, applicants, applicantTypes[], groups, interviewers, firstDate, lastDate, upcomingApplicants, createdAt, createdBy, updatedAt, updatedBy }] }(최근에 만든 것부터)
  create: (body) => http.post('/new-grad/seasons', body), // { name(60자까지), year, half(H1 · H2) } → 시즌 하나. 이름이 겹치면 409 SEASON_NAME_TAKEN
  get: (id) => http.get(`/new-grad/seasons/${id}`), // 시즌 하나(목록의 한 줄과 같은 모양). 지웠으면 404 SEASON_NOT_FOUND
  close: (id) => http.post(`/new-grad/seasons/${id}/close`), // 마감: 그 시즌은 보기만 된다(올리기 · 고치기 · 다시 만들기는 409 SEASON_CLOSED). 면접위원 화면에서 빠진다
  remove: (id) => http.del(`/new-grad/seasons/${id}`), // 지우기(지움 표시) → { id }
}
export const newGradApi = {
  applicantFiles: () => http.get(ng('/applicant-files')),
  // 다시 올리면 그 정보 전체가 새 파일의 내용으로 바뀐다(면접일이 지난 지원자는 그대로. 답의 kept). 지원자의 유형은 시즌의 유형이다(2026-12-14. 파일의 유형 값은 보지 않는다)
  uploadApplicantFile: (table, file) => http.upload(ng('/applicant-files'), fileForm({ table }, file)),
  applicants: (params) => http.get(ng('/applicants'), params), // { q, applicantType, applyDivision(지원부문. 같은 값만), questionState(CHECK 면 확인이 필요한 지원자만), interviewType(2026-12-14: 주면 CHECK 를 그 면접 종류로 거른다), page, size } → 줄마다 questions[] · questionState, 응답에 questionSummary · interviewKinds[면접 종류마다 { interviewType, name, total, ok, check, running, generated, byStatus, locked }] · applyDivisions[지원부문 셀렉트 박스에 넣을 값. 지원자 전체에서 모은 것]
  applicant: (applicantNo, personaId) => http.get(ng(`/applicants/${applicantNo}`), personaId ? { personaId } : undefined), // 지원자 팝업: { applicant, brief, briefInfo, interviews[면접 종류마다 생성 결과와 질문, personas[페르소나 칩]], questionState }. personaId: 그 페르소나의 질문(2026-12-15)
  // 그 지원자의 질문을 다시 만든다. interviewType 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두. 답은 applicant 와 같은 모양
  // questionIds 를 주면 그 면접 종류에서 고른 질문만 요청 안에서 다시 만든다(사전 리포트는 그대로. API 명세 10.3. 2026-12-06). 지금 질문이 아니면 409 QUESTION_CHANGED
  regenerateBrief: (applicantNo) => http.post(ng(`/applicants/${applicantNo}/pre-interview-report/regenerate`)), // 사전 리포트만 다시 만든다(질문은 그대로. 2026-12-09). 409 BRIEF_LOCKED · BRIEF_RUNNING · SEASON_CLOSED
  regenerateQuestions: (applicantNo, interviewType, questionIds) => http.post(ng(`/applicants/${applicantNo}/questions/regenerate`), interviewType ? { interviewType, ...(questionIds?.length ? { questionIds } : {}) } : {}),
  regenerateCheckQuestions: (startAt) => http.post(ng('/questions/regenerate-check'), startAt ? { startAt } : undefined), // 확인이 필요한 지원자 모두 → { applicants, sets, startAt }. startAt("HH:mm")을 주면 그 시각으로 예약한다
  regeneratePlan: () => http.get(ng('/questions/regenerate-plan')), // 예약한 "모두 다시 만들기"(시즌마다 하나) → { startAt, requestedAt, requestedBy, started }(없으면 모두 null)
  cancelRegeneratePlan: () => http.del(ng('/questions/regenerate-plan')),
  // 시즌을 정해 읽는 예약(시즌 화면 밖에서 쓴다: 시스템 상태). 보고 있는 시즌(setNewGradSeason)과 상관없다
  regeneratePlanOf: (seasonId) => http.get(`/new-grad/seasons/${seasonId}/questions/regenerate-plan`),
  // 면접 질문 엑셀 내려받기(정상으로 만들어진 질문만, 한 줄에 질문 하나). { date(없으면 전체), interviewTypes('PERSONALITY,JOB'), followUps('Y'|'N'), countOnly('Y' 면 줄 없이 수만) }
  // → { date, days[{ date, applicants }], applicants, questions, excluded{ check, running, other }, fileName, sheetName, columns, rows, widths }. 줄을 받아 화면에서 엑셀 파일로 만든다
  questionExport: (params) => http.get(ng('/questions/export'), params),
  // 일정 파일은 칸 넷이다: 면접 종류(인성 PERSONALITY · 직무 JOB) × 파일(지원자 일정 APPLICANT · 면접위원 INTERVIEWER)
  scheduleFiles: () => http.get(ng('/schedule-files')), // { items[{ interviewType, interviewTypeName, kind, name, upload }] }(4개)
  // 면접 종류는 파일을 넣은 칸이 정한다(파일 안의 열이 아니다). 올릴 범위는 보내지 않는다: 서버가 파일에 든 지원자의 유형으로 바꿀 줄을 정한다
  uploadScheduleFile: (interviewType, kind, file) => http.upload(ng('/schedule-files'), fileForm({ interviewType, kind }, file)),
  // 면접 종류 하나의 조. { interviewType, kinds[{ interviewType, name, groups }], grantedInterviewers, items[조: interviewType, groupCode, date, locked, updatedAt, updatedBy, applicants, interviewers], unassigned[그 면접 종류에서 조가 없는 지원자], summary }
  schedule: (interviewType) => http.get(ng('/schedule'), { interviewType }), // interviewType: PERSONALITY · JOB · ALL(두 면접 종류를 함께). unassigned[].missingKinds = 그 지원자가 조가 없는 면접 종류
  // 면접 일정을 화면에서 고치기(면접일이 지난 조는 409 SCHEDULE_LOCKED). 조는 면접 종류 + 평가위원조로 가린다
  scheduleMembers: (q, interviewType, groupCode) => http.get(ng('/schedule/members'), { q, interviewType, groupCode }), // 넣을 면접위원 찾기 → { items[{ employeeNo, name, department, company, knoxId, sameDay[] }] }
  scheduleApplicants: (q, interviewType, groupCode) => http.get(ng('/schedule/applicants'), { q, interviewType, groupCode }), // 넣을 지원자 찾기 → { items[{ applicantNo, name, jobCategory, …, groupCode(그 면접 종류에서 지금 조 | null), order, locked }] }
  saveScheduleGroup: (interviewType, groupCode, body) => http.put(ng(`/schedule/groups/${interviewType}/${encodeURIComponent(groupCode)}`), body), // { updatedAt(그 조의 수정일), sourceUpdatedAt({ 조: 수정일 }. 지원자를 데려오는 조), interviewers[{ employeeNo }], applicants[접수번호] } → 고친 조. 그 사이에 바뀌었으면 409 SCHEDULE_CHANGED
  // 엑셀 내려받기: 그 면접 종류의 두 파일(ALL 이면 네 파일), 올리는 양식과 같은 열. date 가 없으면 전체. 줄({ files[{ interviewType, kind, fileName, columns, rows }] })을 받아 화면에서 엑셀 파일로 만든다
  scheduleExport: (interviewType, date) => http.get(ng('/schedule/export'), date ? { interviewType, date } : { interviewType }),
}

// 코드 관리(API 명세 16장). 그룹 하나의 코드 읽기는 로그인한 사용자 모두, 나머지는 ADMIN 전용
//   CodeGroup: { groupCode, name, description, programUsed(Y · N. 프로그램이 값을 보고 동작하는 그룹인가), sortOrder, codes[Code] }
//   Code: { code, name, description, extras[추가 내용 1 · 2 · 3], tone(배지 색: 상태 배지 색 STATUS_COLOR 의 코드 또는 null), sortOrder, enabled, updatedAt, updatedBy }
export const codeApi = {
  all: () => http.get('/codes'), // 화면이 읽는 코드 전체 { items[{ groupCode, codes[{ code, name, tone, sortOrder, enabled, extras(STATUS_COLOR 만) }] }] }. 로그인한 누구나(2026-12-06)
  codes: (groupCode) => http.get(`/code-groups/${groupCode}/codes`), // { items[Code] } 그 그룹의 코드(쓰지 않는 것 포함), 순서대로
  groups: () => http.get('/admin/code-groups'), // { items[CodeGroup] }
  addGroup: (body) => http.post('/admin/code-groups', body), // { groupCode(영문 대문자 · 숫자 · 밑줄. 더한 뒤에는 못 바꾼다), name, description } → 더한 CodeGroup(codes 는 빈 목록)
  addCode: (groupCode, body) => http.post(`/admin/code-groups/${groupCode}/codes`, body), // { code(더한 뒤에는 못 바꾼다), name, description, extras[3], tone } → 고친 CodeGroup
  updateCode: (groupCode, code, body) => http.patch(`/admin/code-groups/${groupCode}/codes/${encodeURIComponent(code)}`, body), // { name?, description?, extras?, enabled?, tone? } → 고친 CodeGroup
  orderCodes: (groupCode, codes) => http.put(`/admin/code-groups/${groupCode}/codes/order`, { codes }), // 코드 값을 새 순서대로 모두 → 고친 CodeGroup
}

// 페르소나(API 명세 2.12). 고치기 · 더하기 · 지우기는 ADMIN 전용
export const personaApi = {
  list: () => http.get('/personas'),
  // 2026-12-02 참고 목업의 칸으로 바꿈: { name, description, interviewStyle, questionLength(SHORT · MEDIUM · LONG), followUpGuide, guard, enabled }
  // 명세 2.12(2026-12-04). tone 은 배지 색 코드(코드 관리 "배지 색" 그룹의 코드 값)로 관리자가 고른다
  badgeColors: () => http.get('/admin/personas/badge-colors'), // { items[{ code, name, light, dark }](코드 관리 "배지 색"에서 사용 중인 것, 순서대로), next(새로 만들 때 미리 골라 둘 색) }
  create: (body) => http.post('/admin/personas', body), // tone(배지 색 코드)은 필수. 없는 코드면 400 BADGE_COLOR_INVALID
  update: (id, body) => http.patch(`/admin/personas/${id}`, body), // { enabled?, name?, description?, … } name 을 보내면 글 칸 전체를 함께 고친다
  remove: (id) => http.del(`/admin/personas/${id}`), // 면접위원이 이 페르소나로 만든 질문이 있으면 409 PERSONA_IN_USE(2026-12-04 DB 대조 점검 C-5). 끄기는 언제나 된다(이미 만든 질문은 그대로)
}

// 시스템 관리 > 사용자와 권한(API 명세 8장. 제안, 세 레포 합의 전). ADMIN 전용
export const adminApi = {
  users: () => http.get('/admin/users'),
  lookupUser: (employeeNo) => http.get('/admin/users/lookup', { employeeNo }), // 인사 정보에서 사번으로 찾기
  addUser: (body) => http.post('/admin/users', body), // { employeeNo, role } 또는 { departmentCode, role }(부서에 관리자 권한 주기. API 명세 8장. 2026-12-06)
  // 역할 바꾸기 = 개인 관리자 권한 주기 · 빼기. 사람은 사번으로 가리킨다(2026-12-06). 응답의 listed: 바꾼 뒤에도 목록에 나오는가
  setRole: (employeeNo, role) => http.patch(`/admin/users/${encodeURIComponent(employeeNo)}`, { role }),
  departments: (q) => http.get('/admin/departments', { q }), // 관리자 추가 > 부서 찾기 { items[{ code, name, memberCount, admin }] }
  removeDepartment: (code) => http.del(`/admin/departments/${code}`), // 관리자 부서 빼기(그 부서의 관리자 권한을 뺀다)
}

// 시스템 관리 > AI 모델(보기 전용. API 명세 13장, 제안). ADMIN 전용
export const modelApi = {
  get: () => http.get('/admin/models'), // { checkedAt, agentStatus, items[{ role, kind, model, impl, fake, status }] }
}

// 시스템 관리 > 질문 은행(API 명세 9.5). 에이전트는 agentId 로 고른다
export const miscApi = {
  questionBank: (params) => http.get('/question-bank', params), // { q, agentId } → { items[{ …, jobName }] }
  bankFields: () => http.get('/question-bank/fields'), // 분야로 고를 수 있는 값 { items[{ code, name }] }(코드 그룹 QUESTION_BANK_FIELD. 명세 9.5)
  addBankQuestion: (body) => http.post('/question-bank', body), // { jobCode(분야 코드. 꼭), category(분류. 50자까지), agentId, text }
  removeBankQuestion: (id) => http.del(`/question-bank/${id}`),
}

// 면접위원 화면: 내가 들어가는 면접(API 명세 12장. 제안, 세 레포 합의 전). 서버가 로그인한 사람으로 거른다
export const myApi = {
  // 진행 중인 채용 시즌의 조만 온다. 조는 시즌 · 면접 종류 · 조 코드로 가린다(API 명세 12.1)
  newGradGroups: () => http.get('/me/new-grad/groups'), // { items[{ seasonId, seasonName, interviewType, interviewTypeName, groupCode, date, interviewers, applicants }] }
  newGradGroup: (season, type, code) => http.get(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}`), // 조 하나(조 면접 화면)
  newGradGroupApplicant: (season, type, code, applicantNo) => http.get(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/applicants/${applicantNo}`), // { applicant, brief, interviews[그 조의 면접 종류 하나: { interviewType, agent, questions }] }
  // 조 준비에서 그 지원자의 질문을 나만 다시 만든다. body: { interviewType, personaId(null 이면 페르소나 없이), reasons[이유 키], note(직접 쓴 글) }. 답은 위와 같은 모양
  // body 에 questionIds[질문 id] 를 주면 그 질문만 다시 만든다(지금 적용된 페르소나로). 화면의 질문과 맞지 않으면 409 QUESTION_CHANGED
  regenerateNewGradQuestions: (season, type, code, applicantNo, body) => http.post(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/applicants/${applicantNo}/questions/regenerate`, body),
  resetNewGradQuestions: (season, type, code, applicantNo, interviewType) => http.post(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/applicants/${applicantNo}/questions/reset`, { interviewType }), // 처음 질문으로
  // 조 면접의 내 물었음 표시(면접위원마다 따로. API 명세 12.1) → { items: { 접수번호: ["질문 id", "질문 id#꼬리 순번"] } }
  newGradAsked: (season, type, code) => http.get(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/asked`),
  // body: { interviewType, questionId, followUp(꼬리 질문 순번 | null), asked }. 꼬리 질문을 켜면 위 질문도, 위 질문을 끄면 꼬리 질문도. 답은 위와 같은 모양
  markNewGradAsked: (season, type, code, applicantNo, body) => http.put(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/applicants/${applicantNo}/asked`, body),
  experiencedInterviews: () => http.get('/me/experienced/interviews'), // { items[면접 + report(끝난 면접의 AI 리포트 작업 상태)] }
  experiencedInterview: (id) => http.get(`/me/experienced/interviews/${id}`), // 면접 하나: { …면접, agent, brief, myPersona, defaultPersona, regen, defaultRenewed, regenLocked, questions, report, myMail, myEvaluation }
  // 경력 면접 전: 그 면접의 질문을 나만 다시 만든다(신입 조 면접과 같다). { personaId(null 이면 페르소나 없이), reasons[REGEN_REASON], note } → 위와 같은 모양
  // { questionIds[지금 보이는 질문 id] } 를 주면 그 질문만 다시 만든다(지금 적용된 페르소나로. API 명세 12.2. 2026-12-06). 보이는 질문이 아니면 409 QUESTION_CHANGED
  regenerateExperiencedQuestions: (id, body) => http.post(`/me/experienced/interviews/${id}/questions/regenerate`, body),
  resetExperiencedQuestions: (id) => http.post(`/me/experienced/interviews/${id}/questions/reset`), // 처음 질문으로. 위와 같은 모양
  saveExperiencedEvaluation: (id, items) => http.put(`/me/experienced/interviews/${id}/evaluation`, { items }), // 끝난 면접에 내 평가를 적는다. items[{ itemId, result }] → 면접 하나
}

// 시스템 상태(API 명세 2.13)
export const systemApi = {
  status: () => http.get('/system/status'),
  // 저녁 자동 생성의 상태(관리자만). { enabled, start, end, parallel, inWindow, pending, active, pausedAfterFailure, window{ from, to, succeeded, failed, running } }
  nightBatch: () => http.get('/admin/night-batch'),
}
