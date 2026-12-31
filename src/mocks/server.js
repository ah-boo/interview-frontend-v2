// 모의 백엔드. src/api/http.js가 VITE_API_MODE=mock일 때 여기를 부른다.
// 경로와 응답 모양은 API 명세와 같게 유지한다. 엔드포인트를 더하면 routes 배열에 한 줄을 더한다.
// 개발팀 interview-frontend 의 mocks/server.js 와 같은 구조다. 목업에는 가져온 화면이 쓰는 경로만 둔다.
import { ApiError } from '@/api/http.js'
import * as D from './data.js'
import { questionTypeSeeds } from './question-types.js'
import * as NG from './newgrad.js'
import * as EX from './experienced.js'
// 엑셀 내려받기의 칸에 한국어 이름을 넣는다(실제로는 서버가 파일을 만들 때 같은 표를 쓴다)
import { AGENT_TYPE, APPLICANT_TYPE, QUESTION_RESULT, firstKindName, isJobKind, kindRank, labelOf } from '@/lib/labels.js'
import { BADGE_COLORS } from '@/lib/badge-colors.js'
import { sourceGroups } from './applicant-sources.js'

const wait = (ms) => new Promise((r) => setTimeout(r, ms))
const clone = (x) => JSON.parse(JSON.stringify(x))

// ---- 상태 (새로 고침하면 처음으로 돌아간다) ----
const db = {
  me: null,
  // 관리자 권한이 있는 부서 { code, name, at, by }(API 명세 8장. 2026-12-06)
  adminDepts: [],
  // 사용자. roleAt · roleBy: 역할을 정한 날과 정한 사람(시스템 관리 > 사용자와 권한)
  users: [
    // 견본 면접위원(E1002~E1008)은 처음부터 면접위원 권한이 있다(2026-12-06 점검 L1). 실제 백엔드는 서버가 뜰 때 견본 일정을 넣어 권한 줄이 있는데,
    // 목업은 견본 일정을 면접위원이 처음 로그인할 때 채워서 관리자로만 둘러보면 목록에 면접위원이 없었다. 일정이 채워지면 그 면접일로 다시 계산한다(syncGrants)
    ...D.users.map((u) => ({ ...u, roleAt: '2026-11-02T09:00:00', roleBy: '김서연', ...(u.role === 'INTERVIEWER' ? { grant: { newGradLast: ymdAdd(todayYmd(), 2), experiencedLast: null }, grantAt: '2026-11-02T09:00:00' } : {}) })),
    // 지난 채용의 면접위원(견본). 마지막 면접일이 12일 전이라 권한 줄이 끝났다(끝난 줄은 지우므로 권한 줄이 없는 사람과 같다). 로그인하면 GRANT_NONE 으로 막힌다. 백엔드 견본 사람 정보에도 있다
    { id: 8009, employeeNo: 'E1009', name: '배성훈', department: '공정개발팀', role: 'INTERVIEWER', grant: { newGradLast: ymdAdd(todayYmd(), -12), experiencedLast: null } },
  ],
  personas: clone(D.personas),
  agents: clone(D.agents),
  agentPrep: new Map(), // 에이전트 id → { ban, banAt, banBy, items[질문 유형, 우선순위 순] }
  agentFollowUp: new Map(), // 에이전트 id → 꼬리 질문 지침
  agentReport: new Map(), // 에이전트 id → 리포트 작성 기준
  // 신입: 테이블 이름 → { fileName, rows[], uploadedAt, uploadedBy }. 올리기 전에는 없다
  newGradTables: {},
  // 신입 면접 일정: APPLICANT | INTERVIEWER → { fileName, rows[], uploadedAt, uploadedBy }
  // 신입 면접 일정 파일: "면접 종류:파일" → { fileName, rows, uploadedAt, uploadedBy }. 면접 종류는 인성(PERSONALITY) · 직무(JOB),
  // 파일은 지원자 일정(APPLICANT) · 면접위원(INTERVIEWER)이라 칸이 넷이다(2026-12-03 사용자 결정). 줄마다 interview_type 이 붙는다(올린 칸에서 정해진다)
  newGradSchedule: {},
  // 경력: 테이블 이름 → rows[]. 가져오기 전에는 비어 있다
  expTables: {},
  // 경력 지원자 정보를 마지막으로 가져온 기록 { at, by, applicants } | null
  expApplicantSync: null,
  // 경력: 면접 id → 리포트 · 메일 작업의 견본(언제 시작해 몇 번 실패하는지). 가져올 때 만든다
  expJobs: new Map(),
  // "처음 질문으로" 돌아가기 전까지 다시 만든 횟수(같은 키). 다시 만든 묶음은 지우지 않고 지난 묶음으로 남으므로 다음에 다시 만들면 이어서 센다(API 명세 12.1 · 12.2. 2026-12-07)
  ngAsked: new Map(), // 신입 조 면접의 내 물었음 표시: '면접 종류:조:사번' → { 접수번호: { 열쇠: true } }
  // 경력 면접 방: 면접 id → { id, interviewId, startedAt, endedAt, startedBy, endedBy, audioBy(마이크를 맡은 면접위원의 사번 = 메인 면접위원),
  //   asked(사번 → 질문 id → { asked, askedAtSeq }), revealed(사번 → 추천해서 보이게 된 예상 꼬리 질문 id), adopted(사번 → [채택한 꼬리 질문]), utterances[], followUps[{ …, usedBy[사번] }] }
  //   물었음 · 채택한 꼬리 질문은 면접위원마다 따로다(2026-11-27 사용자 결정). 받아 적은 대화와 꼬리 질문 추천은 모두가 같이 본다
  // 면접위원이 면접 방을 열 때 만든다. 방이 없는 면접은 면접 시간으로 상태를 정한다(견본)
  expRooms: new Map(),
  expQids: new Map(), // 면접 키.자리 → 방의 질문 ID(EQI. API 명세 17장)
  // 질문 다시 만들기 작업: "구분:지원자 번호:면접 종류" → { round(몇 번째 다시 만들기), startedAt, runMs, by }. 끝나는 때(startedAt + runMs)가 지나면 다시 만든 질문이 나온다
  questionJobs: new Map(),
  partialJobs: new Map(), // 고른 질문만 다시 만드는 중(2026-12-09. 3초 뒤에 끝난다). 열쇠 questionKey → { readyAt, job }
  briefJobs: new Map(), // 사전 리포트만 다시 만들기(2026-12-09). 열쇠 "구분:지원자" → { startedAt, runMs, by }
  frozenQuestions: new Map(), // 잠긴 질문(면접일 다음 날부터. 2026-12-16)을 굳힌 것: questionKey → 질문 목록
  // 경력 첨부파일 다시 추출 작업: "지원자ID:순번" → { round, startedAt, runMs, by }. 끝나는 때가 지나면 다시 추출된 것으로 본다. 지원자 정보를 다시 가져오면 비운다
  extractJobs: new Map(),
  // 신입 평가위원조의 면접일: "면접 종류:조" → { date }. 화면에서 조를 고칠 때 적어 둔다(지원자를 모두 빼도 조의 날짜가 남게)
  ngGroupMeta: new Map(),
  // 신입 평가위원조의 수정일 · 고친 사람: "면접 종류:조" → { at, by }. 조를 고치면 그 조와 지원자를 데려온 조, 일정 파일을 올리면 그 파일에 든 조가 바뀐다.
  // 화면이 조를 고칠 때 이 값을 보내 그 사이에 다른 사람이 고쳤는지 본다(API 명세 10장. 2026-12-06 version 을 없앰)
  ngGroupStamp: new Map(),
  ngRegenPlan: null, // 시각을 정해 예약한 "확인 필요 모두 다시 만들기" 면접 종류 코드 → { startAt, requestedAt, requestedBy, interviewType }(면접 종류마다 하나. 2026-12-18. ngPlans())
  // 신입 사전 리포트 "n명 만들기"를 면접 종류를 골라 누른 것(2026-12-18): 면접 종류 코드 → { queue, by, nextAt }. 고르지 않고 누른 것은 ngFill
  ngFillKinds: {},
  // 면접 방의 참석 · 접속 중(API 명세 12.1. 2026-12-18): 방 열쇠("EXP:면접 키" · "NG:시즌:면접 종류:조") → Map(사번 → { attended, lastAt(마지막으로 알린 때), sim(견본: 늘 접속 중) })
  presence: new Map(),
  // 신입 채용 시즌(API 명세 10.4). 신입의 지원자 · 면접 일정 · 면접위원 매칭 · 질문은 모두 시즌 아래에 있다.
  // { id(글자. NGR…), name, status(READY 면접 준비 · OPEN 면접 진행 · CLOSED 마감. 면접 날짜로 바뀐다), autoClosed, isDeleted, … }
  ngSeasons: [],
  // 시즌 번호 → 그 시즌의 신입 데이터(NG_SEASON_KEYS 와 NEW_GRAD 로 시작하는 작업 기록). 지금 쓰는 시즌(ngActive)의 것은 db 의 newGradTables 등에 펼쳐 둔다
  ngSeasonData: new Map(),
  ngActive: null,
}
let seq = 9000
const nextId = () => ++seq
/** 질문 스타일 ID: PSN + 오늘 날짜 8자리 + 번호 8자리(API 명세 2.12. 실제 서버는 공용 시퀀스로 번호를 붙인다) */
// 질문 스타일: 사용 중은 다섯까지(API 명세 2.12. 2026-12-15), 수정일은 초 단위(동시 수정 검사)
const PERSONA_ENABLED_MAX = 5
const secNow = () => new Date(Math.floor(Date.now() / 1000) * 1000).toISOString()
const personaRoom = () => db.personas.filter((x) => x.enabled).length < PERSONA_ENABLED_MAX
const personaStamp = (p) => {
  if (!p.updatedAt) p.updatedAt = '2026-12-01T09:00:00.000Z'
  return p
}
const datedId = (prefix) => `${prefix}${new Date().toISOString().slice(0, 10).replace(/-/g, '')}${String(nextId()).padStart(8, '0')}`
// 질문 ID(설계 new_grad_question · exp_question 의 check_2: NGI · EQI + 날짜 8자리 + 번호 8자리. 2026-12-16).
// 견본 질문은 열쇠(지원자 · 에이전트 · 질문 유형 · 회차, 질문 스타일 · 다시 만든 회차)마다 처음 볼 때 한 번 정하고, 같은 열쇠는 같은 ID 를 쓴다.
// 질문 유형 · 짝인 기본 질문은 ID 로 찾는다(앞에는 ID 글자를 쪼개 읽었다)
const qIds = new Map() // 열쇠 → ID
const qMeta = new Map() // ID → { typeId, base }
function questionId(prefix, key, meta = {}) {
  let id = qIds.get(key)
  if (!id) {
    id = `${prefix}20261201${String(qIds.size + 1).padStart(8, '0')}`
    qIds.set(key, id)
    qMeta.set(id, meta)
  }
  return id
}
const typeIdOfQuestion = (id) => qMeta.get(String(id))?.typeId || ''
const baseOfQuestion = (id) => qMeta.get(String(id))?.base || null
const qPrefix = (track) => (track === 'EXPERIENCED' ? 'EQI' : 'NGI')
const nextPersonaId = () => datedId('PSN')

