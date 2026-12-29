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
  questions: (id, personaId) => http.get(`/interviews/${id}/questions`, personaId ? { personaId } : undefined), // personaId(2026-12-15): 글만 그 질문 스타일의 것으로(id 는 기본 질문 그대로. API 명세 17.1)
  patchQuestion: (questionId, body) => http.patch(`/questions/${encodeURIComponent(questionId)}`, body), // { interviewId(꼭. 면접 키 EIV), asked, askedAtSeq? } 내 물었음만
  // 면접 방의 내 메모는 2026-12-16 에 없앴다(API 명세 8장)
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
  // 줄마다 { id, track, applicantType, interviewType(면접 종류 코드), name(이름), order, liveEnabled, enabled, questionTypes[], maxQuestions(최대 질문 수. 신입은 사용 중인 질문 유형마다 만드는 수, 경력은 전체 수. 2026-12-28), maxFollowUps(예상 꼬리 질문 수), followUpCount(실시간 꼬리 질문을 한 번에 추천하는 수), reportItemCount(리포트 항목 수), use{ applicants, interviews, reports, any }, last(유형의 마지막 면접 종류인가) }
  list: () => http.get('/agents'),
  get: (id) => http.get(`/agents/${id}`),
  // 면접 종류 추가: { track, applicantType, name, code(경력만. 채용 시스템의 면접 종류 코드), liveEnabled?, copyFrom: { agentId, parts['QUESTION'|'FOLLOW_UP'|'REPORT'] } | null } → 추가한 면접 종류(사용 여부 N)
  create: (body) => http.post('/agents', body),
  update: (id, body) => http.patch(`/agents/${id}`, body), // { liveEnabled?, enabled?, name?, code?(경력만, 쓰인 곳이 없을 때만) }
  remove: (id) => http.del(`/agents/${id}`), // 쓰인 곳이 있으면 409 AGENT_IN_USE, 유형의 마지막이면 409 AGENT_LAST
  // 질문 준비: 공통 금지 질문과 질문 유형(우선순위 순)
  // 질문 유형: { name, description, criteria, target(RULE · ALL), rule(「지원자 정보.항목」을 넣은 대상 조건 글), unsure(SKIP · ASK), examples, fallback, ban, enabled }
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
  // 다른 면접 종류에서 가져오기: 같은 구분의 다른 면접 종류에 있는 질문 유형 → { groups[{ agentId, label, items[QuestionType] }] }.
  // 2026-12-15: 가져오기 API(POST import)를 없앴다. 화면이 고른 것을 "새로 추가"로 붙이고 저장 줄의 "저장"으로 addQuestionType 한다
  importableQuestionTypes: (id) => http.get(`/agents/${id}/question-types/importable`),
  saveQuestionBan: (id, ban) => http.put(`/agents/${id}/question-ban`, { ban }),
  // 질문 생성 설정: { maxQuestions(신입 1~10: 질문 유형마다 만드는 수, 경력 1~20: 면접 종류 전체. 범위는 응답의 limits), maxFollowUps(0~4. 질문마다 예상 꼬리 질문) }. 기본 질문 스타일(personaId)는 2026-12-05에 뺐다. 답은 questionTypes 와 같은 모양(setting · limits 가 들어 있다)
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
  applicantSync: () => http.get('/experienced/applicant-sync'), // { items[{ table, name, rows }], lastScheduleSync{ importId, at, by, interviews, scheduleAlerts }, lastSync{ importId, at, by, applicants, added, updated, existing, untyped, attachments, interviews, scheduleAlerts, kept }, applicantCount, results[{ applicantId, name, result(NEW), applicantType }](새로 받은 지원자만. 2026-12-07), lastFailure, running }
  runApplicantSync: () => http.post('/experienced/applicant-sync'), // 지금 불러온다(지원자 정보 받기 → 면접 일정 받기. 없는 지원자는 새로, 수정된 지원자는 바꿔 받는다. 2026-12-17). 끝나면 위와 같은 모양. 불러오는 중이면 409 IMPORT_RUNNING
  // { q, applicantType, needsCheck('Y' 면 질문이나 첨부파일에 확인이 필요한 지원자만), page, size } → 줄마다 questions[] · questionState · attachments{ total, ok, low, failed, running, check, state }, 응답에 questionSummary · attachmentSummary · checkCount
  applicants: (params) => http.get('/experienced/applicants', params),
  applicant: (applicantId, personaId) => http.get(`/experienced/applicants/${applicantId}`, personaId ? { personaId } : undefined), // 지원자 팝업: { applicant, brief, interviews[면접 종류마다 생성 결과와 질문, personas[질문 스타일 칩]], questionState, attachments[첨부파일마다 추출 결과와 뽑힌 글], attachmentState }
  // 그 지원자의 질문을 다시 만든다. interviewType 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두. 답은 applicant 와 같은 모양
  // questionIds 를 주면 그 면접 종류에서 고른 질문만 요청 안에서 다시 만든다(사전 리포트는 그대로. API 명세 11.3. 2026-12-06). 지금 질문이 아니면 409 QUESTION_CHANGED
  regenerateBrief: (applicantId) => http.post(`/experienced/applicants/${applicantId}/pre-interview-report/regenerate`), // 사전 리포트만 다시 만든다(질문은 그대로. 2026-12-09). 답은 지원자 팝업과 같은 모양. 409 BRIEF_LOCKED · BRIEF_RUNNING
  regenerateQuestions: (applicantId, interviewType, questionIds) => http.post(`/experienced/applicants/${applicantId}/questions/regenerate`, interviewType ? { interviewType, ...(questionIds?.length ? { questionIds } : {}) } : {}),
  // 확인이 필요한 지원자 모두 → { applicants, sets, interviewType }. interviewType(2026-12-18)을 주면 그 면접 종류만: 그 면접 종류의 리포트를 먼저 다시 만들고 질문을 만든다(다른 면접 종류는 그대로). 목록의 interviewKinds[].regenTargets 가 접수될 수다
  regenerateCheckQuestions: (interviewType) => http.post('/experienced/questions/regenerate-check', interviewType ? { interviewType } : undefined),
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
  list: () => http.get('/new-grad/seasons'), // { items[{ id, name, status(READY 면접 준비 · OPEN 면접 진행 · CLOSED 마감. 면접 날짜로 바뀐다), statusName, interviewStartDate · interviewEndDate(면접 시작일 · 종료일. 2026-12-15. 앞에는 closedAt), autoClosed, listUntil, applicants, applicantTypes[], groups, interviewers, firstDate, lastDate, upcomingApplicants, createdAt, createdBy, updatedAt, updatedBy }] }(최근에 만든 것부터)
  create: (body) => http.post('/new-grad/seasons', body), // { name(60자까지) } → 시즌 하나(연도 · 반기는 2026-12-15, 유형은 2026-12-21 에 없앴다). 이름이 겹치면 409 SEASON_NAME_TAKEN
  get: (id) => http.get(`/new-grad/seasons/${id}`), // 시즌 하나(목록의 한 줄과 같은 모양). 지웠으면 404 SEASON_NOT_FOUND
  close: (id) => http.post(`/new-grad/seasons/${id}/close`), // 마감: 그 시즌은 보기만 된다(올리기 · 고치기 · 다시 만들기는 409 SEASON_CLOSED). 면접위원 화면에서 빠진다
  remove: (id) => http.del(`/new-grad/seasons/${id}`), // 지우기(지움 표시) → { id }
}
export const newGradApi = {
  applicantFiles: () => http.get(ng('/applicant-files')),
  // 다시 올리면 그 정보 전체가 새 파일의 내용으로 바뀐다(면접일이 지난 지원자는 그대로. 답의 kept). 지원자의 유형은 기본사항의 채용차수로 서버가 지원자마다 정한다(2026-12-21. 파일의 유형 값은 보지 않는다. 짝이 없어 공채로 본 줄 수는 답의 unmatchedRounds)
  uploadApplicantFile: (table, file) => http.upload(ng('/applicant-files'), fileForm({ table }, file)),
  applicants: (params) => http.get(ng('/applicants'), params), // { q, applicantType, applyDivision(지원부문. 같은 값만), jobCategory(지원 직군) · majorField(전공계열) · briefState(사전 리포트 생성 상태. READY · NOT_READY(READY 가 아닌 모두). 2026-12-16), questionState(CHECK 면 확인이 필요한 지원자만), interviewType(2026-12-14: 주면 CHECK 를 그 면접 종류로 거른다), page, size } → 줄마다 questions[] · questionState, 응답에 questionSummary · interviewKinds[면접 종류마다 { interviewType, name, total, ok, check, running, generated, byStatus, locked }] · applyDivisions[지원부문 셀렉트 박스에 넣을 값. 지원자 전체에서 모은 것]
  applicant: (applicantNo, personaId) => http.get(ng(`/applicants/${applicantNo}`), personaId ? { personaId } : undefined), // 지원자 팝업: { applicant, brief, briefInfo, interviews[면접 종류마다 생성 결과와 질문, personas[질문 스타일 칩]], questionState }. personaId: 그 질문 스타일의 질문(2026-12-15)
  // 그 지원자의 질문을 다시 만든다. interviewType 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두. 답은 applicant 와 같은 모양
  // questionIds 를 주면 그 면접 종류에서 고른 질문만 요청 안에서 다시 만든다(사전 리포트는 그대로. API 명세 10.3. 2026-12-06). 지금 질문이 아니면 409 QUESTION_CHANGED
  regenerateBrief: (applicantNo) => http.post(ng(`/applicants/${applicantNo}/pre-interview-report/regenerate`)), // 사전 리포트만 다시 만든다(질문은 그대로. 2026-12-09). 409 BRIEF_LOCKED · BRIEF_RUNNING · SEASON_CLOSED
  regenerateQuestions: (applicantNo, interviewType, questionIds) => http.post(ng(`/applicants/${applicantNo}/questions/regenerate`), interviewType ? { interviewType, ...(questionIds?.length ? { questionIds } : {}) } : {}),
  // 사전 리포트가 미생성 · 실패인 지원자 모두: 사전 리포트를 만들고 이어서 질문을 다시 만든다 → { applicants, sets, skippedLocked, interviewType }. 409 BRIEF_NOTHING(2026-12-16)
  // interviewType(2026-12-18)을 주면 그 면접 종류의 리포트와 질문만 만든다(목록의 interviewKinds[].briefTargets 가 잡힐 수, 도는 동안 briefFilling)
  regenerateMissingBriefs: (interviewType) => http.post(ng('/pre-interview-reports/regenerate-missing'), interviewType ? { interviewType } : undefined),
  // 확인이 필요한 지원자 모두 → { applicants, sets, startAt, interviewType }. startAt("HH:mm")을 주면 그 시각으로 예약한다.
  // interviewType(2026-12-18)을 주면 그 면접 종류만: 그 면접 종류의 리포트를 먼저 다시 만들고 질문을 만든다. 예약은 면접 종류마다 하나다(다른 면접 종류의 예약은 그대로다)
  regenerateCheckQuestions: (startAt, interviewType) => http.post(ng('/questions/regenerate-check'), startAt || interviewType ? { ...(startAt ? { startAt } : {}), ...(interviewType ? { interviewType } : {}) } : undefined),
  regeneratePlan: () => http.get(ng('/questions/regenerate-plan')), // 예약한 "모두 다시 만들기"(면접 종류마다 하나) → { plans[{ interviewType, startAt, requestedAt, requestedBy, started }](직무 → 인성. 없으면 빈 배열. 화면은 이것만 쓴다), 최상위 startAt · requestedAt · requestedBy · started · interviewType 은 호환용(가장 먼저 시작하는 예약) }
  cancelRegeneratePlan: (interviewType) => http.del(ng('/questions/regenerate-plan'), interviewType ? { interviewType } : undefined), // interviewType 을 주면 그 면접 종류의 예약만 취소한다(2026-12-18)
  // 시즌을 정해 읽는 예약(시즌 화면 밖에서 쓴다: 시스템 상태). 보고 있는 시즌(setNewGradSeason)과 상관없다
  regeneratePlanOf: (seasonId) => http.get(`/new-grad/seasons/${seasonId}/questions/regenerate-plan`),
  // 면접 질문 엑셀 내려받기(질문 상태가 정상 · 개수 부족 · 대체 질문인 것, 한 줄에 질문 하나. "질문 상태" 열이 있다). { date(없으면 전체), interviewTypes('PERSONALITY,JOB'), followUps('Y'|'N'), countOnly('Y' 면 줄 없이 수만) }
  // → { date, days[{ date, applicants }], applicants, questions, excluded{ check, running, other }, fileName, sheetName, columns, rows, widths }. 줄을 받아 화면에서 엑셀 파일로 만든다
  questionExport: (params) => http.get(ng('/questions/export'), params),
  // 일정 파일은 칸 넷이다: 면접 종류(인성 PERSONALITY · 직무 JOB) × 파일(지원자 일정 APPLICANT · 면접위원 INTERVIEWER)
  scheduleFiles: () => http.get(ng('/schedule-files')), // { items[{ interviewType, interviewTypeName, kind, name, upload }] }(4개)
  // 면접 종류는 파일을 넣은 칸이 정한다(파일 안의 열이 아니다). 올릴 범위는 보내지 않는다: 서버가 파일에 든 지원자의 유형으로 바꿀 줄을 정한다
  // 2026-12-21: 같은 면접 종류 · 같은 파일 종류의 파일 여러 개를 함께 올린다(file 을 여러 번 붙인다). 하나만 줘도 된다 → { ..., fileName, fileNames[], rows(올린 파일들의 줄 수), keptGroups }
  uploadScheduleFile: (interviewType, kind, files) => {
    const form = new FormData()
    form.append('interviewType', interviewType)
    form.append('kind', kind)
    ;[].concat(files).forEach((f) => form.append('file', f))
    return http.upload(ng('/schedule-files'), form)
  },
  // 면접 종류 하나의 조. { interviewType, kinds[{ interviewType, name, groups }], grantedInterviewers, items[조: interviewType, groupCode, date, locked, updatedAt, updatedBy, applicants, interviewers], unassigned[그 면접 종류에서 조가 없는 지원자], summary }
  schedule: (interviewType) => http.get(ng('/schedule'), { interviewType }), // interviewType: PERSONALITY · JOB · ALL(두 면접 종류를 함께). unassigned[].missingKinds = 그 지원자가 조가 없는 면접 종류
  // 면접 일정을 화면에서 고치기(면접일이 지난 조는 409 SCHEDULE_LOCKED). 조는 면접 종류 + 평가위원조로 가린다
  scheduleMembers: (q, interviewType, groupCode) => http.get(ng('/schedule/members'), { q, interviewType, groupCode }), // 넣을 면접위원 찾기 → { items[{ employeeNo, name, department, company, knoxId, sameDay[] }] }
  scheduleApplicants: (q, interviewType, groupCode) => http.get(ng('/schedule/applicants'), { q, interviewType, groupCode }), // 넣을 지원자 찾기 → { items[{ applicantNo, name, jobCategory, …, groupCode(그 면접 종류에서 지금 조 | null), order, locked }] }
  saveScheduleGroup: (interviewType, groupCode, body) => http.put(ng(`/schedule/groups/${interviewType}/${encodeURIComponent(groupCode)}`), body), // { updatedAt(그 조의 수정일), sourceUpdatedAt({ 조: 수정일 }. 지원자를 데려오는 조), interviewers[{ employeeNo }], applicants[접수번호] } → 고친 조. 그 사이에 바뀌었으면 409 SCHEDULE_CHANGED
  // 엑셀 내려받기: 그 면접 종류의 두 파일(ALL 이면 네 파일), 올리는 양식과 같은 열. date 가 없으면 전체. 줄({ files[{ interviewType, kind, fileName, columns, rows }] })을 받아 화면에서 엑셀 파일로 만든다
  scheduleExport: (interviewType, date) => http.get(ng('/schedule/export'), date ? { interviewType, date } : { interviewType }),
}

