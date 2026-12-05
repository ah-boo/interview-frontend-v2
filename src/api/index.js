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

// 채용 시즌 = API 명세의 채용(Recruitment). 지금 쓰는 화면은 없다(채용 시즌 목록을 지웠다). 개발팀 원본과 맞추려고 둔다.
export const recruitmentApi = {
  list: (track) => http.get('/recruitments', { track }),
}

export const interviewApi = {
  list: (params) => http.get('/interviews', params),
  // 경력 면접 방의 질문(API 명세의 Question). 준비된 질문 · 예상 꼬리 질문 · 채택한 꼬리 질문이 한 목록이다
  questions: (id) => http.get(`/interviews/${id}/questions`),
  addQuestion: (id, body) => http.post(`/interviews/${id}/questions`, body), // { text, category }
  patchQuestion: (questionId, body) => http.patch(`/questions/${encodeURIComponent(questionId)}`, body), // { asked }
  // 면접 방의 내 메모(명세에 없는 제안. 개발팀 원본은 내 평가(my-evaluation)에 함께 저장했다)
  myMemo: (id) => http.get(`/interviews/${id}/my-memo`), // { memo, savedAt }
  saveMyMemo: (id, memo) => http.put(`/interviews/${id}/my-memo`, { memo }),
}

// 면접 방(API 명세 2.7 · 3장). 경로와 이름은 개발팀 원본과 같다
export const roomApi = {
  open: (interviewId) => http.post(`/interviews/${interviewId}/room`), // { id, interviewId, status(CREATED · LIVE · ENDED), startedAt, endedAt, endedBy }
  get: (id) => http.get(`/rooms/${id}`),
  start: (id) => http.post(`/rooms/${id}/start`), // 면접일이 아니면 409 INTERVIEW_NOT_TODAY
  end: (id) => http.post(`/rooms/${id}/end`),
  ticket: (id, audio) => http.post(`/rooms/${id}/ticket`, { audio }), // 면접 AI를 쓰지 않는 면접이면 409 LIVE_DISABLED
  utterances: (id, afterSeq) => http.get(`/rooms/${id}/utterances`, { afterSeq }),
  followUps: (id) => http.get(`/rooms/${id}/follow-ups`),
  useFollowUp: (followUpId) => http.post(`/follow-ups/${followUpId}/use`),
}

// 에이전트(구분 · 유형 · 면접 종류마다 하나). API 명세에 아직 없는 제안이다(docs/dev-reference-v2.md 15절).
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
  //   대상 조건은 글 한 덩이다(API 명세 7절. 2026-12-05). 예전 conditionMode · conditions 는 쓰지 않는다. ID 는 모두 글자다(AGT · QTP · RPI + 날짜 + 번호)
  questionTypes: (id) => http.get(`/agents/${id}/question-types`),
  addQuestionType: (id, body) => http.post(`/agents/${id}/question-types`, body),
  saveQuestionType: (id, questionTypeId, body) => http.put(`/agents/${id}/question-types/${questionTypeId}`, body),
  removeQuestionType: (id, questionTypeId) => http.del(`/agents/${id}/question-types/${questionTypeId}`),
  orderQuestionTypes: (id, ids) => http.post(`/agents/${id}/question-types/order`, { ids }),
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
// 경력: 지원자 정보와 면접 정보를 채용 시스템에서 API로 가져온다(모두 명세에 없는 제안)
export const experiencedApi = {
  applicantSync: () => http.get('/experienced/applicant-sync'), // { items[{ table, name, rows }], lastSync, applicantCount }
  runApplicantSync: () => http.post('/experienced/applicant-sync'), // 지금 가져온다. 끝나면 위와 같은 모양. 면접일이 지난 지원자의 정보는 바꾸지 않는다(lastSync.kept = 그대로 둔 지원자 수)
  // { q, applicantType, needsCheck('Y' 면 질문이나 첨부파일에 확인이 필요한 지원자만), page, size } → 줄마다 questions[] · questionState · attachments{ total, ok, low, failed, running, check, state }, 응답에 questionSummary · attachmentSummary · checkCount
  applicants: (params) => http.get('/experienced/applicants', params),
  applicant: (applicantId) => http.get(`/experienced/applicants/${applicantId}`), // 지원자 팝업: { applicant, brief, interviews[면접 종류마다 생성 결과와 질문], questionState, attachments[첨부파일마다 추출 결과와 뽑힌 글], attachmentState }
  // 그 지원자의 질문을 다시 만든다. interviewType 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두. 답은 applicant 와 같은 모양
  regenerateQuestions: (applicantId, interviewType) => http.post(`/experienced/applicants/${applicantId}/questions/regenerate`, interviewType ? { interviewType } : {}),
  regenerateCheckQuestions: () => http.post('/experienced/questions/regenerate-check'), // 확인이 필요한 지원자 모두 → { applicants, sets }
  // 첨부파일의 글자를 다시 추출한다. seq 를 주면 그 파일(정상이어도), 안 주면 그 지원자의 확인이 필요한 파일 모두. 답은 applicant 와 같은 모양
  reextractAttachments: (applicantId, seq) => http.post(`/experienced/applicants/${applicantId}/attachments/re-extract`, seq ? { seq } : {}),
  reextractCheckAttachments: () => http.post('/experienced/attachments/re-extract-check'), // 확인이 필요한 첨부파일 모두 → { applicants, files }
  schedule: (params) => http.get('/experienced/schedule', params), // { q, date } → 가져온 면접 일정(보기만)
  reports: (params) => http.get('/experienced/reports', params), // { q, state, page, size } → 끝난 면접마다 AI 리포트 · 메일 작업의 상태
  report: (interviewId) => http.get(`/experienced/reports/${interviewId}`), // 리포트 내용과 면접위원별 메일 발송
}