// ---- 면접위원 권한(2026-11-27 사용자 결정) ----
// 면접위원은 신입 일정 파일(면접위원 파일)이나 경력 채용 시스템의 면접 일정에 들어오면 사용자로 저절로 추가되고 권한을 받는다.
// 만료일 = 그 사람이 맡은 면접 가운데 마지막 면접일 + 3일(신입 · 경력을 합쳐 가장 늦은 날). 만료일 하루까지 쓰고 다음 날 0시에 거둔다.
// 일정을 다시 올리거나 다시 가져오면 일정에 든 사람의 만료일을 새로 계산한다. 일정에서 빠진 사람은 앞서 받은 만료일을 그대로 둔다(임의).
// 관리자는 이 규칙을 받지 않는다(기한 없음). 목업은 읽을 때마다 계산한다. 실제로는 일정을 받을 때 저장하고, 매일 0시에 만료된 권한을 거둔다.
const GRANT_DAYS = 3
function todayYmd() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
function ymdAdd(ymd, n) {
  const d = new Date(`${ymd}T00:00:00`)
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const ymdDiff = (a, b) => Math.round((new Date(`${b}T00:00:00`) - new Date(`${a}T00:00:00`)) / 86400000)
/**
 * 지금 일정(신입 · 경력)에 든 면접위원의 권한 줄을 맞춘다. 사용자로 없으면 더한다(API 명세 8.3. 2026-12-06 권한 표).
 * u.grant 의 newGradLast · experiencedLast 가 받은 곳별 줄이다(만료일 = 마지막 면접일 + 3일). 줄이 있으면 다시 계산하고,
 * 없으면 아직 끝나지 않은 일정으로만 만든다. 일정에서 빠진 곳의 줄은 그대로 둔다(끝난 줄은 grantView 가 빼고 본다)
 */
function syncGrants() {
  const found = new Map() // 사번 → { name, department, NEW_GRAD: 마지막 날, EXPERIENCED: 마지막 날 }
  const put = (no, name, department, track, date) => {
    if (!no || !date) return
    const g = found.get(no) || { name, department }
    if (!g[track] || g[track] < date) g[track] = date
    found.set(no, g)
  }
  // 신입은 지우지 않은 채용 시즌의 일정을 본다. 마감한 시즌도 권한이 남아 있는 날짜면 본다(2026-12-23)
  ensureSeasons()
  const counts = (s, date) => s.status !== 'CLOSED' || (!!date && ymdAdd(date, GRANT_DAYS) >= todayYmd())
  liveSeasons().forEach((s) => withSeason(s.id, () => scheduleGroups().filter((g) => counts(s, g.date)).forEach((g) => g.interviewers.forEach((m) => put(m.employeeNo, m.name, m.department, 'NEW_GRAD', g.date)))))
  exRows('exp_interview').forEach((r) => r.interviewers.forEach((v) => put(v.employee_no, v.name, v.dept_name, 'EXPERIENCED', r.interview_date)))
  found.forEach((g, no) => {
    let u = db.users.find((x) => x.employeeNo === no)
    if (!u) {
      u = { id: nextId(), employeeNo: no, name: g.name, department: g.department, role: 'INTERVIEWER' }
      db.users.push(u)
    }
    const prev = u.grant || {}
    const pick = (had, date) => (date && (had || ymdAdd(date, GRANT_DAYS) >= todayYmd()) ? date : had || null)
    u.grant = { newGradLast: pick(prev.newGradLast, g.NEW_GRAD), experiencedLast: pick(prev.experiencedLast, g.EXPERIENCED) }
    if (!liveGrant({ grant: prev }) && liveGrant(u)) u.grantAt = new Date().toISOString() // 면접위원 줄을 넣은 때(roleAt)
  })
}
// ---- 부서로 받은 관리자 권한(API 명세 8장. 2026-12-06) ----
// u.role 은 개인으로 받은 역할이다. 실제 역할은 roleOf: 개인이나 부서로 관리자 권한이 있으면 관리자
// 부서는 백엔드처럼 부서 코드로 맞춘다(백엔드: 사람의 USERS.DEPT_CODE = 권한 줄의 부서 코드. 2026-12-19).
// 모의 데이터의 사람에는 부서 이름만 있어서, 코드는 견본 부서 목록(D.departments)에서 찾는다. 목록에 없는 부서의 사람은 코드가 없다(null)
const deptCodeOf = (u) => D.departments.find((d) => d.name === u?.department)?.code || null
const adminDeptByCode = (code) => (code ? db.adminDepts.find((d) => d.code === code) : undefined)
const adminDeptOf = (u) => adminDeptByCode(deptCodeOf(u))
const roleOf = (u) => (u.role === 'ADMIN' || adminDeptOf(u) ? 'ADMIN' : u.role)
const adminVia = (u) => (u.role === 'ADMIN' ? 'PERSON' : adminDeptOf(u) ? 'DEPARTMENT' : null)
const deptMembers = (code) => db.users.filter((u) => deptCodeOf(u) === code).length
/** 관리자 수(부서로 받은 사람도 센다). skip.employeeNo: 그 사람의 개인 권한을 뺀다면, skip.code: 그 부서 줄을 뺀다면 */
const adminCount = (skip = {}) => db.users.filter((u) => (u.role === 'ADMIN' && u.employeeNo !== skip.employeeNo) || db.adminDepts.some((d) => d.code === deptCodeOf(u) && d.code !== skip.code)).length
const deptView = (d) => ({ kind: 'DEPARTMENT', code: d.code, name: d.name, department: d.name, role: 'ADMIN', memberCount: deptMembers(d.code), roleAt: d.at, roleBy: d.by, me: deptCodeOf(me()) === d.code })

/**
 * 쓸 수 있는 면접위원 권한(역할과 상관없이). 끝난 줄(만료일이 지난 곳)은 빼고 본다(서버는 끝난 줄을 지운다). 줄이 없으면 null.
 * 받은 곳마다 만료일이 따로다(newGradExpiresOn · experiencedExpiresOn. API 명세 8.2. 2026-12-06). state: ACTIVE | SOON(만료일까지 3일 안)
 */
function liveGrant(u) {
  const g = u.grant || {}
  const live = (last) => (last && ymdAdd(last, GRANT_DAYS) >= todayYmd() ? last : null)
  const newGradLast = live(g.newGradLast)
  const experiencedLast = live(g.experiencedLast)
  const lastDate = [newGradLast, experiencedLast].filter(Boolean).sort().pop()
  if (!lastDate) return null
  const expiresOn = ymdAdd(lastDate, GRANT_DAYS)
  const left = ymdDiff(todayYmd(), expiresOn)
  const sources = [newGradLast && 'NEW_GRAD_SCHEDULE', experiencedLast && 'EXPERIENCED_SCHEDULE'].filter(Boolean)
  const exp = (last) => (last ? ymdAdd(last, GRANT_DAYS) : null)
  return { newGradLast, experiencedLast, newGradExpiresOn: exp(newGradLast), experiencedExpiresOn: exp(experiencedLast), lastDate, expiresOn, sources, daysLeft: left, state: left <= GRANT_DAYS ? 'SOON' : 'ACTIVE' }
}
/** 응답의 grant: 관리자는 null, 줄이 없는 면접위원은 NONE(목록에는 나오지 않는다) */
const grantView = (u) => (roleOf(u) !== 'INTERVIEWER' ? null : liveGrant(u) || { sources: [], state: 'NONE' })
/** 사용자 목록에 사람으로 나오는가: 개인 관리자 줄이나 쓸 수 있는 면접위원 줄이 있다(API 명세 8.3. 2026-12-06) */
const userListed = (u) => u.role === 'ADMIN' || !!liveGrant(u)

/** 관리자 추가 전: 이미 목록에 있는 사람이면 409(관리자 · 면접위원으로 나눠 말한다. API 명세 8.3) */
function notListedYet(no) {
  const u = db.users.find((x) => x.employeeNo === no)
  if (!u || !userListed(u)) return
  throw new ApiError(409, 'USER_EXISTS', u.role === 'ADMIN' ? '이미 관리자입니다.' : '이미 목록에 있는 면접위원입니다. 목록에서 눌러 관리자로 바꿔 주세요.')
}

/** 관리자가 아니면 403(백엔드의 ADMIN 전용 경로와 같게) */
function adminOnly() {
  if (roleOf(me()) !== 'ADMIN') throw new ApiError(403, 'FORBIDDEN', '관리자만 할 수 있습니다.')
}

// 지금 로그인한 사람. 화면을 새로 읽으면 db.me가 사라지므로 브라우저에 남은 로그인 정보로 되찾는다.
function me() {
  if (db.me) return db.me
  let saved = null
  try {
    saved = JSON.parse(sessionStorage.getItem('iv.user') || 'null')
  } catch {
    /* 저장소를 못 쓰는 환경 */
  }
  // 로그인 전(로그인 화면의 시스템 상태 확인 등)
  if (!saved?.employeeNo) return db.users[0]
  // 사번으로 찾는다(번호는 새로 고치면 다시 매겨진다). 일정으로 들어온 면접위원은 견본 일정을 다시 채운 뒤에 찾는다
  let u = db.users.find((x) => x.employeeNo === saved.employeeNo)
  if (!u && saved.role === 'INTERVIEWER') {
    seedForInterviewer()
    syncGrants()
    u = db.users.find((x) => x.employeeNo === saved.employeeNo)
  }
  // 새로 고쳐 사라진 사용자(화면에서 추가한 관리자 등)는 다시 로그인하게 한다. 다른 사람(첫 사용자)으로 떨어뜨리지 않는다
  if (!u) throw new ApiError(401, 'UNAUTHORIZED', '로그인 정보가 없습니다. 다시 로그인해 주세요.')
  db.me = u
  return u
}

// ---- 질문 스타일 · 사용자 ----
/** 관리자가 적는 질문 스타일의 글 항목만 골라 다듬는다(2026-12-02 참고 목업의 칸으로 바꿈. 색(tone)은 personaTone 으로 따로 검사한다) */
const personaFields = (b) => ({
  description: (b.description || '').trim(), interviewStyle: (b.interviewStyle || '').trim(),
  questionLength: ['SHORT', 'MEDIUM', 'LONG'].includes(b.questionLength) ? b.questionLength : 'MEDIUM',
  followUpGuide: (b.followUpGuide || '').trim(), guard: (b.guard || '').trim(),
})
/** 필수 칸(질문 스타일 이름 · 설명 · 면접 스타일)을 확인한다. 참고 목업의 저장 검사와 같다 */
function personaRequired(name, f) {
  if (!name) throw new ApiError(400, 'PERSONA_NAME_REQUIRED', '질문 스타일 이름을 적어 주세요.')
  if (!f.description) throw new ApiError(400, 'PERSONA_DESCRIPTION_REQUIRED', '설명을 적어 주세요.')
  if (!f.interviewStyle) throw new ApiError(400, 'PERSONA_STYLE_REQUIRED', '면접 스타일을 적어 주세요.')
  maxLen(name, TEXT_MAX_PERSONA.personaName, '질문 스타일 이름은') // 화면과 같은 길이(2026-12-04 DB 대조 점검 C-9. DB 칸은 100자 그대로)
  maxLen(f.description, TEXT_MAX_PERSONA.personaDescription, '설명은') // 화면과 같은 길이(DB 칸은 1000자 그대로)
}
// 이름 배지의 색(2026-12-04 사용자 지시 "배지색을 코드값으로 관리하고 선택하는 화면을 만들자".).
// 고를 수 있는 색 = 고정 목록(lib/badge-colors.js. 2026-12-15 코드 관리를 없앴다). 같은 색을 여러 질문 스타일이 써도 된다
const badgeColors = () => BADGE_COLORS
/** 새로 만들 때 미리 골라 둘 색: 고를 수 있는 색 가운데 지우지 않은 질문 스타일 수 번째(끝나면 처음부터). 서버가 색을 붙이지는 않는다 */
const nextPersonaTone = () => {
  const cs = badgeColors()
  return cs.length ? cs[db.personas.length % cs.length].code : null
}
/** 색은 필수다. 고정 목록에 없는 색이면 400 */
function personaTone(tone) {
  if (!badgeColors().some((c) => c.code === tone)) throw new ApiError(400, 'BADGE_COLOR_INVALID', '쓸 수 없는 배지 색입니다.')
  return tone
}
/** 글 길이 검사(화면 칸과 같은 길이) */
const TEXT_MAX_PERSONA = { personaName: 20, personaDescription: 120 }
function maxLen(v, n, subject) {
  if (String(v ?? '').trim().length > n) throw new ApiError(400, 'TEXT_TOO_LONG', `${subject} ${n.toLocaleString()}자까지 적을 수 있습니다.`)
}
/** 사용자 목록의 한 줄. me: 지금 로그인한 본인인가 */
// 사람은 사번으로 가리킨다(2026-12-06. 숫자 id · jobCodes 를 뺐다). roleAt · roleBy: 지금 역할을 준 권한 줄의 등록일 · 등록한 사람(서버가 넣은 면접위원 줄이면 null)
function roleBasis(u) {
  if (u.role === 'ADMIN') return { roleAt: u.roleAt || null, roleBy: u.roleBy || null }
  const d = adminDeptOf(u)
  if (d) return { roleAt: d.at, roleBy: d.by }
  return { roleAt: u.grantAt || null, roleBy: null }
}
const userView = (u) => ({ kind: 'USER', employeeNo: u.employeeNo, name: u.name, department: u.department, role: roleOf(u), adminVia: adminVia(u), hasGrant: !!liveGrant(u), ...roleBasis(u), grant: grantView(u), me: u.employeeNo === me().employeeNo })
// ---- 신입 ----
/** 올린 파일(목업은 내용을 읽지 않는다)에서 이름만 꺼내고 엑셀인지 본다 */
function excelName(form) {
  const file = form?.get?.('file')
  const name = file?.name || ''
  if (!/\.xlsx?$/i.test(name)) throw new ApiError(400, 'NOT_EXCEL', '엑셀 파일(.xlsx)만 올릴 수 있습니다.')
  return name
}
// 올린 기록(API 명세 10.2): 목록(GET)은 올린 때 · 사람만. 파일 이름 · 줄 수 · 그대로 둔 수는 올린 그때의 답(uploadResult)에만 준다.
// 화면에서 고친 횟수는 남기지 않는다. 조를 고치면 그 줄을 새로 넣으므로 올린 때 · 사람이 고친 때 · 사람이 된다(백엔드와 같다)
const uploadView = (u) => (u ? { uploadedAt: u.uploadedAt, uploadedBy: u.uploadedBy } : null)
const uploadResult = (u) => ({ ...uploadView(u), fileName: u.fileName, rows: u.rows.length, kept: u.kept || 0, unmatchedRounds: u.unmatchedRounds || 0 })
const ngRows = (table) => db.newGradTables[table]?.rows || []
// 신입의 유형 셋
const NG_TYPES = ['OPEN', 'INTERN', 'SCHOLARSHIP']
/**
 * 지원자의 유형은 기본사항의 채용차수로 지원자마다 정한다(2026-12-21 사용자 결정. API 명세 10.3). 파일의 유형 값은 보지 않는다.
 * 짝은 백엔드 newgrad-columns.yml 의 round-types 예시 값과 같다(채용차수는 숫자. 1 ~ 3 공채, 4 ~ 6 인턴, 7 ~ 9 장학생).
 * 공백은 떼고 대소문자는 가리지 않는다(채용차수는 65 · 64 처럼 오고 앞에 0 을 붙여 오지 않는다). 짝이 없거나 빈 차수는 공채로 본다.
 * (2026-12-14 ~ 12-20 에는 채용 시즌의 유형이 지원자 모두의 유형이었다)
 */
const NG_ROUND_TYPES = { OPEN: ['1', '2', '3'], INTERN: ['4', '5', '6'], SCHOLARSHIP: ['7', '8', '9'] }
const roundKey = (v) => String(v ?? '').replace(/\s+/g, '').toUpperCase()
/** 그 채용차수의 유형. 짝이 없거나 비면 null */
const typeOfRound = (round) => (roundKey(round) ? NG_TYPES.find((t) => NG_ROUND_TYPES[t].some((v) => roundKey(v) === roundKey(round))) || null : null)
const roundTypedRows = (rows) => rows.map((r) => ({ ...r, applicant_type: typeOfRound(r.recruitment_round) || 'OPEN' }))
/** 견본 지원자 파일(정보 하나)의 줄. 기본사항이면 줄마다 채용차수로 유형을 적는다 */
const seasonSampleRows = (table) => (table === 'applicant' ? roundTypedRows(NG.sampleRows(table)) : NG.sampleRows(table))
/** 기본사항에 없는 접수번호의 행 수(다른 일곱 테이블을 합쳐서) */
function orphanRows() {
  const known = new Set(ngRows('applicant').map((r) => r.applicant_no))
  return NG.APPLICANT_TABLES.filter((t) => t.key !== 'applicant').reduce((n, t) => n + ngRows(t.key).filter((r) => !known.has(r.applicant_no)).length, 0)
}
const countOf = (table, no) => ngRows(table).filter((r) => r.applicant_no === no).length
function applicantRow(r) {
  return {
    ...closedView('NEW_GRAD', r.applicant_no),
    applicantNo: r.applicant_no, name: r.name, applicantType: r.applicant_type, applyDivision: r.apply_division, jobGroup: r.job_group,
    jobCategory: r.job_category, majorField: r.major_field, applyEducation: r.apply_education,
    counts: {
      education: countOf('applicant_education', r.applicant_no), course: countOf('applicant_course', r.applicant_no),
      certificate: countOf('applicant_certificate', r.applicant_no), award: countOf('applicant_award', r.applicant_no),
      activity: countOf('applicant_activity', r.applicant_no), career: countOf('applicant_career', r.applicant_no),
      essay: countOf('applicant_essay', r.applicant_no),
    },
  }
}
// ---- 경력 ----
const exAll = (table) => db.expTables[table] || []
// 숨기는 지원자(명세 11.2. 2026-12-06): 마지막 면접일 + 30일이 오늘보다 앞이다(2026-12-29: 유형이 없는 지원자도 같다). 저장하지 않고 읽을 때 뺀다
const EXP_HIDE_DAYS = 30
function expHiddenIds() {
  const present = new Set(exAll('exp_applicant').map((a) => a.applicant_id))
  const last = new Map()
  exAll('exp_interview').forEach((r) => present.has(r.applicant_id) && String(r.interview_date) > String(last.get(r.applicant_id) || '') && last.set(r.applicant_id, r.interview_date))
  return new Set([...last].filter(([, d]) => ymdAdd(d, EXP_HIDE_DAYS) < todayYmd()).map(([id]) => id))
}
const exRows = (table) => {
  const hid = expHiddenIds()
  return hid.size ? exAll(table).filter((r) => !hid.has(r.applicant_id)) : exAll(table)
}
const exOf = (table, id) => exRows(table).filter((r) => r.applicant_id === id)

// ---- 면접일이 지난 지원자(신입 · 경력) ----
// 면접일이 지난 지원자의 정보는 고칠 수 없다(2026-11-27 사용자 결정). "지났다" = 면접일 다음 날부터(당일은 급한 수정을 할 수 있어야 한다).
// 면접이 여럿이면(경력의 HR · 기술) 마지막 면접일을 본다. 일정이 없는 지원자는 잠기지 않는다.
// 막는 것: 첨부파일 다시 추출, 다시 가져오기 · 엑셀 다시 올리기로 정보가 바뀌는 것. 질문 다시 만들기는 따로 면접 당일부터 잠긴다(questionLock).
function applicantClosed(track, id) {
  const dates = track === 'EXPERIENCED' ? exRows('exp_interview').filter((x) => x.applicant_id === id).map((x) => x.interview_date) : [ngInterviewDate(id)].filter(Boolean)
  const last = dates.sort().pop() || null
  return { closed: !!last && last < todayYmd(), date: last }
}
const closedView = (track, id) => { const c = applicantClosed(track, id); return { closed: c.closed, lastInterviewDate: c.date } }
/**
 * 새로 받은 줄(fresh)로 바꾸되, 면접일이 지난 지원자(closed)의 줄은 앞의 것(old)을 그대로 둔다. 줄의 순서는 새로 받은 순서를 따른다.
 * 돌려주는 값 { rows, kept(그대로 둔 지원자 수) }
 */
function keepClosedRows(fresh, old, idKey, closed) {
  if (!closed.size || !old?.length) return { rows: fresh, kept: 0 }
  const oldBy = new Map()
  old.forEach((r) => { if (closed.has(r[idKey])) oldBy.set(r[idKey], [...(oldBy.get(r[idKey]) || []), r]) })
  const out = []
  const done = new Set()
  fresh.forEach((r) => {
    const id = r[idKey]
    if (!oldBy.has(id)) return out.push(r)
    if (done.has(id)) return
    done.add(id)
    out.push(...oldBy.get(id))
  })
  // 새로 받은 것에는 없는 지난 지원자도 지우지 않는다
  oldBy.forEach((rows, id) => { if (!done.has(id)) out.push(...rows) })
  return { rows: out, kept: oldBy.size }
}
/** 면접 일정 받기의 마지막 기록(API 명세 11.2 lastScheduleSync. 2026-12-17: 지원자 정보 받기와 따로 돈다. 견본은 같은 때에 함께 받는다) */
function expScheduleSync() {
  const s = db.expApplicantSync
  return s ? { importId: s.importId.replace(/(\d)$/, (d) => String((Number(d) + 1) % 10)), at: s.at, by: s.by, interviews: s.interviews, scheduleAlerts: s.scheduleAlerts } : null
}
/** 가져온 지원자 정보의 상태: 정보마다 건수, 마지막으로 가져온 기록, 지원부서 목록 */
function expSyncView() {
  return {
    items: EX.EXP_TABLES.map((t) => ({ table: t.key, name: t.name, rows: exRows(t.key).length })),
    lastSync: db.expApplicantSync,
    lastScheduleSync: expScheduleSync(),
    applicantCount: exRows('exp_applicant').length,
    untypedCount: exRows('exp_applicant').filter((r) => !r.applicant_type).length,
    hiddenCount: expHiddenIds().size,
    // 마지막 불러오기에서 받은 지원자마다 한 줄(새로 받음 NEW 먼저, 그다음 건너뜀 EXISTS). 목업은 실패 · 불러오는 중을 흉내 내지 않는다
    results: (db.expSyncResults || []).filter((r) => r.result === 'NEW'), // 2026-12-07: 새로 받은 지원자만(건너뛴 수는 lastSync.existing)
    lastFailure: null,
    running: false,
  }
}
function expApplicantRow(r) {
  const edu = exOf('exp_education', r.applicant_id)
  const final = edu.find((e) => e.is_final_education === 'Y') || edu[edu.length - 1]
  const works = exOf('exp_work_career', r.applicant_id)
  const main = works.find((w) => w.is_main_career === 'Y') || works[works.length - 1]
  return {
    ...closedView('EXPERIENCED', r.applicant_id),
    applicantId: r.applicant_id, name: r.name, applicantType: r.applicant_type, applyDeptCode: r.apply_dept_code, applyDeptName: r.apply_dept_name,
    // 처음 받은 날과 그다음 날(달력 날짜로 센다. 서버와 같다. 2026-12-16 점검)
    isNew: dayOf(Date.now()) - dayOf(db.expFirstSeen?.get(r.applicant_id) ?? 0) <= 86400000,
    finalEducation: final ? { level: final.edu_level, majorName: final.major_name, integratedPhd: final.is_integrated_phd === 'Y' } : null,
    mainCareer: main ? { companyName: main.company_name, jobDuty: main.job_duty, employed: main.is_employed === 'Y' } : null,
    counts: {
      education: edu.length, work: works.length, research: exOf('exp_research_career', r.applicant_id).length,
      certificate: exOf('exp_language_cert', r.applicant_id).length, activity: exOf('exp_activity', r.applicant_id).length,
      attachment: exOf('exp_attachment', r.applicant_id).length,
    },
  }
}

// ---- 경력: 첨부파일의 글자 추출 ----
// 채용 시스템은 첨부파일을 원본(워드 · PPT · PDF · 이미지 등)으로 넘겨준다. 우리 시스템이 글자를 뽑아(워드 · PPT · PDF는 텍스트 추출, 이미지와 스캔한 PDF는 OCR) 질문 생성과 사전 리포트에 쓴다(2026-11-27 사용자 요청).
// 순서(사용자 결정): 지원자 정보 가져오기 → 첨부파일의 글자 추출 → 사전 리포트 만들기 → 질문 만들기. 화면에서는 파일마다 결과를 보고, 잘못 뽑힌 파일만 다시 추출한다.
// 파일 형식(사용자 결정): 이미지 · PDF · PPT · 워드는 꼭 되어야 하고, 그 밖의 형식도 되는 데까지 지원한다. 목업은 네 형식만 알고 나머지는 "지원하지 않는 파일 형식"으로 실패하게 둔다.
// 목업은 지원자 번호로 몇 파일에 문제(글자 적음 · 실패)를 정해 두고, 다시 추출하면 몇 초 뒤에 정상으로 바뀐다. 암호가 걸린 파일은 다시 추출해도 실패로 남는다.
const EXTRACT_RUN_MS = 3000 // 다시 추출하는 데 걸리는 시간(견본)
const EXTRACT_LOW_CHARS = 50 // 뽑힌 글자(빈칸 빼고)가 이보다 적으면 "글자 적음"(임의)
const FILE_KINDS = { docx: 'WORD', doc: 'WORD', pptx: 'PPT', ppt: 'PPT', pdf: 'PDF', jpg: 'IMAGE', jpeg: 'IMAGE', png: 'IMAGE' }
// 스캔한 PDF(글자가 그림으로 들어 있다)는 OCR로 읽는다. 견본: 여덟에 한 명의 PDF 이력서
const scannedPdf = (row, kind) => kind === 'PDF' && row.seq === 1 && (Number(String(row.applicant_id).slice(-4)) - 1) % 8 === 5
const extractMethod = (row, kind) => (kind === 'IMAGE' || scannedPdf(row, kind) ? 'OCR' : 'TEXT')
const fileKind = (name) => FILE_KINDS[String(name).split('.').pop().toLowerCase()] || 'OTHER'
// 견본의 문제: i = 지원자ID의 끝 네 자리 - 1. LOCKED(암호) · LOW(스캔한 이력서를 거의 읽지 못함) · TIMEOUT(PPT 경력기술서의 시간 초과)
// i === 8(EX-2026-0009)은 면접일이 지난 지원자다. 실패한 첨부파일이 있어도 다시 추출할 수 없는 것을 보이려고 둔다
const extractIssue = (row, kind) => {
  const i = Number(String(row.applicant_id).slice(-4)) - 1
  return kind === 'OTHER' ? 'UNSUPPORTED' : i === 33 && row.seq === 1 ? 'LOCKED' : kind === 'IMAGE' && row.seq === 1 && i % 20 === 7 ? 'LOW' : (kind === 'PPT' && row.seq === 2 && i % 30 === 12) || (i === 8 && row.seq === 2) ? 'TIMEOUT' : ''
}
const EXTRACT_REASON = {
  LOW: '이미지에서 글자를 거의 읽지 못했습니다. 해상도가 낮거나 기울어진 스캔일 수 있습니다.',
  SHORT: '뽑힌 글자가 너무 적습니다. 내용이 그림으로만 되어 있을 수 있습니다.',
  TIMEOUT: '추출 시간이 초과되어 글자를 뽑지 못했습니다.',
  LOCKED: '암호가 걸려 있어 열 수 없습니다. 채용 시스템에서 암호를 푼 파일로 바꾼 뒤 지원자 정보를 다시 가져와 주세요.',
  UNSUPPORTED: '지원하지 않는 파일 형식입니다. 워드 · PPT · PDF · 이미지는 추출할 수 있습니다.',
}
const extractKey = (id, seq) => `${id}:${seq}`
/** 그 파일의 t 시각의 추출 상태. status: OK(정상) · LOW(글자 적음) · FAILED(실패) · RUNNING(추출 중) */
function extractStateAt(row, t) {
  const kind = fileKind(row.file_name)
  const issue = extractIssue(row, kind)
  const job = db.extractJobs.get(extractKey(row.applicant_id, row.seq)) || null
  const doneAt = job ? job.startedAt + job.runMs : null
  if (job && t >= job.startedAt && t < doneAt) return { kind, job, doneAt, status: 'RUNNING', why: '' }
  const redone = !!job && t >= doneAt
  if (issue === 'LOCKED' || issue === 'UNSUPPORTED') return { kind, job, doneAt, redone, status: 'FAILED', why: issue }
  if (!redone && issue === 'TIMEOUT') return { kind, job, doneAt, redone, status: 'FAILED', why: issue }
  if (!redone && issue === 'LOW') return { kind, job, doneAt, redone, status: 'LOW', why: issue }
  return String(row.content || '').replace(/\s/g, '').length < EXTRACT_LOW_CHARS ? { kind, job, doneAt, redone, status: 'LOW', why: 'SHORT' } : { kind, job, doneAt, redone, status: 'OK', why: '' }
}
/** 첨부파일 하나(팝업의 첨부파일 탭). text: 뽑힌 글, chars: 글자 수, check: 확인이 필요한가(글자 적음 · 실패) */
function attachmentView(row, now = Date.now()) {
  const s = extractStateAt(row, now)
  const full = String(row.content || '')
  // 글자 적음의 견본: 앞의 두 줄만, 군데군데 읽지 못한 글자(□)로
  const text = s.status === 'OK' ? full : s.status === 'LOW' ? (s.why === 'SHORT' ? full : full.split('\n').slice(0, 2).join('\n').replace(/[가-힣]/g, (c, k) => (k % 3 === 1 ? '□' : c))) : ''
  return {
    // 첨부파일 ID(설계 sequences.sql): EXA + 날짜 8자리 + 번호 8자리. 견본은 다시 읽어도 같게 지원자 번호와 순번으로 번호를 정한다
    attachmentId: `EXA20261201${String(Number(String(row.applicant_id).replace(/\D/g, '').slice(-4)) * 10 + row.seq).padStart(8, '0')}`,
    seq: row.seq, docType: row.doc_type, fileName: row.file_name, fileSize: row.file_size, kind: s.kind, method: extractMethod(row, s.kind),
    status: s.status, extractionStatus: s.status, reason: EXTRACT_REASON[s.why] || '', text, chars: text.replace(/\s/g, '').length, check: s.status === 'LOW' || s.status === 'FAILED',
    round: s.job ? s.job.round : 0, reextractedBy: s.job ? s.job.by : '', extractedAt: s.redone ? iso(s.doneAt) : s.status === 'RUNNING' ? null : db.expApplicantSync?.at || null,
  }
}
/** 그 지원자의 첨부파일들. 면접일이 지난 지원자의 파일은 locked(다시 추출할 수 없다)이고 확인 필요(check)로 세지 않는다 */
const attachmentsOf = (id, now = Date.now()) => {
  const locked = applicantClosed('EXPERIENCED', id).closed
  return exOf('exp_attachment', id).map((r) => { const f = attachmentView(r, now); return { ...f, locked, issue: f.check, check: f.check && !locked } })
}
/**
 * 지원자 한 명의 첨부파일 요약(목록의 "첨부파일" 칸). state: NONE(첨부파일 없음) · RUNNING · CHECK · OK
 * locked: 면접일이 지나 다시 추출할 수 없다. 그때는 잘못 추출된 파일이 있어도 check 는 0이고 state 는 OK 다(issues 에 그 수가 남는다)
 */
function attachmentBrief(files) {
  const n = (k) => files.filter((f) => f.status === k).length
  const b = { total: files.length, ok: n('OK'), low: n('LOW'), failed: n('FAILED'), running: n('RUNNING') }
  const locked = files.some((f) => f.locked)
  const check = files.filter((f) => f.check).length
  return { ...b, locked, issues: b.low + b.failed, check, state: !b.total ? 'NONE' : b.running ? 'RUNNING' : check ? 'CHECK' : 'OK', reason: files.find((f) => f.issue)?.reason || '' }
}
/** 첨부파일 전체의 요약(오른쪽 카드 "첨부파일 추출") */
function attachmentSummary() {
  const now = Date.now()
  const sum = { total: 0, byStatus: { OK: 0, LOW: 0, FAILED: 0, RUNNING: 0 }, byMethod: { TEXT: 0, OCR: 0 }, check: 0, running: 0, noFile: 0, locked: 0, lockedIssues: 0, lastExtractAt: db.expApplicantSync?.at || null }
  exRows('exp_applicant').forEach((a) => {
    const files = attachmentsOf(a.applicant_id, now)
    files.forEach((f) => {
      sum.total += 1
      sum.byStatus[f.status] += 1
      sum.byMethod[f.method] += 1
    })
    const b = attachmentBrief(files)
    if (b.state === 'CHECK') sum.check += 1
    if (b.state === 'RUNNING') sum.running += 1
    if (b.state === 'NONE') sum.noFile += 1
    // 면접일이 지나 잠긴 지원자 수와, 그 가운데 잘못 추출된 파일이 남아 있는 지원자 수
    if (b.locked) sum.locked += 1
    if (b.locked && b.issues) sum.lockedIssues += 1
  })
  return sum
}
const startExtractJob = (id, seq, delay = 0) => {
  const key = extractKey(id, seq)
  db.extractJobs.set(key, { round: (db.extractJobs.get(key)?.round || 0) + 1, startedAt: Date.now(), runMs: EXTRACT_RUN_MS + delay, by: me().name })
}
/** 지원자 한 명의 첨부파일을 다시 추출한다. seq 를 주면 그 파일(정상이어도), 안 주면 확인이 필요한 파일 모두. 돌려주는 값: 다시 추출을 건 파일 수 */
function reextractAttachments(id, seq) {
  if (applicantClosed('EXPERIENCED', id).closed) throw new ApiError(409, 'APPLICANT_CLOSED', '면접일이 지난 지원자의 정보는 고칠 수 없습니다.')
  const files = attachmentsOf(id)
  if (seq) {
    const f = files.find((x) => x.seq === Number(seq))
    if (!f) throw new ApiError(404, 'ATTACHMENT_NOT_FOUND', '첨부파일을 찾을 수 없습니다.')
    if (f.status === 'RUNNING') throw new ApiError(409, 'EXTRACT_RUNNING', '이미 추출하는 중입니다.')
    startExtractJob(id, f.seq)
    return 1
  }
  const targets = files.filter((f) => f.check)
  if (!targets.length) throw new ApiError(409, 'EXTRACT_NOTHING', '다시 추출할 첨부파일이 없습니다.')
  targets.forEach((f) => startExtractJob(id, f.seq))
  return targets.length
}
/** 확인이 필요한 첨부파일 모두를 다시 추출한다. 돌려주는 값 { applicants, files } */
function reextractCheckAttachments() {
  let applicants = 0
  let count = 0
  exRows('exp_applicant').forEach((a) => {
    const targets = attachmentsOf(a.applicant_id).filter((f) => f.check)
    if (!targets.length) return
    targets.forEach((f) => startExtractJob(a.applicant_id, f.seq, Math.min(applicants, 20) * 300))
    applicants += 1
    count += targets.length
  })
  if (!applicants) throw new ApiError(409, 'EXTRACT_NOTHING', '다시 추출할 첨부파일이 없습니다.')
  return { applicants, files: count }
}
/**
 * 질문을 만든 때(generatedAt)를 기준으로 첨부파일이 질문에 쓰였는지를 본다(경력만).
 * missing: 그때 추출에 실패해 쓰지 못했고 지금도 쓸 수 없는 문서 → "첨부파일 없이 만듦"
 * changed: 질문을 만든 뒤에 다시 추출되어 결과가 달라진 문서(글이 같으면 세지 않는다. 2026-12-16) → "첨부파일의 추출 내용이 바뀌었습니다. 질문을 다시 만들까요?"
 */
function attachmentUse(id, generatedAt) {
  if (!generatedAt) return { missing: [], changed: [] }
  const g = new Date(generatedAt).getTime()
  const now = Date.now()
  const missing = []
  const changed = []
  exOf('exp_attachment', id).forEach((row) => {
    const then = extractStateAt(row, g)
    const cur = extractStateAt(row, now)
    if (cur.redone && cur.doneAt > g && cur.status !== 'FAILED' && cur.status !== then.status) changed.push(row.doc_type)
    else if (then.status === 'FAILED' || (then.status === 'RUNNING' && cur.status === 'FAILED')) missing.push(row.doc_type)
  })
  return { missing, changed }
}

// ---- 경력: 면접 일정, AI 리포트 · 메일 작업(job) ----
// 리포트 만들기와 메일 보내기는 화면에서 누르는 일이 아니라 서버의 자동 작업이다. 실패하면 서버가 다시 시도한다(2026-11-27 사용자 결정).
// 목업은 작업마다 "언제 시작해 몇 번 실패하는지"를 정해 두고, 지금 시각으로 상태를 계산한다. 그래서 화면을 열어 두면 실패 → 다시 시도 → 완료로 넘어간다.
const EXP_JOB_MAX = 3 // 한 작업을 시도하는 횟수(임의). 모두 실패하면 "실패"로 남는다
const EXP_GAP = 10 * 60 * 1000 // 실패한 뒤 다시 시도할 때까지(임의 10분). 견본 몇 건은 눈으로 볼 수 있게 짧게 둔다
const expIvAt = (r, time) => new Date(`${r.interview_date}T${time}:00`).getTime()
/**
 * 면접 방의 지금 상태. CREATED(시작 전) · LIVE(진행 중) · ENDED(끝남)
 * 면접 방에서 "면접 시작" · "면접 종료"를 눌렀으면 그 시각이 먼저다. 아무도 누르지 않은 면접은 견본이므로 면접 시간으로 정한다
 * (시작 시각이 되면 다른 면접위원이 시작한 것으로, 끝 시각이 지나면 끝난 것으로 본다).
 */
function expRoomState(r, now) {
  const room = db.expRooms.get(r.interview_id)
  const startAt = expIvAt(r, r.start_time)
  const endAt = expIvAt(r, r.end_time)
  if (room?.endedAt) return { status: 'ENDED', startedAt: room.startedAt ?? startAt, endedAt: room.endedAt, by: room.endedBy }
  if (room?.startedAt) return { status: 'LIVE', startedAt: room.startedAt, endedAt: null, by: room.startedBy }
  if (now >= endAt) return { status: 'ENDED', startedAt: startAt, endedAt: endAt, by: '' }
  if (now >= startAt) return { status: 'LIVE', startedAt: startAt, endedAt: null, by: '' }
  return { status: 'CREATED', startedAt: null, endedAt: null, by: '' }
}
const expIvStatus = (r, now) => ({ ENDED: 'DONE', LIVE: 'IN_PROGRESS', CREATED: 'SCHEDULED' })[expRoomState(r, now).status]
const expApplicantRef = (id) => {
  const a = exRows('exp_applicant').find((x) => x.applicant_id === id)
  return { applicantId: id, name: a?.name || '', applicantType: a?.applicant_type || null, applyDeptCode: a?.apply_dept_code || '', applyDeptName: a?.apply_dept_name || '' }
}
/** 면접 일정의 한 줄 */
const expInterviewRow = (r, now) => ({
  interviewId: r.interview_id, applicant: expApplicantRef(r.applicant_id), interviewType: r.interview_type,
  // 면접 일정의 면접 종류 코드로 그 유형의 면접 종류를 찾는다(2026-11-27 사용자 결정: 채용 시스템이 면접 종류 코드를 준다고 가정). 없거나 한 번도 쓰지 않은 것이면 kindMissing
  ...expKindOf(r),
  matchStatus: 'MATCHED', // 견본의 일정은 모두 맞춰진다(API 명세 11.2)
  date: r.interview_date, startTime: r.start_time, endTime: r.end_time, scheduledAt: new Date(expIvAt(r, r.start_time)).toISOString(), endedAt: new Date(expRoomState(r, now).endedAt ?? expIvAt(r, r.end_time)).toISOString(),
  room: r.room_name, interviewers: r.interviewers.map((v) => ({ employeeNo: v.employee_no, name: v.name, department: v.dept_name, knoxId: v.employee_no, attended: attendedOf(`EXP:${r.interview_id}`, r.interviewers.map((x) => x.employee_no), r.interview_date, v.employee_no, expIvStatus(r, now) !== 'SCHEDULED') })), // 사람 ID 가 녹스아이디다(백엔드와 같다. 2026-12-19)
  status: expIvStatus(r, now),
})

// ---- 면접 방의 참석 · 접속 중(API 명세 12.1 "접속 중". 2026-12-18) ----
// 진짜 서버는 일정 줄의 참석 여부(ATND_YN)와 마지막 참석 일시(LAST_ATND_DT)로 답한다. 모의 서버는 메모리에 둔다(새로 고치면 처음으로 돌아간다).
const PRESENCE_ONLINE_SECONDS = 60
/** 그 방의 기록. 면접일인 방을 처음 볼 때 견본을 넣는다: 나 말고 첫 면접위원은 접속 중(계속), 그다음 면접위원은 참석(자리 비움) */
function presenceRoom(key, members, date) {
  if (!db.presence.has(key)) {
    const room = new Map()
    if (date === todayYmd()) {
      const others = members.filter((no) => no !== me().employeeNo)
      if (others[0]) room.set(others[0], { attended: true, lastAt: Date.now(), sim: true })
      if (others[1]) room.set(others[1], { attended: true, lastAt: Date.now() - 20 * 60000, sim: false })
    }
    db.presence.set(key, room)
  }
  return db.presence.get(key)
}
/** 관리자 일정 응답의 attended: 면접일에 그 방에 들어왔는가. 견본에서 지난 면접(done)은 모두 들어온 것으로 본다 */
function attendedOf(key, members, date, employeeNo, done) {
  if (!date || date > todayYmd()) return false
  if (date < todayYmd()) return !!done
  return !!presenceRoom(key, members, date).get(employeeNo)?.attended
}
/** 면접일이면 내 참석을 남긴다(경력: 방 열기, 신입: presence · enter). seen: "지금 있다"도 함께 남긴다 */
function markPresence(key, members, date, seen) {
  if (date !== todayYmd()) return
  const room = presenceRoom(key, members, date)
  const mine = room.get(me().employeeNo) || { attended: false, lastAt: 0, sim: false }
  room.set(me().employeeNo, { attended: true, lastAt: seen ? Date.now() : mine.lastAt, sim: false })
}
/** presence 의 응답: { onlineSeconds, interviewers[{ employeeNo, name, attended, online, me }] }(녹스아이디 순). 면접일이 아니면 모두 online: false */
function presenceView(key, people, date) {
  const today = date === todayYmd()
  const room = today ? presenceRoom(key, people.map((p) => p.employeeNo), date) : new Map()
  const now = Date.now()
  return {
    onlineSeconds: PRESENCE_ONLINE_SECONDS,
    interviewers: [...people].sort((a, b) => String(a.employeeNo).localeCompare(String(b.employeeNo))).map((p) => {
      const x = room.get(p.employeeNo)
      const online = !!x?.attended && (x.sim || now - x.lastAt < PRESENCE_ONLINE_SECONDS * 1000)
      return { employeeNo: p.employeeNo, name: p.name || '-', attended: !!x?.attended, online, me: p.employeeNo === me().employeeNo }
    }),
  }
}
/** 신입 "모두 다시 만들기" 예약: 면접 종류 코드(고르지 않았으면 '') → 예약. 시즌마다 따로(db.ngRegenPlan) */
const ngPlans = () => (db.ngRegenPlan ||= {})
const ngPresenceKey = (type, code) => `NG:${db.ngActive}:${type}:${code}`

/**
 * 자동 작업 하나의 지금 상태. spec: { startAt, runMs, gapMs, fails[실패한 시도의 오류 글] }
 * 상태: PENDING(시작 전) · RUNNING(하는 중) · RETRY(실패해서 다시 시도를 기다림) · SUCCEEDED(끝남) · FAILED(정한 횟수를 모두 실패)
 */
function runJob(spec, now) {
  const none = { status: 'PENDING', attempts: 0, doneAt: null, error: '', nextRetryAt: null }
  if (spec.startAt == null || now < spec.startAt) return none
  const fails = spec.fails || []
  for (let i = 0; i < EXP_JOB_MAX; i++) {
    const end = spec.startAt + i * (spec.runMs + spec.gapMs) + spec.runMs
    if (now < end) return { ...none, status: 'RUNNING', attempts: i + 1, error: i ? fails[i - 1] : '' }
    if (i >= fails.length) return { ...none, status: 'SUCCEEDED', attempts: i + 1, doneAt: end }
    if (i === EXP_JOB_MAX - 1) return { ...none, status: 'FAILED', attempts: i + 1, error: fails[i] }
    if (now < end + spec.gapMs) return { ...none, status: 'RETRY', attempts: i + 1, error: fails[i], nextRetryAt: end + spec.gapMs }
  }
  return none
}
const iso = (ms) => (ms ? new Date(ms).toISOString() : null)

/** 가져올 때 면접마다 작업의 견본을 정한다. 가져온 때에 이미 끝난 면접 가운데 몇 건에 실패 · 다시 시도를 넣는다 */
function buildExpJobs(syncAt) {
  const jobs = new Map()
  const rows = exRows('exp_interview')
  rows.forEach((r) => jobs.set(r.interview_id, { report: { startAt: expIvAt(r, r.end_time), runMs: 40000, gapMs: EXP_GAP, fails: [] }, mails: r.interviewers.map(() => ({ startAt: null, runMs: 5000, gapMs: EXP_GAP, fails: [] })) }))
  const ended = rows.filter((r) => expIvStatus(r, syncAt) === 'DONE').sort((a, b) => expIvAt(a, a.end_time) - expIvAt(b, b.end_time))
  const of = (k) => (ended[k] ? jobs.get(ended[k].interview_id) : null)
  // 리포트를 한 번 실패하고 곧 다시 시도한다(35초 뒤 다시 시작 → 20초 뒤 완료)
  if (of(3)) Object.assign(of(3).report, { startAt: syncAt - 25000, runMs: 20000, gapMs: 40000, fails: ['Agent 를 호출할 수 없습니다: /internal/v1/reports'] })
  // 리포트를 한 번 실패한 뒤 다시 만들어 끝났다(지난 일)
  if (of(7)) of(7).report.fails = ['Agent 를 호출할 수 없습니다: /internal/v1/reports']
  // 메일 한 통이 세 번 모두 실패했다(주소가 없어 다시 해도 안 된다) → 확인 필요
  if (of(10)) of(10).mails[1].fails = Array(EXP_JOB_MAX).fill('받는 사람의 메일 주소가 없습니다(사내 사람 정보).')
  // 메일 한 통이 한 번 실패하고 곧 다시 시도한다(44초 뒤 다시 시작 → 6초 뒤 완료)
  if (of(15)) Object.assign(of(15).mails[0], { startAt: syncAt - 12000, runMs: 6000, gapMs: 50000, fails: ['메일 서버가 응답하지 않았습니다.'] })
  // 리포트를 지금 만들고 있다(25초 뒤 완료)
  if (of(20)) Object.assign(of(20).report, { startAt: syncAt - 5000, runMs: 30000 })
  return jobs
}
/** 그 면접의 리포트 · 메일 작업의 지금 상태. 메일은 리포트가 만들어진 2초 뒤에 시작한다 */
function expJobState(r, now) {
  // 리포트를 만들지 않는 면접: 맞는 에이전트가 없거나, 에이전트의 사용 여부가 N이거나, 면접 AI 사용 여부가 N이다(녹음이 없어 리포트를 만들 수 없다).
  // 에이전트 화면의 안내("꺼져 있으면 AI 리포트를 만들지 않습니다")와 같게 맞춘다. 메일도 보내지 않는다
  const a = expAgentOf(r)
  const skipReason = !a ? 'NO_AGENT' : !a.enabled ? 'AGENT_OFF' : !a.liveEnabled ? 'LIVE_OFF' : ''
  if (skipReason) {
    const skipped = { status: 'SKIPPED', attempts: 0, doneAt: null, error: '', nextRetryAt: null, skipReason }
    return { report: skipped, mails: r.interviewers.map(() => skipped), mail: { total: r.interviewers.length, sent: 0, failed: 0, retrying: 0 }, state: 'SKIPPED' }
  }
  const j = db.expJobs.get(r.interview_id)
  // 면접 방에서 끝낸 면접은 끝낸 그때 리포트를 만들기 시작한다
  const closedAt = db.expRooms.get(r.interview_id)?.endedAt
  const report = runJob(closedAt ? { ...j.report, startAt: closedAt } : j.report, now)
  const mails = j.mails.map((m) => runJob({ ...m, startAt: m.startAt ?? (report.status === 'SUCCEEDED' ? report.doneAt + 2000 : null) }, now))
  const sent = mails.filter((m) => m.status === 'SUCCEEDED').length
  const failed = mails.filter((m) => m.status === 'FAILED').length
  // 확인 필요: 정한 횟수를 모두 실패한 작업이 있다 / 완료: 리포트와 메일이 모두 끝났다 / 그 밖은 진행 중(다시 시도를 기다리는 것 포함)
  const state = report.status === 'FAILED' || failed ? 'CHECK' : report.status === 'SUCCEEDED' && sent === mails.length ? 'DONE' : 'RUNNING'
  return { report, mails, mail: { total: mails.length, sent, failed, retrying: mails.filter((m) => m.status === 'RETRY' || (m.status === 'RUNNING' && m.attempts > 1)).length }, state }
}
const jobView = (j) => ({ status: j.status, attempts: j.attempts, maxAttempts: EXP_JOB_MAX, doneAt: iso(j.doneAt), error: j.error, nextRetryAt: iso(j.nextRetryAt), skipReason: j.skipReason || '' })
/** 면접 평가 목록의 한 줄(끝난 면접) */
function expReportRow(r, now) {
  const s = expJobState(r, now)
  const row = expInterviewRow(r, now)
  return { interviewId: row.interviewId, applicant: row.applicant, interviewType: row.interviewType, interviewTypeName: row.interviewTypeName, scheduledAt: row.scheduledAt, endedAt: row.endedAt, room: row.room, report: jobView(s.report), mail: s.mail, state: s.state }
}
/** 면접 전에 만든 핵심 검증사항(질문 유형마다 하나)이 면접에서 확인됐는가(API 명세 11.2 의 checks). 견본: 확인됨 · 일부 확인 · 확인 안 됨을 차례로. 설명(finding)은 Agent 가 주지 않아 비어 있고 따온 답변만 있다 */
const CHECK_SAMPLES = [
  { status: 'CONFIRMED', finding: '', quote: '그때 제가 맡은 부분은 일정 조율과 결과 정리였습니다.' },
  { status: 'PARTIAL', finding: '', quote: '팀에서 같이 정해서 진행했습니다.' },
  { status: 'NOT_CONFIRMED', finding: '', quote: null },
]
const expReportChecks = (r) => [...new Set(expQuestionsFor(r).questions.filter((q) => q.checkPoint).map((q) => q.typeName))]
  .map((name, i) => ({ title: kindPoint(name).title, typeName: name, ...CHECK_SAMPLES[i % 3] }))
/** 그 면접의 에이전트와 AI 리포트(작업 상태 + 만든 모델 + 내용). 내용은 만들어진 뒤에만 있고, 리포트 항목은 그 에이전트의 리포트 작성 기준을 따른다 */
function expReportBody(r, s) {
  const a = expAgentOf(r)
  const setting = a ? reportOf(a) : null
  return {
    agent: agentBrief(a),
    report: {
      ...jobView(s.report), model: '', // Agent 가 모델 이름을 알려 주지 않는다
      // 모든 면접위원의 질문을 참고한다(basis. 2026-11-27 사용자 결정). 
      content: s.report.status === 'SUCCEEDED' && setting ? (() => { const basis = expReportBasis(r); return { ...EX.expReportSample(r.applicant_id, setting.items, setting.include), checks: expReportChecks(r), basis } })() : null,
    },
  }
}

// ---- 경력: HR면접은 기술면접 뒤에 만든다(API 명세 11.3. 2026-12-21) ----
/**
 * 그 면접 종류의 자료(면접 종류별 리포트 · 질문)가 기다리는 면접 종류의 코드. 지금은 인성 면접(HR면접)이 기술면접을 기다릴 때 'TECH', 아니면 null.
 * 기다리는 때: 기술면접 일정이 있고, 끝나지 않았고(예정한 끝 시각도 지나지 않았고), HR면접 일정이 없거나 기술면접보다 뒤다.
 * 모의 서버는 기술면접이 끝난 뒤에도 그 AI 리포트 작업이 끝날 때까지는 기다리는 것으로 둔다(리포트가 끝나야 HR면접 것을 만든다).
 */
function expWaitingFor(id, interviewType) {
  if (interviewType !== 'HR') return null
  const rows = exRows('exp_interview').filter((x) => x.applicant_id === id)
  const job = rows.find((x) => x.interview_type === 'TECH')
  if (!job) return null
  const hr = rows.find((x) => x.interview_type === 'HR')
  if (hr && expIvAt(hr, hr.start_time) <= expIvAt(job, job.start_time)) return null
  const now = Date.now()
  if (expRoomState(job, now).status !== 'ENDED') return now < expIvAt(job, job.end_time) ? 'TECH' : null
  return ['PENDING', 'RUNNING', 'RETRY'].includes(expJobState(job, now).report.status) ? 'TECH' : null
}
/**
 * 인성 면접(HR면접)에 붙이는 앞 면접의 결과(API 명세 11.3 previousInterview): 그 지원자의 끝난 기술면접 AI 리포트의 요약. 리포트가 없으면 null.
 * 견본: 리포트의 항목마다 잘한 점 → strengths, 부족한 점 → concerns(다섯 줄까지), 다음 면접에서 확인할 점 nextRoundChecks 는 정해 둔 두 줄. 면접위원 이름과 평가는 없다
 */
function expPreviousInterview(id) {
  const job = exRows('exp_interview').find((x) => x.applicant_id === id && x.interview_type === 'TECH')
  if (!job) return null
  const now = Date.now()
  if (expIvStatus(job, now) !== 'DONE') return null
  const content = expReportBody(job, expJobState(job, now)).report.content
  if (!content) return null
  const row = expInterviewRow(job, now)
  const lines = (key) => [...new Set(content.items.map((x) => x[key]).filter(Boolean))].slice(0, 5)
  return { interviewType: 'TECH', interviewTypeName: row.interviewTypeName, endedAt: row.endedAt, headline: '', strengths: lines('good'), concerns: lines('weak'), nextRoundChecks: ['성과에서 본인이 직접 맡은 부분을 사례 하나로 다시 확인해 주세요.', '입사한 뒤 처음 맡을 일을 어떻게 준비할지 구체적으로 물어봐 주세요.'] }
}

// ---- 면접위원 > 경력 면접 상세: 사전 리포트, 준비된 질문(내가 다시 만든 질문 포함) ----
/** 내가 면접위원인 경력 면접. 아니면 404 */
function myExpInterview(id) {
  const no = me().employeeNo
  const r = exRows('exp_interview').find((x) => x.interview_id === id && x.interviewers.some((v) => v.employee_no === no))
  if (!r) throw new ApiError(404, 'MY_INTERVIEW_NOT_FOUND', '내가 면접위원인 면접이 아닙니다.')
  return r
}
/** 면접 방 · 방 질문 목록 · 꼬리 질문 채택에서 쓰는 면접(API 명세 17장): 없는 면접은 404 INTERVIEW_NOT_FOUND, 면접위원이 아니면 403 */
function roomExpInterview(id) {
  const r = exRows('exp_interview').find((x) => x.interview_id === id)
  if (!r) throw new ApiError(404, 'INTERVIEW_NOT_FOUND', '면접을 찾을 수 없습니다.')
  if (!r.interviewers.some((v) => v.employee_no === me().employeeNo)) throw new ApiError(403, 'FORBIDDEN', '이 면접의 면접위원이 아닙니다.')
  return r
}
const ym = (d) => String(d || '').slice(0, 7)
const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7))
/**
 * 사전 리포트를 마지막으로 다시 만든 기록. 관리자가 질문을 다시 만들면 사전 리포트도 함께 다시 만든다(2026-11-27 사용자 결정).
 * 그 지원자의 질문 다시 만들기 작업 가운데 가장 늦게 끝난 것을 본다. 없으면 null(처음 만든 그대로).
 */
function briefRedo(track, id) {
  const now = Date.now()
  let last = null
  ;[...db.questionJobs].forEach(([key, job]) => {
    if (!key.startsWith(`${track}:${id}:`)) return
    const doneAt = job.startedAt + job.runMs
    if (doneAt <= now && (!last || doneAt > last.doneAt)) last = { doneAt, by: job.by }
  })
  // 사전 리포트만 다시 만든 것(2026-12-09)도 본다
  const bj = db.briefJobs.get(`${track}:${id}`)
  if (bj && bj.startedAt + bj.runMs <= now && (!last || bj.startedAt + bj.runMs > last.doneAt)) last = { doneAt: bj.startedAt + bj.runMs, by: bj.by }
  return last
}
/** 사전 리포트만 다시 만드는 중인가(2026-12-09) */
const briefJobRunning = (track, id) => { const bj = db.briefJobs.get(`${track}:${id}`); return !!bj && bj.startedAt + bj.runMs > Date.now() }
/** 팝업에 붙이는 사전 리포트의 기록. stale: 사전 리포트를 만든 뒤에 다시 추출된 첨부파일이 있다(경력) */
function briefInfo(track, id) {
  const redo = briefRedo(track, id)
  const at = redo ? redo.doneAt : 0
  const now = Date.now()
  const changed = track === 'EXPERIENCED' ? exOf('exp_attachment', id).filter((row) => { const s = extractStateAt(row, now); return s.redone && s.doneAt > at && s.status !== 'FAILED' }).map((row) => row.doc_type) : []
  // 경력은 사전 리포트의 상태도 준다(API 명세 11.2). 목업의 사전 리포트는 늘 만들어져 있다
  const state = track === 'EXPERIENCED' ? { status: briefJobRunning(track, id) ? 'RUNNING' : 'SUCCEEDED', generatedAt: redo ? iso(redo.doneAt) : db.expApplicantSync?.at || null, attempts: 1, maxAttempts: 3, nextRetryAt: null, showingPrevious: false, needsRegeneration: false, regenerationCause: null, reason: '', missingAttachments: exOf('exp_attachment', id).filter((row) => extractStateAt(row, at).status === 'FAILED').map((row) => row.file_name) } : {}
  return { regeneratedAt: redo ? iso(redo.doneAt) : null, regeneratedBy: redo ? redo.by : '', changedAttachments: changed, stale: changed.length > 0, status: briefJobRunning(track, id) ? 'RUNNING' : 'SUCCEEDED', ...state }
}
/**
 * 팝업에 사전 리포트의 잠금과 briefChanged 를 붙인다(API 명세 10.2 · 11.2. 2026-12-09).
 * 잠금: 면접일이 지난 지원자이거나, 질문이 잠긴 면접 종류가 있을 때. 신입만 다시 만들 수 있는(잠기지 않았고 쓰는) 면접 종류가 하나라도 남으면 잠기지 않는다(경력은 하나라도 잠기면 잠긴다). briefChanged: 사전 리포트만 다시 만든 뒤에 질문을 다시 만들지 않았다
 */
function withBriefLock(track, id, d) {
  const lockedSets = d.interviews.filter((x) => x.locked)
  const dates = lockedSets.map((x) => x.interviewDate).filter(Boolean).sort()
  d.briefInfo = { ...d.briefInfo, locked: !!d.applicant.closed || (lockedSets.length > 0 && (track !== 'NEW_GRAD' || !d.interviews.some((x) => !x.locked && !x.kindOff))), lockedDate: dates[0] || null }
  const bj = db.briefJobs.get(`${track}:${id}`)
  d.interviews = d.interviews.map((x) => {
    const job = db.questionJobs.get(questionKey(track, id, x.interviewType))
    // 새 사전 리포트가 다 만들어진 뒤부터(서버도 끝난 리포트만 '지금 쓰는 것'으로 본다)
    const out = { ...x, briefChanged: !!bj && bj.startedAt + bj.runMs <= Date.now() && !!x.questions.length && (!job || job.startedAt < bj.startedAt) }
    // 경력도 2026-12-15 부터 같은 순서로 만든다(API 명세 11.2. 첫 질문 지수 · 예상 답변 유형 · 평가 가이드 포함). 사전 리포트도 질문도 둘 다 새 Agent 모양이다(2026-12-24)
    return withKindSummary(out, out.status === 'RUNNING' || (bj && Date.now() < bj.startedAt + bj.runMs), d.brief, track !== 'EXPERIENCED')
  })
  return d
}
/**
 * 면접 종류별 리포트(요약 + 확인할 점)와 질문마다의 확인할 점(API 명세 10.2. 2026-12-14, 경력 11.2. 2026-12-15).
 * 견본: 대체 질문이 아닌 질문의 질문 유형마다 요약 한 칸 + 확인할 점 하나. 사전 리포트를 다시 만드는 동안은 이것도 만드는 중이다.
 */
const kindPoint = (name) => ({ title: `${name}: 본인이 한 범위`, detail: '이 유형과 관계있는 경험에서 본인이 직접 맡은 일과 그 결과를 확인합니다.' })
// 질문의 부가 값(API 명세 10.2 · 11.2 rationale. 2026-12-24): 신입 · 경력 모두 새 Agent 가 만든 모양이다. 선정 근거가 있고 예상 답변 유형은 없으며 평가 가이드는 한 문단.
// 첫 질문 지수는 경력에만 있다(질문 글로 정한다: 다시 읽어도 같게). 대체 질문에는 아무것도 없다
const kindScore = (q) => 40 + ([...q.text].reduce((n, c) => n + c.charCodeAt(0), 0) % 56)
const kindExtra = (q, newGrad = false) => (q.fallback ? { rationale: null, firstScore: null, answerTypes: [], guide: [] } : {
  rationale: `지원서에 이 질문 유형(${q.typeName})과 관계있는 경험을 적었지만 본인이 맡은 범위가 드러나지 않아, 직접 한 일과 그 결과를 확인하려고 골랐습니다.`,
  firstScore: newGrad ? null : kindScore(q), answerTypes: [],
  guide: ['좋은 답변은 본인이 직접 한 일과 판단 근거를 설명하고 결과를 숫자나 사실로 말합니다. 미흡한 답변은 팀 성과만 말하고 본인이 한 범위가 드러나지 않습니다.'] })