// 질문 스타일(API 명세 2.12). 고치기 · 더하기 · 지우기는 ADMIN 전용
export const personaApi = {
  list: () => http.get('/personas'),
  // 2026-12-02 참고 목업의 칸으로 바꿈: { name, description, interviewStyle, questionLength(SHORT · MEDIUM · LONG), followUpGuide, guard, enabled }
  // 명세 2.12(2026-12-04). tone 은 배지 색 코드(고정 목록 lib/badge-colors.js 의 코드 값. 2026-12-15)로 관리자가 고른다
  badgeColors: () => http.get('/admin/personas/badge-colors'), // { items[{ code, name, light, dark }](고정 목록, 순서대로), next(새로 만들 때 미리 골라 둘 색) }
  create: (body) => http.post('/admin/personas', body), // tone(배지 색 코드)은 필수. 없는 코드면 400 BADGE_COLOR_INVALID. 사용 중이 이미 다섯이면 enabled false 로 만든다
  update: (id, body) => http.patch(`/admin/personas/${id}`, body), // { enabled?, name?, description?, …, updatedAt? } name 을 보내면 글 칸 전체를 함께 고친다(updatedAt 이 다르면 409 PERSONA_CHANGED). enabled 만 켜는데 다섯이면 409 PERSONA_LIMIT
  remove: (id) => http.del(`/admin/personas/${id}`), // 지운다(2026-12-15 부터 PERSONA_IN_USE 로 막지 않는다. 면접위원 묶음을 없앴다)
}