// 신입: 지원자 파일 8개(테이블마다 하나)와 면접 일정 파일 2개(지원자 · 면접위원). API 명세에 아직 없는 제안이다(docs/dev-reference-v2.md 18절).
export const newGradApi = {
  applicantFiles: () => http.get('/new-grad/applicant-files'),
  // applicantType(선택. OPEN · INTERN · SCHOLARSHIP): 주면 그 유형의 줄만 바뀐다. 없으면 그 칸을 보내지 않고, 그 정보의 줄 전체가 바뀐다. 답에 applicantType · keptOtherRows(다른 유형이라 그대로 둔 앞 줄 수)
  uploadApplicantFile: (table, file, applicantType) => http.upload('/new-grad/applicant-files', fileForm(applicantType ? { table, applicantType } : { table }, file)),
  applicants: (params) => http.get('/new-grad/applicants', params), // { q, applicantType, questionState(CHECK 면 확인이 필요한 지원자만), page, size } → 줄마다 questions[] · questionState, 응답에 questionSummary
  applicant: (applicantNo) => http.get(`/new-grad/applicants/${applicantNo}`), // 지원자 팝업: { applicant, brief, interviews[면접 종류마다 생성 결과와 질문], questionState }
  // 그 지원자의 질문을 다시 만든다. interviewType 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두. 답은 applicant 와 같은 모양
  regenerateQuestions: (applicantNo, interviewType) => http.post(`/new-grad/applicants/${applicantNo}/questions/regenerate`, interviewType ? { interviewType } : {}),
  regenerateCheckQuestions: (startAt) => http.post('/new-grad/questions/regenerate-check', startAt ? { startAt } : undefined), // 확인이 필요한 지원자 모두 → { applicants, sets, startAt }. startAt("HH:mm")을 주면 그 시각으로 예약한다
  regeneratePlan: () => http.get('/new-grad/questions/regenerate-plan'), // 예약한 "모두 다시 만들기" → { startAt, requestedAt, requestedBy }(없으면 모두 null)
  cancelRegeneratePlan: () => http.del('/new-grad/questions/regenerate-plan'),
  // 면접 질문 엑셀 내려받기(정상으로 만들어진 질문만, 한 줄에 질문 하나). { date(없으면 전체), interviewTypes('PERSONALITY,JOB'), followUps('Y'|'N'), countOnly('Y' 면 줄 없이 수만) }
  // → { date, days[{ date, applicants }], applicants, questions, excluded{ check, running, other }, fileName, sheetName, columns, rows, widths }. 목업은 줄을 받아 화면에서 엑셀 파일로 만든다(실제로는 서버가 파일을 준다)
  questionExport: (params) => http.get('/new-grad/questions/export', params),
  scheduleFiles: () => http.get('/new-grad/schedule-files'),
  uploadScheduleFile: (kind, file, applicantType) => http.upload('/new-grad/schedule-files', fileForm(applicantType ? { kind, applicantType } : { kind }, file)),
  schedule: () => http.get('/new-grad/schedule'), // { items[조: groupCode, date, locked(면접일이 지나 고칠 수 없는가), applicants, interviewers], unassigned[조가 없는 지원자], summary }
  // 면접 일정을 화면에서 고치기(면접일이 지난 조는 409 SCHEDULE_LOCKED)
  scheduleMembers: (q, groupCode) => http.get('/new-grad/schedule/members', { q, groupCode }), // 넣을 면접위원 찾기 → { items[{ employeeNo, name, department, knoxId, sameDay[같은 날 들어 있는 다른 조] }] }
  scheduleApplicants: (q, groupCode) => http.get('/new-grad/schedule/applicants', { q, groupCode }), // 넣을 지원자 찾기 → { items[{ applicantNo, name, jobCategory, …, groupCode(지금 조 | null), order, locked }] }
  saveScheduleGroup: (groupCode, body) => http.put(`/new-grad/schedule/groups/${encodeURIComponent(groupCode)}`, body), // { version(schedule 에서 읽은 값), interviewers[{ employeeNo }], applicants[접수번호] } → 고친 조. 그 사이에 다른 사람이 고쳤으면 409 SCHEDULE_CHANGED
  // 엑셀 내려받기: 올리는 양식과 같은 열. date 가 없으면 전체. 목업은 줄({ files[{ kind, fileName, columns, rows }] })을 받아 화면에서 엑셀 파일로 만든다(실제로는 서버가 파일을 준다)
  scheduleExport: (date) => http.get('/new-grad/schedule/export', date ? { date } : {}),
}