// 경력의 핵심 이력(API 명세 11.2 · 18.5. 2026-12-24): 그 지원자의 근무경력 · 연구경력 줄에서 만든다
const expKeyCareers = (brief) => (brief?.history || []).filter((h) => ['근무경력', '연구경력'].includes(h.label)).slice(0, 3).map((h) => {
  const p = h.text.split(' · ')
  // 요약에는 기간 글(2016-07 ~ …)을 빼고 한 일만 둔다: 근무경력은 "회사 · 직무 · 기간 · 맡은 일", 연구경력은 "기관 · 제목(기간)"
  const body = (h.label === '근무경력' ? p.slice(3) : p.slice(1)).join(' · ').replace(/\(\d{4}-\d{2} ~ [^()]*\)$/, '') || h.text
  return { title: p.slice(0, h.label === '근무경력' ? 2 : 1).join(' '), summary: `${body.replace(/\.$/, '')}. 본인이 맡은 범위와 결과는 면접에서 확인이 필요합니다.`, evidence: [{ source: `${h.label} > ${p[0]}`, quote: p[p.length - 1] }] }
})
// 신입의 핵심 이력: 그 지원자의 대내외활동 · 경력 줄에서 만든다(모두에게 같은 견본을 주지 않는다. 2026-12-30)
const ngKeyCareers = (brief, max) => (brief?.history || []).filter((h) => ['대내외활동', '경력'].includes(h.label)).slice(0, max).map((h) => {
  const [head, ...rest] = h.text.split(' · ')
  const title = head.replace(/\(.*\)$/, '')
  const body = rest.join(' · ') || head
  return { title, summary: `${body.replace(/\.$/, '')}. 본인이 맡은 범위와 결과는 면접에서 확인이 필요합니다.`, evidence: [{ source: `${h.label === '경력' ? '경력사항' : h.label} > ${title}`, quote: body }] }
})
// 신입 · 경력 모두 새 Agent 가 만든 모양이다(API 명세 10.2 · 11.2 · 18장. 2026-12-24): 핵심 이력 keyCareers 와 검증해야 할 내용 verificationItems. career 는 없고 items 는 검증해야 할 내용을 옮긴 것(summary 는 빈 글)
function withKindSummary(x, running, brief, newGrad = false) {
  const made = x.questions.filter((q) => !q.fallback)
  const point = kindPoint
  const items = [...new Map(made.map((q) => [q.typeName, { questionTypeId: typeIdOfQuestion(q.id) || null, questionTypeName: q.typeName, summary: '', sources: q.basis.length ? q.basis : ['자기소개서.내용'], checkPoint: point(q.typeName) }])).values()]
  const careers = newGrad ? ngKeyCareers(brief, isJobKind(x.interviewType) ? 2 : 3) : expKeyCareers(brief)
  const kindSummary = { status: running ? 'RUNNING' : made.length ? 'SUCCEEDED' : 'NONE', generatedAt: made.length ? x.generatedAt : null, reason: '', career: null,
    keyCareers: made.length ? careers : [],
    // 검증해야 할 내용: 핵심 이력이 있으면 그 이력에서 무엇이 드러나지 않았는지를 적는다(유형마다 같은 글이 되풀이되지 않게)
    verificationItems: items.map((it, i) => {
      const c = careers.length ? careers[i % careers.length] : null
      return { questionTypeId: it.questionTypeId, questionTypeName: it.questionTypeName, issue: c ? `${c.title}에서 본인이 맡은 범위` : it.checkPoint.title,
        reason: c ? '지원서에 한 일은 적혀 있지만 본인이 직접 정한 것과 그 결과가 드러나지 않습니다. 맡은 일과 판단 근거를 확인합니다.' : it.checkPoint.detail, priority: i + 1, evidence: c ? c.evidence : [] }
    }),
    items }
  const questions = x.questions.map((q) => ({ ...q, checkPoint: q.fallback ? null : point(q.typeName), ...kindExtra(q, newGrad) }))
  return { ...x, kindSummary, questions }
}
/** 경력 지원자 정보(테이블 7개)로 만든 사전 리포트 */
function expBrief(applicantId) {
  // 사전 리포트는 만든 때의 첨부파일 추출 결과를 담는다. 그 뒤에 다시 추출해도 질문을 다시 만들기 전에는 바뀌지 않는다
  const madeAt = briefRedo('EXPERIENCED', applicantId)?.doneAt || 0
  const a = exRows('exp_applicant').find((x) => x.applicant_id === applicantId)
  if (!a) return null
  const edus = exOf('exp_education', applicantId)
  const final = edus.find((e) => e.is_final_education === 'Y') || edus[edus.length - 1]
  const works = exOf('exp_work_career', applicantId)
  const main = works.find((w) => w.is_main_career === 'Y') || works[works.length - 1]
  const research = exOf('exp_research_career', applicantId)
  const certs = exOf('exp_language_cert', applicantId)
  const acts = exOf('exp_activity', applicantId)
  const docs = exOf('exp_attachment', applicantId)
  const short = works.filter((w) => w.leave_date && monthsBetween(w.join_date, w.leave_date) < 24).length
  const checks = []
  if (short >= 2) checks.push(`재직 기간이 2년에 못 미치는 회사가 ${short}곳 있습니다. 옮긴 이유와 기준을 확인해 주세요.`)
  if (!works.length) checks.push('근무경력이 없습니다. 연구에서 본인이 맡은 부분과 현업에 바로 쓸 수 있는 점을 확인해 주세요.')
  if (main?.is_employed === 'Y') checks.push('지금 재직 중입니다. 맡고 있는 일을 어떻게 마무리할지와 입사할 수 있는 때를 확인해 주세요.')
  if (works.some((w) => w.work_country !== '대한민국')) checks.push('해외 근무 경력이 있습니다. 그곳에서 맡은 역할을 확인해 주세요.')
  const eduLines = edus.map((e) => ({ label: '학력', text: `${e.edu_level}${e.is_integrated_phd === 'Y' ? '(석박사통합)' : ''} · ${e.school_name} ${e.major_name} · ${ym(e.admission_date)} ~ ${ym(e.graduation_date)}${e.lab_name ? ` · ${e.lab_name}` : ''}` }))
  return {
    headline: `${final ? `${final.edu_level} · ${final.major_name}` : '학력 없음'} · ${main ? `${main.company_name} ${main.job_duty}` : '근무경력 없음'}`,
    points: [
      works.length ? `근무경력 ${works.length}곳. 대표 경력은 ${main.company_name}의 ${main.job_duty}${main.is_employed === 'Y' ? '(재직 중)' : ''}` : '근무경력 없이 학위 과정에서 연구했습니다',
      research.length ? `연구 ${research.length}건: ${research[0].research_title}` : `맡은 일: ${main.responsibilities}`,
      certs.length ? `어학 · 자격: ${certs.map((c) => [c.cert_name, c.grade_score].filter(Boolean).join(' ')).join(', ')}` : '어학 · 자격은 적지 않았습니다',
    ],
    checks: checks.slice(0, 3),
    history: [
      ...eduLines,
      ...works.map((w) => ({ label: '근무경력', text: `${w.company_name} · ${w.job_duty} · ${ym(w.join_date)} ~ ${w.leave_date ? ym(w.leave_date) : '재직 중'} · ${w.responsibilities}` })),
      ...research.map((x) => ({ label: '연구경력', text: `${x.research_org} · ${x.research_title}(${ym(x.start_date)} ~ ${ym(x.end_date)})` })),
      ...acts.map((x) => ({ label: '활동', text: `${x.activity_name} · ${x.activity_detail}` })),
      ...(docs.length ? [{ label: '첨부파일', text: docs.map((d) => `${d.doc_type}${extractStateAt(d, madeAt).status === 'FAILED' ? '(추출 실패)' : ''}`).join(', ') }] : []),
    ],
    // 최종학력 · 총경력(API 명세 11.2. 2026-12-15): 가장 높은 학위 + 졸업여부, 근무경력 기간의 합(재직 중이면 이번 달까지)
    finalEducation: expFinalEducation(edus),
    totalCareer: expTotalCareer(works),
    excluded: ['성별', '국적'],
  }
}
const EXP_LEVELS = ['박사', '석사', '학사', '전문학사']
function expFinalEducation(edus) {
  const rank = (e) => (e.is_integrated_phd === 'Y' ? 0 : EXP_LEVELS.includes(e.edu_level) ? EXP_LEVELS.indexOf(e.edu_level) : EXP_LEVELS.length)
  const best = [...edus].sort((x, y) => rank(x) - rank(y))[0]
  return best ? [best.is_integrated_phd === 'Y' ? '박사' : best.edu_level, best.graduation_status].filter(Boolean).join(' ') : ''
}
function monthsText(months) {
  const y = Math.floor(months / 12)
  const m = months % 12
  return y ? `${y}년${m ? ` ${m}개월` : ''}` : `${m}개월`
}
function expTotalCareer(works) {
  if (!works.length) return '없음'
  const mon = (d) => (/^\d{4}-\d{2}/.test(d || '') ? Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 : null)
  const now = mon(todayYmd())
  let months = 0
  let counted = false
  works.forEach((w) => {
    const from = mon(w.join_date)
    if (from == null) return
    const to = w.is_employed === 'Y' ? null : mon(w.leave_date)
    months += Math.max(0, (to ?? now) - from + 1)
    counted = true
  })
  return counted ? monthsText(months) : `${works.length}건`
}
// 질문 스타일에 맞춘 질문 표현(견본). 개발팀 원본의 규칙 그대로: 기본 질문 스타일 1 · 2 · 3 · 5만 문장을 덧붙이고, 표준 구조화형(4)과 직접 만든 질문 스타일은 원래 문장을 쓴다
const PERSONA_REWRITE = {
  PSN2026120400000002: (t) => `천천히 자세히 들려주세요. ${t} 그때의 상황, 맡은 일, 본인이 한 행동, 결과 순서로 말해 주세요.`,
  PSN2026120400000003: (t) => `가상 상황을 하나 드릴게요. ${t}`,
  PSN2026120400000004: (t) => `${t} 그렇게 선택한 이유와 고려한 다른 방법도 함께 말해 주세요.`,
  PSN2026120400000005: (t) => `${t} 왜 그렇게 하고 싶었는지도 함께 말해 주세요.`,
}
/**
 * 질문 상세의 질문 스타일 칩(API 명세 10.2 "질문 스타일 질문". 2026-12-15): 기본 질문이 있으면 사용 중인 질문 스타일마다 READY(가짜 서버는 바로 만든 것으로 본다).
 * personaId 를 주면 그 질문 스타일의 말투로 바꾼 질문(id 는 따로, defaultQuestionId 가 짝인 기본 질문).
 */
function withPersonas(d, personaId) {
  if (personaId) {
    const p = db.personas.find((x) => x.id === personaId)
    if (!p) throw new ApiError(404, 'PERSONA_NOT_FOUND', '질문 스타일을 찾을 수 없습니다.')
    if (!p.enabled) throw new ApiError(400, 'PERSONA_NOT_AVAILABLE', '쓰지 않는 질문 스타일입니다. 다른 질문 스타일을 골라 주세요.')
  }
  const enabled = db.personas.filter((x) => x.enabled)
  d.interviews = d.interviews.map((x) => {
    const has = x.questions.length > 0 && !x.kindOff && x.status !== 'SKIPPED'
    const state = x.status === 'RUNNING' || x.status === 'RETRY' ? 'RUNNING' : 'READY'
    const base = { ...x, questions: x.questions.map((q) => ({ ...q, defaultQuestionId: null })), personaId, personaStale: false, note: '',
      personas: has ? enabled.map((p) => ({ id: p.id, name: p.name, tone: p.tone, state })) : [] }
    if (!personaId) return base
    if (!has) return { ...base, questions: [], note: '아직 기본 질문이 없습니다.' }
    const p = db.personas.find((v) => v.id === personaId)
    const rewrite = PERSONA_REWRITE[p.id] || ((t) => `[${p.name}] ${t}`)
    return { ...base, questions: x.questions.map((q) => ({ ...q, id: questionId(String(q.id).slice(0, 3), `${q.id}|${p.id}`, { typeId: typeIdOfQuestion(q.id), base: q.id }), defaultQuestionId: q.id, text: rewrite(q.text), followUps: PERSONA_REWRITE[p.id] ? q.followUps : q.followUps.map((f) => `[${p.name}] ${f}`) })) }
  })
  return d
}
/**
 * 그 면접의 질문(기본 질문). 2026-12-15(E4. API 명세 12.2): 면접위원의 다시 만들기를 없애 모든 면접위원이 관리자 화면의 생성 결과를 본다.
 * 질문 스타일 칩은 myExpInterviewView(personaId) · expRoomQuestions(personaId)가 글만 바꿔 준다.
 */
function expQuestionsFor(r) {
  const qset = questionSet('EXPERIENCED', r.applicant_id, expApplicantRef(r.applicant_id).applicantType, r.interview_type)
  return { qset, questions: qset.questions.map((q) => ({ ...q, defaultQuestionId: null, baseText: q.text, rewritten: false, checkPoint: q.fallback ? null : kindPoint(q.typeName), ...kindExtra(q) })) }
}
function myExpInterviewView(r, personaId = null) {
  const now = Date.now()
  const row = expInterviewRow(r, now)
  const s = expJobState(r, now)
  const body = expReportBody(r, s)
  const a = expAgentOf(r)
  const { qset, questions } = expQuestionsFor(r)
  // 질문 스타일 칩(API 명세 12.2 "질문 스타일 칩". 관리자 지원자 상세와 같은 withPersonas)
  const chip = withPersonas({ interviews: [{ questions, kindOff: false, status: qset.status }] }, personaId).interviews[0]
  const mine = r.interviewers.findIndex((v) => v.employee_no === me().employeeNo)
  return {
    ...row, agent: body.agent,
    // 날짜 규칙으로 지금 면접을 시작할 수 있는가(면접일에만. POST /rooms/:id/start 의 INTERVIEW_NOT_TODAY 와 같은 규칙)
    startableToday: r.interview_date === todayYmd(),
    brief: expBrief(r.applicant_id),
    // 그 면접 종류의 면접 종류별 요약(API 명세 12.2. 2026-12-15): 관리자 지원자 상세와 같은 사전 리포트를 그린다
    kindSummary: withKindSummary(qset, false, expBrief(r.applicant_id)).kindSummary,
    // HR면접은 기술면접 뒤에 만든다(API 명세 11.3 · 12.2. 2026-12-21): 기다리는 면접 종류의 코드와, 인성 면접에만 끝난 기술면접 AI 리포트의 요약
    waitingFor: qset.waitingFor ?? null,
    ...(r.interview_type === 'HR' ? { previousInterview: expPreviousInterview(r.applicant_id) } : {}),
    // 기본 질문은 질문 스타일 없이 만든다(2026-12-15). 면접위원의 다시 만들기를 없애 regen 은 늘 null
    myPersona: null,
    defaultPersona: null,
    regen: null,
    personas: chip.personas,
    personaId: chip.personaId,
    personaStale: false,
    durationMinutes: Math.round((expIvAt(r, r.end_time) - expIvAt(r, r.start_time)) / 60000),
    // 면접 방의 꼬리 질문 추천: pick = 한 번에 추천하는 수(에이전트의 꼬리 질문 추천 설정), max = 질문 하나에 자동으로 추천하는 횟수
    followUp: { pick: a ? followUpOf(a).count : 0 },
    // 면접이 시작됐다(진행 중 · 완료). 화면은 쓰지 않는다(2026-12-15)
    regenLocked: row.status !== 'SCHEDULED',
    // 준비된 질문: 관리자 화면(경력 > 지원자)의 생성 결과와 같은 것이다(질문 스타일을 고르면 그 말투). 없으면 questionNote 에 까닭이 온다
    // 기본 질문의 id 는 면접 방의 질문 id 와 같다(API 명세 12.2)
    questions: chip.questions.map((q) => ({ ...q, id: q.defaultQuestionId ? q.id : expQid(r, `q${typeIdOfQuestion(q.id)}`), baseText: q.text })),
    questionNote: chip.note || questionNote(qset),
    // 끝난 면접에만: AI 리포트와 내게 보내는 메일
    report: row.status === 'DONE' ? body.report : null,
    myMail: row.status === 'DONE' ? jobView(s.mails[mine]) : null,
    // 끝난 면접에만: 대화 전체(API 명세 12.2. 2026-12-16)
    transcript: row.status === 'DONE' ? expTranscript(r, questions) : null,
    defaultRenewed: false,
  }
}
// 대화 전체: 면접 방에서 받아 적은 말. 견본으로 끝난 면접(방에서 말이 없던 면접)은 준비된 질문과 견본 답으로 만든다(목업 전용)
const SAMPLE_ANSWERS = [
  '그 일은 제가 담당자였습니다. 처음에는 원인을 찾지 못해 조건을 세 가지로 나눠 하나씩 바꿔 가며 비교했고, 두 번째 조건에서 차이가 났습니다.',
  '일정이 두 주밖에 없어 유관 부서 세 곳에 먼저 자료를 돌리고 회의를 잡았습니다. 반대하는 쪽도 있었지만 측정한 데이터를 보여 주고 합의했습니다.',
  '결과로 불량률이 절반쯤으로 줄었고, 그 뒤로 같은 문제가 다시 나오지 않았습니다. 다른 라인에 적용하는 일은 자리를 옮긴 뒤에 진행됐습니다.',
  '저 혼자 정한 것이 아니라 팀에서 함께 정했습니다. 저는 두 가지 방법의 비교 자료를 만들었고, 비용이 덜 드는 쪽을 제안했습니다.',
]
function expTranscript(r, questions) {
  const room = db.expRooms.get(r.interview_id)
  if (room?.utterances.length) return room.utterances.map((u) => ({ ...u }))
  const out = []
  let ms = 5000
  questions.slice(0, 5).forEach((q, i) => {
    const say = (speaker, text, len) => {
      out.push({ seq: out.length + 1, speaker, speakerMethod: speaker === 'INTERVIEWER' ? 'QUESTION_MATCH' : 'LLM', rawText: text, refinedText: text, startMs: ms, endMs: ms + len, matchedQuestionId: speaker === 'INTERVIEWER' ? q.id : null, source: 'POST' })
      ms += len + 2000
    }
    say('INTERVIEWER', q.text, 8000)
    say('CANDIDATE', SAMPLE_ANSWERS[(i + Number(String(r.interview_id).slice(-2))) % SAMPLE_ANSWERS.length], 40000)
    if (q.followUps?.[0]) {
      say('INTERVIEWER', q.followUps[0], 6000)
      say('CANDIDATE', SAMPLE_ANSWERS[(i + 2) % SAMPLE_ANSWERS.length], 30000)
    }
  })
  return out
}

// ---- 면접위원 > 경력 > 면접 방 ----
/** 그 면접의 방. 없으면 만든다 */
function expRoomOf(r) {
  if (!db.expRooms.has(r.interview_id)) {
    db.expRooms.set(r.interview_id, { id: datedId('ERM'), interviewId: r.interview_id, createdAt: new Date().toISOString(), startedAt: null, endedAt: null, startedBy: '', endedBy: '', audioBy: '', asked: new Map(), revealed: new Map(), adopted: new Map(), utterances: [], followUps: [] })
  }
  return db.expRooms.get(r.interview_id)
}
/** 방 번호로 찾는다(내가 면접위원인 면접의 방만) */
function expRoomById(id) {
  const room = [...db.expRooms.values()].find((x) => x.id === String(id))
  if (!room) throw new ApiError(404, 'ROOM_NOT_FOUND', '면접 방을 찾을 수 없습니다.')
  return { room, r: roomExpInterview(room.interviewId) }
}
function roomView(r) {
  const room = expRoomOf(r)
  const s = expRoomState(r, Date.now())
  // API 명세 17.1 의 Room. 보정 전사(refined)는 목업에 없어 늘 false
  return { id: room.id, interviewId: r.interview_id, status: s.status, createdAt: room.createdAt, startedAt: iso(s.startedAt), startedBy: s.status === 'CREATED' ? null : room.startedBy || null,
    endedAt: iso(s.endedAt), endedBy: s.status === 'ENDED' ? s.by || null : null, lastSeq: lastUtteranceSeq(room), refined: false }
}
/**
 * 면접 방의 질문 목록(개발팀 API 명세의 Question 모양). 준비된 질문은 내가 다시 만든 질문이 있으면 그것을 준다.
 * - 준비된 질문: parentQuestionId 없음. source 'QUESTION_TYPE'(제안 값. 에이전트의 질문 유형으로 만든 질문), category = 질문 유형 이름
 * - 예상 꼬리 질문: parentQuestionId = 그 질문. 면접 AI를 쓰는 면접에서는 추천되기 전까지 숨긴다(hidden)
 * - 채택한 실시간 꼬리 질문: source 'FOLLOW_UP', parentQuestionId 없음
 * "물었음"과 채택한 꼬리 질문은 **면접위원마다 따로다**(2026-11-27 사용자 결정). 그 사람의 질문 목록(처음 질문 또는 다시 만든 질문)에 그 사람의 표시만 붙인다.
 * employeeNo 를 주지 않으면 로그인한 사람
 */
const perPerson = (map, employeeNo, make) => {
  if (!map.has(employeeNo)) map.set(employeeNo, make())
  return map.get(employeeNo)
}
function expRoomQuestions(r, employeeNo = me().employeeNo, personaId = null) {
  const rw = expRoomRewrite(personaId) // 글만 바꾼다. id · 물었음 · 채택은 기본 질문 그대로(2026-12-15)
  const room = db.expRooms.get(r.interview_id)
  const live = !!expAgentOf(r)?.liveEnabled
  const asked = room?.asked.get(employeeNo)
  const revealed = room?.revealed.get(employeeNo)
  const st = (id) => asked?.get(id) || { asked: false, askedAtSeq: null }
  const out = []
  expQuestionsFor(r).questions.forEach((q) => {
    const id = expQid(r, `q${typeIdOfQuestion(q.id)}`)
    out.push({ id, interviewId: r.interview_id, source: 'QUESTION_TYPE', category: q.typeName, intent: q.basis.length ? `참고한 지원자 정보: ${q.basis.join(', ')}` : '', text: rw ? rw.main(q.text) : q.text, orderNo: q.order, fallback: q.fallback, expected: false, hidden: false, parentQuestionId: null, ...st(id) })
    q.followUps.forEach((text, i) => {
      const fid = expQid(r, `q${typeIdOfQuestion(q.id)}.f${i + 1}`)
      out.push({ id: fid, interviewId: r.interview_id, source: 'FOLLOW_UP', category: '예상 꼬리 질문', intent: '', text: rw ? rw.follow(text) : text, orderNo: i + 1, fallback: false, expected: true, hidden: live && !revealed?.has(fid), parentQuestionId: id, ...st(fid) })
    })
  })
  ;(room?.adopted.get(employeeNo) || []).forEach((q) => out.push({ ...q, ...st(q.id) }))
  return out
}
/** 면접 방의 질문 ID(API 명세 17장의 EQI). 같은 면접 · 같은 자리의 질문은 늘 같은 ID 다 */
function expQid(r, key) {
  const k = `${r.interview_id}.${key}`
  if (!db.expQids.has(k)) {
    const id = datedId('EQI')
    db.expQids.set(k, id)
  }
  return db.expQids.get(k)
}
const lastUtteranceSeq = (room) => room.utterances.reduce((m, u) => Math.max(m, u.seq), 0)
/** 그 면접위원(사번)의 질문을 물었음으로 표시한다. atSeq 를 주지 않으면 지금까지 받아 적은 마지막 말(없으면 누른 순서) */
function markExpAsked(room, employeeNo, questionId, asked, atSeq) {
  const mine = perPerson(room.asked, employeeNo, () => new Map())
  if (!asked) return mine.set(questionId, { asked: false, askedAtSeq: null })
  const latest = [...mine.values()].reduce((m, x) => Math.max(m, x.askedAtSeq || 0), 0)
  return mine.set(questionId, { asked: true, askedAtSeq: atSeq ?? (lastUtteranceSeq(room) || latest + 1) })
}
/** 추천을 방에 저장한다. 한 번에 추천한 것은 저장한 때(createdAt)가 같다 */
function pushFollowUps(room, basedOnSeq, items) {
  const createdAt = new Date().toISOString()
  items.forEach((x) => room.followUps.push({ id: datedId('EFR'), clientId: x.id, basedOnSeq, text: x.text, rationale: x.rationale, origin: x.origin, preparedQuestionId: x.preparedQuestionId || null, usedBy: [], createdAt }))
}
/** 준비된 질문을 물었으면 숨겨 둔 예상 꼬리 질문을 추천으로 넣는다(방마다 한 번. id 는 화면이 붙이는 것과 같은 p-<질문 id>) */
function suggestExpPrepared({ room, r }, questionId, basedOnSeq) {
  pushFollowUps(room, basedOnSeq, expRoomQuestions(r).filter((q) => q.hidden && q.parentQuestionId === questionId && !room.followUps.some((f) => f.preparedQuestionId === q.id))
    .map((q) => ({ id: `p-${q.id}`, text: q.text, rationale: '', origin: 'PREPARED', preparedQuestionId: q.id })))
}
/** 채택한 답변 추천을 그 면접위원의 질문 목록에 올린다(다른 면접위원의 목록에는 올라가지 않는다). 질문 ID 는 그 추천의 ID(EFR) 다 */
function addExpQuestion(r, fu, employeeNo = me().employeeNo) {
  const room = expRoomOf(r)
  const list = perPerson(room.adopted, employeeNo, () => [])
  const text = fu.text
  const q = { id: fu.id, interviewId: r.interview_id, source: 'FOLLOW_UP', category: '꼬리 질문', intent: '', text, orderNo: list.length + 1, fallback: false, expected: false, hidden: false, parentQuestionId: null }
  list.push(q)
  return { ...q, asked: false, askedAtSeq: null }
}
/**
 * AI 리포트가 참고하는 질문(2026-11-27 사용자 결정: 면접 후 리포트는 모든 면접위원의 질문을 참고한다).
 * 면접위원마다 그 사람의 질문 목록(처음 질문 또는 다시 만든 질문 + 채택한 꼬리 질문)과 그 사람의 물었음 표시를 모은다.
 * questions: 서로 다른 질문의 수(같은 질문 유형에서 나온 것은 하나로 센다), asked: 한 사람이라도 물었다고 표시한 질문의 수
 */
function expReportBasis(r) {
  const room = db.expRooms.get(r.interview_id)
  const all = new Set()
  const askedAny = new Set()
  r.interviewers.forEach((v) => {
    const mine = room?.asked.get(v.employee_no)
    expQuestionsFor(r).questions.forEach((q) => {
      const key = `q${typeIdOfQuestion(q.id)}`
      all.add(key)
      if (mine?.get(expQid(r, key))?.asked) askedAny.add(key) // 물었음 표시의 열쇠는 질문 ID(EQI)다
    })
    ;(room?.adopted.get(v.employee_no) || []).forEach((q) => {
      all.add(`a:${q.text}`)
      if (mine?.get(q.id)?.asked) askedAny.add(`a:${q.text}`)
    })
  })
  return { interviewers: r.interviewers.length, questions: all.size, asked: askedAny.size }
}

// 지원자 줄이 없는 일정은 유형으로 찾지 않는다(빈 유형은 신입박사(석사) 에이전트로 찾으므로 둘을 가른다. 백엔드 ExpScheduleItems.agentOf)
const expAgentOf = (r) => exRows('exp_applicant').some((x) => x.applicant_id === r.applicant_id)
  ? db.agents.find((a) => a.track === 'EXPERIENCED' && a.applicantType === agentTypeOf('EXPERIENCED', expApplicantRef(r.applicant_id).applicantType) && a.interviewType === r.interview_type)
  : undefined

/** 면접 일정: 두 파일을 평가위원조로 이어 조마다 한 줄로 만든다 */
// ---- 신입 면접 일정의 면접 종류(2026-12-03 사용자 결정): 임원면접 · 기술면접 둘로 고정. 면접 종류마다 조를 따로 짠다 ----
// 조는 "면접 종류 + 평가위원조"로 가린다(인성 A1과 직무 A1은 다른 조). 면접 종류는 일정 파일을 넣은 칸이 정한다(파일 안의 열이 아니다)
const NG_KINDS = NG.SCHEDULE_KINDS
const ngKindName = (type) => NG_KINDS.find((k) => k.code === type)?.name || type
const slotKey = (type, kind) => `${type}:${kind}`
/** 일정 파일의 줄. type 이 없으면 두 면접 종류를 모두 */
const schedRows = (type, kind) => (type ? [type] : NG_KINDS.map((k) => k.code)).flatMap((t) => db.newGradSchedule[slotKey(t, kind)]?.rows || [])
/** 화면이 보낸 면접 종류가 맞는지 본다 */
function ngKindOf(type) {
  if (!NG_KINDS.some((k) => k.code === type)) throw new ApiError(400, 'INTERVIEW_TYPE_INVALID', '면접 종류(기술면접 · 임원면접)를 골라 주세요.')
  return type
}
/**
 * 조의 수정일 · 고친 사람. 처음 읽을 때 그 면접 종류의 일정 파일을 올린 때 가운데 늦은 쪽으로 정해 둔다.
 * 그 뒤로는 그 조를 고치거나(saveNgGroup) 그 조가 든 일정 파일을 올릴 때만 바뀐다(실제 서버의 조 수정일과 같다)
 */
function ngGroupStampOf(type, code) {
  const key = slotKey(type, code)
  if (!db.ngGroupStamp.has(key)) {
    const ups = NG.SCHEDULE_FILES.map((t) => db.newGradSchedule[slotKey(type, t.key)]).filter(Boolean).map((u) => ({ at: u.uploadedAt, by: u.uploadedBy }))
    db.ngGroupStamp.set(key, ups.sort((x, y) => String(y.at).localeCompare(String(x.at)))[0] || { at: null, by: null })
  }
  return db.ngGroupStamp.get(key)
}
/** 평가위원조 목록. type 을 주면 그 면접 종류의 조만, 없으면 직무 → 인성 순서로 모두 */
function scheduleGroups(type) {
  if (!type) return NG_KINDS.flatMap((k) => scheduleGroups(k.code))
  const apps = schedRows(type, 'APPLICANT')
  const mems = schedRows(type, 'INTERVIEWER')
  const known = new Set(ngRows('applicant').map((r) => r.applicant_no))
  // 화면에서 지원자와 면접위원을 모두 뺀 조도 남는다(ngGroupMeta 에 그 조의 날짜가 있다)
  const metaCodes = [...db.ngGroupMeta.keys()].filter((k) => k.startsWith(`${type}:`)).map((k) => k.slice(type.length + 1))
  const codes = [...new Set([...apps.map((r) => r.group_code), ...mems.map((r) => r.group_code), ...metaCodes])]
  return codes.map((code) => {
    const a = apps.filter((r) => r.group_code === code).sort((x, y) => x.order_no - y.order_no)
    const m = mems.filter((r) => r.group_code === code).sort((x, y) => x.member_no - y.member_no)
    const meta = db.ngGroupMeta.get(slotKey(type, code))
    const date = a[0]?.interview_date || meta?.date || null
    const st = ngGroupStampOf(type, code)
    return {
      // 시간(오전 · 오후)은 조가 아니라 지원자마다의 값이라 조에 붙이지 않는다. 화면에 내지 않는다(2026-11-27 사용자 지시)
      interviewType: type, interviewTypeName: ngKindName(type), groupCode: code, date,
      // 면접일이 지난 조는 고칠 수 없다. 오늘의 조는 고칠 수 있다(2026-11-27 사용자 결정)
      locked: !!date && date < todayYmd(),
      applicants: a.map((r) => ({ order: r.order_no, applicantNo: r.applicant_no, name: r.name, applyDivision: r.division, jobCategory: r.job_category, majorField: r.major_field, known: known.has(r.applicant_no) })),
      // attended(2026-12-18): 면접일에 그 조의 면접 화면에 들어왔는가(API 명세 10.2)
      interviewers: m.map((r) => ({ memberNo: r.member_no, employeeNo: r.employee_no, name: r.name, company: r.company, department: r.department, knoxId: r.employee_no, attended: attendedOf(ngPresenceKey(type, code), m.map((x) => x.employee_no), date, r.employee_no, true) })),
      // 조의 수정일 · 고친 사람. 조를 고칠 때 이 값을 보낸다
      updatedAt: st.at, updatedBy: st.by,
    }
  }).sort((x, y) => String(x.date || '9').localeCompare(String(y.date || '9')) || x.groupCode.localeCompare(y.groupCode, 'ko', { numeric: true }))
}

// ---- 신입 면접 일정을 화면에서 고치기 ----
/** 면접위원으로 넣을 수 있는 사람: 일정 파일의 면접위원(사번마다 한 번) + 인사 정보(견본: 인사 정보 네 명과 처음부터 있는 면접위원 일곱 명). 등록된 사용자 목록은 쓰지 않는다 — 관리자 · 권한이 회수된 사람이 섞이고, 사용자 화면을 열었는지에 따라 결과가 달라진다(2026-11-27 전체 점검) */
function ngMemberPool() {
  const pool = new Map()
  schedRows(null, 'INTERVIEWER').forEach((r) => pool.has(r.employee_no) || pool.set(r.employee_no, { employeeNo: r.employee_no, name: r.name, department: r.department, company: r.company, knoxId: r.employee_no }))
  ;[...D.users.filter((u) => u.role === 'INTERVIEWER'), ...D.hrDirectory].forEach((u) => pool.has(u.employeeNo) || pool.set(u.employeeNo, { employeeNo: u.employeeNo, name: u.name, department: u.department, company: '', knoxId: u.employeeNo }))
  return [...pool.values()]
}
/** 조에 넣을 수 있는 지원자: 지원자 목록(기본사항) + 일정 파일에만 있는 지원자 */
function ngApplicantPool() {
  const pool = new Map()
  ngRows('applicant').forEach((r) => pool.set(r.applicant_no, { applicantNo: r.applicant_no, name: r.name, applyDivision: r.apply_division, jobCategory: r.job_category, majorField: r.major_field }))
  schedRows(null, 'APPLICANT').forEach((r) => pool.has(r.applicant_no) || pool.set(r.applicant_no, { applicantNo: r.applicant_no, name: r.name, applyDivision: r.division, jobCategory: r.job_category, majorField: r.major_field }))
  return [...pool.values()]
}
/** 지원자 목록에는 있는데 어느 조에도 없는 지원자 */
/**
 * 조가 없는 지원자와, 그 사람이 조가 없는 면접 종류들. type 을 주면 그 면접 종류만 본다.
 * type 이 없으면(전체 보기. 2026-12-03 사용자 요청) 조가 하나라도 있는 면접 종류마다 본다(아직 올리지 않은 면접 종류 때문에 모두가 "조 없음"이 되지 않게)
 */
function ngUnassignedByKind(type) {
  const kinds = type ? [type] : NG_KINDS.map((k) => k.code).filter((k) => scheduleGroups(k).length)
  const inGroup = new Map(kinds.map((k) => [k, new Set(scheduleGroups(k).flatMap((g) => g.applicants.map((a) => a.applicantNo)))]))
  return ngRows('applicant').map((r) => ({ row: r, kinds: kinds.filter((k) => !inGroup.get(k).has(r.applicant_no)) })).filter((x) => x.kinds.length)
}
/**
 * 조 하나의 면접위원과 지원자를 바꾼다. body: { updatedAt, sourceUpdatedAt: { 조: 수정일 }, interviewers: [{ employeeNo }], applicants: [접수번호](순번대로) }
 * - 면접일이 지난 조는 고칠 수 없다(오늘의 조는 된다). 지난 조에 있는 지원자를 데려올 수도 없다.
 * - 위원장 · 위원 구분은 없다(2026-11-27 사용자 지시). 파일의 구분 칸은 있던 값을 그대로 두고, 화면에서 넣은 사람은 빈칸이다.
 * - 올린 두 파일의 줄을 고친다(다시 내려받으면 고친 내용이 나온다). 파일을 다시 올리면 새 파일의 내용으로 바뀐다.
 */
function saveNgGroup(type, code, body) {
  const groups = scheduleGroups(type) // 같은 면접 종류의 조 안에서만 지원자를 옮긴다
  const g = groups.find((x) => x.groupCode === code)
  if (!g) throw new ApiError(404, 'GROUP_NOT_FOUND', '조를 찾을 수 없습니다.')
  if (g.locked) throw new ApiError(409, 'SCHEDULE_LOCKED', '면접일이 지난 조는 고칠 수 없습니다.')
  // 화면이 읽은 조의 수정일이 지금과 다르면(그 사이에 다른 사람이 고쳤다) 받지 않는다. 다른 조에서 지원자를 데려오면 그 조의 수정일도 본다
  const changed = () => new ApiError(409, 'SCHEDULE_CHANGED', '다른 사람이 먼저 고쳤습니다. 다시 읽어 주세요.')
  const check = body.updatedAt !== undefined
  if (check && String(body.updatedAt || '') !== String(g.updatedAt || '')) throw changed()
  const members = Array.isArray(body.interviewers) ? body.interviewers : []
  const applicants = Array.isArray(body.applicants) ? body.applicants.map(String) : []
  if (new Set(members.map((m) => m.employeeNo)).size !== members.length) throw new ApiError(400, 'VALIDATION', '같은 면접위원이 두 번 들어 있습니다.')
  if (new Set(applicants).size !== applicants.length) throw new ApiError(400, 'VALIDATION', '같은 지원자가 두 번 들어 있습니다.')
  const memberPool = new Map(ngMemberPool().map((p) => [p.employeeNo, p]))
  const applicantPool = new Map(ngApplicantPool().map((p) => [p.applicantNo, p]))
  if (members.some((m) => !memberPool.has(m.employeeNo))) throw new ApiError(400, 'MEMBER_NOT_FOUND', '찾을 수 없는 면접위원이 있습니다.')
  if (applicants.some((no) => !applicantPool.has(no))) throw new ApiError(400, 'APPLICANT_NOT_FOUND', '찾을 수 없는 지원자가 있습니다.')
  const where = new Map(groups.flatMap((x) => x.applicants.map((a) => [a.applicantNo, x])))
  if (applicants.some((no) => where.get(no) && where.get(no).groupCode !== code && where.get(no).locked)) throw new ApiError(409, 'SCHEDULE_LOCKED', '면접일이 지난 조의 지원자는 옮길 수 없습니다.')
  // 지원자를 데려오는 조: 화면이 보낸 그 조의 수정일(sourceUpdatedAt: { 조: 수정일 })과 지금이 다르면 받지 않는다
  const sources = [...new Set(applicants.map((no) => where.get(no)).filter((x) => x && x.groupCode !== code))]
  const sent = body.sourceUpdatedAt || {}
  if (check && sources.some((x) => String(sent[x.groupCode] || '') !== String(x.updatedAt || ''))) throw changed()

  db.ngGroupMeta.set(slotKey(type, code), { date: g.date })
  const stamp = { uploadedAt: new Date().toISOString(), uploadedBy: me().name }
  const fileOf = (kind) => db.newGradSchedule[slotKey(type, kind)] || { fileName: '화면에서 만듦', rows: [], ...stamp }
  // 면접위원 파일: 이 조의 줄을 새로 쓴다
  const mf = fileOf('INTERVIEWER')
  // 구분 · 평가위원아이디 같은 칸은 저장하지 않는다(설계 new_grad_interviewer_schedule. 2026-12-16)
  const memberRows = [
    ...mf.rows.filter((r) => r.group_code !== code),
    ...members.map((m, i) => {
      const p = memberPool.get(m.employeeNo)
      return { no: 0, interview_type: type, group_code: code, member_no: i + 1, member_id: '', category: '', employee_no: p.employeeNo, name: p.name, birth_date: '', company: p.company || '', department: p.department, last_logout: '', closed: '', knox_id: p.employeeNo }
    }),
  ].sort((x, y) => x.group_code.localeCompare(y.group_code, 'ko', { numeric: true }) || x.member_no - y.member_no).map((r, i) => ({ ...r, no: i + 1 }))
  db.newGradSchedule[slotKey(type, 'INTERVIEWER')] = { ...mf, rows: memberRows, ...stamp }
  // 지원자 일정 파일: 이 조의 줄을 새로 쓰고, 다른 조에서 데려온 지원자는 그 조에서 뺀 뒤 그 조의 순번을 다시 매긴다
  const af = fileOf('APPLICANT')
  const moved = new Set(applicants)
  // 시간(오전 · 오후)은 지원자의 값이다. 조를 옮겨도 그 지원자의 값을 그대로 둔다(화면에서 처음 넣은 지원자는 빈칸)
  const halfOf = new Map(af.rows.map((r) => [r.applicant_no, r.half || '']))
  const rest = af.rows.filter((r) => r.group_code !== code && !moved.has(r.applicant_no)).sort((x, y) => x.group_code.localeCompare(y.group_code, 'ko', { numeric: true }) || x.order_no - y.order_no)
  const reorder = new Map()
  const others = rest.map((r) => {
    const n = (reorder.get(r.group_code) || 0) + 1
    reorder.set(r.group_code, n)
    return { ...r, order_no: n }
  })
  const mine = applicants.map((no, i) => {
    const p = applicantPool.get(no)
    return { no: 0, interview_type: type, name: p.name, applicant_no: no, division: p.applyDivision, job_category: p.jobCategory, major_field: p.majorField, group_code: code, order_no: i + 1, interview_date: g.date || '', half: halfOf.get(no) || '' }
  })
  const applicantRows = [...others, ...mine].sort((x, y) => String(x.interview_date || '9').localeCompare(String(y.interview_date || '9')) || x.group_code.localeCompare(y.group_code, 'ko', { numeric: true }) || x.order_no - y.order_no).map((r, i) => ({ ...r, no: i + 1 }))
  db.newGradSchedule[slotKey(type, 'APPLICANT')] = { ...af, rows: applicantRows, ...stamp }
  // 이 조와 지원자를 데려온 조의 수정일 · 고친 사람을 바꾼다
  ;[code, ...sources.map((x) => x.groupCode)].forEach((c) => db.ngGroupStamp.set(slotKey(type, c), { at: stamp.uploadedAt, by: stamp.uploadedBy }))
}