// 시스템 관리 > 사용자와 권한(API 명세 8장. 제안, 세 레포 합의 전). ADMIN 전용
export const adminApi = {
  users: () => http.get('/admin/users'),
  lookupUser: (employeeNo) => http.get('/admin/users/lookup', { employeeNo }), // 인사 정보에서 Knox ID 로 찾기(필드 이름은 employeeNo 그대로. 2026-12-18)
  addUser: (body) => http.post('/admin/users', body), // { employeeNo, role } 또는 { departmentCode, role }(부서에 관리자 권한 주기. API 명세 8장. 2026-12-06)
  // 역할 바꾸기 = 개인 관리자 권한 주기 · 빼기. 사람은 사번으로 가리킨다(2026-12-06). 응답의 listed: 바꾼 뒤에도 목록에 나오는가
  setRole: (employeeNo, role) => http.patch(`/admin/users/${encodeURIComponent(employeeNo)}`, { role }),
  departments: (q) => http.get('/admin/departments', { q }), // 관리자 추가 > 부서 찾기 { items[{ code, name, memberCount, admin }] }
  removeDepartment: (code) => http.del(`/admin/departments/${encodeURIComponent(code)}`), // 관리자 부서 빼기(그 부서의 관리자 권한을 뺀다)
}

// 시스템 관리 > AI 모델(보기 전용. API 명세 13장, 제안). ADMIN 전용
export const modelApi = {
  get: () => http.get('/admin/models'), // { checkedAt, agentStatus, items[{ role, kind, model, impl, fake, status }] }
}