// 코드 관리(API 명세 16장). 그룹 하나의 코드 읽기는 로그인한 사용자 모두, 나머지는 ADMIN 전용
//   CodeGroup: { groupCode, name, description, sortOrder, codes[Code] }
//   Code: { code, name, description, extras[추가 내용 1 · 2 · 3], tone, sortOrder, enabled, updatedAt, updatedBy }
export const codeApi = {
  codes: (groupCode) => http.get(`/code-groups/${groupCode}/codes`), // { items[Code] } 그 그룹의 코드(쓰지 않는 것 포함), 순서대로
  groups: () => http.get('/admin/code-groups'), // { items[CodeGroup] }
  addGroup: (body) => http.post('/admin/code-groups', body), // { groupCode(영문 대문자 · 숫자 · 밑줄. 더한 뒤에는 못 바꾼다), name, description } → 더한 CodeGroup(codes 는 빈 목록)
  addCode: (groupCode, body) => http.post(`/admin/code-groups/${groupCode}/codes`, body), // { code(더한 뒤에는 못 바꾼다), name, description, extras[3] } → 고친 CodeGroup
  updateCode: (groupCode, code, body) => http.patch(`/admin/code-groups/${groupCode}/codes/${encodeURIComponent(code)}`, body), // { name?, description?, extras?, enabled? } → 고친 CodeGroup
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

// 시스템 관리 > 사용자와 권한(명세에 없는 제안). ADMIN 전용
export const adminApi = {
  users: () => http.get('/admin/users'),
  lookupUser: (employeeNo) => http.get('/admin/users/lookup', { employeeNo }), // 인사 정보에서 사번으로 찾기
  addUser: (body) => http.post('/admin/users', body), // { employeeNo, role }
  setRole: (id, role) => http.patch(`/admin/users/${id}`, { role }),
}

// 시스템 관리 > AI 모델(보기 전용. API 명세 13장, 제안). ADMIN 전용
export const modelApi = {
  get: () => http.get('/admin/models'), // { checkedAt, agentStatus, items[{ role, kind, model, impl, fake, status }] }
}

// 시스템 관리 > 질문 은행. agentId 는 명세에 없는 제안 값
export const miscApi = {
  questionBank: (params) => http.get('/question-bank', params), // { q, agentId }
  addBankQuestion: (body) => http.post('/question-bank', body), // { jobCode, category, agentId, text }
  removeBankQuestion: (id) => http.del(`/question-bank/${id}`),
}

// 면접위원 화면: 내가 들어가는 면접(명세에 없는 제안). 서버가 로그인한 사람으로 거른다
export const myApi = {
  newGradGroups: () => http.get('/me/new-grad/groups'), // { items[{ groupCode, date, interviewers, applicants }] }
  newGradGroup: (code) => http.get(`/me/new-grad/groups/${encodeURIComponent(code)}`), // 조 하나(조 면접 화면)
  newGradGroupApplicant: (code, applicantNo) => http.get(`/me/new-grad/groups/${encodeURIComponent(code)}/applicants/${applicantNo}`), // { applicant, brief, interviews[{ interviewType, agent, questions }] }
  // 조 면접에서 그 지원자의 질문을 나만 다시 만든다. body: { interviewType, personaId(null 이면 페르소나 없이), reasons[이유 키], note(직접 쓴 글) }. 답은 위와 같은 모양
  regenerateNewGradQuestions: (code, applicantNo, body) => http.post(`/me/new-grad/groups/${encodeURIComponent(code)}/applicants/${applicantNo}/questions/regenerate`, body),
  resetNewGradQuestions: (code, applicantNo, interviewType) => http.post(`/me/new-grad/groups/${encodeURIComponent(code)}/applicants/${applicantNo}/questions/reset`, { interviewType }), // 처음 질문으로
  experiencedInterviews: () => http.get('/me/experienced/interviews'), // { items[면접 + report(끝난 면접의 AI 리포트 작업 상태)] }
  experiencedInterview: (id) => http.get(`/me/experienced/interviews/${id}`), // 면접 하나: { …면접, agent, brief, myPersona, defaultPersona, regen, regenLocked, questions, report, myMail }
  // 경력 면접 전: 그 면접의 질문을 나만 다시 만든다(신입 조 면접과 같다). { personaId(null 이면 페르소나 없이), reasons[REGEN_REASON], note } → 위와 같은 모양
  regenerateExperiencedQuestions: (id, body) => http.post(`/me/experienced/interviews/${id}/questions/regenerate`, body),
  resetExperiencedQuestions: (id) => http.post(`/me/experienced/interviews/${id}/questions/reset`), // 처음 질문으로. 위와 같은 모양
}

// 시스템 상태(API 명세 2.13)
export const systemApi = {
  status: () => http.get('/system/status'),
  // 저녁 자동 생성의 상태(관리자만). { enabled, start, end, parallel, inWindow, pending, active, pausedAfterFailure, window{ from, to, succeeded, failed, running } }
  nightBatch: () => http.get('/admin/night-batch'),
}