/** 경력 지원자 정보(테이블 7개 + 면접 일정)를 견본으로 채우고 작업 견본을 다시 정한다. by: 가져온 사람 */
function expSync(by) {
  const before = new Set(exRows('exp_applicant').map((r) => r.applicant_id))
  // 면접일이 지난 지원자의 정보는 바꾸지 않는다(2026-11-27 사용자 결정). 그 지원자의 줄 · 면접 방 · 다시 추출한 기록을 그대로 둔다
  const closed = new Set([...before].filter((id) => applicantClosed('EXPERIENCED', id).closed))
  const closedInterviews = new Set(exRows('exp_interview').filter((r) => closed.has(r.applicant_id)).map((r) => r.interview_id))
  const old = { ...db.expTables }
  EX.EXP_TABLES.forEach((t) => { db.expTables[t.key] = keepClosedRows(EX.expSampleRows(t.key), old[t.key], 'applicant_id', closed).rows })
  const now = exRows('exp_applicant')
  const fresh = now.filter((r) => !before.has(r.applicant_id))
  const freshIds = new Set(fresh.map((r) => r.applicant_id))
  // 처음 받은 날(API 명세 11.2 isNew). 견본은 처음 가져올 때 끝의 네 명만 오늘 받은 것으로 둔다(나머지는 사흘 전): NEW 가 일부에만 보이게
  db.expFirstSeen = db.expFirstSeen || new Map()
  fresh.forEach((r, i) => db.expFirstSeen.has(r.applicant_id) || db.expFirstSeen.set(r.applicant_id, !before.size && i < fresh.length - 4 ? Date.now() - 3 * 86400000 : Date.now()))
  db.expSyncSeq = (db.expSyncSeq || 0) + 1
  // API 명세 11.2: applicants = 이번에 받은 지원자 수, added = 새로 받음, updated = 수정됨(2026-12-17. 견본은 바뀌지 않아 늘 0), existing = 건너뜀. 견본은 유형이 모두 정해져 있고 일정이 모두 맞춰진다
  db.expApplicantSync = {
    importId: `EXI${todayYmd().replace(/-/g, '')}${String(db.expSyncSeq).padStart(8, '0')}`, at: new Date().toISOString(), by,
    applicants: now.length, added: fresh.length, updated: 0, existing: now.length - fresh.length, skipped: now.length - fresh.length, untyped: 0,
    attachments: exRows('exp_attachment').filter((r) => freshIds.has(r.applicant_id)).length, interviews: exRows('exp_interview').length, scheduleAlerts: 0, kept: closed.size,
  }
  const resultRow = (r, result) => ({ applicantId: r.applicant_id, name: r.name, result, applicantType: result === 'NEW' ? r.applicant_type : null })
  const byId = (x, y) => x.applicant_id.localeCompare(y.applicant_id)
  db.expSyncResults = [...fresh.sort(byId).map((r) => resultRow(r, 'NEW')), ...now.filter((r) => !freshIds.has(r.applicant_id)).sort(byId).map((r) => resultRow(r, 'EXISTS'))]
  // 시작했거나 끝낸 면접의 방(받아 적은 대화 · 물었음 · 끝난 때)도 그대로 둔다. 다시 가져왔다고 오늘 한 면접이 "예정"으로 돌아가면 안 된다(2026-11-27 전체 점검)
  const usedRooms = new Set([...db.expRooms].filter(([, room]) => room.startedAt || room.endedAt).map(([interviewId]) => interviewId))
  const keepJobs = new Map([...(db.expJobs || new Map())].filter(([interviewId]) => usedRooms.has(interviewId)))
  db.expRooms = new Map([...db.expRooms].filter(([interviewId]) => closedInterviews.has(interviewId) || usedRooms.has(interviewId)))
  // 새 원본 파일이 들어오므로 다시 추출한 기록을 비운다(그대로 둔 지원자의 것은 남긴다)
  db.extractJobs = new Map([...db.extractJobs].filter(([key]) => closed.has(key.split(':')[0])))
  db.expJobs = buildExpJobs(Date.now())
  keepJobs.forEach((job, interviewId) => db.expJobs.has(interviewId) && db.expJobs.set(interviewId, job))
  syncGrants()
}
/**
 * 목업 전용: 면접위원으로 바로 로그인해도 볼 것이 있도록, 일정이 하나도 없으면 관리자가 올리고 가져온 것처럼 견본을 넣는다.
 * 실제로는 관리자가 일정 파일을 올리고(신입) 지원자 정보를 가져와야(경력) 면접위원에게 보인다.
 */
// ---- 신입 채용 시즌(2026-12-03 사용자 결정) ----
// 목업은 시즌마다 신입 데이터를 따로 들고, 요청이 온 시즌의 것을 db 에 펼쳐서(activateSeason) 지금까지의 신입 코드를 그대로 쓴다.
// 실제로는 모든 신입 표에 시즌 번호(recruitment_id)가 있고 요청의 시즌 번호로 거른다(DB 설계 3.40).
const NG_SEASON_KEYS = ['newGradTables', 'newGradSchedule', 'ngGroupMeta', 'ngGroupStamp', 'ngRegenPlan', 'ngAsked']
const NG_SEASON_MAPS = ['questionJobs', 'frozenQuestions'] // 경력과 함께 쓰는 기록. NEW_GRAD: 로 시작하는 것만 시즌을 따라간다
const freshSeasonData = () => ({ newGradTables: {}, newGradSchedule: {}, ngGroupMeta: new Map(), ngGroupStamp: new Map(), ngRegenPlan: null, ngAsked: new Map(), maps: {} })
/** 그 시즌의 데이터를 db 에 펼친다(앞의 시즌 것은 따로 넣어 둔다) */
function activateSeason(id) {
  if (id == null || db.ngActive === id) return
  if (db.ngActive != null) {
    const out = { maps: {} }
    NG_SEASON_KEYS.forEach((k) => (out[k] = db[k]))
    NG_SEASON_MAPS.forEach((m) => {
      out.maps[m] = [...db[m].entries()].filter(([k]) => k.startsWith('NEW_GRAD:'))
      out.maps[m].forEach(([k]) => db[m].delete(k))
    })
    db.ngSeasonData.set(db.ngActive, out)
  }
  const s = db.ngSeasonData.get(id) || freshSeasonData()
  NG_SEASON_KEYS.forEach((k) => (db[k] = s[k]))
  NG_SEASON_MAPS.forEach((m) => (s.maps[m] || []).forEach(([k, v]) => db[m].set(k, v)))
  db.ngSeasonData.delete(id)
  db.ngActive = id
}
/** 잠깐 그 시즌으로 바꿔 fn 을 하고 되돌린다 */
function withSeason(id, fn) {
  const before = db.ngActive
  activateSeason(id)
  try {
    return fn()
  } finally {
    activateSeason(before)
  }
}
const liveSeasons = () => db.ngSeasons.filter((s) => !s.isDeleted)
/** 마감하지 않은(면접 준비 · 면접 진행) 시즌(2026-12-15. 그전에는 진행 중만) */
const openSeasons = () => liveSeasons().filter((s) => s.status !== 'CLOSED')
/** 최근에 만든 것부터(시즌 ID 는 글자라 만든 때로 놓는다) */
const newestFirst = (a, b) => String(b.createdAt).localeCompare(String(a.createdAt))
/** 시즌 주소가 없는 요청(에이전트 화면 등)이 쓰는 시즌: 가장 최근에 만든 마감하지 않은 시즌 */
const defaultSeasonId = () => openSeasons().sort(newestFirst)[0]?.id ?? null
/** 지난 시즌의 견본 데이터: 지원자 여덟 정보와 일정 네 칸. 면접일은 shift 일 옮긴다(7의 배수라 요일이 같다) */
function pastSeasonData(shift, at, admin) {
  const past = freshSeasonData()
  NG.APPLICANT_TABLES.forEach((t) => { past.newGradTables[t.key] = { fileName: `${t.name}.xlsx`, rows: seasonSampleRows(t.key), uploadedAt: at, uploadedBy: admin } }) // 유형은 견본의 채용차수로 정한다
  NG_KINDS.forEach((k) => {
    const short = k.name.replace(/\s*면접$/, '')
    past.newGradSchedule[slotKey(k.code, 'APPLICANT')] = { fileName: `면접일정_${short}_지원자.xlsx`, rows: NG.scheduleApplicantRows(k.code).map((r) => ({ ...r, interview_date: r.interview_date ? ymdAdd(r.interview_date, shift) : r.interview_date })), uploadedAt: at, uploadedBy: admin }
    past.newGradSchedule[slotKey(k.code, 'INTERVIEWER')] = { fileName: `면접일정_${short}_면접위원.xlsx`, rows: NG.scheduleInterviewerRows(k.code), uploadedAt: at, uploadedBy: admin }
  })
  return past
}
/**
 * 처음 한 번: 견본 시즌 셋.
 *  NGR…01 지난 상반기: 면접일을 26주 앞으로 옮긴 견본. 자동 마감했고 마감일 + 30일이 지나 저절로 지워진다(2026-12-15)
 *  NGR…02 이번 하반기: 면접 진행. 지금 db 에 있는 신입 데이터(면접위원 화면의 조도 이 시즌)
 *  NGR…03 하반기 추가 채용: 면접일을 3주 앞으로 옮긴 견본. 자동 마감했고 아직 30일이 안 되어 목록에 "마감"으로 보인다
 * 상태는 autoCloseSeasons 가 면접 날짜로 맞춘다(01 · 03 은 마감, 01 은 지우기까지)
 */
function ensureSeasons() {
  if (db.ngSeasons.length) return
  const admin = db.users.find((u) => u.role === 'ADMIN')?.name || ''
  const base = { isDeleted: false, deletedAt: null, deletedBy: null, status: 'READY', autoClosed: false, createdBy: admin, updatedBy: admin }
  const [s1, s2, s3] = ['NGR2026030200000001', 'NGR2026090100000002', 'NGR2026091500000003']
  db.ngSeasons.push({ ...base, id: s1, name: '2026년 상반기 신입 채용', createdAt: '2026-03-02T09:00:00', updatedAt: '2026-05-20T10:00:00' })
  db.ngSeasons.push({ ...base, id: s2, name: '2026년 하반기 신입 채용', createdAt: '2026-09-01T09:00:00', updatedAt: '2026-09-01T09:00:00' })
  db.ngSeasons.push({ ...base, id: s3, name: '2026년 하반기 신입 추가 채용', createdAt: '2026-09-15T09:00:00', updatedAt: '2026-10-20T10:00:00' })
  db.ngActive = s2
  db.ngSeasonData.set(s1, pastSeasonData(-182, '2026-05-20T10:00:00', admin))
  db.ngSeasonData.set(s3, pastSeasonData(-21, '2026-10-20T10:00:00', admin))
  autoCloseSeasons()
}
/** 시즌의 면접일들(인성 · 직무 합쳐서, 오름차순) */
const seasonDates = (s) => withSeason(s.id, () => scheduleGroups().map((g) => g.date).filter(Boolean).sort())
/** 면접 시작일 = 가장 이른 면접일. 일정이 없으면 null(API 명세 10.4. 2026-12-15) */
const startDate = (s) => seasonDates(s)[0] || null
/** 면접 종료일 = 가장 늦은 면접일. 직접 마감해도 그대로. 일정이 없으면 null */
const endDate = (s) => seasonDates(s).pop() || null
/** 날짜로 정하는 상태(2026-12-15 사용자 결정): 종료일이 지났으면 마감, 시작일이 되었으면 면접 진행, 아니면 면접 준비 */
function statusByDate(s, today) {
  const end = endDate(s)
  const start = startDate(s)
  if (end && end < today) return 'CLOSED'
  if (start && start <= today) return 'OPEN'
  return 'READY'
}
/**
 * 자동 상태 바꾸기: 마감하지 않은 시즌의 상태를 면접 날짜로 맞춘다(시작일에 면접 진행, 종료일 다음 날 마감).
 * 자동 삭제(2026-12-15): 마감한 시즌은 면접 종료일 + 30일이 지나면 지운다(시즌 줄의 지움 표시만. 관리자의 지우기와 같다).
 * 실제로는 매일 00:10 의 자동 작업이 한다. 모의 서버는 요청이 올 때마다 본다
 */
function autoCloseSeasons() {
  const today = todayYmd()
  let closed = false
  for (const s of liveSeasons().filter((x) => x.status !== 'CLOSED')) {
    const next = statusByDate(s, today)
    if (next === s.status) continue
    const on = next === 'CLOSED' ? ymdAdd(endDate(s), 1) : startDate(s)
    Object.assign(s, { status: next, autoClosed: next === 'CLOSED', updatedAt: `${on || today}T00:10:00`, updatedBy: null })
    if (next === 'CLOSED') withSeason(s.id, () => { db.ngRegenPlan = null }) // 예약해 둔 "모두 다시 만들기"는 없앤다(손으로 마감할 때와 같다)
    closed = true
  }
  for (const s of liveSeasons().filter((x) => listUntil(x) && listUntil(x) < today)) {
    Object.assign(s, { isDeleted: true, deletedAt: new Date().toISOString(), deletedBy: null, updatedAt: `${ymdAdd(listUntil(s), 1)}T00:00:00`, updatedBy: null })
    closed = true
  }
  if (closed) syncGrants()
}
/**
 * 마감한 시즌은 면접 종료일 + 30일까지 보이고, 그다음 날 저절로 지운다(2026-12-15. 그전에는 마감한 날 + 30일에 목록에서만 뺐다)
 */
const LIST_DAYS_AFTER_CLOSE = 30
// 일정 없이 마감한 시즌은 마감한 날(수정일)부터 센다(서버와 같다)
const listUntil = (s) => (s.status !== 'CLOSED' ? null : ymdAdd(endDate(s) || String(s.updatedAt).slice(0, 10), LIST_DAYS_AFTER_CLOSE))
const listed = (s) => !listUntil(s) || todayYmd() <= listUntil(s)
const SEASON_STATUS_NAME = { READY: '면접 준비', OPEN: '면접 진행', CLOSED: '마감' }
/** 목록 · 시즌 화면 머리에 보일 것: 지원자 수(유형), 조 · 면접위원 수, 면접 기간, 면접이 남은 지원자 수(지울 때 알린다) */
function seasonSummary(s) {
  return withSeason(s.id, () => {
    const rows = ngRows('applicant')
    const groups = scheduleGroups()
    const dates = groups.map((g) => g.date).filter(Boolean).sort()
    const today = todayYmd()
    return {
      id: s.id, name: s.name, status: s.status, statusName: SEASON_STATUS_NAME[s.status],
      // 면접 시작일 · 종료일(2026-12-15. 직접 마감해도 그대로). 마감한 때 · 사람은 수정 칸(updatedAt · updatedBy)에서 읽는다
      interviewStartDate: dates[0] || null, interviewEndDate: dates[dates.length - 1] || null, autoClosed: !!s.autoClosed, listUntil: listUntil(s),
      createdAt: s.createdAt, createdBy: s.createdBy, updatedAt: s.updatedAt, updatedBy: s.updatedBy,
      applicants: rows.length,
      applicantTypes: NG_TYPES.filter((t) => rows.some((r) => (r.applicant_type || 'OPEN') === t)), // 지원자에 든 유형들(채용차수로 정한다. 2026-12-21)
      groups: groups.length,
      interviewers: new Set(groups.flatMap((g) => g.interviewers.map((m) => m.employeeNo))).size,
      firstDate: dates[0] || null,
      lastDate: dates[dates.length - 1] || null,
      upcomingApplicants: new Set(groups.filter((g) => g.date && g.date >= today).flatMap((g) => g.applicants.map((a) => a.applicantNo))).size,
    }
  })
}
const seasonOf = (id) => {
  const s = db.ngSeasons.find((x) => x.id === String(id) && !x.isDeleted)
  if (!s) throw new ApiError(404, 'SEASON_NOT_FOUND', '채용 시즌을 찾을 수 없습니다. 지워졌을 수 있습니다. 목록을 새로 읽어 주세요.')
  return s
}
function createSeason(body) {
  const name = txt(body?.name)
  if (!name) throw new ApiError(400, 'SEASON_NAME_REQUIRED', '채용 시즌 이름을 적어 주세요.')
  if (name.length > 60) throw new ApiError(400, 'SEASON_NAME_TOO_LONG', '채용 시즌 이름은 60자까지 적을 수 있습니다.')
  // 연도 · 반기는 2026-12-15 에 없앴다(사용자 결정: 등록 팝업에서 뺐다)
  // 유형은 2026-12-21 에 없앴다(사용자 결정: 등록 팝업에서 뺐다. 유형은 지원자마다 채용차수로 정한다). applicantType 을 보내도 보지 않는다
  const same = liveSeasons().find((s) => s.name === name)
  if (same) throw new ApiError(409, 'SEASON_NAME_TAKEN', listed(same) ? `"${name}"은 이미 있는 채용 시즌 이름입니다. 다른 이름을 적어 주세요.` : `"${name}"은 목록에서 빠진 지난 채용 시즌(마감 후 30일이 지남)의 이름입니다. 다른 이름을 적어 주세요.`)
  const now = new Date().toISOString()
  // 만들면 면접 준비다. 상태는 면접 날짜로만 바뀐다(2026-12-15). ID: NGR + 날짜 8자리 + 번호 8자리
  const s = { id: datedId('NGR'), name, status: 'READY', autoClosed: false, isDeleted: false, deletedAt: null, deletedBy: null, createdAt: now, createdBy: me().name, updatedAt: now, updatedBy: me().name }
  db.ngSeasons.push(s)
  return s
}
/**
 * 시즌 지우기: 실제로 지우지 않는다. 시즌에만 삭제 유무 Y · 삭제일을 적고, 그 아래의 지원자 · 면접 일정 · 질문 · 사전 리포트 줄은 그대로 둔다.
 * 읽는 곳은 모두 지우지 않은 시즌을 거쳐 읽으므로 함께 안 보이게 된다(목록 · 두 탭 · 면접위원 화면 · 권한 계산). 면접위원이 이미 받은 권한은 만료일까지 그대로 둔다
 */
function deleteSeason(s) {
  const now = new Date().toISOString()
  Object.assign(s, { isDeleted: true, deletedAt: now, deletedBy: me().name, updatedAt: now, updatedBy: me().name })
  syncGrants()
}

function seedForInterviewer() {
  // 견본은 기본 시즌(가장 최근의 마감하지 않은 시즌)에 채운다
  const id = defaultSeasonId()
  if (id != null && db.ngActive !== id) return withSeason(id, seedForInterviewer)
  const admin = db.users.find((u) => u.role === 'ADMIN')?.name || ''
  if (!Object.keys(db.newGradSchedule).length) {
    const at = new Date().toISOString()
    NG_KINDS.forEach((k) => {
      const short = k.name.replace(/\s*면접$/, '')
      db.newGradSchedule[slotKey(k.code, 'APPLICANT')] = { fileName: `면접일정_${short}_지원자.xlsx`, rows: NG.scheduleApplicantRows(k.code), uploadedAt: at, uploadedBy: admin }
      db.newGradSchedule[slotKey(k.code, 'INTERVIEWER')] = { fileName: `면접일정_${short}_면접위원.xlsx`, rows: NG.scheduleInterviewerRows(k.code), uploadedAt: at, uploadedBy: admin }
    })
  }
  if (!NG.APPLICANT_TABLES.some((t) => db.newGradTables[t.key])) {
    const at = new Date().toISOString()
    NG.APPLICANT_TABLES.forEach((t) => { db.newGradTables[t.key] = { fileName: `${t.name}.xlsx`, rows: seasonSampleRows(t.key), uploadedAt: at, uploadedBy: admin } })
  }
  if (!exRows('exp_applicant').length) expSync(admin)
}

/** 경력 면접 방의 질문 스타일 글(API 명세 17.1. 2026-12-15): 고른 질문 스타일의 말투로 바꾸는 함수 둘(질문, 예상 꼬리 질문). 없거나 쓰지 않는 질문 스타일이면 null(기본 글) */
function expRoomRewrite(personaId) {
  const p = personaId ? db.personas.find((x) => x.id === personaId && x.enabled) : null
  if (!p) return null
  const main = PERSONA_REWRITE[p.id] || ((t) => `[${p.name}] ${t}`)
  return { main, follow: PERSONA_REWRITE[p.id] ? (t) => t : (t) => `[${p.name}] ${t}` }
}

// ---- 면접위원 > 신입 조 면접: 지원자의 사전 리포트와 질문(견본) ----
/** 내 물었음 표시(그 조 전체). 없으면 만든다 */
const ngAskedOf = (type, code) => {
  const k = `${type}:${code}:${me().employeeNo}`
  if (!db.ngAsked.has(k)) db.ngAsked.set(k, {})
  return db.ngAsked.get(k)
}
const ngAskedView = (type, code) => ({ items: Object.fromEntries(Object.entries(ngAskedOf(type, code)).map(([no, m]) => [no, Object.keys(m)]).filter(([, ks]) => ks.length)) })
/**
 * 조 면접에서 지원자 한 명의 사전 리포트와 질문(기본 질문). personaId 를 주면 그 질문 스타일의 말투로 바꾼 질문(2026-12-15 C-5. API 명세 12.1).
 * 면접위원의 신입 질문 다시 만들기와 그 묶음은 없앴다(2026-12-15).
 */
function ngApplicantView(type, code, no, personaId = null) {
  const g = myGroup(type, code)
  const row = g.applicants.find((x) => x.applicantNo === no)
  if (!row) throw new ApiError(404, 'GROUP_APPLICANT_NOT_FOUND', '이 조의 지원자가 아닙니다.')
  const info = ngRows('applicant').find((r) => r.applicant_no === no)
  const applicantType = info?.applicant_type || 'OPEN'
  return withPersonas({
    applicant: { ...row, applicantType, applyEducation: info?.apply_education || '' },
    brief: ngBrief(no),
    // 그 조의 면접 종류 하나만(2026-12-05. API 명세 12.1). 쓰다가 끈 면접 종류는 이미 만든 질문을 보여 준다
    interviews: kindsFor('NEW_GRAD', applicantType).filter((t) => t === g.interviewType).map((interviewType) => {
      const a = db.agents.find((x) => x.track === 'NEW_GRAD' && x.applicantType === applicantType && x.interviewType === interviewType)
      const agent = agentBrief(a)
      const interviewTypeName = a ? a.name : kindName('NEW_GRAD', applicantType, interviewType)
      if (!a || !shownKind(a)) return { interviewType, interviewTypeName, agent, questions: [], regen: null, note: '', defaultPersona: null }
      // 관리자 화면(신입 > 지원자)의 생성 결과와 같은 것이다. 다시 만든 표시 칸은 주지 않는다
      const qset = questionSet('NEW_GRAD', no, applicantType, interviewType)
      const { kindSummary, questions: made } = withKindSummary(qset, false, ngBrief(no), true)
      const questions = made.map((q) => {
        const o = { ...q }
        ;['persona', 'followPersonas'].forEach((k) => delete o[k])
        return o
      })
      // 면접 종류별 요약(API 명세 12.1 kindSummary. 2026-12-15 면접위원 화면도 관리자와 같은 사전 리포트를 그린다)
      return { interviewType, interviewTypeName, agent, questions, regen: null, note: questionNote(qset), defaultPersona: null, kindSummary }
    }),
  }, personaId)
}
/** 내가 평가위원으로 들어 있는 조. 아니면 404 */
function myGroup(type, code) {
  const no = me().employeeNo
  const g = scheduleGroups(ngKindOf(type)).find((x) => x.groupCode === code && x.interviewers.some((m) => m.employeeNo === no))
  if (!g) throw new ApiError(404, 'GROUP_NOT_FOUND', '내가 들어가는 조가 아닙니다.')
  return {
    interviewType: g.interviewType, interviewTypeName: g.interviewTypeName,
    // locked: 면접일이 지난 조다(면접일 다음 날부터). 볼 수만 있고 면접 시작 · 질문 다시 만들기를 할 수 없다(2026-11-27 사용자 결정)
    groupCode: g.groupCode, date: g.date, locked: !!g.locked,
    interviewers: g.interviewers.map((m) => ({ employeeNo: m.employeeNo, name: m.name, department: m.department })),
    applicants: g.applicants.map((a) => ({ order: a.order, applicantNo: a.applicantNo, name: a.name, applyDivision: a.applyDivision, jobCategory: a.jobCategory, majorField: a.majorField })),
  }
}
/** 지원자 정보(테이블 8개)로 만든 사전 리포트. 지원자 정보가 올라오지 않았으면 null */
function ngBrief(applicantNo) {
  const of = (table) => ngRows(table).filter((r) => r.applicant_no === applicantNo)
  const a = of('applicant')[0]
  if (!a) return null
  const edus = of('applicant_education')
  const last = edus.find((e) => e.is_apply_education === 'Y') || edus[edus.length - 1]
  const careers = of('applicant_career')
  const awards = of('applicant_award')
  const acts = of('applicant_activity')
  const certs = of('applicant_certificate')
  const essay = of('applicant_essay')[0]
  const note = edus.map((e) => e.academic_note).find(Boolean)
  const checks = []
  if (note) checks.push(`학업 중 특이사항이 있습니다: ${note}. 그 기간에 한 일을 확인해 주세요.`)
  if (last && last.gpa_converted < 3.5) checks.push(`전공 학점이 낮은 편입니다(${last.gpa_converted} / ${last.gpa_max}). 전공 과목의 이해를 확인해 주세요.`)
  if (last && last.gpa_converted >= 4.3) checks.push(`학점이 높습니다(${last.gpa_converted} / ${last.gpa_max}). 진학이 아니라 취업을 고른 이유를 확인해 주세요.`)
  if (!careers.length) checks.push('인턴 · 현장 경험이 없습니다. 프로젝트에서 본인이 맡은 부분을 구체적으로 확인해 주세요.')
  if (acts.some((x) => /회장|팀장|대표/.test(x.activity_detail))) checks.push('책임지는 자리를 맡았다고 적었습니다. 직접 내린 결정을 확인해 주세요.')
  const history = [
    ...edus.map((e) => ({ label: '학력', text: `${e.edu_level} · ${e.school_name} ${e.major_name} · ${e.admission_ym} ~ ${e.graduation_ym}(${e.graduation_status}) · 학점 ${e.gpa_converted} / ${e.gpa_max}` })),
    ...careers.map((c) => ({ label: '경력', text: `${c.company_name} ${c.department} ${c.position} · ${c.career_detail}` })),
    ...acts.map((x) => ({ label: '대내외활동', text: `${x.activity_name}(${x.start_ym} ~ ${x.end_ym}) · ${x.activity_detail}` })),
    ...awards.map((w) => ({ label: '수상', text: `${w.award_ym} ${w.award_name} · ${w.award_org}` })),
    ...certs.map((c) => ({ label: c.category === '어학' ? '어학' : '자격', text: [c.cert_name, c.cert_grade, c.score ? `${c.score}점` : ''].filter(Boolean).join(' ') })),
  ]
  return {
    headline: `${last ? `${last.major_name} ${last.edu_level}` : a.final_education} · ${a.job_category} 지원${last ? ` · 학점 ${last.gpa_converted} / ${last.gpa_max}` : ''}`,
    points: [
      `주요 활동: ${a.main_activities}`,
      awards.length ? `수상 ${awards.length}건: ${awards.map((w) => w.award_name).join(', ')}` : careers.length ? `현장 경험: ${careers[0].company_name} ${careers[0].position}` : '수상과 현장 경험은 적지 않았습니다',
      essay ? `지원 동기: ${essay.essay1}` : '에세이가 올라오지 않았습니다',
    ],
    checks: checks.slice(0, 3),
    history,
    excluded: ['생년월일', '국적', '학교지역'],
    // 지원 학력 · 총경력(API 명세 10.2. 2026-12-31. 서버 NewGradBrief.applyEducation · totalCareer)
    applyEducation: a.apply_education ? [a.apply_education, a.graduation_status].filter(Boolean).join(' ') : '',
    totalCareer: ngTotalCareer(careers),
  }
}
/** 신입 총 경력: 인턴을 포함한 기간(겹친 달은 한 번) + 인턴이 있으면 "(인턴 …)". 없으면 "경력없음" */
function ngTotalCareer(careers) {
  if (!careers.length) return '경력없음'
  const interns = careers.filter((c) => c.is_intern === 'Y')
  return ngPeriod(careers) + (interns.length ? ` (인턴 ${ngPeriod(interns)})` : '')
}
function ngPeriod(careers) {
  const mon = (d) => (/^\d{4}-\d{2}/.test(d || '') ? Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 : null)
  const now = mon(todayYmd())
  const months = new Set()
  careers.forEach((c) => {
    const from = mon(c.join_year_month)
    const to = c.is_employed === 'Y' ? now : mon(c.leave_year_month)
    if (from == null || to == null) return
    for (let m = from; m <= Math.min(to, now); m += 1) months.add(m)
  })
  if (!months.size) return `${careers.length}건`
  return monthsText(months.size)
}
/** 그 에이전트의 질문 유형으로 만든 질문 견본. 우선순위 순으로 보되, 지원자에 따라 몇 개를 건너뛰어(조건에 맞지 않는 것처럼) 사람마다 조금씩 다르게 한다 */
// 예상 꼬리 질문의 견본이 모자랄 때 채우는 일반 질문(질문 유형의 예시에는 꼬리 질문이 한두 개뿐이다)
// 여러 질문에 같은 문장이 되풀이되지 않게 질문의 순서만큼 돌려서 쓴다(2026-11-27 전체 점검)
const GENERIC_FOLLOWUPS = [
  '그때 본인이 직접 한 일은 무엇이었나요?', '결과를 어떻게 확인했나요?', '다시 한다면 무엇을 다르게 하겠습니까?', '그 경험에서 배운 것을 이후에 어디에 썼나요?',
  '그 판단의 근거는 무엇이었나요?', '주변에서는 어떻게 반응했나요?', '가장 예상과 달랐던 점은 무엇이었나요?', '같은 상황이 지금 온다면 무엇부터 하겠습니까?',
]
// 예시 칸에 질문이 아니라 안내 글이 적힌 유형(신입 직무 필수 지식: "(직무별 필수 지식 목록에서 …)")에 쓰는 질문 견본
const JOB_KNOWLEDGE = [
  '지원하신 직무에서 가장 기본이 되는 원리 하나를 골라, 왜 그렇게 동작하는지 설명해 주세요.',
  '그 원리가 실제 제품에서 한계에 부딪히는 경우는 언제이고, 보통 어떻게 풉니까?',
  '비슷한 목적으로 쓰는 두 가지 기술을 골라 장단점을 비교해 주세요.',
  '측정값이 이론값과 다르게 나왔다면 무엇부터 의심하시겠습니까?',
  '성능과 비용이 서로 부딪힐 때 어떤 기준으로 고르시겠습니까?',
  '전공에서 배운 내용 가운데 지원 직무에 가장 직접 쓰일 것 하나를 골라 설명해 주세요.',
  '숫자로 확인하기 어려운 결과가 맞는지는 어떻게 확인하시겠습니까?',
  '기존 방식을 그대로 쓸 수 없는 조건이 주어진다면 어디서부터 바꾸시겠습니까?',
  '최근 관심 있게 본 기술 변화 하나와, 그것이 지원 직무에 주는 영향을 말씀해 주세요.',
  '설계나 실험에서 여유를 얼마나 둘지 어떻게 정하시겠습니까?',
]
// 지식을 묻는 질문의 예상 꼬리 질문(유형의 생성 기준: 기술 비교, 응용, 분석 · 추론으로 넓힌다)
const KNOWLEDGE_FOLLOWUPS = [
  '그렇게 되는 이유를 원리부터 설명해 주세요.', '조건이 달라지면 결과는 어떻게 바뀝니까?', '실제 제품에서는 그 점을 어떻게 다룹니까?',
  '다른 방법과 비교하면 무엇이 다릅니까?', '그 방법이 맞지 않는 경우는 언제입니까?', '그 판단을 뒷받침하는 근거는 무엇입니까?',
]
// 신입은 한 유형으로 질문을 여러 개 만든다. 둘째부터는 예시 문장을 되풀이하지 않고 이 견본을 쓴다(유형마다 다른 자리에서 시작한다)
const MORE_QUESTIONS = [
  '지원서에 적은 경험 가운데 본인이 직접 결정한 일 하나를 골라, 그렇게 정한 이유를 말씀해 주세요.',
  '계획대로 되지 않았던 때가 있었다면 무엇을 가장 먼저 바꾸셨나요?',
  '함께한 사람들과 의견이 달랐던 때에 어떻게 풀었는지 말씀해 주세요.',
  '결과가 잘 나왔다는 것을 무엇으로 확인하셨나요?',
  '맡은 일 가운데 가장 시간이 많이 든 부분은 무엇이었고, 어떻게 줄이셨나요?',
  '도움을 받은 부분과 혼자 해낸 부분을 나눠서 말씀해 주세요.',
  '같은 일을 다시 한다면 무엇을 다르게 하시겠습니까?',
  '그 경험에서 배운 것을 이후에 실제로 써 본 적이 있나요?',
  '처음 세운 목표와 마지막 결과가 달랐다면 그 차이는 어디에서 생겼나요?',
  '맡은 역할이 중간에 바뀐 적이 있다면 그 까닭을 말씀해 주세요.',
  '시간이 모자랐을 때 무엇을 남기고 무엇을 포기하셨나요?',
  '본인의 판단이 틀렸다는 것을 알게 된 때가 있었나요? 그 뒤에 어떻게 하셨나요?',
  '그 일을 하면서 스스로 정한 기준이나 원칙이 있었나요?',
  '주변 사람들은 그때의 본인을 어떻게 평가했나요?',
  '가장 예상하지 못한 문제는 무엇이었고, 어떻게 알아차리셨나요?',
  '그 경험을 지원하신 직무에서 어떻게 쓸 수 있다고 보시나요?',
  '다른 사람에게 일을 맡겨야 했던 때에 무엇을 기준으로 나누셨나요?',
  '그때 얻은 결과 가운데 지금도 아쉬운 점은 무엇인가요?',
  '비슷한 상황에 놓인 후배에게 한 가지를 알려 준다면 무엇을 말씀하시겠습니까?',
  '그 일을 시작하게 된 계기는 무엇이었나요?',
]
function sampleQuestions(a, seed, onlyFallback = false, setting = PREP_DEFAULT, owner = '') {
  // 신입은 순위 묶음마다 설정의 수만큼(묶음 안의 유형을 돌려 가며), 경력은 지원자 한 명에게 설정의 수까지(2026-12-31). 대체 질문은 유형마다 하나다
  const newGrad = a.track === 'NEW_GRAD'
  const names = Object.fromEntries([...NG.APPLICANT_TABLES, ...EX.EXP_TABLES].map((t) => [t.key, t.name]))
  // 2026-12-14: 순위(rank) 순. 같은 순위 묶음 안에서는 지원자마다 고르는 차례가 다르다(실제로는 지원서와 관련이 큰 것부터). "모자랄 때만"은 맨 뒤
  const ranked = prepOf(a).items.map((t, i) => ({ ...t, priority: t.rank || i + 1, idx: i })).filter((t) => t.enabled).filter((t) => newGrad || (seed + t.idx) % 4 !== 3)
  const rot = (list) => (list.length > 1 ? [...list.slice(seed % list.length), ...list.slice(0, seed % list.length)] : list)
  const byRank = [...new Set(ranked.map((t) => t.priority))].sort((x, y) => x - y).flatMap((r) => rot(ranked.filter((t) => t.priority === r)))
  const types = [...byRank.filter((t) => !t.onlyFill), ...byRank.filter((t) => t.onlyFill)]
  const cycle = (list, count) => Array.from({ length: count }, (_, i) => ({ t: list[i % list.length], n: Math.floor(i / list.length) }))
  const picked = newGrad && !onlyFallback
    ? [...new Set(byRank.map((t) => t.priority))].flatMap((r) => cycle(byRank.filter((t) => t.priority === r), setting.maxQuestions))
    : cycle(types, Math.min(types.length, setting.maxQuestions))
  let extra = 0 // 유형의 둘째 질문부터는 견본 글을 세트 안에서 차례로 쓴다(스무 개까지 겹치지 않는다)
  return picked.map(({ t, n }, i) => {
    const lines = t.examples.split('\n').map((s) => s.trim()).filter(Boolean)
    const fallback = onlyFallback || !lines.length
    const guide = /^\(.*\)$/.test(lines[0] || '')
    const text = fallback ? t.fallback : guide ? JOB_KNOWLEDGE[(seed + n) % JOB_KNOWLEDGE.length] : n ? MORE_QUESTIONS[(seed + extra++) % MORE_QUESTIONS.length] : lines[0]
    // 예상 꼬리 질문: 질문 유형의 예시에 있는 것을 먼저 쓰고(예시의 첫 문장을 질문으로 쓴 때만), 모자라면 일반 질문으로 설정의 개수까지 채운다
    const more = guide ? KNOWLEDGE_FOLLOWUPS : GENERIC_FOLLOWUPS
    const at = (i * 3) % more.length
    const follow = [...(guide || n ? [] : lines.slice(1)), ...more.slice(at), ...more.slice(0, at)].slice(0, setting.maxFollowUps)
    return {
      id: questionId(qPrefix(a.track), `${owner}|${a.id}|${seed}|${onlyFallback ? 'F' : ''}|${t.id}${n ? `|${n}` : ''}`, { typeId: t.id }), order: i + 1, text, followUps: fallback ? [] : follow,
      typeName: t.name, priority: t.priority, basis: [...new Set((t.conditions || []).map((c) => names[c.source] || c.source))], fallback, // 질문 유형의 대상 조건이 글(rule)로 바뀐 뒤로는 conditions 가 없다
    }
  }).filter((q) => q.text)
}