// 면접위원 화면: 내가 들어가는 면접(API 명세 12장. 제안, 세 레포 합의 전). 서버가 로그인한 사람으로 거른다
export const myApi = {
  // 마감하지 않은 채용 시즌의 조만 온다. 조는 시즌 · 면접 종류 · 조 코드로 가린다(API 명세 12.1)
  newGradGroups: () => http.get('/me/new-grad/groups'), // { items[{ seasonId, seasonName, interviewType, interviewTypeName, groupCode, date, interviewers, applicants }] }
  newGradGroup: (season, type, code) => http.get(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}`), // 조 하나(조 면접 화면)
  // 조 면접 화면에 들어왔음을 알린다(2026-12-17. API 명세 12.1). 면접일이면 서버가 내 참석을 남긴다 → 204
  enterNewGradGroup: (season, type, code) => http.post(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/enter`),
  // 접속 중(2026-12-18. API 명세 12.1): "지금 있다"고 알리고 그 방 면접위원의 참석 · 접속 중을 받는다 → { onlineSeconds, interviewers[{ employeeNo, name, attended, online, me }] }. 요청 본문 없음.
  // 신입은 조마다(면접일이면 참석도 남긴다. enter 를 따로 부르지 않아도 된다), 경력은 면접마다(참석은 방 열기가 남기므로 방을 연 뒤에 부른다)
  newGradGroupPresence: (season, type, code) => http.post(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/presence`),
  experiencedPresence: (id) => http.post(`/me/experienced/interviews/${id}/presence`),
  // { applicant, brief, interviews[그 조의 면접 종류 하나: { interviewType, agent, questions, personas[], personaId, personaStale, note }] }
  // personaId: 그 질문 스타일의 말투로 바꾼 질문(2026-12-15. API 명세 12.1). 면접위원의 신입 질문 다시 만들기 · 처음 질문으로는 없앴다
  newGradGroupApplicant: (season, type, code, applicantNo, personaId) => http.get(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/applicants/${applicantNo}`, personaId ? { personaId } : undefined),
  // 조 면접의 내 물었음 표시(면접위원마다 따로. 늘 기본 질문의 id. API 명세 12.1) → { items: { 접수번호: ["질문 id", "질문 id#꼬리 순번"] } }
  newGradAsked: (season, type, code) => http.get(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/asked`),
  // body: { interviewType, questionId, followUp(꼬리 질문 순번 | null), asked }. 꼬리 질문을 켜면 위 질문도, 위 질문을 끄면 꼬리 질문도. 답은 위와 같은 모양
  markNewGradAsked: (season, type, code, applicantNo, body) => http.put(`/me/new-grad/seasons/${season}/groups/${type}/${encodeURIComponent(code)}/applicants/${applicantNo}/asked`, body),
  experiencedInterviews: () => http.get('/me/experienced/interviews'), // { items[면접 + report(끝난 면접의 AI 리포트 작업 상태)] }
  experiencedInterviewKey: (interviewType, applicantId) => http.get('/me/experienced/interview-key', { interviewType, applicantId }), // { interviewId }. 면접 종류 코드 + 지원자 번호로 면접 키 찾기(2026-12-18. 없으면 404 EXP_INTERVIEW_NOT_READY)
  experiencedInterview: (id, personaId) => http.get(`/me/experienced/interviews/${id}`, personaId ? { personaId } : undefined), // 면접 하나: { …면접, agent, brief, myPersona, defaultPersona, regen(늘 null), personas[질문 스타일 칩], personaId, personaStale, questions, report, myMail, transcript(끝난 면접의 대화 전체. 2026-12-16) }. personaId: 그 질문 스타일의 질문(2026-12-15)
}

// 시스템 상태(API 명세 2.13)
export const systemApi = {
  status: () => http.get('/system/status'),
  // 저녁 자동 생성의 상태(관리자만). { enabled, start, end, parallel, inWindow, pending, active, pausedAfterFailure, window{ from, to, succeeded, failed, running } }
  nightBatch: () => http.get('/admin/night-batch'),
}