// ---- 질문 생성 결과(지원자 × 면접 종류). 신입 · 경력이 같이 쓴다 ----
// 질문은 화면에서 누르는 일이 아니라 정해진 때에 도는 자동 작업이 한꺼번에 만든다(2026-11-27 사용자 결정). 화면에서는 결과를 보고, 필요한 지원자만 다시 만든다.
// 목업은 지원자 번호로 몇 명에게 문제(실패 · 대체 질문 · 개수 부족 · 만들기 전)를 정해 두고, 다시 만들면 몇 초 뒤에 정상으로 바뀐다.
const QUESTION_RUN_MS = 4000 // 다시 만드는 데 걸리는 시간(견본)
/** 지난 자동 생성: 오늘 02:00(지금이 그 전이면 어제 02:00). 다음은 그 하루 뒤 */
function lastBatchAt() {
  const d = new Date()
  d.setHours(2, 0, 0, 0)
  if (d.getTime() > Date.now()) d.setDate(d.getDate() - 1)
  return d.getTime()
}
// 견본의 문제: i = 지원자 번호의 끝 네 자리 - 1
const QUESTION_ISSUES = {
  NEW_GRAD: (i, type) => (i % 97 === 30 ? 'NONE' : type === 'PERSONALITY' && i % 37 === 5 ? 'FAILED' : type === 'JOB' && i % 41 === 9 ? 'FALLBACK' : type === 'PERSONALITY' && i % 53 === 17 ? 'SHORT' : ''),
  EXPERIENCED: (i, type) => (i === 50 ? 'NONE' : type === 'TECH' && i % 13 === 4 ? 'FAILED' : type === 'HR' && i % 17 === 8 ? 'FALLBACK' : type === 'TECH' && i % 23 === 11 ? 'SHORT' : ''),
}
// 신입 지원자의 면접일(일정 파일의 지원자 줄). 면접 종류마다 따로 둔다. 파일이 바뀌면 다시 만든다
const ngDateCache = new Map() // 면접 종류 → { rows, map(접수번호 → 면접일) }
function ngDateMap(type) {
  const rows = db.newGradSchedule[slotKey(type, 'APPLICANT')]?.rows || null
  let c = ngDateCache.get(type)
  if (!c || c.rows !== rows) ngDateCache.set(type, (c = { rows, map: new Map((rows || []).map((r) => [r.applicant_no, r.interview_date])) }))
  return c.map
}
/** type 을 주면 그 면접 종류의 면접일, 없으면 두 면접 종류 가운데 늦은 날 */
function ngInterviewDate(applicantNo, type) {
  return (type ? [type] : NG_KINDS.map((k) => k.code)).map((t) => ngDateMap(t).get(applicantNo)).filter(Boolean).sort().pop() || null
}
/**
 * 질문 잠금: 면접일이 지났으면(다음 날부터. 경력은 면접 방에서 시작했어도) 그 면접 종류의 질문을 다시 만들 수 없다. 면접에 쓴 질문을 기록으로 그대로 둔다.
 * 일정이 없는 지원자는 잠기지 않는다.
 */
function questionLock(track, id, interviewType) {
  const today = todayYmd()
  if (track === 'EXPERIENCED') {
    const r = exRows('exp_interview').find((x) => x.applicant_id === id && x.interview_type === interviewType)
    // 이 면접 종류의 일정이 없어도, 지원자의 마지막 면접일이 지났으면 잠근다(다시 추출 · 가져오기와 같은 기준. 2026-11-27 전체 점검)
    const closed = applicantClosed('EXPERIENCED', id).closed
    if (!r) return { locked: closed, date: null }
    return { locked: closed || r.interview_date < today || expRoomState(r, Date.now()).status !== 'CREATED', date: r.interview_date }
  }
  // 그 면접 종류의 일정으로 잠근다(임원면접일과 기술면접일이 다를 수 있다)
  const date = ngInterviewDate(id, interviewType)
  return { locked: !!date && date < today, date } // 2026-12-16: 면접일 다음 날부터 잠근다(당일에는 다시 만들 수 있다)
}
const questionKey = (track, id, interviewType) => `${track}:${id}:${interviewType}`
/**
 * 지원자 한 명 × 면접 종류 하나의 질문과 생성 결과.
 * status: OK(정상) · SHORT(개수 부족) · FALLBACK(대체 질문) · FAILED(실패) · NONE(만들기 전) · RUNNING(만드는 중) · SKIPPED(만들지 않음: 에이전트의 사용 여부가 N)
 */
function questionSet(track, id, applicantType, interviewType) {
  // 고른 질문만 다시 만들기가 끝났으면 그 결과를 지금 쓰는 질문으로 둔다(2026-12-09)
  const key = questionKey(track, id, interviewType)
  const pending = db.partialJobs.get(key)
  if (pending && pending.readyAt <= Date.now()) {
    db.questionJobs.set(key, pending.job)
    db.partialJobs.delete(key)
  }
  const s0 = questionSetBase(track, id, applicantType, interviewType)
  const s = { ...s0, defaultPersona: null, partialRunning: db.partialJobs.has(key) }
  // 경력: 질문을 만들 때 첨부파일을 쓰지 못했는지, 그 뒤에 첨부파일이 다시 추출됐는지(2026-11-27 사용자 결정: 실패한 첨부파일 없이 만들고 표시한다, 다시 추출해도 질문은 저절로 바꾸지 않는다)
  if (track !== 'EXPERIENCED' || !s.questions.length) return { ...s, missingAttachments: [], changedAttachments: [] }
  const use = attachmentUse(id, s.generatedAt)
  const all = exOf('exp_attachment', id).length
  // 첨부파일을 하나도 쓰지 못했으면 "참고한 지원자 정보"에서 첨부문서를 뺀다
  const questions = use.missing.length && use.missing.length === all ? s.questions.map((q) => ({ ...q, basis: q.basis.filter((b) => b !== '첨부파일') })) : s.questions
  return { ...s, questions, missingAttachments: use.missing, changedAttachments: use.changed }
}
function questionSetBase(track, id, applicantType, interviewType) {
  const a = db.agents.find((x) => x.track === track && x.applicantType === agentTypeOf(track, applicantType) && x.interviewType === interviewType) || null
  const lock = questionLock(track, id, interviewType)
  const job = db.questionJobs.get(questionKey(track, id, interviewType)) || null
  // 질문을 만든 때의 설정: 다시 만든 것은 그때의 에이전트 설정, 자동 생성으로 만든 견본은 처음 값(질문 5개 · 꼬리 질문 2개)
  const setting = job?.setting || PREP_DEFAULT
  const base = {
    interviewType, interviewTypeName: a ? a.name : kindName(track, applicantType, interviewType), agent: agentBrief(a),
    target: setting.maxQuestions * (track === 'NEW_GRAD' && a ? rankGroups(a) : 1),
    maxFollowUps: setting.maxFollowUps, locked: lock.locked, interviewDate: lock.date, round: job ? job.round : 0, regeneratedBy: job ? job.by : '', generatedAt: null, reason: '', questions: [],
    ...(track === 'EXPERIENCED' ? { waitingFor: null } : {}), // 경력만(API 명세 11.3. 2026-12-21)
  }
  if (!a) return { ...base, status: 'FAILED', reason: `맞는 면접 종류가 없습니다(면접 종류 코드 ${interviewType}).` }
  // 사용 여부가 N이면 만들지 않는다. 다만 이미 만든 질문이 있으면 그대로 보여 준다(kindOff. 다시 만들 수 없다. 2026-11-27 사용자 결정, 2026-12-15 기준을 "만든 질문이 있는가"로)
  if (!shownKind(a)) return { ...base, status: 'SKIPPED', reason: '면접 종류를 사용하지 않아 질문을 만들지 않습니다.' }
  if (!a.enabled) base.kindOff = true
  const now = Date.now()
  if (job && now < job.startedAt + job.runMs) return { ...base, status: 'RUNNING' }
  const seed = Number(String(id).slice(-4))
  // 다시 만든 것과 잠긴 것(이미 면접에 쓴 질문)에는 견본의 문제를 넣지 않는다
  // 경력 HR면접: 기술면접이 끝나기를 기다린다(API 명세 11.3. 2026-12-21). 사람이 다시 만든 것(job)과 잠긴 것은 기다리지 않는다
  if (track === 'EXPERIENCED' && !job && !lock.locked && expWaitingFor(id, interviewType)) return { ...base, status: 'NONE', waitingFor: 'TECH', reason: '기술면접이 끝나면 그 결과를 반영해 만듭니다.' }
  const issue = job || lock.locked ? '' : QUESTION_ISSUES[track](seed - 1, interviewType)
  if (issue === 'NONE') return { ...base, status: 'NONE', reason: '지난 자동 생성 뒤에 들어온 지원자입니다. 다음 자동 생성 때 만들어집니다.' }
  if (issue === 'FAILED') return { ...base, status: 'FAILED', reason: 'AI 응답 형식이 맞지 않아 질문을 만들지 못했습니다.' }
  // 다시 만들면 질문 유형을 고르는 자리를 옮겨 다른 묶음이 나오게 한다(견본)
  // 잠긴 질문(면접일 다음 날부터)은 처음 읽을 때의 것을 굳혀 둔다. 그 뒤에 질문 유형을 고치거나 지워도 바뀌지 않는다(2026-11-27 전체 점검. freezeLocked 가 고치기 전에 굳힌다)
  const key = questionKey(track, id, interviewType)
  // job.fixed: 고른 질문만 다시 만든 묶음(그때의 질문을 그대로 둔다. 2026-12-06)
  let questions = lock.locked && db.frozenQuestions.has(key) ? db.frozenQuestions.get(key) : job?.fixed || sampleQuestions(a, seed + (job ? job.round * 2 + 1 : 0), issue === 'FALLBACK', setting, key)
  if (lock.locked && !db.frozenQuestions.has(key)) db.frozenQuestions.set(key, questions)
  if (issue === 'SHORT') questions = questions.slice(0, Math.max(1, Math.floor(base.target / 2)))
  // 만든 때: 다시 만들었으면 그때, 아니면 지난 자동 생성. 면접일이 있으면 면접일 이틀 전의 자동 생성보다 늦지 않게 한다(지난 면접의 질문이 면접 뒤에 만들어진 것으로 보이지 않게)
  const beforeInterview = lock.date ? new Date(`${lock.date}T02:00:00`).getTime() - 2 * 86400000 : Infinity
  const generatedAt = iso(job ? job.startedAt + job.runMs : Math.min(lastBatchAt(), beforeInterview))
  if (!questions.length) return { ...base, status: 'FAILED', reason: prepOf(a).items.some((x) => x.enabled) ? '조건을 만족하는 질문 유형이 없습니다.' : '사용 중인 질문 유형이 없습니다.' }
  if (issue === 'FALLBACK') return { ...base, status: 'FALLBACK', reason: `AI가 만들지 못한 질문 ${questions.length}개에 대체 질문을 넣었습니다.`, generatedAt, questions }
  // 목표의 70% 를 넘지 못했으면 까닭이 무엇이든 개수 부족이다(서버와 같다. 딱 70% 도 부족. 2026-12-31 사용자 결정. 개수 부족은 확인 필요: 2026-12-28)
  if (questions.length * 10 <= base.target * 7) return { ...base, status: 'SHORT', reason: `AI가 질문을 ${questions.length}개만 만들었습니다.`, generatedAt, questions }
  return { ...base, status: 'OK', generatedAt, questions }
}
/** 짧은 모양: 다른 응답(질문 생성 결과 · 리포트 · 면접 방)에 붙인다 */
const agentBrief = (a) => (a ? { id: a.id, track: a.track, applicantType: a.applicantType, interviewType: a.interviewType, name: a.name, enabled: a.enabled, liveEnabled: a.liveEnabled } : null)
/** 면접 종류 코드의 이름(그 구분 · 유형의 면접 종류에서). 없으면 정해 둔 이름 또는 코드 */
// 지원자의 유형 → 에이전트 유형(서버 ExpTypes.agentType. 2026-12-29 고객 요청): 경력은 신입박사 · 유형 없음 → PHD(신입박사(석사)), 기업 경력이 든 셋 → CAREER(기업체). 신입은 그대로
const agentTypeOf = (track, applicantType) => (track !== 'EXPERIENCED' ? applicantType : /^CAREER/.test(applicantType || '') ? 'CAREER' : 'PHD')
const kindName = (track, applicantType, code) => db.agents.find((x) => x.track === track && x.applicantType === agentTypeOf(track, applicantType) && x.interviewType === code)?.name || firstKindName(track, code)
/**
 * 질문을 만들고 보여 주는 면접 종류인가: 사용 중이거나, 이 면접 종류로 만든 질문이 있다(2026-12-15. 백엔드 AgentDto.isShown 과 같다).
 * 모의 서버는 사용 중인 면접 종류의 질문을 읽을 때 만들므로, "켠 적이 있다"(madeSets. 응답에는 싣지 않는다)를 "만든 질문이 있다"로 본다
 */
const shownKind = (a) => !!(a.enabled || a.madeSets)
/**
 * 질문을 만드는 면접 종류의 코드(순서대로): 그 구분 · 유형에 등록된 면접 종류 가운데 사용 여부가 Y인 것(2026-11-27 사용자 결정. 1개면 1개, 3개면 3개).
 * 사용 여부가 N이라도 이미 만든 질문이 있으면 넣는다(그 질문을 보여 준다. kindOff)
 */
const kindsFor = (track, applicantType) => db.agents.filter((a) => a.track === track && a.applicantType === agentTypeOf(track, applicantType) && shownKind(a)).sort((x, y) => x.order - y.order).map((a) => a.interviewType)
/** 경력 면접 일정의 면접 종류: 이름과, 맞는 면접 종류가 없는가(코드가 없거나, 사용 여부가 N이고 만든 질문도 없는 면접 종류) */
function expKindOf(r) {
  const a = expAgentOf(r)
  return { interviewTypeName: a ? a.name : firstKindName('EXPERIENCED', r.interview_type), kindMissing: !a || !shownKind(a) }
}
/** 확인이 필요한가: 정상이 아니고(개수 부족 · 대체 질문 · 실패 · 만들기 전) 잠기지 않았다. 기술면접을 기다리는 HR면접은 "만들기 전"으로 세지 않는다(API 명세 11.3. 2026-12-21) */
const needsCheck = (s) => !s.locked && !s.kindOff && !s.waitingFor && ['SHORT', 'FALLBACK', 'FAILED', 'NONE'].includes(s.status)
/** 목록 한 줄에 붙이는 요약(질문 문장은 뺀다) */
const questionBrief = (s) => ({ interviewType: s.interviewType, interviewTypeName: s.interviewTypeName, kindOff: !!s.kindOff, status: s.status, count: s.questions.length, target: s.target, reason: s.reason, locked: s.locked, interviewDate: s.interviewDate, generatedAt: s.generatedAt, round: s.round, check: needsCheck(s), missingAttachments: s.missingAttachments, changedAttachments: s.changedAttachments, ...(s.waitingFor !== undefined ? { waitingFor: s.waitingFor } : {}) })
/** 지원자 한 명의 상태: RUNNING(만드는 중인 것이 있다) · CHECK(확인이 필요한 것이 있다) · OK */
const questionStateOf = (sets) => (sets.some((s) => s.status === 'RUNNING' || s.partialRunning) ? 'RUNNING' : sets.some(needsCheck) ? 'CHECK' : 'OK')
/** 지원자 전체의 요약. people: [{ id, applicantType }] */
function questionSummary(track, people) {
  const sum = { total: people.length, ok: 0, check: 0, running: 0, byStatus: { OK: 0, SHORT: 0, FALLBACK: 0, FAILED: 0, NONE: 0, RUNNING: 0, SKIPPED: 0 }, locked: 0, lastBatchAt: iso(lastBatchAt()), nextBatchAt: iso(lastBatchAt() + 86400000) }
  people.forEach((p) => {
    const sets = kindsFor(track, p.applicantType).map((type) => questionSet(track, p.id, p.applicantType, type))
    sets.forEach((s) => { sum.byStatus[s.status] += 1 })
    if (sets.some((s) => s.locked)) sum.locked += 1
    sum[{ OK: 'ok', CHECK: 'check', RUNNING: 'running' }[questionStateOf(sets)]] += 1
  })
  return sum
}
/** 다시 만들기 작업을 건다. delay: 여러 명을 한꺼번에 걸 때 조금씩 늦게 끝나게 */
/** 날짜만 남긴 시각(그날 0시) */
function dayOf(ms) {
  const d = new Date(ms)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
/** 신입 사전 리포트 "n명 만들기"의 다음 지원자: 앞 사람이 끝났으면 한 명을 접수하고, 더 없으면 끝낸다 */
function ngFillStep() {
  // 2026-12-18: 고르지 않고 누른 것(ngFill)과 면접 종류를 골라 누른 것(ngFillKinds)을 따로 돌린다(서로 바꾸지 않는다. API 명세 10.3)
  const step = (f, done) => {
    if (!f || Date.now() < f.nextAt) return
    const next = f.queue.shift()
    if (!next) return done()
    next.jobs.forEach((j) => startQuestionJob('NEW_GRAD', next.id, j.type, 0, j.agentId))
    f.nextAt = Date.now() + QUESTION_RUN_MS
  }
  step(db.ngFill, () => { db.ngFill = null })
  Object.keys(db.ngFillKinds).forEach((type) => step(db.ngFillKinds[type], () => { delete db.ngFillKinds[type] }))
}
/** 면접 종류를 골라 "사전 리포트가 없는 지원자 모두 만들기"를 누르면 잡힐 지원자인가(API 명세 10.2 · 11.2 briefTargets): 공통 부분이나 그 면접 종류의 사전 리포트가 미생성 · 실패고, 잠기지 않았고 만드는 중이 아니다. 경력 HR면접이 기술면접을 기다리거나 첨부파일을 추출하는 중이면 넣지 않는다 */
const briefTargetOf = (state, s, id) => !!s.agent && !s.kindOff && !s.locked && s.status !== 'RUNNING' && !s.partialRunning && !s.waitingFor && (['NONE', 'FAILED'].includes(state.briefState) || s.status === 'NONE') && !attachmentsOf(id).some((f) => f.status === 'RUNNING')
/** 면접 종류를 골라 "모두 다시 만들기"를 누르면 접수될 것인가(regenTargets) */
const regenTargetOf = (s) => needsCheck(s) && !!s.agent && s.status !== 'RUNNING' && !s.partialRunning
/** 그 구분에서 고를 수 있는 면접 종류 코드인가. 아니면 400 VALIDATION(API 명세 10.3 · 11.3) */
function checkKindCode(track, only) {
  if (!only) return
  const ok = track === 'NEW_GRAD' ? NG_KINDS.some((k) => k.code === only) : db.agents.some((a) => a.track === track && a.interviewType === only)
  if (!ok) throw new ApiError(400, 'VALIDATION', '면접 종류를 확인해 주세요.')
}
function startQuestionJob(track, id, interviewType, delay = 0, agentId = null) {
  const key = questionKey(track, id, interviewType)
  // 다시 만들 때의 에이전트 설정(최대 질문 수 · 예상 꼬리 질문 수)을 적어 둔다. 그 뒤에 설정을 바꿔도 이 질문은 바뀌지 않는다
  const a = agentId ? db.agents.find((x) => x.id === agentId) : null
  const s = a ? prepSetting(a) : PREP_DEFAULT
  db.questionJobs.set(key, { round: (db.questionJobs.get(key)?.round || 0) + 1, startedAt: Date.now(), runMs: QUESTION_RUN_MS + delay, by: me().name, setting: { maxQuestions: s.maxQuestions, maxFollowUps: s.maxFollowUps } })
}
/**
 * 지원자 한 명의 질문을 다시 만든다. interviewType 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두.
 * 잠겼거나 만들지 않는 면접 종류는 409.
 */
function regenerateQuestions(track, id, applicantType, interviewType) {
  const sets = kindsFor(track, applicantType).map((type) => questionSet(track, id, applicantType, type))
  if (interviewType) {
    const s = sets.find((x) => x.interviewType === interviewType)
    if (!s) throw new ApiError(400, 'VALIDATION', '면접 종류를 확인해 주세요.')
    if (s.locked) throw new ApiError(409, 'QUESTION_LOCKED', '면접일이 지나 질문을 다시 만들 수 없습니다.')
    if (s.status === 'SKIPPED' || !s.agent || s.kindOff) throw new ApiError(409, 'QUESTION_NO_AGENT', '이 면접 종류는 없거나 사용하지 않아 질문을 다시 만들 수 없습니다.')
    if (s.status === 'RUNNING' || s.partialRunning) throw new ApiError(409, 'QUESTION_RUNNING', '이미 질문을 만드는 중입니다.')
    startQuestionJob(track, id, interviewType, 0, s.agent.id)
    return 1
  }
  const targets = sets.filter((s) => needsCheck(s) && s.agent && !s.partialRunning)
  if (!targets.length) throw new ApiError(409, 'QUESTION_NOTHING', '다시 만들 질문이 없습니다.')
  targets.forEach((s) => startQuestionJob(track, id, s.interviewType, 0, s.agent.id))
  return targets.length
}
/** 사전 리포트만 다시 만들기를 접수한다(2026-12-09): 잠겼으면 409 BRIEF_LOCKED, 만드는 중이면 409 BRIEF_RUNNING. 목업은 4초 뒤에 끝난다 */
function startBriefJob(track, id) {
  const d = applicantDetail(track, id)
  if (d.briefInfo.locked) throw new ApiError(409, 'BRIEF_LOCKED', '면접일이 지나 사전 리포트를 다시 만들 수 없습니다.')
  if (briefJobRunning(track, id)) throw new ApiError(409, 'BRIEF_RUNNING', '이미 사전 리포트를 만드는 중입니다.')
  db.briefJobs.set(`${track}:${id}`, { startedAt: Date.now(), runMs: 4000, by: me().name })
}
/**
 * 고른 질문만 다시 만든다(API 명세 10.3 · 11.3. 2026-12-06): 2026-12-09 부터 접수만 하고 3초 뒤에 끝난다(partialRunning). 고른 질문만 견본의 다른 질문으로 바꾸고(새 id) 나머지는 그대로 둔다.
 * 사전 리포트는 그대로다. 면접 종류가 없으면 400, 잠김 · 만드는 중 등은 전체 다시 만들기와 같은 409, 지금 질문이 아니면 409 QUESTION_CHANGED.
 */
function regeneratePickedQuestions(track, id, applicantType, interviewType, ids) {
  if (!interviewType) throw new ApiError(400, 'VALIDATION', '면접 종류를 골라 주세요.')
  const s = kindsFor(track, applicantType).map((type) => questionSet(track, id, applicantType, type)).find((x) => x.interviewType === interviewType)
  if (!s) throw new ApiError(400, 'VALIDATION', '면접 종류를 확인해 주세요.')
  if (s.locked) throw new ApiError(409, 'QUESTION_LOCKED', '면접일이 지나 질문을 다시 만들 수 없습니다.')
  if (s.status === 'SKIPPED' || !s.agent || s.kindOff) throw new ApiError(409, 'QUESTION_NO_AGENT', '이 면접 종류는 없거나 사용하지 않아 질문을 다시 만들 수 없습니다.')
  if (s.status === 'RUNNING' || s.partialRunning) throw new ApiError(409, 'QUESTION_RUNNING', '이미 질문을 만드는 중입니다.')
  // 예상 꼬리 질문은 "질문 id#f순번"(0부터. 2026-12-09)
  const known = (k) => (k.includes('#f') ? s.questions.some((q) => String(q.id) === k.split('#f')[0] && Number(k.split('#f')[1]) < q.followUps.length) : s.questions.some((q) => String(q.id) === k))
  if (!['OK', 'SHORT', 'FALLBACK'].includes(s.status) || ids.some((k) => !known(k))) throw new ApiError(409, 'QUESTION_CHANGED', '질문이 바뀌었습니다. 화면을 새로 읽어 주세요.')
  const a = db.agents.find((x) => x.id === s.agent.id)
  const key = questionKey(track, id, interviewType)
  const prev = db.questionJobs.get(key)
  const round = (prev?.round || 0) + 1
  const shown = new Set(s.questions.map((q) => q.text))
  const sample = sampleQuestions(a, Number(String(id).slice(-4)) + 41 + round * 3, false, prepSetting(a), `${key}|pool`)
  const pool = sample.some((q) => !shown.has(q.text)) ? sample.filter((q) => !shown.has(q.text)) : sample
  if (!pool.length) throw new ApiError(502, 'REGEN_FAILED', '질문을 다시 만들지 못했습니다. 잠시 뒤에 다시 해 주세요.')
  let n = 0
  // 꼬리 질문만 고른 질문은 그 꼬리 질문만 바꾼다(견본 글을 돌려 가며. 2026-12-09)
  const redo = ['그 결정을 다시 내린다면 무엇을 바꾸시겠습니까?', '함께 일한 사람은 그 일을 어떻게 평가했나요?', '그 경험에서 가장 크게 배운 점은 무엇인가요?', '비슷한 일이 다시 생기면 어떻게 하시겠습니까?']
  let r = round
  const fixed = s.questions.map((q) => {
    if (ids.includes(String(q.id))) { const g = pool[n++ % pool.length]; return { ...g, id: questionId(String(q.id).slice(0, 3), `${q.id}|p${round}`, { typeId: typeIdOfQuestion(q.id) }), order: q.order, regenerated: true, followRegenerated: g.followUps.map(() => true) } }
    const flags = q.followUps.map((_, i) => ids.includes(`${q.id}#f${i}`))
    const followUps = q.followUps.map((f, i) => (flags[i] ? redo[r++ % redo.length] : f))
    return { ...q, followUps, regenerated: false, followRegenerated: flags }
  })
  // 2026-12-09: 기다리지 않는다. 3초 뒤에 끝난 것으로 둔다(questionSet 이 그때 지금 쓰는 질문으로 바꾼다)
  db.partialJobs.set(key, { readyAt: Date.now() + 3000, job: { round, startedAt: Date.now(), runMs: 0, by: me().name, setting: prev?.setting || PREP_DEFAULT, fixed } })
}
/** 확인이 필요한 지원자 모두의 질문을 다시 만든다. 돌려주는 값 { applicants, sets }. only(2026-12-18): 그 면접 종류의 것만. dry: 세기만 한다(예약) */
function regenerateCheckQuestions(track, people, only = '', dry = false) {
  let applicants = 0
  let count = 0
  people.forEach((p) => {
    const targets = kindsFor(track, p.applicantType).map((type) => questionSet(track, p.id, p.applicantType, type)).filter((s) => (!only || s.interviewType === only) && needsCheck(s) && s.agent && !s.partialRunning)
    if (!targets.length) return
    if (dry) {
      applicants += 1
      count += targets.length
      return
    }
    targets.forEach((s) => startQuestionJob(track, p.id, s.interviewType, Math.min(applicants, 20) * 350, s.agent.id))
    applicants += 1
    count += targets.length
  })
  if (!applicants) throw new ApiError(409, 'QUESTION_NOTHING', '다시 만들 질문이 없습니다.')
  return { applicants, sets: count }
}
const ngPeople = () => ngRows('applicant').map((r) => ({ id: r.applicant_no, applicantType: r.applicant_type || 'OPEN' }))

// ---- 신입 면접 질문 엑셀 내려받기(2026-11-27 사용자 결정) ----
// 질문 상태가 정상 · 개수 부족 · 대체 질문인 지원자 × 면접 종류의 만들어진 질문을 넣고 "질문 상태" 열에 그 상태를 적는다(2026-12-29 고객 요청. 앞에는 정상만).
// 실패 · 만들기 전 · 만드는 중 · 만들지 않음은 뺀다(면접 종류 단위).
// 한 줄 = 질문 하나. 범위: 전체 또는 면접일 하루. 사전 리포트는 넣지 않는다. 줄을 주고 화면이 엑셀 파일로 만든다(실제 서버도 같다).
const localYmdHm = (isoText) => {
  if (!isoText) return ''
  const d = new Date(isoText)
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`
}
function ngQuestionExport(params) {
  // 고를 수 있는 면접 종류: 신입의 유형들에 등록된 면접 종류(코드마다 하나. 유형마다 이름이 다르면 " / "로 잇는다)
  const kindList = []
  db.agents.filter((a) => a.track === 'NEW_GRAD' && shownKind(a)).sort((x, y) => x.order - y.order).forEach((a) => {
    const k = kindList.find((x) => x.code === a.interviewType)
    if (!k) kindList.push({ code: a.interviewType, names: [a.name] })
    else if (!k.names.includes(a.name)) k.names.push(a.name)
  })
  const kinds = kindList.map((k) => ({ code: k.code, name: k.names.join(' / ') }))
  const asked = params.interviewTypes === undefined ? kinds.map((k) => k.code) : txt(params.interviewTypes).split(',').map((s) => s.trim())
  const types = asked.filter((t) => kinds.some((k) => k.code === t))
  if (!types.length) throw new ApiError(400, 'VALIDATION', '면접 종류를 하나 이상 골라 주세요.')
  const withFollowUps = params.followUps !== 'N'
  const date = txt(params.date)
  // 면접 일정: "면접 종류:접수번호" → 면접일 · 조 · 순번(면접 종류마다 조가 다르다)
  const groups = scheduleGroups()
  const where = new Map(groups.flatMap((g) => g.applicants.map((a) => [`${g.interviewType}:${a.applicantNo}`, { date: g.date, groupCode: g.groupCode, order: a.order }])))
  const wOf = (no, t) => where.get(`${t}:${no}`) || null
  // 날짜를 고를 때의 면접일: 앞의 면접 종류(직무)의 면접일, 없으면 다음 면접 종류의 면접일
  const firstW = (no) => NG_KINDS.map((k) => wOf(no, k.code)).find(Boolean) || null
  const known = ngRows('applicant')
  const days = [...new Set(known.map((r) => firstW(r.applicant_no)?.date).filter(Boolean))].sort().map((d) => ({ date: d, applicants: known.filter((r) => firstW(r.applicant_no)?.date === d).length }))
  const people = date ? known.filter((r) => firstW(r.applicant_no)?.date === date) : known
  if (date && !people.length) throw new ApiError(404, 'SCHEDULE_DAY_NOT_FOUND', '그 날 면접을 보는 지원자가 없습니다.')
  const excluded = { check: 0, running: 0, other: 0 }
  const picked = [] // [{ r, w, sets[내려줄 것] }]
  people.forEach((r) => {
    const sets = kindsFor('NEW_GRAD', r.applicant_type || 'OPEN').filter((t) => types.includes(t)).map((t) => questionSet('NEW_GRAD', r.applicant_no, r.applicant_type || 'OPEN', t))
    // 고른 질문만 다시 만드는 중이면 상태는 앞의 것이지만 내려주지 않고 만드는 중으로 센다(2026-12-29 PR 검토)
    const ok = sets.filter((s) => ['OK', 'SHORT', 'FALLBACK'].includes(s.status) && s.questions.length && !s.partialRunning)
    const bad = sets.filter((s) => !ok.includes(s))
    if (bad.some((s) => !s.partialRunning && needsCheck(s))) excluded.check += 1
    else if (bad.some((s) => s.status === 'RUNNING' || s.partialRunning)) excluded.running += 1
    else if (bad.length) excluded.other += 1
    if (ok.length) picked.push({ r, w: firstW(r.applicant_no), sets: ok })
  })
  const questions = picked.reduce((n, p) => n + p.sets.reduce((m, s) => m + s.questions.length, 0), 0)
  const tag = date ? date.slice(5).replace('-', '') : '전체'
  const today = todayYmd().replace(/-/g, '')
  const summary = { date: date || null, days, kinds, types, applicants: picked.length, questions, excluded, fileName: `면접질문_신입_${tag}_${today}.xlsx` }
  if (params.countOnly === 'Y') return summary
  if (!questions) throw new ApiError(409, 'QUESTION_EXPORT_EMPTY', '받을 수 있는 질문이 없습니다. 질문 상태가 정상 · 개수 부족 · 대체 질문인 것만 받을 수 있습니다.')
  // 줄 순서: 면접일 → 조 → 순번 → 면접 종류 → 질문 순서. 일정이 없는 지원자는 맨 뒤에 접수번호 순
  picked.sort((x, y) => (x.w && y.w ? String(x.w.date || '9').localeCompare(String(y.w.date || '9')) || x.w.groupCode.localeCompare(y.w.groupCode, 'ko', { numeric: true }) || x.w.order - y.w.order : x.w ? -1 : y.w ? 1 : 0) || x.r.applicant_no.localeCompare(y.r.applicant_no))
  // 예상 꼬리 질문 열은 파일에 든 가장 많은 개수만큼만(설정의 최대가 4개라 많아야 4열)
  const follow = withFollowUps ? Math.max(0, ...picked.flatMap((p) => p.sets.flatMap((s) => s.questions.map((q) => q.followUps.length)))) : 0
  const columns = ['번호', '면접일', '조', '순번', '접수번호', '지원자', '유형', '지원 직군', '면접 종류', '질문 상태', '질문 순서', '질문 유형', '질문', ...Array.from({ length: follow }, (_, i) => `예상 꼬리 질문 ${i + 1}`), '참고한 지원자 정보', '만든 때']
  const rows = []
  picked.forEach(({ r, sets }) => sets.forEach((s) => s.questions.forEach((q) => {
    const w = wOf(r.applicant_no, s.interviewType) // 그 면접 종류의 조와 순번
    rows.push([rows.length + 1, w?.date || '', w?.groupCode || '', w ? w.order : '', r.applicant_no, r.name, labelOf(APPLICANT_TYPE, r.applicant_type || 'OPEN'), r.job_category, s.interviewTypeName, labelOf(QUESTION_RESULT, s.status), q.order, q.typeName, q.text, ...Array.from({ length: follow }, (_, i) => q.followUps[i] || ''), q.basis.join(', '), localYmdHm(s.generatedAt)])
  })))
  // 열 너비(글자 수). 질문 · 꼬리 질문 열은 넓게
  const widths = [6, 11, 7, 6, 12, 9, 7, 16, 10, 10, 8, 18, 60, ...Array(follow).fill(40), 22, 16]
  return { ...summary, sheetName: '면접 질문', columns, rows, widths }
}
const exPeople = () => exRows('exp_applicant').map((r) => ({ id: r.applicant_id, applicantType: r.applicant_type }))
/** 목록 응답에 질문 요약을 붙이고, questionState=CHECK 면 확인이 필요한 지원자만 남긴다 */
function applicantsWithQuestions(track, rows, idOf, typeOf, toRow, params, people) {
  if (track === 'NEW_GRAD') ngFillStep()
  const withSets = rows.map((r) => ({ r, sets: kindsFor(track, typeOf(r)).map((type) => questionSet(track, idOf(r), typeOf(r), type)) }))
  const kept = params?.questionState === 'OK' ? withSets.filter((x) => questionStateOf(x.sets) === 'OK')
    : params?.questionState !== 'CHECK' ? withSets
    : withSets.filter((x) => questionStateOf(x.sets) === 'CHECK')
  const res = paged(kept, params)
  // 지원자 상태 · 면접 종류 요약: 신입(2026-12-14)과 경력(2026-12-15. 신입과 같은 구성) 모두
  const stateOf = track === 'NEW_GRAD' ? (x) => ngApplicantState(idOf(x.r), x.sets) : (x) => expApplicantState(idOf(x.r), x.sets)
  return { ...res, items: res.items.map((x) => ({ ...toRow(x.r), questions: x.sets.map((q) => ({ ...questionBrief(q), briefState: kindBriefState(stateOf(x).briefState, q) })), questionState: questionStateOf(x.sets), ...stateOf(x) })), questionSummary: questionSummary(track, people), briefSummary: briefSummaryOf(track, people), interviewKinds: kindSummaries(track, people) }
}
/** 면접 종류마다의 사전 리포트 상태(목록의 신호등. API 명세 10.2. 2026-12-30): 그 면접 종류의 질문을 만든 적이 없으면 리포트도 없다고 본다(경력 HR면접은 기술면접 뒤에 만든다) */
const kindBriefState = (state, q) => (state === 'READY' && !q.generatedAt && ['NONE', 'RUNNING'].includes(q.status) ? q.status : state)
/** 지원자 한 명의 상태(목록 줄과 같은 규칙): 그 유형의 면접 종류마다 질문 묶음을 읽어 사전 리포트 · 일정 상태를 준다 */
const personState = (track, p) => {
  const sets = kindsFor(track, p.applicantType).map((type) => questionSet(track, p.id, p.applicantType, type))
  return track === 'NEW_GRAD' ? ngApplicantState(p.id, sets) : expApplicantState(p.id, sets)
}
/** 사전 리포트 생성 상태의 요약(API 명세 10.2 · 11.2 briefSummary. 2026-12-16): 거르기 전 전체 지원자 */
function briefSummaryOf(track, people) {
  const out = { total: people.length, ready: 0, running: 0, failed: 0, none: 0 }
  if (track === 'NEW_GRAD') out.filling = !!db.ngFill || Object.keys(db.ngFillKinds).length > 0 // 신입만: "n명 만들기"를 한 명씩 차례로 만드는 중(면접 종류를 골라 누른 것도. 2026-12-18)
  people.forEach((p) => { out[{ READY: 'ready', RUNNING: 'running', FAILED: 'failed' }[personState(track, p).briefState] || 'none'] += 1 })
  return out
}
/** 면접 종류마다의 요약(API 명세 10.2 interviewKinds. 2026-12-14): 그 시즌 지원자 전체(거르기 전), 면접 종류가 처음 나온 차례 */
function kindSummaries(track, people) {
  const out = new Map()
  people.forEach((p) => {
    // scheduled(2026-12-16): 그 면접 종류의 면접 일정이 있는 지원자 수(목록 줄의 schedules[].date 와 같은 규칙)
    const state = personState(track, p)
    const dated = new Set(state.schedules.filter((x) => x.date).map((x) => x.interviewType))
    kindsFor(track, p.applicantType).forEach((type) => {
      const s = questionSet(track, p.id, p.applicantType, type)
      // regenTargets(2026-12-18) · briefTargets(경력은 2026-12-30 부터) · briefFilling(신입만): 면접 종류마다 따로 만들기의 단추가 쓴다(API 명세 10.2 · 11.2)
      if (!out.has(type)) out.set(type, { interviewType: type, name: s.interviewTypeName || ngKindName(type), total: 0, ok: 0, check: 0, running: 0, generated: 0, byStatus: { OK: 0, SHORT: 0, FALLBACK: 0, FAILED: 0, NONE: 0, RUNNING: 0, SKIPPED: 0 }, locked: 0, scheduled: 0, regenTargets: 0, briefTargets: 0, briefs: { ready: 0, running: 0, failed: 0, none: 0, ...(track === 'NEW_GRAD' ? {} : { waiting: 0 }) }, ...(track === 'NEW_GRAD' ? { briefFilling: !!db.ngFillKinds[type] } : {}) })
      const k = out.get(type)
      if (regenTargetOf(s)) k.regenTargets += 1
      // 사전 리포트의 상태마다의 수(2026-12-30). 기술면접을 기다리는 HR면접은 none 이 아니라 waiting
      if (!s.kindOff && s.status !== 'SKIPPED') {
        const b = kindBriefState(state.briefState, s)
        k.briefs[b === 'NONE' && s.waitingFor ? 'waiting' : { READY: 'ready', RUNNING: 'running', FAILED: 'failed' }[b] || 'none'] += 1
      }
      if (briefTargetOf(state, s, p.id)) k.briefTargets += 1
      k.total += 1
      k.byStatus[s.status] = (k.byStatus[s.status] || 0) + 1
      if (s.status === 'RUNNING' || s.partialRunning) k.running += 1
      else if (needsCheck(s)) k.check += 1
      else k.ok += 1
      if (s.generatedAt) k.generated += 1
      if (s.locked) k.locked += 1
      if (dated.has(type)) k.scheduled += 1
    })
  })
  return [...out.values()]
}
/**
 * 신입 지원자 탭의 지원자 상태(API 명세 10.2. 2026-12-14 사용자 결정, 목업 f658ab4)
 * - briefState: RUNNING(다시 만드는 중) · NONE(모든 면접 종류의 질문이 만들기 전 = 저녁 자동 생성이 아직 이 지원자를 만들지 않았다) · READY.
 *   가짜 서버는 사전 리포트를 질문과 함께 만든다고 보고 이렇게 센다(서버는 사전 리포트 표로 정하고 FAILED 도 있다)
 * - schedules: 면접 종류마다 그 일정 파일의 면접일(다른 면접 종류의 날로 대신하지 않는다). scheduleState: ALL · PARTIAL · NONE
 */
function ngApplicantState(no, sets) {
  const schedules = sets.map((s) => ({ interviewType: s.interviewType, name: s.interviewTypeName || ngKindName(s.interviewType), date: (NG_KINDS.some((k) => k.code === s.interviewType) && ngDateMap(s.interviewType).get(no)) || null }))
  const have = schedules.filter((x) => x.date).length
  return {
    // 처음 만드는 중(모든 면접 종류가 만들기 전이거나 만드는 중)이면 사전 리포트도 만드는 중이다(2026-12-16 점검: 누르자마자 "생성"으로 보이지 않게)
    briefState: briefJobRunning('NEW_GRAD', no) || (sets.some((s) => s.status === 'RUNNING') && sets.every((s) => ['NONE', 'RUNNING'].includes(s.status))) ? 'RUNNING' : sets.length && sets.every((s) => s.status === 'NONE') ? 'NONE' : 'READY',
    scheduleState: !have ? 'NONE' : have === schedules.length ? 'ALL' : 'PARTIAL',
    schedules,
  }
}
/**
 * 경력 지원자 탭의 지원자 상태(API 명세 11.2. 2026-12-15): 신입과 같은 모양.
 * 가짜 서버는 유형이 있으면 사전 리포트가 있다고 본다(다시 만드는 중이면 RUNNING). 일정은 맞춰진(만들지 않음이 아닌) 면접 종류의 면접일
 */
function expApplicantState(id, sets) {
  const schedules = sets.map((s) => ({ interviewType: s.interviewType, name: s.interviewTypeName, date: s.status === 'SKIPPED' ? null : s.interviewDate || null }))
  const have = schedules.filter((x) => x.date).length
  return {
    briefState: briefJobRunning('EXPERIENCED', id) ? 'RUNNING' : 'READY', // 유형이 없어도 만든다(2026-12-29)
    scheduleState: !have ? 'NONE' : have === schedules.length ? 'ALL' : 'PARTIAL',
    schedules,
  }
}
/** 지원자 팝업: 지원자 한 줄 + 사전 리포트 + 면접 종류마다 질문 */
function applicantDetail(track, id) {
  if (track === 'NEW_GRAD') {
    const r = ngRows('applicant').find((x) => x.applicant_no === id)
    if (!r) throw new ApiError(404, 'APPLICANT_NOT_FOUND', '지원자를 찾을 수 없습니다.')
    const sets = kindsFor(track, r.applicant_type || 'OPEN').map((type) => questionSet(track, id, r.applicant_type || 'OPEN', type))
    return withBriefLock(track, id, { applicant: applicantRow(r), brief: ngBrief(id), briefInfo: briefInfo(track, id), interviews: sets.map((s) => ({ ...s, check: needsCheck(s) })), questionState: questionStateOf(sets) })
  }
  const r = exRows('exp_applicant').find((x) => x.applicant_id === id)
  if (!r) throw new ApiError(404, 'APPLICANT_NOT_FOUND', '지원자를 찾을 수 없습니다.')
  const sets = kindsFor(track, r.applicant_type).map((type) => questionSet(track, id, r.applicant_type, type))
  const files = attachmentsOf(id)
  return withBriefLock(track, id, { applicant: expApplicantRow(r), brief: expBrief(id), briefInfo: briefInfo(track, id), interviews: sets.map((s) => ({ ...s, check: needsCheck(s), ...(s.interviewType === 'HR' ? { previousInterview: expPreviousInterview(id) } : {}) })), questionState: questionStateOf(sets), attachments: files, attachmentState: attachmentBrief(files).state })
}
/** 면접위원 화면에서 질문이 비어 있을 때 보여 줄 까닭 */
const questionNote = (s) => (s.questions.length ? '' : s.status === 'RUNNING' ? '관리자가 질문을 다시 만드는 중입니다. 잠시 뒤에 다시 열어 주세요.' : s.waitingFor ? '기술면접이 끝나면 그 결과를 반영해 만듭니다.' : s.status === 'NONE' ? '아직 이 지원자의 질문을 만들지 않았습니다. 다음 자동 생성 때 만들어집니다.' : s.reason ? `${s.reason} 관리자가 질문을 다시 만들면 여기에 나옵니다.` : '')

// ---- 에이전트 ----
const txt = (v) => String(v ?? '').trim()
const agent = (id) => {
  const a = db.agents.find((x) => x.id === String(id))
  if (!a) throw new ApiError(404, 'AGENT_NOT_FOUND', '에이전트를 찾을 수 없습니다.')
  return a
}
// 질문 생성 설정(2026-11-27 사용자 결정): 질문의 최대 수(신입은 순위 묶음마다 1~10, 경력은 지원자 한 명에게 1~20. 2026-12-31), 질문마다 붙이는 예상 꼬리 질문의 최대 수(0~4).
// 기본 질문 스타일은 2026-12-03 사용자 지시로 뺐다(질문 준비 탭에서 고르지 않는다).
// 저장한 뒤에 만드는 질문부터 쓴다. 이미 만든 질문은 바뀌지 않고, 다시 만들 때 새 값이 쓰인다.
const PREP_DEFAULT = { maxQuestions: 5, maxFollowUps: 2 }
const prepLimit = (a) => ({ maxQuestions: { min: 1, max: a.track === 'EXPERIENCED' ? 20 : 10 }, maxFollowUps: { min: 0, max: 4 } })
/** 에이전트의 질문 유형 · 설정을 바꾸기 전에, 그 에이전트로 만든 잠긴 질문을 굳힌다(실제로는 만든 질문을 저장하므로 필요 없다) */
function freezeLocked(a) {
  const ids = a.track === 'NEW_GRAD' ? ngRows('applicant').filter((r) => (r.applicant_type || 'OPEN') === a.applicantType).map((r) => r.applicant_no) : exRows('exp_applicant').filter((r) => agentTypeOf('EXPERIENCED', r.applicant_type) === a.applicantType).map((r) => r.applicant_id)
  ids.forEach((id) => questionSetBase(a.track, id, a.applicantType, a.interviewType))
}
function prepOf(a) {
  // 처음 읽을 때 견본 질문 유형을 넣는다(mocks/question-types.js)
  if (!db.agentPrep.has(a.id)) {
    const items = questionTypeSeeds(a).map((x) => ({ id: datedId('QTP'), ...x, updatedAt: '2026-11-26T10:00:00', updatedBy: '김서연' }))
    db.agentPrep.set(a.id, { ban: '', banAt: null, banBy: null, items, setting: { ...PREP_DEFAULT, savedAt: null, savedBy: null } })
  }
  const p = db.agentPrep.get(a.id)
  if (p.items.some((x) => !x.rank)) p.items.forEach((x, i) => (x.rank = i + 1))
  return p
}
// 순위를 1부터 빈틈없이 다시 매긴다(묶음은 그대로. 2026-12-14). 같은 순위 묶음의 이름은 묶음의 첫(비어 있지 않은) 값으로 맞춘다
function renumberRanks(p) {
  let n = 0
  let prev = null
  p.items.forEach((x) => {
    if (x.rank !== prev) n++
    prev = x.rank
    x.rank = n
  })
  const names = {}
  p.items.forEach((x) => (names[x.rank] = names[x.rank] || x.group || ''))
  p.items.forEach((x) => (x.group = names[x.rank]))
}
const nextRank = (p) => Math.max(0, ...p.items.map((x) => x.rank || 0)) + 1
/** 질문 생성 설정의 지금 값 */
function prepSetting(a) {
  const s = prepOf(a).setting
  return { maxQuestions: s.maxQuestions, maxFollowUps: s.maxFollowUps, savedAt: s.savedAt, savedBy: s.savedBy }
}
/** 질문 준비 탭의 응답: 공통 금지 질문 · 질문 유형 · 질문 생성 설정과 그 범위 */
const prepView = (a) => ({ ...prepOf(a), setting: prepSetting(a), limits: prepLimit(a) })
/** 사용 중인 질문 유형의 순위 묶음 수(없으면 1) */
const rankGroups = (a) => new Set(prepOf(a).items.filter((t) => t.enabled).map((t) => t.rank)).size || 1
function followUpOf(a) {
  if (!db.agentFollowUp.has(a.id)) db.agentFollowUp.set(a.id, { ...D.followUpDefault(a), updatedAt: null, updatedBy: null })
  return db.agentFollowUp.get(a.id)
}
// 리포트 항목 id(2026-12-04 DB 대조 점검 B-1 · C-7). 평가는 이 id 로 잇는다. 항목 이름을 고쳐도 id 는 그대로라 평가가 남는다
const withItemIds = (items) => items.map((x) => ({ id: datedId('RPI'), name: x.name, description: x.description || '' }))
function reportOf(a) {
  if (!db.agentReport.has(a.id)) {
    const d = D.reportDefault(a)
    db.agentReport.set(a.id, { ...d, items: withItemIds(d.items), updatedAt: null, updatedBy: null })
  }
  return db.agentReport.get(a.id)
}
/** 응답에는 모의 서버만 쓰는 값(madeSets)을 싣지 않는다 */
const withoutMadeSets = ({ madeSets: _madeSets, ...a }) => a
/** 목록과 상세에 주는 모양: 붙은 질문 유형의 id · 이름(우선순위 순)을 함께 준다 */
function agentView(a) {
  const p = prepOf(a)
  return {
    ...withoutMadeSets(a), questionTypes: p.items.map((q) => ({ id: q.id, name: q.name, enabled: q.enabled })),
    // 에이전트 관리 목록의 면접 종류 카드에 쓴다(제안 값): 최대 질문 수, 예상 꼬리 질문 수, 실시간 꼬리 질문을 한 번에 추천하는 수, 리포트 항목 수
    maxQuestions: p.setting.maxQuestions, maxFollowUps: p.setting.maxFollowUps, followUpCount: followUpOf(a).count, reportItemCount: reportOf(a).items.length,
    // 지울 수 있는가: 이 면접 종류로 만든 질문 · 면접 일정 · 리포트가 있으면 지울 수 없다(대신 사용 여부 N). 유형의 마지막 면접 종류도 지울 수 없다
    use: agentUse(a), last: db.agents.filter((x) => x.track === a.track && x.applicantType === a.applicantType).length <= 1,
  }
}
/** 이 면접 종류가 쓰인 곳: 질문을 만든 지원자 수, 면접 일정 수(경력). 질문 은행의 질문 수(bank)는 질문 은행과 함께 없앴다(2026-12-15) */
// 쓰는 중: 이 면접 종류로 만든 질문(질문 묶음)이 있는 지원자 · 면접 일정(2026-12-04 DB 대조 점검 B-4, DB 3.16 규칙 1-3.
// 전에는 "사용을 켠 적이 있으면" 그 유형의 지원자 모두를 셌다). 신입 면접 일정은 인성 · 직무 두 면접 종류만 있어 새 면접 종류에는 생기지 않는다
function agentUse(a) {
  const ids = shownKind(a) ? (a.track === 'NEW_GRAD' ? ngRows('applicant').filter((r) => (r.applicant_type || 'OPEN') === a.applicantType).map((r) => r.applicant_no) : exRows('exp_applicant').filter((r) => agentTypeOf('EXPERIENCED', r.applicant_type) === a.applicantType).map((r) => r.applicant_id)) : []
  const people = ids.filter((id) => questionSetBase(a.track, id, a.applicantType, a.interviewType).questions.length > 0).length
  const ivs = a.track === 'EXPERIENCED' ? exRows('exp_interview').filter((r) => r.interview_type === a.interviewType && agentTypeOf('EXPERIENCED', expApplicantRef(r.applicant_id).applicantType) === a.applicantType) : []
  return { applicants: people, interviews: ivs.length, any: people + ivs.length > 0 }
}
/** 쓰인 곳을 한 줄로(0인 것은 뺀다) */
const useText = (u) => [u.applicants && `이 면접 종류로 만든 질문(${u.applicants}명)`, u.interviews && `면접 일정(${u.interviews}건)`].filter(Boolean).join(' · ')
const AGENT_NAME_MAX = 20
/** 면접 종류 이름 · 코드 검사. 같은 유형 안에서 겹치지 않는다 */
function checkKind(track, applicantType, body, selfId) {
  const siblings = db.agents.filter((x) => x.track === track && x.applicantType === applicantType && x.id !== selfId)
  if (body.name !== undefined) {
    const name = txt(body.name)
    if (!name) throw new ApiError(400, 'VALIDATION', '면접 종류 이름을 적어 주세요.')
    if (name.length > AGENT_NAME_MAX) throw new ApiError(400, 'VALIDATION', `면접 종류 이름은 ${AGENT_NAME_MAX}자까지 쓸 수 있습니다.`)
    if (siblings.some((x) => x.name === name)) throw new ApiError(409, 'AGENT_NAME_DUPLICATE', '같은 유형에 같은 이름의 면접 종류가 있습니다.')
  }
  if (body.code !== undefined) {
    const code = txt(body.code).toUpperCase()
    if (!/^[A-Z0-9_-]{1,30}$/.test(code)) throw new ApiError(400, 'VALIDATION', '면접 종류 코드는 영문 대문자 · 숫자 · _ · - 로 30자까지 적어 주세요.')
    if (siblings.some((x) => x.interviewType === code)) throw new ApiError(409, 'AGENT_CODE_DUPLICATE', '같은 유형에 같은 코드의 면접 종류가 있습니다.')
  }
}
/** 다른 면접 종류의 설정을 복사한다. parts: QUESTION(질문 유형 · 질문 생성 설정 · 공통 금지 질문) · FOLLOW_UP · REPORT */
function copyKind(to, from, parts) {
  const now = new Date().toISOString()
  const by = me().name
  if (parts.includes('QUESTION')) {
    const p = prepOf(from)
    db.agentPrep.set(to.id, { ban: p.ban, banAt: p.ban ? now : null, banBy: p.ban ? by : null, items: clone(p.items).map((x) => ({ ...x, id: datedId('QTP'), updatedAt: now, updatedBy: by })), setting: { ...clone(p.setting), savedAt: now, savedBy: by } })
  }
  if (parts.includes('FOLLOW_UP')) db.agentFollowUp.set(to.id, { ...clone(followUpOf(from)), updatedAt: now, updatedBy: by })
  if (parts.includes('REPORT')) db.agentReport.set(to.id, { ...clone(reportOf(from)), items: withItemIds(reportOf(from).items), updatedAt: now, updatedBy: by }) // 가져온 항목은 새 id
}
const questionType = (p, qid) => {
  const item = p.items.find((x) => x.id === String(qid))
  if (!item) throw new ApiError(404, 'QUESTION_TYPE_NOT_FOUND', '질문 유형을 찾을 수 없습니다.')
  return item
}
// 2026-12-02 대상 조건을 글 한 덩이로(참고 목업 방식): target(RULE 조건에 해당하는 지원자 · ALL 모든 지원자), rule(「지원자 정보.항목」을 넣은 글),
// unsure(판단이 애매하면 SKIP 질문 만들지 않음 · ASK 질문 만들기). 실제 지원자로 테스트(testedRule)는 2026-12-15 에 없앴다.
// 쓸 수 없는 항목이나 모호한 표현이 있어도 서버는 막지 않는다(화면이 저장 전에 묻는다).
// 글 칸의 길이(2026-12-04 DB 대조 점검 C-9). 화면의 maxlength 와 같다. 화면이 DB보다 짧은 칸(질문 스타일 이름 · 설명, 면접 종류 이름)은 화면 길이로, 화면에 제한이 없던 칸은 DB 칸 길이로.
// 질문 생성 기준 · 꼬리 질문 지침 · 리포트 작성 지침은 DB 가 긴 글(CLOB)이라 막지 않는다
const TEXT_MAX = { typePurpose: 200, typeGroup: 50, typeName: 100, typeDescription: 500, rule: 1000, examples: 1000, fallback: 500, ban: 1000, reportName: 100, reportDescription: 500, personaName: 20, personaDescription: 120 }
function checkQuestionType(b, others) {
  if (!b || !txt(b.name) || !txt(b.description) || !txt(b.criteria)) throw new ApiError(400, 'VALIDATION', '질문 유형 이름, 설명, 질문 생성 기준을 채워 주세요.')
  if (b.target !== 'ALL' && !txt(b.rule)) throw new ApiError(400, 'VALIDATION', '대상 조건을 적어 주세요.')
  maxLen(b.name, TEXT_MAX.typeName, '질문 유형 이름은')
  maxLen(b.description, TEXT_MAX.typeDescription, '설명은')
  maxLen(b.purpose, TEXT_MAX.typePurpose, '확인하려는 것은')
  maxLen(b.group, TEXT_MAX.typeGroup, '묶음 이름은')
  if (b.target !== 'ALL') maxLen(b.rule, TEXT_MAX.rule, '대상 조건은')
  maxLen(b.examples, TEXT_MAX.examples, '질문 예시는')
  maxLen(b.fallback, TEXT_MAX.fallback, '대체 질문은')
  maxLen(b.ban, TEXT_MAX.ban, '금지 질문은')
  if (others.some((x) => x.name === txt(b.name))) throw new ApiError(409, 'QUESTION_TYPE_EXISTS', '같은 이름의 질문 유형이 이미 있습니다.')
}
function cleanQuestionType(b) {
  const all = b.target === 'ALL'
  return {
    name: txt(b.name), description: txt(b.description), criteria: txt(b.criteria),
    target: all ? 'ALL' : 'RULE', rule: all ? '' : txt(b.rule), unsure: b.unsure === 'ASK' ? 'ASK' : 'SKIP',
    examples: txt(b.examples), fallback: txt(b.fallback), ban: txt(b.ban), enabled: b.enabled !== false,
    // 2026-12-14(API 명세 7절): 확인하려는 것 · 묶음 이름 · 모자랄 때만. 순위(rank)는 순서 저장(order)으로 정한다
    purpose: txt(b.purpose), group: txt(b.group), onlyFill: b.onlyFill === true,
  }
}

/** 가져올 수 있는 질문 유형: 같은 구분의 다른 면접 종류(다른 유형 포함)에 있는 것. 같은 구분이면 지원자 정보가 같다 */
function importable(a) {
  return db.agents.filter((x) => x.track === a.track && x.id !== a.id).map((x) => ({
    agentId: x.id, label: [labelOf(AGENT_TYPE, x.applicantType), x.name || firstKindName(x.track, x.interviewType)].join(' · '),
    // 2026-12-15: 가져오기도 저장 줄로 저장한다(화면이 "새로 추가"로 붙였다가 저장할 때 POST question-types 로 만든다. POST import 는 없앴다). 그래서 고칠 칸을 모두 내려 준다
    items: prepOf(x).items.map((q) => clone(q)),
  })).filter((g) => g.items.length)
}

function paged(all, params) {
  const size = Math.min(200, Number(params?.size) || 20)
  const page = Number(params?.page) || 0
  return { items: all.slice(page * size, (page + 1) * size), page, size, total: all.length }
}

// ---- 라우트 ----
const routes = [
  ['POST', '/auth/dev-login', (_, { body }) => {
    // 일정에 든 면접위원은 사용자 화면을 연 적이 없어도 로그인할 수 있어야 한다: 찾기 전에 일정으로 사용자를 맞춘다
    syncGrants()
    const user = db.users.find((u) => u.employeeNo === String(body.employeeNo || '').trim().toUpperCase())
    if (!user) throw new ApiError(401, 'UNAUTHORIZED', '등록되지 않은 계정입니다.')
    if (roleOf(user) === 'INTERVIEWER') {
      // 권한 줄이 모두 끝난 사람은 견본을 채우기 전에 막는다(막힌 로그인이 데이터를 바꾸지 않게)
      if (user.grant && grantView(user).state === 'NONE') throw new ApiError(403, 'GRANT_NONE', '맡은 면접이 없어 면접위원 권한이 없습니다. 면접 일정에 들어가면 권한이 생깁니다.')
      // 목업: 면접위원이 처음 로그인하면 견본 일정을 채운다(seedForInterviewer). 그 일정으로 권한을 계산한다
      seedForInterviewer()
      syncGrants()
      const g = grantView(user)
      if (g.state === 'NONE') throw new ApiError(403, 'GRANT_NONE', '맡은 면접이 없어 면접위원 권한이 없습니다. 면접 일정에 들어가면 권한이 생깁니다.')
    }
    db.me = user
    const { me: _self, ...view } = userView(user) // 로그인 응답의 user 는 User 에서 me 를 뺀 것(API 명세 2.1)
    return { accessToken: `mock.${user.id}`, refreshToken: `mock-r.${user.id}`, expiresIn: 1800, user: view }
  }],
  ['POST', '/auth/logout', () => {
    db.me = null
    return null
  }],
  ['GET', '/me', () => { const { me: _self, ...view } = userView(me()); return view }], // User 에서 me 를 뺀 것(API 명세 2.1)

  // ---- 에이전트(API 명세 7장). 모두 관리자만 ----
  ['GET', '/agents', () => {
    adminOnly()
    return { items: db.agents.map(agentView) }
  }],
  ['GET', '/agents/:id', ([id]) => {
    adminOnly()
    return agentView(agent(id))
  }],
  // 면접 종류 추가(2026-11-27 사용자 결정). 다른 면접 종류에서 설정을 복사할 수 있다(같은 구분에서만). 처음에는 사용 여부 N
  ['POST', '/agents', (_, { body }) => {
    adminOnly()
    const track = body?.track
    const applicantType = body?.applicantType
    if (!db.agents.some((x) => x.track === track && x.applicantType === applicantType)) throw new ApiError(400, 'VALIDATION', '구분과 유형을 확인해 주세요.')
    if (track === 'EXPERIENCED' && !txt(body?.code)) throw new ApiError(400, 'VALIDATION', '면접 종류 코드를 적어 주세요.')
    // 신입은 면접 방이 없어 면접 AI 를 쓰지 않는다(2026-12-15)
    if (track !== 'EXPERIENCED' && body?.liveEnabled === true) throw new ApiError(400, 'VALIDATION', '신입 면접 종류는 면접 AI를 쓰지 않습니다.')
    checkKind(track, applicantType, { name: body?.name, ...(track === 'EXPERIENCED' ? { code: body.code } : {}) })
    const from = body?.copyFrom?.agentId ? agent(body.copyFrom.agentId) : null
    if (from && from.track !== track) throw new ApiError(400, 'COPY_TRACK_MISMATCH', '신입과 경력은 참고하는 지원자 정보가 달라 서로 복사할 수 없습니다.')
    // ID: AGT + 날짜 8자리 + 번호 8자리(번호는 다시 쓰지 않는다)
    const id = datedId('AGT')
    const order = Math.max(0, ...db.agents.filter((x) => x.track === track && x.applicantType === applicantType).map((x) => x.order)) + 1
    // 신입은 일정 파일에 면접 종류 칸이 없어 코드를 시스템이 붙인다. 경력은 채용 시스템의 면접 종류 코드를 관리자가 적는다
    const a = { id, track, applicantType, interviewType: track === 'EXPERIENCED' ? txt(body.code).toUpperCase() : `KIND_${id.slice(3)}`, name: txt(body.name), order, liveEnabled: typeof body?.liveEnabled === 'boolean' ? body.liveEnabled : from ? from.liveEnabled : false, enabled: false, madeSets: false }
    db.agents.push(a)
    if (from) copyKind(a, from, Array.isArray(body.copyFrom.parts) ? body.copyFrom.parts : ['QUESTION', 'FOLLOW_UP', 'REPORT'])
    if (!db.agentPrep.has(a.id)) db.agentPrep.set(a.id, { ban: '', banAt: null, banBy: null, items: [], setting: { ...PREP_DEFAULT, savedAt: null, savedBy: null } })
    return agentView(a)
  }],
  ['PATCH', '/agents/:id', ([id], { body }) => {
    adminOnly()
    const a = agent(id)
    // 이름(언제든) · 코드(경력만. 쓰인 곳이 없을 때만: 이미 이어진 일정 · 질문이 끊기지 않게)
    if (body?.name !== undefined || body?.code !== undefined) {
      if (body.code !== undefined && a.track !== 'EXPERIENCED') throw new ApiError(400, 'VALIDATION', '신입의 면접 종류 코드는 시스템이 정합니다.')
      if (body.code !== undefined && txt(body.code).toUpperCase() !== a.interviewType && agentUse(a).any) throw new ApiError(409, 'AGENT_IN_USE', '이 면접 종류로 만든 질문이나 면접 일정이 있어 코드를 바꿀 수 없습니다.')
      checkKind(a.track, a.applicantType, body, a.id)
      if (body.name !== undefined) a.name = txt(body.name)
      if (body.code !== undefined) a.interviewType = txt(body.code).toUpperCase()
    }
    if (a.track !== 'EXPERIENCED' && body?.liveEnabled === true) throw new ApiError(400, 'VALIDATION', '신입 면접 종류는 면접 AI를 쓰지 않습니다.')
    if (typeof body?.liveEnabled === 'boolean') a.liveEnabled = body.liveEnabled
    if (typeof body?.enabled === 'boolean') {
      a.enabled = body.enabled
      if (a.enabled) a.madeSets = true
    }
    return agentView(a)
  }],
  // 면접 종류 삭제: 쓰인 곳이 없고 유형의 마지막이 아닐 때만
  ['DELETE', '/agents/:id', ([id]) => {
    adminOnly()
    const a = agent(id)
    if (db.agents.filter((x) => x.track === a.track && x.applicantType === a.applicantType).length <= 1) throw new ApiError(409, 'AGENT_LAST', '유형마다 면접 종류가 하나는 있어야 합니다.')
    const use = agentUse(a)
    if (use.any) throw new ApiError(409, 'AGENT_IN_USE', `${useText(use)}이 있어 지울 수 없습니다. 대신 사용 여부를 N으로 바꿔 주세요.`)
    db.agents.splice(db.agents.indexOf(a), 1)
    ;[db.agentPrep, db.agentFollowUp, db.agentReport].forEach((m) => m.delete(a.id))
    return { ok: true }
  }],
  // 질문 준비
  ['GET', '/agents/:id/question-types', ([id]) => {
    adminOnly()
    return prepView(agent(id))
  }],
  ['PUT', '/agents/:id/question-ban', ([id], { body }) => {
    adminOnly()
    const p = prepOf(agent(id))
    maxLen(body?.ban, TEXT_MAX.ban, '공통 금지 질문은')
    Object.assign(p, { ban: txt(body?.ban), banAt: new Date().toISOString(), banBy: me().name })
    return prepView(agent(id))
  }],
  // 질문 생성 설정: 최대 질문 수 · 질문마다 예상 꼬리 질문 수(기본 질문 스타일은 2026-12-03에 뺐다)
  ['PUT', '/agents/:id/question-setting', ([id], { body }) => {
    adminOnly()
    const a = agent(id)
    const inRange = (v, lim) => Number.isInteger(v) && v >= lim.min && v <= lim.max
    const maxQuestions = Number(body?.maxQuestions)
    const maxFollowUps = Number(body?.maxFollowUps)
    const lim = prepLimit(a)
    if (!inRange(maxQuestions, lim.maxQuestions) || !inRange(maxFollowUps, lim.maxFollowUps)) throw new ApiError(400, 'VALIDATION', `질문은 1~${lim.maxQuestions.max}개, 예상 꼬리 질문은 0~4개 사이에서 정해 주세요.`)
    freezeLocked(a)
    prepOf(a).setting = { maxQuestions, maxFollowUps, savedAt: new Date().toISOString(), savedBy: me().name }
    return prepView(a)
  }],
  ['POST', '/agents/:id/question-types', ([id], { body }) => {
    adminOnly()
    const p = prepOf(agent(id))
    checkQuestionType(body, p.items)
    freezeLocked(agent(id))
    const item = { id: datedId('QTP'), ...cleanQuestionType(body), rank: nextRank(p), updatedAt: new Date().toISOString(), updatedBy: me().name }
    p.items.push(item)
    return item
  }],
  // 대상 조건에서 고를 수 있는 지원자 정보와 항목(제안 API. 2026-12-04 DB 대조 점검 C-8): { items[{ key, name, rows(one · many · calc), fields[{ key, name, type(date · num · code · text · calc), hint }] }] }. 마지막 묶음이 시스템 계산
  ['GET', '/agents/:id/applicant-sources', ([id]) => {
    adminOnly()
    return { items: sourceGroups(agent(id).track) }
  }],
  // 다른 면접 종류에서 가져오기(제안 API)
  ['GET', '/agents/:id/question-types/importable', ([id]) => {
    adminOnly()
    return { groups: importable(agent(id)) }
  }],
  ['POST', '/agents/:id/question-types/order', ([id], { body }) => {
    adminOnly()
    const p = prepOf(agent(id))
    const ids = Array.isArray(body?.ids) ? body.ids.map(String) : [] // 글자 ID(QTP…)
    if (ids.length !== p.items.length || p.items.some((x) => !ids.includes(x.id))) throw new ApiError(400, 'VALIDATION', '질문 유형 순서를 다시 확인해 주세요.')
    // ranks(2026-12-14): { 질문 유형 id: 순위 }. 첫 줄 1, 다음 줄은 앞과 같거나 하나 크게. 없으면 한 줄에 한 순위
    const ranks = body?.ranks && typeof body.ranks === 'object' ? body.ranks : null
    const seq = ids.map((x, i) => (ranks ? Number(ranks[x]) : i + 1))
    if (seq.some((r, i) => !Number.isInteger(r) || (!i && r !== 1) || (i && (r < seq[i - 1] || r > seq[i - 1] + 1)))) throw new ApiError(400, 'VALIDATION', '질문 유형의 순위를 다시 확인해 주세요.')
    freezeLocked(agent(id))
    p.items.sort((x, y) => ids.indexOf(x.id) - ids.indexOf(y.id))
    p.items.forEach((x) => (x.rank = seq[ids.indexOf(x.id)]))
    renumberRanks(p)
    return p
  }],
  ['PUT', '/agents/:id/question-types/:qid', ([id, qid], { body }) => {
    adminOnly()
    const p = prepOf(agent(id))
    const item = questionType(p, qid)
    checkQuestionType(body, p.items.filter((x) => x !== item))
    freezeLocked(agent(id))
    Object.assign(item, cleanQuestionType(body), { updatedAt: new Date().toISOString(), updatedBy: me().name })
    // 묶음 이름은 같은 순위의 질문 유형 모두에(2026-12-14)
    p.items.filter((x) => x.rank === item.rank).forEach((x) => (x.group = item.group))
    return item
  }],
  ['DELETE', '/agents/:id/question-types/:qid', ([id, qid]) => {
    adminOnly()
    const p = prepOf(agent(id))
    const item = questionType(p, qid)
    freezeLocked(agent(id))
    p.items = p.items.filter((x) => x !== item)
    renumberRanks(p)
    return null
  }],
  // 꼬리 질문 추천
  ['GET', '/agents/:id/follow-up', ([id]) => {
    adminOnly()
    return followUpOf(agent(id))
  }],
  ['GET', '/agents/:id/follow-up/default', ([id]) => {
    adminOnly()
    return D.followUpDefault(agent(id))
  }],
  ['PUT', '/agents/:id/follow-up', ([id], { body }) => {
    adminOnly()
    const a = agent(id)
    if (!txt(body?.prompt)) throw new ApiError(400, 'VALIDATION', 'AI에게 주는 지침을 적어 주세요.')
    maxLen(body?.ban, TEXT_MAX.ban, '금지 질문은')
    const s = { prompt: txt(body.prompt), count: Math.min(3, Math.max(1, Number(body.count) || 1)), ban: txt(body.ban), updatedAt: new Date().toISOString(), updatedBy: me().name }
    db.agentFollowUp.set(a.id, s)
    return s
  }],
  // 리포트 작성
  ['GET', '/agents/:id/report', ([id]) => {
    adminOnly()
    return reportOf(agent(id))
  }],
  ['GET', '/agents/:id/report/default', ([id]) => {
    adminOnly()
    return D.reportDefault(agent(id))
  }],
  ['PUT', '/agents/:id/report', ([id], { body }) => {
    adminOnly()
    const a = agent(id)
    // 리포트 항목은 id 를 주고받는다(2026-12-04): 이 에이전트에 있던 id 면 그 항목을 고치고, 없거나 모르는 id 면 새로 만든다(다른 에이전트에서 가져온 것 · 기본값 포함)
    const had = new Set(reportOf(a).items.map((x) => x.id))
    const used = new Set()
    const keepId = (v) => (had.has(v) && !used.has(v) ? (used.add(v), v) : null)
    const items = Array.isArray(body?.items) ? body.items.map((x) => ({ id: keepId(x?.id), name: txt(x?.name), description: txt(x?.description) })) : []
    if (!items.length || items.some((x) => !x.name)) throw new ApiError(400, 'VALIDATION', '리포트 항목의 이름을 채워 주세요.')
    items.forEach((x) => {
      maxLen(x.name, TEXT_MAX.reportName, '리포트 항목 이름은')
      maxLen(x.description, TEXT_MAX.reportDescription, '리포트 항목의 기준은')
    })
    if (new Set(items.map((x) => x.name)).size !== items.length) throw new ApiError(409, 'REPORT_ITEM_EXISTS', '같은 이름의 리포트 항목이 있습니다.')
    const include = { good: !!body?.include?.good, bad: !!body?.include?.bad, quote: !!body?.include?.quote, unknown: !!body?.include?.unknown }
    if (!Object.values(include).some(Boolean)) throw new ApiError(400, 'VALIDATION', '리포트 항목마다 정리할 내용을 하나 이상 골라 주세요.')
    if (!txt(body?.prompt)) throw new ApiError(400, 'VALIDATION', '리포트 작성 지침을 적어 주세요.')
    items.forEach((x) => x.id || (x.id = datedId('RPI')))
    const s = { items, include, prompt: txt(body.prompt), updatedAt: new Date().toISOString(), updatedBy: me().name }
    db.agentReport.set(a.id, s)
    return s
  }],
  // ---- 신입(명세에 아직 없는 제안). 모두 관리자만 ----
  ['GET', '/new-grad/applicant-files', () => {
    adminOnly()
    return {
      items: NG.APPLICANT_TABLES.map((t) => ({ table: t.key, name: t.name, upload: uploadView(db.newGradTables[t.key]) })),
      applicantCount: ngRows('applicant').length,
      orphanRows: orphanRows(),
    }
  }],
  ['POST', '/new-grad/applicant-files', (_, { form }) => {
    adminOnly()
    const fileName = excelName(form)
    const table = String(form.get('table') || '')
    const meta = NG.APPLICANT_TABLES.find((t) => t.key === table)
    if (!meta) throw new ApiError(400, 'VALIDATION', '어느 정보의 파일인지 골라 주세요.')
    // 같은 정보를 다시 올리면 그 테이블이 새 파일의 내용으로 바뀐다. 다만 면접일이 지난 지원자의 줄은 앞의 것을 그대로 둔다(2026-11-27 사용자 결정)
    const closed = new Set(ngRows('applicant').map((r) => r.applicant_no).filter((no) => applicantClosed('NEW_GRAD', no).closed))
    // 유형은 기본사항의 채용차수로 지원자마다 정한다(2026-12-21. 짝이 없거나 비면 공채. 그 수가 unmatchedRounds). 다시 올리면 그 정보 전체가 새 파일의 내용으로 바뀐다.
    // 어느 파일이든 먼저 올릴 수 있다
    const old = db.newGradTables[table]?.rows || []
    const fresh = seasonSampleRows(table) // 목업은 파일을 읽지 않는다: 견본 줄을 올린 것으로 본다
    const kept = keepClosedRows(fresh, old, 'applicant_no', closed)
    const unmatchedRounds = table === 'applicant' ? fresh.filter((r) => !typeOfRound(r.recruitment_round)).length : 0
    db.newGradTables[table] = { fileName, rows: kept.rows, uploadedAt: new Date().toISOString(), uploadedBy: me().name, kept: kept.kept, unmatchedRounds }
    return { table, name: meta.name, ...uploadResult(db.newGradTables[table]) }
  }],
  // ---- 채용 시즌(API 명세 10.4): 목록 · 등록 · 마감 · 지우기. 다시 열기는 없다 ----
  // 목록: 지우지 않은 시즌을 최근에 만든 것부터. 시즌마다 seasonSummary
  ['GET', '/new-grad/seasons', () => {
    adminOnly()
    return { items: liveSeasons().filter(listed).sort(newestFirst).map(seasonSummary) } // 마감일 + 30일이 지난 시즌은 빠진다(지워진다)
  }],
  // 등록: { name } → 면접 준비인 새 시즌(유형은 2026-12-21 에 없앴다)
  ['POST', '/new-grad/seasons', (_, { body }) => {
    adminOnly()
    return seasonSummary(createSeason(body))
  }],
  // 아래는 주소가 /new-grad/seasons/{번호}… 인 요청이다(mockRequest 가 /new-grad/season… 으로 바꿔 부른다. ctx.season = 그 시즌)
  ['GET', '/new-grad/season', (_, { season }) => {
    adminOnly()
    return seasonSummary(season)
  }],
  // 마감: 그 시즌의 올리기 · 고치기 · 질문 다시 만들기를 막는다(보기만). 면접위원 화면에서도 빠진다
  ['POST', '/new-grad/season/close', (_, { season }) => {
    adminOnly()
    if (season.status === 'CLOSED') throw new ApiError(409, 'SEASON_ALREADY_CLOSED', '이미 마감한 채용 시즌입니다. 화면을 새로 읽어 주세요.')
    const now = new Date().toISOString()
    Object.assign(season, { status: 'CLOSED', autoClosed: false, updatedAt: now, updatedBy: me().name }) // 날짜는 그대로(2026-12-15)
    db.ngRegenPlan = null // 예약해 둔 "모두 다시 만들기"는 없앤다
    syncGrants()
    return seasonSummary(season)
  }],
  // 지우기(삭제 표시). 면접 준비 · 면접 진행 · 마감 어느 쪽이든 지울 수 있다 → { id }
  ['DELETE', '/new-grad/season', (_, { season }) => {
    adminOnly()
    deleteSeason(season)
    return { id: season.id }
  }],
  ['GET', '/new-grad/applicants', (_, { params }) => {
    adminOnly()
    const k = txt(params?.q).toLowerCase()
    let rows = ngRows('applicant')
    // 지원부문 셀렉트 박스에 넣을 값: 거르기 전의 지원자 전체에서 모은다(가나다순)
    const applyDivisions = [...new Set(rows.map((r) => r.apply_division).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'))
    if (params?.applicantType) rows = rows.filter((r) => r.applicant_type === params.applicantType)
    // 지원자 탭의 고르기(2026-12-16): 지원 직군 · 전공계열의 고를 값도 거르기 전 전체에서 모은다
    const uniq = (key) => [...new Set(ngRows('applicant').map((r) => r[key]).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'))
    if (params?.applyDivision) rows = rows.filter((r) => r.apply_division === params.applyDivision)
    if (params?.jobCategory) rows = rows.filter((r) => r.job_category === params.jobCategory)
    if (params?.majorField) rows = rows.filter((r) => r.major_field === params.majorField)
    if (params?.briefState) rows = rows.filter((r) => ((st) => (params.briefState === 'NOT_READY' ? st !== 'READY' : st === params.briefState))(personState('NEW_GRAD', { id: r.applicant_no, applicantType: r.applicant_type || 'OPEN' }).briefState))
    if (k) rows = rows.filter((r) => r.name.toLowerCase().includes(k) || r.applicant_no.toLowerCase().includes(k))
    return { ...applicantsWithQuestions('NEW_GRAD', rows, (r) => r.applicant_no, (r) => r.applicant_type || 'OPEN', applicantRow, params, ngPeople()), applyDivisions, jobCategories: uniq('job_category'), majorFields: uniq('major_field') }
  }],
  // 지원자 한 명: 사전 리포트와 면접 종류마다 만들어진 질문(팝업)
  ['GET', '/new-grad/applicants/:no', ([no], { season, params }) => {
    adminOnly()
    const d = withPersonas(applicantDetail('NEW_GRAD', no), txt(params?.personaId) || null)
    // 마감한 채용 시즌(2026-12-03)은 보기만 한다: 면접 종류마다 locked 로 주어 화면이 다시 만들기 단추를 그리지 않는다
    if (season?.status === 'CLOSED') {
      d.interviews = d.interviews.map((x) => ({ ...x, locked: true }))
      d.briefInfo.locked = true
    }
    return d
  }],
  // 그 지원자의 질문을 다시 만든다. { interviewType } 을 주면 그 면접 종류(정상이어도), 안 주면 확인이 필요한 면접 종류 모두
  // { interviewType, questionIds } 를 주면 그 면접 종류에서 고른 질문만(요청 안에서. API 명세 10.3)
  // withReport(2026-12-30)는 따로 다루지 않는다: 모의 서버는 질문을 만드는 동안 그 면접 종류의 리포트도 늘 만드는 중으로 보인다(kindSummary)
  ['POST', '/new-grad/applicants/:no/questions/regenerate', async ([no], { body }) => {
    adminOnly()
    const d = applicantDetail('NEW_GRAD', no)
    if (body?.questionIds?.length) {
      regeneratePickedQuestions('NEW_GRAD', no, d.applicant.applicantType || 'OPEN', body.interviewType || '', body.questionIds.map(String))
      return applicantDetail('NEW_GRAD', no)
    }
    regenerateQuestions('NEW_GRAD', no, d.applicant.applicantType || 'OPEN', body?.interviewType || '')
    return applicantDetail('NEW_GRAD', no)
  }],
  // 그 지원자의 사전 리포트만 다시 만든다(질문은 그대로. API 명세 10.3. 2026-12-09)
  ['POST', '/new-grad/applicants/:no/pre-interview-report/regenerate', ([no]) => {
    adminOnly()
    startBriefJob('NEW_GRAD', no)
    return applicantDetail('NEW_GRAD', no)
  }],
  // 확인이 필요한 지원자 모두의 질문을 다시 만든다
  // body { startAt?: "HH:mm" }: 없으면 지금 모두 만들고, 있으면 그 시각으로 예약한다(오늘 그 시각이 지났으면 내일). 예약은 하나만 둔다
  // 사전 리포트가 없는 지원자 모두 만들기(API 명세 10.3. 2026-12-16): 사전 리포트를 만들고 이어서 잠기지 않은 모든 면접 종류의 질문을 다시 만든다
  // body { interviewType? }(2026-12-18): 주면 그 면접 종류의 리포트와 질문만 만든다. 적어 두는 것은 면접 종류마다 하나다(ngFillKinds)
  ['POST', '/new-grad/pre-interview-reports/regenerate-missing', (_, { body }) => {
    adminOnly()
    const only = txt(body?.interviewType)
    if (only) {
      checkKindCode('NEW_GRAD', only)
      const queue = []
      let skipped = 0
      ngPeople().forEach((p) => {
        const s = kindsFor('NEW_GRAD', p.applicantType).includes(only) ? questionSet('NEW_GRAD', p.id, p.applicantType, only) : null
        if (!s) return
        const state = personState('NEW_GRAD', p)
        if (briefTargetOf(state, s, p.id)) queue.push({ id: p.id, jobs: [{ type: only, agentId: s.agent.id }] })
        else if (s.locked && ['NONE', 'FAILED'].includes(state.briefState)) skipped += 1
      })
      if (!queue.length) throw new ApiError(409, 'BRIEF_NOTHING', skipped ? '면접일이 지나 사전 리포트를 만들 수 있는 지원자가 없습니다.' : '사전 리포트를 만들 지원자가 없습니다.')
      const n = queue.length
      db.ngFillKinds[only] = { queue, by: me().name, nextAt: 0 }
      ngFillStep()
      return { applicants: n, sets: n, skippedLocked: skipped, interviewType: only }
    }
    let applicants = 0
    let sets = 0
    let skippedLocked = 0
    const queue = []
    ngPeople().forEach((p) => {
      if (!['NONE', 'FAILED'].includes(personState('NEW_GRAD', p).briefState)) return
      const all = kindsFor('NEW_GRAD', p.applicantType).map((type) => questionSet('NEW_GRAD', p.id, p.applicantType, type)).filter((s) => s.agent && !s.kindOff)
      const open = all.filter((s) => !s.locked && s.status !== 'RUNNING' && !s.partialRunning)
      if (!open.length) {
        if (all.some((s) => s.locked)) skippedLocked += 1
        return
      }
      queue.push({ id: p.id, jobs: open.map((s) => ({ type: s.interviewType, agentId: s.agent.id })) })
      applicants += 1
      sets += open.length
    })
    if (!applicants) throw new ApiError(409, 'BRIEF_NOTHING', skippedLocked ? '면접일이 지나 사전 리포트를 만들 수 있는 지원자가 없습니다.' : '사전 리포트를 만들 지원자가 없습니다.')
    // 서버처럼 한 명씩 차례로 접수한다(2026-12-16 점검): 첫 지원자는 바로, 나머지는 앞 사람이 끝난 뒤 목록을 읽을 때
    db.ngFill = { queue, by: me().name, nextAt: 0 }
    ngFillStep()
    return { applicants, sets, skippedLocked, interviewType: null }
  }],
  ['POST', '/new-grad/questions/regenerate-check', (_, { body }) => {
    adminOnly()
    const at = txt(body?.startAt)
    // interviewType(2026-12-18): 그 면접 종류의 것만 센다 · 접수한다. 예약은 시즌마다 하나이고 고른 면접 종류를 함께 적는다
    const only = txt(body?.interviewType)
    checkKindCode('NEW_GRAD', only)
    if (!at) {
      const r = regenerateCheckQuestions('NEW_GRAD', ngPeople(), only)
      delete ngPlans()[only] // 지금 만들었으니 그 면접 종류의 예약은 없앤다(다른 면접 종류의 예약은 그대로)
      return { ...r, startAt: null, interviewType: only || null }
    }
    if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(at)) throw new ApiError(400, 'VALIDATION', '시작 시각은 21:00 처럼 시:분으로 적어 주세요.')
    // 목업은 예약만 적어 둔다(그 시각이 되어도 스스로 만들지 않는다). 다시 만들 것이 없으면 예약하지 않는다
    const { applicants, sets } = regenerateCheckQuestions('NEW_GRAD', ngPeople(), only, true)
    const now = new Date()
    const start = new Date(now)
    start.setHours(Number(at.split(':')[0]), Number(at.split(':')[1]), 0, 0)
    if (start <= now) start.setDate(start.getDate() + 1)
    ngPlans()[only] = { startAt: start.toISOString(), requestedAt: now.toISOString(), requestedBy: me().name, interviewType: only || null }
    return { applicants, sets, startAt: ngPlans()[only].startAt, interviewType: only || null }
  }],
  ['GET', '/new-grad/questions/regenerate-plan', () => {
    adminOnly()
    // 예약은 면접 종류마다 하나(2026-12-18 사용자 확인): plans[](직무 → 인성). 최상위 칸은 호환용(가장 먼저 시작하는 예약)
    const plans = Object.values(ngPlans()).map((p) => ({ ...p, started: new Date(p.startAt) <= new Date() })).sort((a, b) => kindRank(a.interviewType) - kindRank(b.interviewType))
    const first = [...plans].sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))[0]
    return { ...(first || { startAt: null, requestedAt: null, requestedBy: null, started: null, interviewType: null }), plans }
  }],
  // ?interviewType=(2026-12-18): 주면 그 면접 종류의 예약만 취소한다. 주지 않으면 모두
  ['DELETE', '/new-grad/questions/regenerate-plan', (_, { params }) => {
    adminOnly()
    const only = txt(params?.interviewType)
    if (only) delete ngPlans()[only]
    else db.ngRegenPlan = null
    return null
  }],
  // 면접 질문 엑셀 내려받기(2026-11-27 사용자 요청). 정상 · 개수 부족 · 대체 질문인 것의 질문을 한 줄에 하나씩(질문 상태 열. 2026-12-29). countOnly=Y 면 줄 없이 수만 준다(창을 열 때)
  ['GET', '/new-grad/questions/export', (_, { params }) => {
    adminOnly()
    return ngQuestionExport(params || {})
  }],
  ['GET', '/new-grad/schedule-files', () => {
    adminOnly()
    // 칸 넷: 면접 종류(인성 · 직무) × 파일(지원자 일정 · 면접위원)
    return { items: NG_KINDS.flatMap((k) => NG.SCHEDULE_FILES.map((t) => ({ interviewType: k.code, interviewTypeName: k.name, kind: t.key, name: t.name, upload: uploadView(db.newGradSchedule[slotKey(k.code, t.key)]) }))) }
  }],
  ['POST', '/new-grad/schedule-files', (_, { form }) => {
    adminOnly()
    // 2026-12-21: 같은 면접 종류 · 같은 파일 종류의 파일 여러 개("file" 여러 번)를 함께 받아 합쳐 넣는다(면접 차수마다 따로 온 파일). 모의 서버는 파일을 읽지 않고 견본 줄을 쓴다
    const fileNames = form.getAll('file').map((f) => excelName({ get: () => f }))
    if (!fileNames.length) excelName(form)
    const fileName = fileNames.join(' · ')
    const kind = String(form.get('kind') || '')
    const meta = NG.SCHEDULE_FILES.find((t) => t.key === kind)
    if (!meta) throw new ApiError(400, 'VALIDATION', '지원자 일정 파일인지 면접위원 파일인지 골라 주세요.')
    // 면접 종류는 파일을 넣은 칸이 정한다(2026-12-03 사용자 결정). 파일 안에 면접 종류 열은 없다
    const type = ngKindOf(String(form.get('interviewType') || ''))
    const slot = slotKey(type, kind)
    // 다시 올리면 파일에 든 조만 새 내용으로 바뀌고 파일에 없는 조는 그대로다(2026-12-21 사용자 결정. 그 전 2026-12-14 ~ 12-21 에는 그 칸의 일정 전체를 바꿨다)
    let fresh = kind === 'APPLICANT' ? NG.scheduleApplicantRows(type) : NG.scheduleInterviewerRows(type)
    // 면접일이 지난 조는 그대로 둔다(2026-12-04 DB 대조 점검 C-3. 지원자 파일이 면접일이 지난 지원자를 남기는 것과 같다).
    // 앞 줄에서 그 조의 줄을 남기고, 새 파일의 그 조 줄과 그 조에 든 지원자의 줄은 버린다. 남긴 조 수는 올린 기록에 적는다(keptGroups)
    // 앞 줄이 없는 조(이 파일을 처음 올린다)는 남길 것이 없으므로 새 파일의 줄을 그대로 쓴다
    const pastCodes = new Set(scheduleGroups(type).filter((g) => g.locked).map((g) => g.groupCode))
    const keptPast = (db.newGradSchedule[slot]?.rows || []).filter((r) => pastCodes.has(r.group_code))
    // 면접일이 지난 조는 그 파일의 앞 줄이 없어도 늘 그대로 둔다(2026-12-22 PR 검토 뒤 사용자 결정. 백엔드와 같다)
    const keepCodes = pastCodes
    const pastGroupOf = new Map(schedRows(type, 'APPLICANT').filter((r) => keepCodes.has(r.group_code)).map((r) => [r.applicant_no, r.group_code]))
    const pastNos = new Set(pastGroupOf.keys())
    const fileRows = fresh.length
    // 파일에 들었지만 면접일이 지나 바꾸지 않은 조 수(그 조의 줄, 또는 그 조에 든 지원자의 줄이 파일에 있었다)
    const keptGroups = new Set(fresh.flatMap((r) => (keepCodes.has(r.group_code) ? [r.group_code] : kind === 'APPLICANT' && pastNos.has(r.applicant_no) ? [pastGroupOf.get(r.applicant_no)] : []))).size
    fresh = fresh.filter((r) => !keepCodes.has(r.group_code) && !(kind === 'APPLICANT' && pastNos.has(r.applicant_no)))
    const freshCodes = new Set(fresh.map((r) => r.group_code))
    const freshNos = new Set(kind === 'APPLICANT' ? fresh.map((r) => r.applicant_no) : [])
    // 파일에 없는 조의 앞 줄은 그대로 둔다. 지원자 일정에 든 지원자가 다른 조에 있었으면 그 줄은 지운다(지원자는 면접 종류마다 한 조)
    const keptOther = (db.newGradSchedule[slot]?.rows || []).filter((r) => !keepCodes.has(r.group_code) && !freshCodes.has(r.group_code) && !freshNos.has(r.applicant_no))
    const rows = [...keptPast, ...keptOther, ...fresh]
    db.newGradSchedule[slot] = { fileName, rows, uploadedAt: new Date().toISOString(), uploadedBy: me().name, keptGroups }
    // 파일을 다시 올리면 파일에 든 조의 화면에서 고친 내용은 새 파일의 내용으로 바뀐다. 면접일이 지난 조 · 파일에 없는 조는 그대로 둔다
    if (kind === 'APPLICANT') {
      [...db.ngGroupMeta.keys()].filter((k) => k.startsWith(`${type}:`) && freshCodes.has(k.slice(type.length + 1))).forEach((k) => db.ngGroupMeta.delete(k))
    }
    // 새 파일에 든 조(그대로 둔 지난 조는 빼고)의 수정일 · 고친 사람을 바꾼다
    const upStamp = { at: db.newGradSchedule[slot].uploadedAt, by: db.newGradSchedule[slot].uploadedBy }
    new Set(fresh.map((r) => r.group_code)).forEach((c) => db.ngGroupStamp.set(slotKey(type, c), upStamp))
    return { interviewType: type, interviewTypeName: ngKindName(type), kind, name: meta.name, ...uploadResult(db.newGradSchedule[slot]), fileNames, rows: fileRows, keptGroups }
  }],
  // 경력: 지원자 정보는 채용 시스템에서 API로 가져온다(엑셀을 올리지 않는다)
  ['GET', '/experienced/applicant-sync', () => {
    adminOnly()
    return expSyncView()
  }],
  ['POST', '/experienced/applicant-sync', async () => {
    adminOnly()
    await wait(1400) // 채용 시스템을 부르는 시간 흉내
    expSync(me().name)
    return expSyncView()
  }],
  // 경력 면접 일정: 지원자 정보를 가져올 때 함께 들어온 일정. 보기만 한다
  ['GET', '/experienced/schedule', (_, { params }) => {
    adminOnly()
    const now = Date.now()
    const k = txt(params?.q).toLowerCase()
    const all = exRows('exp_interview').map((r) => expInterviewRow(r, now))
    let rows = all
    if (k) rows = rows.filter((x) => x.applicant.name.toLowerCase().includes(k) || x.applicant.applicantId.toLowerCase().includes(k))
    const days = new Map()
    rows.forEach((x) => days.set(x.date, (days.get(x.date) || 0) + 1))
    if (params?.date) rows = rows.filter((x) => x.date === params.date)
    else {
      // 기간(2026-12-07): from · to 는 두 날 포함
      if (params?.from) rows = rows.filter((x) => x.date >= params.from)
      if (params?.to) rows = rows.filter((x) => x.date <= params.to)
    }
    rows.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt) || a.room.localeCompare(b.room, 'ko'))
    const has = new Set(all.map((x) => x.applicant.applicantId))
    // 쪽(2026-12-07): page · size 를 주면 그 쪽만. 둘 다 없으면 모두
    const part = params?.page != null || params?.size != null ? paged(rows, params) : { items: rows, page: 0, size: rows.length }
    return {
      items: part.items,
      page: part.page,
      size: part.size,
      matched: rows.length,
      days: [...days.entries()].map(([date, count]) => ({ date, count })).sort((a, b) => a.date.localeCompare(b.date)),
      total: all.length,
      dayCount: new Set(all.map((x) => x.date)).size, // 전체 면접일 수(숫자 줄. days 는 검색에 맞는 날만)
      // 면접 종류마다 건수(일정에 들어 있는 면접 종류 코드마다. 유형마다 이름이 다르면 ' / '로 잇는다)
      byType: [...new Set(all.map((x) => x.interviewType))].map((t) => { const xs = all.filter((x) => x.interviewType === t); return { interviewType: t, interviewTypeName: [...new Set(xs.map((x) => x.interviewTypeName))].join(' / '), count: xs.length } }),
      // 면접 종류 코드와 맞는 면접 종류가 없는 일정(2026-11-27 사용자 결정: 확인 필요로 표시)
      kindMissing: all.filter((x) => x.kindMissing).length,
      unscheduled: exRows('exp_applicant').filter((a) => !has.has(a.applicant_id)).map((a) => expApplicantRef(a.applicant_id)),
      applicantCount: exRows('exp_applicant').length,
      lastSync: db.expApplicantSync,
      lastScheduleSync: expScheduleSync(),
      interviewerCount: new Set(all.flatMap((x) => x.interviewers.map((v) => v.employeeNo))).size, // 권한을 준 면접위원 수
    }
  }],
  // 경력 면접 평가: 끝난 면접마다 AI 리포트와 메일 발송 작업의 상태
  ['GET', '/experienced/reports', (_, { params }) => {
    adminOnly()
    const now = Date.now()
    const k = txt(params?.q).toLowerCase()
    const all = exRows('exp_interview').filter((r) => expIvStatus(r, now) === 'DONE').map((r) => expReportRow(r, now)).sort((a, b) => b.endedAt.localeCompare(a.endedAt))
    let rows = all
    if (params?.state) rows = rows.filter((x) => x.state === params.state)
    if (k) rows = rows.filter((x) => x.applicant.name.toLowerCase().includes(k) || x.applicant.applicantId.toLowerCase().includes(k))
    return {
      ...paged(rows, params),
      counts: {
        ended: all.length, reportDone: all.filter((x) => x.report.status === 'SUCCEEDED').length,
        mailDone: all.filter((x) => x.state !== 'SKIPPED' && x.mail.sent === x.mail.total).length, running: all.filter((x) => x.state === 'RUNNING').length, check: all.filter((x) => x.state === 'CHECK').length,
        skipped: all.filter((x) => x.state === 'SKIPPED').length,
      },
      applicantCount: exRows('exp_applicant').length,
    }
  }],
  ['GET', '/experienced/reports/:id', ([id]) => {
    adminOnly()
    const now = Date.now()
    const r = exRows('exp_interview').find((x) => x.interview_id === id)
    if (!r || expIvStatus(r, now) !== 'DONE') throw new ApiError(404, 'EXP_REPORT_NOT_FOUND', '끝난 면접을 찾을 수 없습니다.')
    const s = expJobState(r, now)
    const row = expInterviewRow(r, now)
    return { ...row, state: s.state, mail: s.mail, ...expReportBody(r, s), mails: row.interviewers.map((v, i) => ({ ...v, ...jobView(s.mails[i]) })) }
  }],
  ['GET', '/experienced/applicants', (_, { params }) => {
    adminOnly()
    const k = txt(params?.q).toLowerCase()
    // 순서(API 명세 11.2. 2026-12-16): 처음 받은 때가 최신인 지원자가 먼저, 같으면 지원자ID 순서
    const seen = (r) => db.expFirstSeen?.get(r.applicant_id) ?? 0
    let rows = [...exRows('exp_applicant')].sort((a, b) => seen(b) - seen(a) || a.applicant_id.localeCompare(b.applicant_id))
    // applicantType=NONE: 유형이 없는 지원자만
    if (params?.applicantType) rows = rows.filter((r) => (params.applicantType === 'NONE' ? !r.applicant_type : r.applicant_type === params.applicantType))
    if (k) rows = rows.filter((r) => r.name.toLowerCase().includes(k) || r.applicant_id.toLowerCase().includes(k))
    // 고르기(2026-12-16. 신입과 같다): 지원부서 · 사전 리포트 상태(NOT_READY 는 READY 가 아닌 모두)
    if (params?.applyDeptName) rows = rows.filter((r) => r.apply_dept_name === params.applyDeptName)
    if (params?.briefState) rows = rows.filter((r) => ((st) => (params.briefState === 'NOT_READY' ? st !== 'READY' : st === params.briefState))(personState('EXPERIENCED', { id: r.applicant_id, applicantType: r.applicant_type }).briefState))
    const now = Date.now()
    const brief = new Map(exRows('exp_applicant').map((r) => [r.applicant_id, attachmentBrief(attachmentsOf(r.applicant_id, now))]))
    const qCheck = (r) => questionStateOf(kindsFor('EXPERIENCED', r.applicant_type).map((type) => questionSet('EXPERIENCED', r.applicant_id, r.applicant_type, type))) === 'CHECK'
    const anyCheck = (r) => brief.get(r.applicant_id).state === 'CHECK' || qCheck(r)
    // needsCheck=Y: 질문이나 첨부파일에 확인이 필요한 지원자만
    if (params?.needsCheck === 'Y') rows = rows.filter(anyCheck)
    const res = applicantsWithQuestions('EXPERIENCED', rows, (r) => r.applicant_id, (r) => r.applicant_type, (r) => ({ ...expApplicantRow(r), attachments: brief.get(r.applicant_id) }), params, exPeople())
    return { ...res, applyDepts: [...new Set(exRows('exp_applicant').map((r) => r.apply_dept_name).filter(Boolean))].sort(), attachmentSummary: attachmentSummary(), checkCount: exRows('exp_applicant').filter(anyCheck).length }
  }],
  ['GET', '/experienced/applicants/:id', ([id], { params }) => {
    adminOnly()
    // 질문 스타일 칩 · personaId(API 명세 11.2 "질문 스타일 질문". 2026-12-15. 신입과 같다)
    return withPersonas(applicantDetail('EXPERIENCED', id), txt(params?.personaId) || null)
  }],
  // { interviewType, questionIds } 를 주면 그 면접 종류에서 고른 질문만(요청 안에서. API 명세 11.3)
  ['POST', '/experienced/applicants/:id/questions/regenerate', async ([id], { body }) => {
    adminOnly()
    const d = applicantDetail('EXPERIENCED', id)
    if (body?.questionIds?.length) {
      regeneratePickedQuestions('EXPERIENCED', id, d.applicant.applicantType, body.interviewType || '', body.questionIds.map(String))
      return applicantDetail('EXPERIENCED', id)
    }
    regenerateQuestions('EXPERIENCED', id, d.applicant.applicantType, body?.interviewType || '')
    return applicantDetail('EXPERIENCED', id)
  }],
  // 사전 리포트만 다시 만든다(질문은 그대로. API 명세 11.3. 2026-12-09)
  ['POST', '/experienced/applicants/:id/pre-interview-report/regenerate', ([id]) => {
    adminOnly()
    startBriefJob('EXPERIENCED', id)
    return applicantDetail('EXPERIENCED', id)
  }],
  // 그 면접 종류의 사전 리포트가 없는 지원자 모두 만들기(API 명세 11.3. 2026-12-30): 리포트, 이어서 질문. body { interviewType }
  ['POST', '/experienced/pre-interview-reports/regenerate-missing', (_, { body }) => {
    adminOnly()
    const only = txt(body?.interviewType)
    if (!only) throw new ApiError(400, 'VALIDATION', '면접 종류를 확인해 주세요.')
    checkKindCode('EXPERIENCED', only)
    const targets = exPeople().filter((p) => kindsFor('EXPERIENCED', p.applicantType).includes(only) && briefTargetOf(personState('EXPERIENCED', p), questionSet('EXPERIENCED', p.id, p.applicantType, only), p.id))
    if (!targets.length) throw new ApiError(409, 'BRIEF_NOTHING', '사전 리포트를 만들 지원자가 없습니다.')
    targets.forEach((p, i) => startQuestionJob('EXPERIENCED', p.id, only, Math.min(i, 20) * 350, questionSet('EXPERIENCED', p.id, p.applicantType, only).agent.id))
    return { applicants: targets.length, sets: targets.length, interviewType: only }
  }],
  // body { interviewType? }(2026-12-18): 주면 그 면접 종류의 것만
  ['POST', '/experienced/questions/regenerate-check', (_, { body }) => {
    adminOnly()
    const only = txt(body?.interviewType)
    checkKindCode('EXPERIENCED', only)
    return { ...regenerateCheckQuestions('EXPERIENCED', exPeople(), only), interviewType: only || null }
  }],
  // 첨부파일 다시 추출. seq 를 주면 그 파일(정상이어도), 안 주면 그 지원자의 확인이 필요한 파일 모두. 답은 지원자 팝업과 같은 모양
  ['POST', '/experienced/applicants/:id/attachments/re-extract', ([id], { body }) => {
    adminOnly()
    applicantDetail('EXPERIENCED', id)
    reextractAttachments(id, body?.seq || 0)
    return applicantDetail('EXPERIENCED', id)
  }],
  ['POST', '/experienced/attachments/re-extract-check', () => {
    adminOnly()
    return reextractCheckAttachments()
  }],
  // interviewType: 볼 면접 종류(인성 PERSONALITY · 직무 JOB · 둘 다 ALL. 없으면 인성). 그 면접 종류의 조만 준다
  // ALL(2026-12-03 사용자 요청 "전체로 볼 수 있게도"): 두 면접 종류의 조를 직무 → 인성 순서로 함께 준다. 조마다 interviewType 이 있다
  ['GET', '/new-grad/schedule', (_, { params }) => {
    adminOnly()
    const all = params?.interviewType === 'ALL'
    const type = all ? null : ngKindOf(params?.interviewType || 'PERSONALITY')
    const items = scheduleGroups(type)
    const noGroup = ngUnassignedByKind(type)
    // 지원자 수는 접수번호로 한 번만 센다(전체 보기에서 한 지원자가 인성 조와 직무 조에 함께 든다)
    const uniq = (list) => new Set(list).size
    return {
      interviewType: all ? 'ALL' : type,
      // 면접 종류마다 조의 수(면접 종류 고르기에 적는다)
      kinds: NG_KINDS.map((k) => ({ interviewType: k.code, name: k.name, groups: scheduleGroups(k.code).length })),
      // 면접위원 권한을 받은 사람: 두 면접 종류를 합쳐 사번마다 한 번
      grantedInterviewers: new Set(scheduleGroups().flatMap((g) => g.interviewers.map((m) => m.employeeNo))).size,
      items,
      // 조가 없는 지원자: 지원자 목록에는 있는데 어느 조에도 들어 있지 않다(2026-11-27 사용자 요청: 따로 보이게)
      // missingKinds: 그 사람이 조가 없는 면접 종류(전체 보기에서는 인성 · 직무 가운데 하나나 둘. 하나만 볼 때는 그 면접 종류)
      unassigned: noGroup.map(({ row: r, kinds }) => ({ applicantNo: r.applicant_no, name: r.name, applyDivision: r.apply_division, jobCategory: r.job_category, majorField: r.major_field, missingKinds: kinds.map((k) => ({ interviewType: k, name: ngKindName(k) })) })),
      summary: {
        days: new Set(items.map((g) => g.date).filter(Boolean)).size, groups: items.length,
        applicants: uniq(items.flatMap((g) => g.applicants.map((a) => a.applicantNo))),
        interviewers: new Set(items.flatMap((g) => g.interviewers.map((m) => m.employeeNo))).size,
        unknownApplicants: uniq(items.flatMap((g) => g.applicants.filter((a) => !a.known).map((a) => a.applicantNo))),
        // 지원자 목록에는 있는데 어느 조에도 없는 지원자(지원자 파일을 올린 뒤에만 센다)
        unassignedApplicants: noGroup.length,
        lockedGroups: items.filter((g) => g.locked).length,
      },
    }
  }],
  // 조에 넣을 면접위원 찾기(이름 · 사번). 일정 파일의 면접위원과 인사 정보에서 찾는다. 같은 날 다른 조에 있으면 sameDay 에 그 조들이 온다
  ['GET', '/new-grad/schedule/members', (_, { params }) => {
    adminOnly()
    const k = txt(params?.q).toLowerCase()
    if (!k) return { items: [] }
    const groups = scheduleGroups()
    const kind = ngKindOf(params?.interviewType || 'PERSONALITY')
    const date = groups.find((g) => g.groupCode === params?.groupCode && g.interviewType === kind)?.date || null
    const items = ngMemberPool().filter((p) => p.name.toLowerCase().includes(k) || p.employeeNo.toLowerCase().includes(k)).slice(0, 8)
    return { items: items.map((p) => ({ ...p, sameDay: date ? groups.filter((g) => g.date === date && !(g.groupCode === params.groupCode && g.interviewType === kind) && g.interviewers.some((m) => m.employeeNo === p.employeeNo)).map((g) => g.groupCode) : [] })) }
  }],
  // 조에 넣을 지원자 찾기(이름 · 접수번호). 지금 들어 있는 조와 순번을 함께 준다. 지난 조의 지원자는 옮길 수 없다(locked)
  ['GET', '/new-grad/schedule/applicants', (_, { params }) => {
    adminOnly()
    const k = txt(params?.q).toLowerCase()
    if (!k) return { items: [] }
    const groups = scheduleGroups(ngKindOf(params?.interviewType || 'PERSONALITY')) // 그 면접 종류에서 지금 든 조
    const where = new Map(groups.flatMap((g) => g.applicants.map((a) => [a.applicantNo, { groupCode: g.groupCode, order: a.order, locked: g.locked }])))
    return { items: ngApplicantPool().filter((p) => p.name.toLowerCase().includes(k) || p.applicantNo.toLowerCase().includes(k)).slice(0, 8).map((p) => ({ ...p, ...(where.get(p.applicantNo) || { groupCode: null, order: null, locked: false }) })) }
  }],
  // 조 고치기: 그 조의 면접위원(구분 포함)과 지원자(순번대로)를 통째로 바꾼다. 다른 조에 있던 지원자를 넣으면 그 조에서 빠진다
  // 조는 면접 종류 + 평가위원조로 가린다(2026-12-03)
  ['PUT', '/new-grad/schedule/groups/:type/:code', ([type, code], { body }) => {
    adminOnly()
    const t = ngKindOf(type)
    const c = decodeURIComponent(code)
    saveNgGroup(t, c, body || {})
    return scheduleGroups(t).find((g) => g.groupCode === c)
  }],
  // 엑셀 내려받기: 올리는 양식과 같은 열로 준다. date 를 주면 그 면접일의 조만. 목업은 줄을 주고 화면이 엑셀 파일로 만든다
  // interviewType: 받을 면접 종류. 그 면접 종류의 두 파일을 준다. ALL 이면 두 면접 종류의 네 파일(2026-12-03)
  ['GET', '/new-grad/schedule/export', (_, { params }) => {
    adminOnly()
    const types = params?.interviewType === 'ALL' ? NG_KINDS.map((k) => k.code) : [ngKindOf(params?.interviewType || 'PERSONALITY')]
    const date = txt(params?.date)
    const codesOf = new Map(types.map((type) => [type, new Set(scheduleGroups(type).filter((g) => !date || g.date === date).map((g) => g.groupCode))]))
    if (date && !types.some((type) => codesOf.get(type).size)) throw new ApiError(404, 'SCHEDULE_DAY_NOT_FOUND', '그 날의 면접 일정이 없습니다.')
    const tag = date ? date.replace(/-/g, '') : '전체'
    return {
      date: date || null,
      files: types.flatMap((type) => NG.SCHEDULE_FILES.map((t) => {
        const short = ngKindName(type).replace(/\s*면접$/, '')
        const rows = schedRows(type, t.key).filter((r) => codesOf.get(type).has(r.group_code)).sort((x, y) => x.no - y.no)
        const cols = NG.SCHEDULE_COLUMNS[t.key]
        return { interviewType: type, kind: t.key, name: t.name, fileName: `면접일정_${short}_${t.key === 'APPLICANT' ? '지원자' : '면접위원'}_${tag}.xlsx`, columns: cols.map((c) => c[0]), rows: rows.map((r, i) => cols.map((c) => (c[1] === 'no' ? i + 1 : c[1] ? r[c[1]] ?? '' : ''))) } // 번호는 받는 파일 안에서 1부터 다시 매긴다
      })),
    }
  }],

  // ---- 면접위원 화면: 내가 들어가는 면접(API 명세 12장). 로그인한 사람의 사번으로 거른다(역할을 보지 않는다) ----
  // 신입: 내가 평가위원으로 들어 있는 평가위원조와 그 조의 지원자(순번대로)
  ['GET', '/me/new-grad/groups', () => {
    seedForInterviewer()
    const no = me().employeeNo
    return {
      // 마감하지 않은 채용 시즌의 조와, 내 신입 권한이 남아 있으면 마감한 시즌의 조도(2026-12-23). 인성 조와 직무 조가 따로 온다. 날짜 → 시즌 → 면접 종류(인성 먼저) → 조 순서
      items: (liveGrant(me())?.newGradLast ? liveSeasons() : openSeasons()).sort((a, b) => newestFirst(b, a)).flatMap((s) => withSeason(s.id, () => scheduleGroups().filter((g) => g.interviewers.some((m) => m.employeeNo === no)).map((g) => ({ ...g, seasonId: s.id, seasonName: s.name })))).sort((x, y) => String(x.date || '9').localeCompare(String(y.date || '9'))).map((g) => ({
        seasonId: g.seasonId, seasonName: g.seasonName, interviewType: g.interviewType, interviewTypeName: g.interviewTypeName, groupCode: g.groupCode, date: g.date,
        interviewers: g.interviewers.map((m) => ({ employeeNo: m.employeeNo, name: m.name, department: m.department })),
        applicants: g.applicants.map((a) => ({ order: a.order, applicantNo: a.applicantNo, name: a.name, applyDivision: a.applyDivision, jobCategory: a.jobCategory, majorField: a.majorField })),
      })),
    }
  }],
  // 신입 조 면접: 조 하나(내가 들어가는 조만)
  ['GET', '/me/new-grad/groups/:type/:code', ([type, code]) => {
    seedForInterviewer()
    return myGroup(type, decodeURIComponent(code))
  }],
  // 신입 조 면접 화면에 들어왔음(2026-12-17. API 명세 12.1). 면접일이면 참석을 남긴다(2026-12-18 부터 화면은 아래 presence 만 부른다)
  ['POST', '/me/new-grad/groups/:type/:code/enter', ([type, code]) => {
    seedForInterviewer()
    const g = myGroup(type, decodeURIComponent(code))
    markPresence(ngPresenceKey(g.interviewType, g.groupCode), g.interviewers.map((m) => m.employeeNo), g.date, false)
    return null
  }],
  // 접속 중(2026-12-18. API 명세 12.1): "지금 있다"고 알리고 그 조 면접위원의 참석 · 접속 중을 받는다. 면접일이면 참석도 남긴다
  ['POST', '/me/new-grad/groups/:type/:code/presence', ([type, code]) => {
    seedForInterviewer()
    const g = myGroup(type, decodeURIComponent(code))
    const key = ngPresenceKey(g.interviewType, g.groupCode)
    markPresence(key, g.interviewers.map((m) => m.employeeNo), g.date, true)
    return presenceView(key, g.interviewers, g.date)
  }],
  // 신입 조 면접: 지원자 한 명의 사전 리포트와 질문. 그 유형의 면접 종류마다 그 에이전트의 질문을 준다
  ['GET', '/me/new-grad/groups/:type/:code/applicants/:no', ([type, code, no], { params }) => {
    seedForInterviewer()
    return ngApplicantView(type, decodeURIComponent(code), no, params?.personaId || null)
  }],
  // 면접위원의 신입 질문 다시 만들기 · 처음 질문으로는 없앴다(2026-12-15 C-5. API 명세 12.1)
  // 신입 조 면접의 내 물었음 표시(API 명세 12.1) → { items: { 접수번호: ["질문 id", "질문 id#꼬리 순번"] } }
  ['GET', '/me/new-grad/groups/:type/:code/asked', ([type, code]) => {
    const g = decodeURIComponent(code)
    myGroup(type, g)
    return ngAskedView(type, g)
  }],
  // 표시 하나를 켜고 끈다. body: { interviewType, questionId, followUp(꼬리 질문이면 0부터의 순번, 아니면 null), asked }
  // 꼬리 질문을 켜면 위 질문도 켜고, 위 질문을 끄면 그 꼬리 질문도 끈다. 답은 그 조의 내 표시 전체
  ['PUT', '/me/new-grad/groups/:type/:code/applicants/:no/asked', ([type, code, no], { body }) => {
    const g = decodeURIComponent(code)
    const view = ngApplicantView(type, g, no)
    if (body?.interviewType && body.interviewType !== type) throw new ApiError(400, 'INTERVIEW_TYPE_INVALID', '면접 종류를 골라 주세요.')
    // 표시는 늘 기본 질문에 붙는다: 질문 스타일 질문의 id 면 짝인 기본 질문으로(2026-12-15)
    const qs = view.interviews.find((x) => x.interviewType === type)?.questions || []
    const id = String(body?.questionId ?? '')
    const q = qs.find((x) => String(x.id) === id) || qs.find((x) => String(x.id) === baseOfQuestion(id))
    const fi = body?.followUp == null ? null : Number(body.followUp)
    if (!q || (fi != null && !(fi >= 0 && fi < q.followUps.length))) throw new ApiError(409, 'QUESTION_CHANGED', '질문이 바뀌었습니다. 화면을 새로 읽어 주세요.')
    const m = (ngAskedOf(type, g)[no] ||= {})
    if (fi == null) {
      if (body.asked) m[q.id] = true
      else Object.keys(m).forEach((x) => (x === String(q.id) || x.startsWith(`${q.id}#`)) && delete m[x])
    } else if (body.asked) {
      m[q.id] = true
      m[`${q.id}#${fi}`] = true
    } else delete m[`${q.id}#${fi}`]
    return ngAskedView(type, g)
  }],
  // 경력: 내가 면접위원인 면접(시각 순). 끝난 면접에는 AI 리포트 작업의 상태가 붙는다
  ['GET', '/me/experienced/interviews', () => {
    seedForInterviewer()
    const no = me().employeeNo
    const now = Date.now()
    return {
      items: exRows('exp_interview').filter((r) => r.interviewers.some((v) => v.employee_no === no)).map((r) => {
        const row = expInterviewRow(r, now)
        return { ...row, report: row.status === 'DONE' ? jobView(expJobState(r, now).report) : null }
      }).sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt)),
    }
  }],
  // 면접 키 찾기(2026-12-18. API 명세 12.2): 면접 종류 코드 + 지원자 번호 → { interviewId }. 화면 주소 /interviews/exp/{면접 종류 코드}/{지원자 번호}
  ['GET', '/me/experienced/interview-key', (_, { params }) => {
    seedForInterviewer()
    const type = txt(params?.interviewType).trim()
    const applicant = txt(params?.applicantId).trim()
    if (!type || !applicant) throw new ApiError(400, 'VALIDATION_FAILED', '면접 종류 코드와 지원자 번호를 모두 주세요.')
    const found = exRows('exp_interview').filter((x) => x.interview_type === type && x.applicant_id === applicant)
    if (!found.length) throw new ApiError(404, 'EXP_INTERVIEW_NOT_READY', '아직 준비되지 않은 면접입니다. 면접 일정을 가져온 뒤에 열 수 있습니다.')
    // 실제 서버처럼 짝이 맞은(MATCHED) 일정을 먼저 고른다(겹쳐 들어온 일정은 DUPLICATE 로 남는다)
    const matched = found.filter((x) => (x.match_status || 'MATCHED') === 'MATCHED')
    const pick = matched.length ? matched : found
    if (pick.length > 1) throw new ApiError(409, 'EXP_INTERVIEW_AMBIGUOUS', '이 지원자의 같은 종류 면접 일정이 둘 이상입니다. 관리자에게 알려 주세요.')
    return { interviewId: myExpInterview(pick[0].interview_id).interview_id }
  }],
  // 경력 면접 하나(내가 면접위원인 면접만): 사전 리포트, 준비된 질문, 끝난 뒤에는 AI 리포트. personaId: 그 질문 스타일의 질문(2026-12-15)
  ['GET', '/me/experienced/interviews/:id', ([id], { params }) => {
    seedForInterviewer()
    return myExpInterviewView(myExpInterview(id), txt(params?.personaId) || null)
  }],

  // ---- 경력 면접 방(경로와 이름은 개발팀 API 명세 그대로). 내가 면접위원인 면접만 ----
  // 방 열기: 없으면 만든다
  // 면접일이면 내 참석을 남긴다(API 명세 12.1 참석 기록)
  ['POST', '/interviews/:id/room', ([id]) => {
    const r = roomExpInterview(id)
    markPresence(`EXP:${r.interview_id}`, r.interviewers.map((v) => v.employee_no), r.interview_date, false)
    return roomView(r)
  }],
  // 접속 중(2026-12-18. API 명세 12.1 · 12.2): "지금 있다"고 알리고 그 면접 면접위원의 참석 · 접속 중을 받는다. 참석은 방 열기가 남긴 사람만(방을 열기 전이면 읽기만)
  ['POST', '/me/experienced/interviews/:id/presence', ([id]) => {
    const r = roomExpInterview(id)
    const key = `EXP:${r.interview_id}`
    const members = r.interviewers.map((v) => v.employee_no)
    if (r.interview_date === todayYmd() && presenceRoom(key, members, r.interview_date).get(me().employeeNo)?.attended) markPresence(key, members, r.interview_date, true)
    return presenceView(key, r.interviewers.map((v) => ({ employeeNo: v.employee_no, name: v.name })), r.interview_date)
  }],
  ['GET', '/rooms/:id', ([id]) => roomView(expRoomById(id).r)],
  // 면접 시작: 면접일에만 된다(날짜만 본다)
  ['POST', '/rooms/:id/start', ([id]) => {
    const { room, r } = expRoomById(id)
    const s = expRoomState(r, Date.now())
    if (s.status === 'ENDED') throw new ApiError(409, 'ROOM_ALREADY_ENDED', '이미 끝난 면접입니다.')
    if (r.interview_date !== todayYmd()) throw new ApiError(409, 'INTERVIEW_NOT_TODAY', '면접일에만 면접을 시작할 수 있습니다.')
    // 누가 이미 시작을 눌렀으면 받지 않는다. 면접 시각이 되어 견본이 저절로 진행 중이 된 것(expRoomState)은 누른 사람이 없으므로 받는다
    if (room.startedAt) throw new ApiError(409, 'ROOM_ALREADY_LIVE', '이미 진행 중인 방입니다.')
    Object.assign(room, { startedAt: Date.now(), startedBy: me().name })
    return roomView(r)
  }],
  // 면접 종료: 끝낸 때부터 AI 리포트를 만들기 시작한다(자동 작업)
  ['POST', '/rooms/:id/end', ([id]) => {
    const { room, r } = expRoomById(id)
    const s = expRoomState(r, Date.now())
    if (s.status === 'ENDED') throw new ApiError(409, 'ROOM_ALREADY_ENDED', '이미 종료된 방입니다.')
    if (s.status === 'CREATED') throw new ApiError(409, 'ROOM_NOT_LIVE', '시작하지 않은 방입니다.')
    Object.assign(room, { startedAt: s.startedAt, endedAt: Date.now(), endedBy: me().name })
    return roomView(r)
  }],
  // 실시간 연결의 입장권. 면접 AI를 쓰지 않는 면접은 연결하지 않는다
  ['POST', '/rooms/:id/ticket', ([id], { body }) => {
    const { room, r } = expRoomById(id)
    // 마이크를 맡은 단말의 면접위원 = 메인 면접위원. 받아 적은 대화로 저절로 붙는 물었음 표시는 이 사람의 질문 목록에만 붙는다(2026-11-27 사용자 결정)
    // 진행 중인 방에 다른 사람이 이미 마이크를 맡았으면 바꾸지 않는다(Agent 와 가짜 소켓 모두 두 번째 마이크 단말을 4409 로 닫는다)
    const a = expAgentOf(r)
    if (!a || !a.enabled || !a.liveEnabled) throw new ApiError(409, 'LIVE_DISABLED', '실시간 기능을 쓰지 않는 면접입니다.')
    if (expRoomState(r, Date.now()).status === 'ENDED') throw new ApiError(409, 'ROOM_ALREADY_ENDED', '이미 끝난 면접입니다.')
    if (body?.audio && (!room.audioBy || room.audioBy === me().employeeNo || expRoomState(r, Date.now()).status !== 'LIVE')) room.audioBy = me().employeeNo
    // 목업: 이 단말이 마이크를 보내려 하는지 가짜 소켓에 알린다(실제 Agent 는 입장권으로 안다)
    return { ticket: 'mock-ticket', agentWsUrl: `mock://rooms/${room.id}?audio=${body?.audio ? 1 : 0}`, expiresIn: 300 }
  }],
  ['GET', '/rooms/:id/utterances', ([id], { params }) => ({ items: expRoomById(id).room.utterances.filter((u) => params?.afterSeq == null || u.seq > Number(params.afterSeq)) })],
  // 추천은 모두가 같이 본다. used(채택했는가)는 면접위원마다 다르다
  // used · questionId 는 나의 채택이다(API 명세 17.1): 채택했으면 질문 목록에 나오는 id(PREPARED 는 그 예상 꼬리 질문의 EQI, ANSWER 는 추천 자체의 EFR), 아니면 null
  // preparedQuestionId 는 미리 만든 추천이 가리키는 예상 꼬리 질문이다(누가 채택했든 같다. 2026-12-24)
  ['GET', '/rooms/:id/follow-ups', ([id]) => ({ items: expRoomById(id).room.followUps.map(({ usedBy, usedHow, ...f }) => {
    const used = (usedBy || []).includes(me().employeeNo)
    return { ...f, used, usedMethod: usedHow?.[me().employeeNo] ?? null, questionId: used ? f.preparedQuestionId || f.id : null }
  }) })],
  // 추천된 꼬리 질문을 채택한다(누른 면접위원의 목록에만): 미리 만든 예상 꼬리 질문이면 그 질문을 보이게 하고, 답변에서 만든 것이면 질문 목록에 새로 올린다
  // 보내는 값(선택) { method: CLICK | SPOKEN }(API 명세 9.7). 없으면 CLICK, 다른 값이면 400
  ['POST', '/follow-ups/:id/use', ([id], { body }) => {
    if (!['CLICK', 'SPOKEN'].includes(body?.method ?? 'CLICK')) throw new ApiError(400, 'VALIDATION_FAILED', '채택 방법(CLICK · SPOKEN)을 확인해 주세요.')
    for (const room of db.expRooms.values()) {
      const fu = room.followUps.find((x) => x.id === String(id))
      if (!fu) continue
      const r = roomExpInterview(room.interviewId)
      const no = me().employeeNo
      fu.usedBy = [...new Set([...(fu.usedBy || []), no])]
      fu.usedHow = { [no]: body?.method ?? 'CLICK', ...fu.usedHow } // 다시 채택해도 처음 방법 그대로
      if (fu.preparedQuestionId) {
        perPerson(room.revealed, no, () => new Set()).add(fu.preparedQuestionId)
        return expRoomQuestions(r).find((q) => q.id === fu.preparedQuestionId)
      }
      const q = (room.adopted.get(no) || []).find((x) => x.id === fu.id) || addExpQuestion(r, fu)
      return expRoomQuestions(r).find((x) => x.id === q.id)
    }
    throw new ApiError(404, 'FOLLOW_UP_NOT_FOUND', '꼬리 질문을 찾을 수 없습니다.')
  }],
  ['GET', '/interviews/:id/questions', ([id], { params }) => ({ items: expRoomQuestions(roomExpInterview(id), undefined, txt(params?.personaId) || null) })],
  // 물었음 표시(내 것만). 면접 키(interviewId)를 꼭 보낸다. 그 면접의 내 질문 목록에 없는 ID(EQI · EFR)면 404
  ['PATCH', '/questions/:id', ([id], { body }) => {
    const key = typeof body?.interviewId === 'string' ? body.interviewId.trim() : ''
    if (!key) throw new ApiError(400, 'VALIDATION', '면접(interviewId)을 보내 주세요.')
    const r = myExpInterview(key)
    const q = expRoomQuestions(r).find((x) => x.id === id)
    if (!q) throw new ApiError(404, 'QUESTION_NOT_FOUND', '질문을 찾을 수 없습니다.')
    if (typeof body?.asked === 'boolean') markExpAsked(expRoomOf(r), me().employeeNo, id, body.asked, body.askedAtSeq ?? undefined)
    if (body?.asked === true && expRoomState(r, Date.now()).status === 'LIVE') suggestExpPrepared({ room: expRoomOf(r), r }, id, body.askedAtSeq ?? null)
    return expRoomQuestions(r).find((x) => x.id === id)
  }],

  ['GET', '/system/status', () => D.systemStatus()],
  // 저녁 자동 생성의 상태(관리자만). 목업은 밤에 스스로 만들지 않는다: 시간대와 남은 수만 지금 데이터로 세고, 만든 것 · 실패는 지금의 정상 · 실패 수로 보여 준다
  ['GET', '/admin/night-batch', () => {
    adminOnly()
    const now = new Date()
    const start = new Date(now)
    start.setHours(21, 0, 0, 0)
    if (start > now) start.setDate(start.getDate() - 1)
    const end = new Date(start.getTime() + 9 * 3600 * 1000)
    const inWindow = now < end
    const sets = ngPeople().flatMap((p) => kindsFor('NEW_GRAD', p.applicantType).map((type) => questionSet('NEW_GRAD', p.id, p.applicantType, type)).filter((s) => s.agent))
    const count = (st) => sets.filter((s) => s.status === st).length
    // 마지막으로 만든 때: 그 시간대 안의 02:14(견본. 아직 그 시각이 오지 않았으면 지금), 다음 시작: 시간대 밖이면 다음 21:00
    const lastAt = Math.min(start.getTime() + (5 * 60 + 14) * 60000, now.getTime())
    return {
      nextStart: inWindow ? null : new Date(start.getTime() + 86400000).toISOString(),
      enabled: true, start: '21:00', end: '06:00', parallel: 1, inWindow,
      pending: sets.filter((s) => s.status === 'NONE' && !s.locked).length, active: count('RUNNING'), pausedAfterFailure: false,
      window: { from: start.toISOString(), to: (inWindow ? now : end).toISOString(), succeeded: count('OK'), failed: count('FAILED'), running: count('RUNNING'), lastSucceededAt: count('OK') ? new Date(lastAt).toISOString() : null },
    }
  }],

  // ---- 질문 스타일(API 명세 2.12). 개발팀 원본에서 뺀 것: 추천(recommended), 면접에서 고르기(PUT /interviews/:id/persona) ----
  ['GET', '/personas', () => ({ items: db.personas.map(personaStamp) })],
  // 질문 스타일 팝업의 "배지 색" 칸(API 명세 2.12 의 badge-colors. 2026-12-04): 고를 수 있는 색과 새로 만들 때 미리 골라 둘 색
  ['GET', '/admin/personas/badge-colors', () => {
    adminOnly()
    return { items: badgeColors().map((c) => ({ ...c })), next: nextPersonaTone() }
  }],
  ['POST', '/admin/personas', (_, { body }) => {
    adminOnly()
    const name = (body.name || '').trim()
    const f = personaFields(body)
    personaRequired(name, f)
    if (db.personas.some((x) => x.name === name)) throw new ApiError(409, 'PERSONA_NAME_TAKEN', '같은 이름의 질문 스타일이 이미 있습니다.')
    // 사용 중이 이미 다섯이면 막지 않고 사용 안 함으로 만든다(2026-12-15. 화면이 응답의 enabled 를 보고 알린다)
    const p = { id: nextPersonaId(), ...f, name, tone: personaTone(body.tone), enabled: body.enabled !== false && personaRoom(), updatedAt: secNow() }
    db.personas.push(p)
    return p
  }],
  // 2026-12-02: 참고 목업처럼 어느 질문 스타일이든 지울 수 있다(견본도)
  ['DELETE', '/admin/personas/:id', ([id]) => {
    adminOnly()
    const p = db.personas.find((x) => x.id === id)
    if (!p) throw new ApiError(404, 'PERSONA_NOT_FOUND', '질문 스타일을 찾을 수 없습니다.')
    // 2026-12-15: 면접위원 묶음을 신입 · 경력 모두 없애 PERSONA_IN_USE 로 막는 일이 없다(API 명세 2.12)
    db.personas = db.personas.filter((x) => x.id !== id)
    return null
  }],
  ['PATCH', '/admin/personas/:id', ([id], { body }) => {
    adminOnly()
    const p = db.personas.find((x) => x.id === id)
    if (!p) throw new ApiError(404, 'PERSONA_NOT_FOUND', '질문 스타일을 찾을 수 없습니다.')
    personaStamp(p)
    if (body.name !== undefined) {
      // 읽은 때의 updatedAt 을 보내면 견준다(2026-12-15)
      if (body.updatedAt && Date.parse(body.updatedAt) !== Date.parse(p.updatedAt)) throw new ApiError(409, 'PERSONA_CHANGED', '다른 사람이 이 질문 스타일을 먼저 고쳤습니다. 창을 닫고 다시 열어 주세요.')
      const name = (body.name || '').trim()
      const f = personaFields({ ...p, ...body })
      personaRequired(name, f)
      if (db.personas.some((x) => x.id !== id && x.name === name)) throw new ApiError(409, 'PERSONA_NAME_TAKEN', '같은 이름의 질문 스타일이 이미 있습니다.')
      // 팝업에서 고칠 때는 색도 함께 보낸다. 지금 색 그대로면 확인하지 않는다. 켜고 끄기만 할 때(enabled 만)는 색을 보지 않는다
      const tone = (body.tone ?? p.tone) === p.tone ? p.tone : personaTone(body.tone)
      Object.assign(p, f, { name, tone })
    }
    if (body.enabled !== undefined) {
      // 사용 중은 다섯까지(2026-12-15): 스위치로 켜면 409, 수정 창에서 켜고 저장하면 글은 저장하고 사용은 꺼 둔다
      const turningOn = !!body.enabled && !p.enabled
      if (turningOn && !personaRoom()) {
        if (body.name === undefined) throw new ApiError(409, 'PERSONA_LIMIT', '사용 중인 질문 스타일은 다섯 개까지입니다. 다른 질문 스타일의 사용을 먼저 꺼 주세요.')
      } else p.enabled = !!body.enabled
    }
    p.updatedAt = secNow()
    return p
  }],

  // ---- 시스템 관리 > 사용자와 권한(API 명세 8장) ----
  ['GET', '/admin/users', () => {
    adminOnly()
    syncGrants()
    // 관리자 부서 먼저(부서 이름 순), 그다음 관리자, 면접위원은 이름 순. 사람은 권한 줄(개인 관리자 · 면접위원)이 있는 사람만
    const order = (u) => (roleOf(u) === 'ADMIN' ? 0 : 1)
    const depts = [...db.adminDepts].sort((a, b) => a.name.localeCompare(b.name, 'ko')).map(deptView)
    return { items: [...depts, ...db.users.filter(userListed).sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, 'ko')).map(userView)] }
  }],
  // 관리자 추가 > 부서 찾기: 부서 이름 · 코드로(8개까지. API 명세 8장)
  ['GET', '/admin/departments', (_, { params }) => {
    adminOnly()
    const k = String(params?.q || '').trim().toLowerCase()
    if (!k) return { items: [] }
    return { items: D.departments.filter((d) => d.name.toLowerCase().includes(k) || d.code.toLowerCase().includes(k)).slice(0, 8).map((d) => ({ ...d, memberCount: deptMembers(d.code), admin: !!adminDeptByCode(d.code) })) }
  }],
  // 관리자 부서 빼기 = 그 부서의 관리자 권한을 뺀다. 개인으로 받은 관리자 권한과 일정으로 받은 면접위원 권한은 그대로다
  ['DELETE', '/admin/departments/:code', ([code]) => {
    adminOnly()
    const d = db.adminDepts.find((x) => x.code === decodeURIComponent(code))
    if (!d) throw new ApiError(404, 'DEPARTMENT_NOT_FOUND', '관리자 권한이 있는 부서가 아닙니다.')
    if (deptCodeOf(me()) === d.code && me().role !== 'ADMIN') throw new ApiError(409, 'SELF_ROLE', '내 권한은 스스로 바꿀 수 없습니다. 다른 관리자에게 요청해 주세요.')
    if (!adminCount({ code: d.code })) throw new ApiError(409, 'LAST_ADMIN', '관리자가 한 명은 있어야 합니다.')
    db.adminDepts = db.adminDepts.filter((x) => x !== d)
    return null
  }],
  ['GET', '/admin/users/lookup', (_, { params }) => {
    adminOnly()
    const no = String(params?.employeeNo || '').trim().toUpperCase()
    notListedYet(no)
    const p = D.hrDirectory.find((x) => x.employeeNo === no)
    if (!p) throw new ApiError(404, 'HR_NOT_FOUND', '인사 정보에서 찾을 수 없는 Knox ID 입니다(재직 · 휴직 중인 사람만 찾습니다).')
    return p
  }],
  ['POST', '/admin/users', (_, { body }) => {
    adminOnly()
    // 부서에 주기: { departmentCode, role }. 그 부서에 든 사람은 모두 관리자다(API 명세 8장)
    if (body.departmentCode) {
      if (body.role !== 'ADMIN') throw new ApiError(400, 'ROLE_INVALID', '면접위원은 면접 일정이 들어오면 저절로 추가됩니다. 여기서는 관리자만 추가합니다.')
      const d = D.departments.find((x) => x.code === String(body.departmentCode).trim())
      if (!d) throw new ApiError(404, 'DEPARTMENT_NOT_FOUND', '부서를 찾을 수 없습니다.')
      if (adminDeptByCode(d.code)) throw new ApiError(409, 'DEPARTMENT_EXISTS', '이미 관리자 권한이 있는 부서입니다.')
      const row = { code: d.code, name: d.name, at: new Date().toISOString(), by: me().name }
      db.adminDepts.push(row)
      return deptView(row)
    }
    const no = String(body.employeeNo || '').trim().toUpperCase()
    notListedYet(no)
    const p = D.hrDirectory.find((x) => x.employeeNo === no) || db.users.find((x) => x.employeeNo === no)
    if (!p) throw new ApiError(404, 'HR_NOT_FOUND', '인사 정보에서 찾을 수 없는 Knox ID 입니다(재직 · 휴직 중인 사람만 찾습니다).')
    if (body.role !== 'ADMIN') throw new ApiError(400, 'ROLE_INVALID', '면접위원은 면접 일정이 들어오면 저절로 추가됩니다. 여기서는 관리자만 추가합니다.')
    if (adminDeptOf(p)) throw new ApiError(409, 'ALREADY_ADMIN', `부서(${p.department})로 이미 관리자 권한이 있습니다.`)
    // 관리자 추가 = 개인 관리자 줄을 넣는다. 사용자로 이미 있던 사람(권한 줄이 끝나 목록에서 빠진 사람)은 그 줄에 붙인다
    const at = { role: 'ADMIN', roleAt: new Date().toISOString(), roleBy: me().name }
    let u = db.users.find((x) => x.employeeNo === p.employeeNo)
    if (u) Object.assign(u, at)
    else db.users.push((u = { id: nextId(), employeeNo: p.employeeNo, name: p.name, department: p.department, ...at }))
    return userView(u)
  }],
  // 역할 바꾸기 = 개인 관리자 줄 주기 · 빼기. 경로는 사번(2026-12-06). 응답에 listed(바꾼 뒤에도 목록에 나오는가)
  ['PATCH', '/admin/users/:employeeNo', ([employeeNo], { body }) => {
    adminOnly()
    const no = decodeURIComponent(employeeNo).trim().toUpperCase()
    const u = db.users.find((x) => x.employeeNo === no && userListed(x))
    if (!u) throw new ApiError(404, 'USER_NOT_FOUND', '사용자를 찾을 수 없습니다.')
    if (!['ADMIN', 'INTERVIEWER'].includes(body.role)) throw new ApiError(400, 'ROLE_INVALID', '역할을 골라 주세요.')
    if (u.employeeNo === me().employeeNo) throw new ApiError(409, 'SELF_ROLE', '내 역할은 스스로 바꿀 수 없습니다. 다른 관리자에게 요청해 주세요.')
    // 부서로 받은 관리자 권한은 여기서 바꾸지 않는다
    if (adminVia(u) === 'DEPARTMENT') {
      if (body.role === 'ADMIN') throw new ApiError(409, 'ALREADY_ADMIN', `부서(${u.department})로 이미 관리자 권한이 있습니다.`)
      throw new ApiError(409, 'DEPT_ADMIN', `부서(${u.department})로 받은 관리자 권한입니다. 목록에서 그 부서 줄을 빼 주세요.`)
    }
    if (u.role === 'ADMIN' && body.role !== 'ADMIN' && !adminCount({ employeeNo: u.employeeNo })) throw new ApiError(409, 'LAST_ADMIN', '관리자가 한 명은 있어야 합니다.')
    if (body.role === 'ADMIN' && u.role !== 'ADMIN') Object.assign(u, { role: 'ADMIN', roleAt: new Date().toISOString(), roleBy: me().name })
    if (body.role === 'INTERVIEWER') Object.assign(u, { role: 'INTERVIEWER', roleAt: null, roleBy: null })
    return { ...userView(u), listed: userListed(u) }
  }],

  // ---- 시스템 관리 > AI 모델(보기 전용. API 명세 13장, 제안) ----
  ['GET', '/admin/models', () => {
    adminOnly()
    return { checkedAt: new Date().toISOString(), agentStatus: 'OK', items: [] } // 지금 쓰는 Agent 는 모델 정보를 주지 않는다
  }],
]

// 모의 실시간 연결(mocks/socket.js)이 방의 데이터를 읽고 쓰는 문. 개발팀 원본의 mockStore 와 같은 구실이다
export const mockStore = {
  /** 그 방의 대본을 만드는 데 쓰는 것: 질문(준비된 질문과 그 예상 꼬리 질문), 지원자의 견본 값, 추천 설정 */
  context(roomId) {
    const { room, r } = expRoomById(roomId)
    const view = myExpInterviewView(r)
    const works = exOf('exp_work_career', r.applicant_id)
    const main = works.find((w) => w.is_main_career === 'Y') || works[works.length - 1] || null
    const research = exOf('exp_research_career', r.applicant_id)[0] || null
    return {
      // 대본은 메인 면접위원(마이크를 맡은 사람)의 질문으로 만든다
      room, questions: expRoomQuestions(r, room.audioBy || me().employeeNo), pick: view.followUp.pick,
      applicant: { name: view.applicant.name, place: main ? main.company_name : research ? research.research_org : '', work: !!main, ...EX.expSampleField(r.applicant_id) },
    }
  },
  /** Agent 의 방이 새로 열렸다: 말의 번호가 1부터 다시 시작하므로 저장된 번호를 0 이하로 민다(백엔드와 같다. API 명세 18.6) */
  reopen(roomId) {
    const { room } = expRoomById(roomId)
    const last = lastUtteranceSeq(room)
    if (last <= 0) return
    room.utterances.forEach((u) => (u.seq -= last))
    room.followUps.forEach((f) => f.basedOnSeq != null && (f.basedOnSeq -= last))
    room.asked.forEach((mine) => mine.forEach((x) => x.askedAtSeq != null && (x.askedAtSeq -= last)))
  },
  /** 다른 면접위원이 이 방의 마이크를 맡고 있는가(그러면 이 단말은 듣기 전용이다) */
  audioTaken(roomId) {
    const { room } = expRoomById(roomId)
    return !!room.audioBy && room.audioBy !== me().employeeNo
  },
  /** 마이크를 맡은 단말의 연결이 끊겼다(방을 나갔다): 다른 면접위원이 이어 받을 수 있게 비운다 */
  releaseAudio(roomId) {
    const { room } = expRoomById(roomId)
    if (room.audioBy === me().employeeNo) room.audioBy = ''
  },
  saveUtterance(roomId, u) {
    const list = expRoomById(roomId).room.utterances
    const i = list.findIndex((x) => x.seq === u.seq)
    if (i >= 0) list[i] = { ...list[i], ...u }
    else list.push(u)
  },
  /** 답변에서 만든 추천을 저장한다. items: [{ id(화면이 쓰는 id), text, rationale }] */
  saveFollowUps(roomId, basedOnSeq, items) {
    pushFollowUps(expRoomById(roomId).room, basedOnSeq, items.map((x) => ({ ...x, origin: 'ANSWER' })))
  },
  /** 받아 적은 대화에서 찾은 질문: 메인 면접위원(마이크를 맡은 사람)의 목록에만 표시한다 */
  markAsked(roomId, questionId, atSeq) {
    const { room } = expRoomById(roomId)
    markExpAsked(room, room.audioBy || me().employeeNo, questionId, true, atSeq)
    suggestExpPrepared(expRoomById(roomId), questionId, atSeq)
  },
}

const compiled = routes.map(([method, pattern, handler]) => ({
  method,
  re: new RegExp(`^${pattern.replace(/:[a-zA-Z]+/g, '([^/]+)')}$`),
  handler,
}))

// 신입의 시즌 주소(API 명세 10.4 · 12.1): /new-grad/seasons/{ID}/… 와 /me/new-grad/seasons/{ID}/… 는 그 시즌을 펼친 뒤 시즌 없는 주소로 바꿔 부른다.
// 마감한 시즌에는 보기(GET)와 지우기만 된다(409 SEASON_CLOSED). 면접위원은 마감하지 않은 시즌만 볼 수 있다(404 SEASON_NOT_OPEN). 신입 권한이 남아 있으면 마감한 시즌도 본다
const SEASON_OWN = ['', '/close'] // 시즌 자체의 주소(/new-grad/season… 으로 부른다)
function seasonRoute(method, path, ctx) {
  const a = path.match(/^\/new-grad\/seasons\/([^/]+)(\/.*)?$/)
  if (a) {
    const s = seasonOf(a[1])
    const rest = a[2] || ''
    const own = SEASON_OWN.includes(rest)
    const to = own ? `/new-grad/season${rest}` : `/new-grad${rest}`
    if (s.status === 'CLOSED' && method !== 'GET' && !(own && (rest === '/close' || method === 'DELETE'))) throw new ApiError(409, 'SEASON_CLOSED', '마감한 채용 시즌입니다. 보기만 할 수 있습니다.')
    activateSeason(s.id)
    ctx.season = s
    ctx.seasonEdit = true // 관리자가 시즌의 데이터를 바꾸면 수정일을 맞춘다
    return to
  }
  const b = path.match(/^\/me\/new-grad\/seasons\/([^/]+)(\/.*)$/)
  if (b) {
    const s = db.ngSeasons.find((x) => x.id === b[1] && !x.isDeleted && (x.status !== 'CLOSED' || !!liveGrant(me())?.newGradLast))
    if (!s) throw new ApiError(404, 'SEASON_NOT_OPEN', '마감했거나 지운 채용 시즌의 조입니다. 신입 면접 목록으로 돌아가 주세요.')
    activateSeason(s.id)
    ctx.season = s
    return `/me/new-grad${b[2]}`
  }
  activateSeason(defaultSeasonId())
  return path
}

export async function mockRequest(method, path, ctx = {}) {
  await wait(120)
  ensureSeasons()
  autoCloseSeasons() // 실제로는 매일 0시의 자동 작업
  path = seasonRoute(method, path, ctx)
  for (const r of compiled) {
    if (r.method !== method) continue
    const m = path.match(r.re)
    if (!m) continue
    const out = clone((await r.handler(m.slice(1), ctx)) ?? null)
    // 시즌의 데이터를 바꾼 요청이면 시즌의 수정일 · 수정자를 맞춘다(목록의 "수정" 칸)
    if (ctx.seasonEdit && method !== 'GET' && !ctx.season.isDeleted) Object.assign(ctx.season, { updatedAt: new Date().toISOString(), updatedBy: me().name })
    // 일정이 바뀌면 상태를 새 면접 날짜로 맞춘다(마감하지 않은 시즌. 2026-12-15)
    if (ctx.seasonEdit && method !== 'GET') autoCloseSeasons()
    return out
  }
  throw new ApiError(404, 'MOCK_ROUTE_MISSING', `모의 API에 없는 경로입니다: ${method} ${path}`)
}
