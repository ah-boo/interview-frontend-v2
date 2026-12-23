<script setup>
// 경력 > 지원자 탭 · 질문 탭(view). 2026-12-15 사용자 결정 "경력 채용 화면도 신입 채용 화면과 동일한 구성으로"(초안대로):
// 신입(features/newgrad/ApplicantsTab.vue)처럼 "지원자 · 질문" 탭 하나를 둘로 나눴다. 목록 읽기와 질문 확인은 같고, 보이는 것만 다르다.
//   - 지원자(view 'applicants', 처음 탭): 단추 "지원자 정보 가져오기"(서버도 매일 19:30 에 스스로 가져온다. 2026-12-17), 목록 위 알림 줄(가져오기 결과 · 실패 · 유형 없음),
//     요약 줄의 "첨부파일 추출 상태" 칸과 그 안의 "n명 다시 추출"(2026-12-16. 앞의 머리 단추와 주황색 안내 줄을 대신한다),
//     목록 열 지원자(NEW) · 유형 · 지원부서 · 학력 · 대표 경력 · 첨부파일 · 사전 리포트 · 질문 · 면접 일정, 고르기 유형 · 지원부서 · 사전 리포트 상태 · 검색.
//     줄을 누르면 지원자 상세(components/ApplicantDetailDialog.vue. 신입과 같은 팝업)가 뜬다. 첨부파일(뽑힌 글 · 다시 추출)은 이름 옆 단추로 따로 창을 열어 본다
//     (2026-12-16 사용자 결정: 사전 리포트에 넣지 않고, 탭도 늘리지 않는다).
//     그전의 오른쪽 카드 셋(질문 상태 · 첨부파일 상태 · 가져온 지원자 정보)은 뺐다. 가져오기 결과는 알림 줄 한 줄로 적는다(새로 받은 지원자 명단은 보이지 않는다).
//   - 질문(view 'questions', ?tab=questions): 단추 "질문 n명 다시 만들기", 면접 종류 탭(?kind=) + 요약 카드 셋(components/QuestionKindStats.vue),
//     목록 열 지원자 · 유형 · 지원부서 · 질문 상태 · 질문 수 · 만든 때 · 확인할 내용, 거르기 검색 · 확인 필요만(그 면접 종류의 것). 줄을 누르면 "질문 상세"(ApplicantQuestionDialog questionsOnly).
//   - 지원자 상세의 "질문 탭에서 보기"는 그 면접 종류 탭에서 그 지원자의 질문 상세를 연다(?kind= · ?applicant=. 신입과 같다).
// 경력만의 것은 그대로다: 엑셀을 올리지 않고 채용 시스템에서 가져온다(2026-12-17: 없는 지원자는 새로 받고, 내용이 달라진 지원자는 지우고 새로 만든다. 면접 일정은 따로 받아 갱신한다). 가져오기는 한 번에 하나만 돌고, 다른 사람이 가져오는 중이면 3초마다 다시 읽는다.
//   유형은 서버가 학력 · 근무경력으로 정하고, 정하지 못한 지원자는 "유형 없음"이라 질문과 사전 리포트를 만들지 않는다. 첨부파일은 원본에서 글자를 뽑고, 잘못 뽑힌 지원자를 한꺼번에 다시 추출한다.
//   읽지 못했으면 "없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보이고 가져오기 단추를 잠근다. 여러 명에게 하는 일은 먼저 묻는다.
// 2026-12-18 사용자 지시 "직무/인성 따로따로 다시 만들기 … (경력도) 둘 다 적용하자": 질문 탭의 "질문 n명 다시 만들기"를 면접 종류마다 따로 누르게 바꿨다.
//   단추는 보고 있는 면접 종류 탭의 것이다("기술면접 질문 n명 다시 만들기". 탭 차례 = 기술면접 → HR면접). 수는 목록 응답의 interviewKinds[].regenTargets, 0 이면 단추가 없다.
//   누르면 그 면접 종류의 리포트를 먼저 다시 만들고 그 면접 종류의 질문을 만든다(다른 면접 종류는 그대로). 묻는 창 · 알림에 면접 종류 이름을 적는다(API 명세 11.3 regenerate-check 의 interviewType).
// (나누기 전의 기록은 git 이력에 있다: 2026-11-27 첫 화면, 11-29 숫자 줄 시안, 12-05 새 DB 구상 11.2 · 11.3)
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, CircleCheckBig, ListChecks, Lock, Paperclip, RefreshCw, TriangleAlert, Users } from 'lucide-vue-next'
import ExperiencedHead from './ExperiencedHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import Modal from '@/components/Modal.vue'
import SearchBox from '@/components/SearchBox.vue'
import Pager from '@/components/Pager.vue'
import QuestionKindStats from '@/components/QuestionKindStats.vue'
import ApplicantSummary from '@/components/ApplicantSummary.vue'
import ApplicantQuestionDialog from '@/components/ApplicantQuestionDialog.vue'
import ApplicantDetailDialog from '@/components/ApplicantDetailDialog.vue'
import AttachmentBadge from '@/components/AttachmentBadge.vue'
import AttachmentList from '@/components/AttachmentList.vue'
import { experiencedApi } from '@/api/index.js'
import { usePageLimit } from '@/lib/page.js'
import { allNeverMade, useQuestionCheck } from '@/lib/question-check.js'
import { usePolling } from '@/lib/poll.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm } from '@/lib/format.js'
import { APPLICANT_QUESTION_STATE, APPLICANT_TYPE, BRIEF_STATE, QUESTION_RESULT, SCHEDULE_STATE, codeOptions, kindName, labelOf, questionResultKey, sortKinds, toneOf } from '@/lib/labels.js'

const props = defineProps({ view: { type: String, default: 'applicants' } }) // 'applicants' 지원자 탭 | 'questions' 질문 탭
const isQ = computed(() => props.view === 'questions')
const route = useRoute()
const router = useRouter()
const goApplicants = () => router.push({ name: 'experienced' })
const ui = useUi()
const sync = ref(null) // { items[{ table, name, rows }], lastSync, lastScheduleSync, applicantCount, untypedCount, hiddenCount, results[], lastFailure, running }
const list = ref({ items: [], total: 0 })
const loaded = ref(false)
const failed = ref(false) // 가져온 정보나 지원자 목록을 읽지 못했다
const syncing = ref(false)
const q = ref('')
const type = ref('')
// 고르기(2026-12-16 사용자 결정. 신입과 같은 모양): 유형 · 지원부서 · 사전 리포트(지원자 탭) / 질문 상태(질문 탭) → 검색 → 조건 지우기.
// 경력에는 지원 직군 · 전공계열 칸이 없어 유형과 지원부서로 고른다. 질문 탭의 "확인 필요만" 단추는 질문 상태 고르기로 바뀌었다
const dept = ref('')
const brief = ref('')
const okOnly = ref(false)
const BRIEF_OPTIONS = [['READY', '생성'], ['NOT_READY', '미생성']]
const page = ref(0)
const SIZE = 50

// 유형 고르기(지원자 탭): 경력 유형 넷(값은 고정)과 유형 없음(NONE. 학력 · 근무경력으로 유형을 정할 수 없는 지원자. 명세 11.2)
const TYPE_TABS = computed(() => [{ value: '', label: '전체' }, ...codeOptions(APPLICANT_TYPE, { keys: ['PHD', 'CAREER', 'CAREER_PHD', 'CAREER_MASTER'], keep: type.value }), { value: 'NONE', label: '유형 없음' }])

// ---- 면접 질문: 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만든다(lib/question-check.js) ----
const { attachmentSummary, onlyCheck, busy, openId, detail, openIndex, open, close, prev, next, regenerateOne, regeneratePicked, regenerateBrief, regenerateCheck, reextractOne, reextractCheck } = useQuestionCheck({
  list, loadList, idOf: (a) => a.applicantId,
  api: {
    detail: experiencedApi.applicant, regenerate: experiencedApi.regenerateQuestions, regenerateBrief: experiencedApi.regenerateBrief, regenerateCheck: (_startAt, interviewType) => experiencedApi.regenerateCheckQuestions(interviewType),
    reextract: experiencedApi.reextractAttachments, reextractCheck: experiencedApi.reextractCheckAttachments,
  },
})
// 지원자 상세의 첨부파일 창: 이름 옆 단추로 연다. 지원자가 바뀌거나 상세를 닫으면 같이 닫는다
const filesOpen = ref(false)
const files = computed(() => detail.value?.attachments || [])
const filesRunning = computed(() => files.value.some((f) => f.status === 'RUNNING'))
const filesCheck = computed(() => files.value.filter((f) => f.check).length)
watch(openId, () => {
  filesOpen.value = false
  asking.value = null
})
// 파일 하나의 "다시 추출"도 먼저 묻는다(2026-12-16 사용자 결정. 글이 달라지면 사전 리포트와 질문이 바뀐다)
const asking = ref(null) // 물어보는 중인 첨부파일
const askReextract = (seq) => (asking.value = files.value.find((f) => f.seq === seq) || null)
function confirmReextract() {
  const seq = asking.value.seq
  asking.value = null
  reextractOne(seq)
}
// 질문 탭의 면접 종류 탭: 목록 응답의 interviewKinds(면접 종류마다의 요약). 고른 것은 ?kind=
// 면접 종류는 기술 → HR 순서로 보인다(2026-12-18 사용자 지시. lib/labels.js 의 sortKinds). 탭 · 요약 · 처음 고르는 면접 종류가 모두 이 순서를 따른다
const qKinds = computed(() => sortKinds(list.value.interviewKinds))
const kind = computed(() => (qKinds.value.find((k) => k.interviewType === String(route.query.kind || '')) || qKinds.value[0])?.interviewType || '')
const kindSum = computed(() => qKinds.value.find((k) => k.interviewType === kind.value) || null)
const setKind = (k) => router.replace({ query: { ...route.query, kind: k } })
// 그 지원자의 고른 면접 종류 줄(없으면 null: 그 유형에 그 면접 종류가 없다)
const kindQ = (a) => a.questions.find((x) => x.interviewType === kind.value) || null

const qState = computed({
  get: () => (onlyCheck.value ? 'CHECK' : okOnly.value ? 'OK' : ''),
  set: (v) => {
    okOnly.value = v === 'OK'
    onlyCheck.value = v === 'CHECK'
  },
})
const depts = computed(() => list.value.applyDepts || [])
// 검색어만 넣었을 때도 "조건 지우기"를 보인다(검색도 함께 지운다. 2026-12-16 점검)
const filtered = computed(() => !!(q.value || type.value || dept.value || (isQ.value ? qState.value : brief.value)))
function clearFilters() {
  type.value = ''
  dept.value = ''
  brief.value = ''
  qState.value = ''
  q.value = ''
}
// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function loadList() {
  const my = ++listSeq
  const r = await experiencedApi.applicants({ q: q.value.trim(), applicantType: type.value, applyDeptName: dept.value, briefState: isQ.value ? '' : brief.value, questionState: isQ.value ? qState.value : '', interviewType: isQ.value ? kind.value : '', page: page.value, size: SIZE })
  if (my === listSeq) list.value = r
}
async function reload() {
  try {
    const [s] = await Promise.all([experiencedApi.applicantSync(), loadList()])
    sync.value = s
    failed.value = false
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
// 거르기 · 쪽 넘기기로 목록만 다시 읽을 때
const readList = () =>
  loadList()
    .then(() => (failed.value = false))
    .catch((e) => {
      failed.value = true
      ui.fail(e)
    })
onMounted(reload)
// 질문 탭으로 왔을 때 ?applicant= 가 있으면 그 지원자의 질문 상세를 연다. 다시 읽어도 또 열리지 않게 주소에서 뺀다
onMounted(() => {
  const id = String(route.query.applicant || '')
  if (!isQ.value || !id) return
  const rest = { ...route.query }
  delete rest.applicant
  router.replace({ query: rest })
  open({ applicantId: id })
})
// 지원자 탭의 바로가기(2026-12-18 사용자 결정): /experienced?applicant={지원자 번호}(&kind={면접 종류 코드}) 로 오면 그 지원자의 상세를 바로 띄운다.
// 글로벌인재채용이 이 주소로 단추를 만든다. 질문 탭과 달리 주소를 그대로 둔다(새로 고쳐도 같은 창이 뜨고, 로그인 뒤 돌아올 주소가 남는다).
// 창을 닫거나 다른 지원자로 넘어가면(열지 못했을 때도) 주소에서 뺀다
const linked = () => (isQ.value ? '' : String(route.query.applicant || ''))
const openLinked = () => linked() && linked() !== openId.value && open({ applicantId: linked() })
onMounted(openLinked)
watch(() => route.query.applicant, openLinked)
let leaving = false // 다른 탭으로 가는 중(질문 탭에서 보기): 그 이동을 아래의 주소 고치기가 취소하지 않게 한다
watch(openId, (id) => {
  if (leaving || !linked() || id === linked()) return
  const rest = { ...route.query }
  delete rest.applicant
  delete rest.kind
  router.replace({ query: rest })
})
watch([q, type, dept, brief, qState], () => {
  page.value = 0
  readList()
})
watch(page, readList)
usePageLimit(page, SIZE, () => list.value.total)
// "확인 필요만"은 면접 종류마다 거르므로, 면접 종류를 바꾸면 첫 쪽부터 다시 읽는다
watch(kind, (k, old) => {
  if (!isQ.value || !old || k === old) return
  page.value = 0
  if (qState.value) readList()
})

// 지원자 상세의 "질문 탭에서 보기": 그 면접 종류 탭에서 그 지원자의 질문 상세를 연다
function toQuestions(interviewType) {
  const applicant = detail.value?.applicant?.applicantId || ''
  leaving = true
  close()
  router.push({ name: 'experienced', query: { tab: 'questions', ...(interviewType ? { kind: interviewType } : {}), ...(applicant ? { applicant } : {}) } })
}

const total = computed(() => sync.value?.applicantCount || 0)
// 면접일이 지난 지원자: 정보를 고칠 수 없다(이름 옆 자물쇠의 도움말)
const closedTip = (a) => `면접일(${md(`${a.lastInterviewDate}T00:00:00`)})이 지나 고칠 수 없습니다`

// 가져오는 중인가: 내가 눌렀거나(syncing), 다른 사람 · 작업이 가져오는 중이다(sync.running)
const importing = computed(() => syncing.value || !!sync.value?.running)
async function runSync() {
  if (importing.value || failed.value) return
  syncing.value = true
  try {
    sync.value = await experiencedApi.runApplicantSync()
    page.value = 0
    await loadList()
    failed.value = false
    const s = sync.value.lastSync
    // 2026-12-17: 없는 지원자는 새로 받고, 내용이 달라진 지원자는 첨부파일 · 사전 리포트 · 질문을 지우고 새로 만든다. 면접 일정은 따로 받는다(오늘이거나 그 뒤의 것)
    ui.toast(`지원자 정보를 가져왔습니다. 받은 지원자 ${s.applicants}명 가운데 새 지원자 ${s.added}명${s.updated ? `, 수정된 지원자 ${s.updated}명` : ''}${(s.skipped ?? s.existing) ? `, 바뀐 것이 없는 ${s.skipped ?? s.existing}명은 건너뜀` : ''}. 면접 일정 ${s.interviews}건.${s.untyped ? ` 유형을 정하지 못한 지원자가 ${s.untyped}명 있습니다.` : ''}${s.scheduleAlerts ? ` 맞추지 못한 면접 일정이 ${s.scheduleAlerts}건 있습니다(면접 일정 탭).` : ''}`, s.untyped || s.scheduleAlerts ? 'warn' : 'ok')
  } catch (e) {
    ui.fail(e)
    // 다른 사람이 가져오는 중이다: 그 상태를 읽어 단추를 잠그고 끝나기를 기다린다
    if (e?.code === 'IMPORT_RUNNING') experiencedApi.applicantSync().then((r) => (sync.value = r)).catch(() => {})
  } finally {
    syncing.value = false
  }
}
// 다른 사람 · 작업이 가져오는 동안 3초마다 다시 읽는다. 끝나면 목록도 함께 바뀐다
usePolling(reload, { interval: 3000, when: () => !!sync.value?.running && !syncing.value })

// 지원자 탭 목록 위의 알림 줄: [색, 글]. 가져오기 결과는 조용히(faint), 손볼 것은 warn · bad
const notices = computed(() => {
  const s = sync.value
  if (!s || failed.value) return []
  const out = []
  if (importing.value) out.push(['brand', '채용 시스템에서 가져오는 중입니다…'])
  if (s.lastFailure && !importing.value) out.push(['bad', `${mdhm(s.lastFailure.at)}의 ${s.lastFailure.kind === 'SCHEDULE' ? '면접 일정 가져오기' : '지원자 정보 가져오기'}(${s.lastFailure.by})가 실패했습니다: ${s.lastFailure.reason} 다시 가져와 주세요.`])
  if (s.untypedCount) out.push(['warn', `유형을 정할 수 없는 지원자 ${s.untypedCount}명이 있습니다. 질문과 사전 리포트를 만들지 않습니다. 유형에서 ‘유형 없음’으로 볼 수 있습니다.`])
  if (s.lastSync?.scheduleAlerts) out.push(['warn', `면접 종류에 맞추지 못한 면접 일정이 ${s.lastSync.scheduleAlerts}건 있습니다. 면접 일정 탭에서 확인해 주세요.`])
  // 첨부파일 확인 필요는 알림 줄이 아니라 위 요약의 "첨부파일 추출 상태" 칸에 보인다(2026-12-16 사용자 결정)
  return out
})
const NOTICE_TONE = { brand: 'border-brand text-brand', bad: 'border-bad text-bad', warn: 'border-warn text-warn' }
// 마지막 가져오기의 결과 한 줄(알림 줄 아래, 흐리게)
const lastSyncLine = computed(() => {
  const l = sync.value?.lastSync
  if (!l) return ''
  return `마지막으로 가져온 때 ${mdhm(l.at)} · ${l.by} · 받은 지원자 ${l.applicants}명(새로 받음 ${l.added}명${l.updated ? `, 수정됨 ${l.updated}명` : ''}, 건너뜀 ${l.skipped ?? l.existing}명) · 면접 일정 ${l.interviews}건${sync.value.hiddenCount ? ` · 면접일에서 30일이 지나 목록에서 뺀 지원자 ${sync.value.hiddenCount}명` : ''}`
})

const educationOf = (a) => (a.finalEducation ? `${a.finalEducation.level}${a.finalEducation.integratedPhd ? '(석박사통합)' : ''} · ${a.finalEducation.majorName}` : '')
// 지원자 상태 세 칸(신입과 같다): [표, 값, 도움말]. 질문은 모든 면접 종류가 만들기 전(또는 쓰지 않아 만들지 않음)이면 "만들기 전".
// 서버가 OK 라고 해도 정상이 아닌 면접 종류가 있으면 "실패"(쓰다가 끈 면접 종류 · 쓰지 않아 만들지 않은 면접 종류는 보지 않는다. 2026-12-17 부터 면접 일정이 없어도 질문을 만든다)
const IDLE = ['NONE', 'SKIPPED']
const qStateOf = (a) => {
  if (a.questions.length && a.questions.every((x) => IDLE.includes(x.status))) return 'NONE'
  if (a.questionState === 'OK' && a.questions.some((x) => !x.kindOff && x.status !== 'OK' && x.status !== 'SKIPPED')) return 'FAILED'
  return a.questionState
}

// 지원자 탭의 질문 · 면접 일정 칸(2026-12-16 사용자 결정: 참고 목업 v9 처럼 "n / n 생성" · "n / n 일정 있음" + "상세 보기").
// 만들지 않는 면접 종류(쓰다가 끈 것 · SKIPPED)는 세지 않는다. "생성"은 지금 쓰는 질문이 있는 면접 종류다(요약의 generated 와 같은 뜻).
const countedQs = (a) => sortKinds(a.questions).filter((x) => !x.kindOff && x.status !== 'SKIPPED')
const qCell = (a) => {
  const ks = countedQs(a)
  const running = ks.some((x) => x.status === 'RUNNING' || x.status === 'RETRY')
  return { has: ks.length > 0, text: running ? '만드는 중' : ks.length ? `${ks.filter((x) => x.count > 0).length} / ${ks.length} 생성` : '해당 없음' }
}
const sCell = (a) => {
  const sc = a.schedules || []
  const have = sc.filter((x) => x.date).length
  return { has: have > 0, text: sc.length ? `${have} / ${sc.length} 일정 있음` : '일정 없음' }
}
const firstKind = (a) => (countedQs(a)[0] || sortKinds(a.questions)[0])?.interviewType || ''
const rowToQuestions = (a) => router.push({ name: 'experienced', query: { tab: 'questions', ...(firstKind(a) ? { kind: firstKind(a) } : {}), applicant: a.applicantId } })
// 이름은 주소에 싣지 않는다(AGENTS.md 13번: 지원자 개인정보를 URL 쿼리에 넣지 않는다. 2026-12-17 PR 검토). 지원자ID만 넘기고 일정 탭이 읽은 뒤 지운다
const rowToSchedule = (a) => router.push({ name: 'experienced', query: { tab: 'schedule', applicant: a.applicantId } })
const kindShort = (name) => name.replace(/ ?면접$/, '') // 기술면접 → 기술, HR면접 → HR. 관리자가 더한 "임원 면접" → 임원
const stateCells = (a) => [
  [BRIEF_STATE, a.briefState, { READY: '사전 리포트가 있습니다', RUNNING: '사전 리포트를 만드는 중입니다', FAILED: '사전 리포트를 만들지 못했습니다', NONE: '첨부파일 추출이 끝나면 만듭니다' }[a.briefState] || ''],
  [APPLICANT_QUESTION_STATE, qStateOf(a), sortKinds(a.questions).map((x) => `${kindShort(kindName(x.interviewType, x.interviewTypeName, 'EXPERIENCED'))} ${labelOf(QUESTION_RESULT, questionResultKey(x))}`).join(' · ')],
  [SCHEDULE_STATE, a.scheduleState, sortKinds(a.schedules).map((x) => `${kindShort(x.name)} ${x.date ? md(`${x.date}T00:00:00`) : '일정 없음'}`).join(' · ')],
]
// 한 번도 만든 적이 없는 것뿐이면 "다시 만들기"가 아니라 "만들기"다(보고 있는 면접 종류의 것으로 본다. 2026-12-18)
const fresh = computed(() => allNeverMade(kindSum.value))
// 보고 있는 면접 종류를 골라 "모두 다시 만들기"를 누르면 접수될 지원자 수(API 명세 11.2 regenTargets)
const regenCount = computed(() => kindSum.value?.regenTargets || 0)
// 그 밖의 면접 종류 이름(묻는 창의 "건드리지 않습니다")
const otherKinds = computed(() => qKinds.value.filter((k) => k.interviewType !== kind.value).map((k) => k.name).join(' · '))

// ---- 한꺼번에 하는 일은 먼저 묻는다: 'regen'(질문 다시 만들기) | 'reextract'(첨부파일 다시 추출) ----
const bulk = ref('')
function confirmBulk() {
  const what = bulk.value
  bulk.value = ''
  // 실패는 question-check 가 알림으로 띄운다
  if (what === 'regen') regenerateCheck('', kindSum.value).catch(() => {})
  else reextractCheck()
}
</script>

<template>
  <div class="space-y-4">
    <ExperiencedHead :tab="view">
      <template #actions>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <template v-if="isQ">
            <button v-if="regenCount" type="button" class="btn" :disabled="busy" :title="`${kindSum.name} 질문이 ${fresh ? '아직 만들어지지 않은' : '정상적으로 만들어지지 않은'} 지원자 모두: ${kindSum.name} 리포트를 먼저 ${fresh ? '' : '다시 '}만들고 그 리포트로 질문을 만듭니다. 다른 면접 종류는 건드리지 않습니다`" @click="bulk = 'regen'"><RefreshCw :size="16" />{{ kindSum.name }} 질문 {{ regenCount }}명 {{ fresh ? '만들기' : '다시 만들기' }}</button>
          </template>
          <template v-else>
            <button class="btn" :class="{ 'btn-primary': loaded && !failed && !total }" :disabled="!sync || importing || failed" :title="failed ? '지금 내용을 읽지 못했습니다. 먼저 다시 읽어 주세요' : '채용 시스템에서 지원자 정보와 면접 일정을 가져옵니다. 정보가 바뀐 지원자는 첨부파일 · 사전 리포트 · 질문을 지우고 새로 만듭니다. 면접일이 지났거나 시작한 면접이 있는 지원자는 그대로 둡니다'" @click="runSync">
              <RefreshCw :size="16" :class="{ 'animate-spin': importing }" />{{ importing ? '가져오는 중…' : '지원자 정보 가져오기' }}
            </button>
          </template>
        </div>
      </template>
    </ExperiencedHead>

    <!-- 면접 종류 탭: 면접 종류마다 대상 지원자 수를 흐리게 붙인다 -->
    <div v-if="isQ && qKinds.length" class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line">
      <nav class="flex" role="tablist" aria-label="면접 종류">
        <button v-for="k in qKinds" :key="k.interviewType" type="button" role="tab" :aria-selected="kind === k.interviewType" class="tab tab-sub" :class="{ 'tab-on': kind === k.interviewType }" @click="setKind(k.interviewType)">
          {{ k.name }}<span class="text-[0.82rem] font-medium tabular-nums text-faint">{{ k.total }}명</span><span v-if="k.check" class="h-1.5 w-1.5 rounded-full bg-bad" :title="`${k.name} 질문의 확인이 필요한 지원자가 있습니다`" role="img" aria-label="확인 필요" />
        </button>
      </nav>
    </div>

    <!-- 고른 면접 종류의 요약 한 줄: 대상 지원자 · 질문 상태 비율 · 확인 필요 -->
    <QuestionKindStats v-if="isQ && total && kindSum" :kind="kindSum" />

    <!-- 지원자 탭의 요약 한 줄(2026-12-16. v9. 신입과 같다): 지원자 수 · 사전 리포트 생성 · 질문 생성 · 면접 일정 -->
    <ApplicantSummary v-if="!isQ && !failed && total" :total="list.questionSummary?.total ?? total" :sub="sync?.untypedCount ? `유형 없음 ${sync.untypedCount}명` : ''" :sub-warn="!!sync?.untypedCount" :brief="list.briefSummary" :kinds="qKinds" :files="attachmentSummary" :can-reextract="true" :reextract-busy="busy" @reextract="bulk = 'reextract'" />

    <!-- 지원자 탭: 알림 줄(오른쪽 카드 대신) -->
    <div v-if="!isQ && (notices.length || lastSyncLine)" class="space-y-1">
      <ul v-if="notices.length" class="space-y-0.5 text-[0.9rem] leading-snug" role="status">
        <li v-for="([tone, text], i) in notices" :key="i" class="flex items-start gap-2 border-l-2 pl-3.5" :class="NOTICE_TONE[tone]">
          <RefreshCw v-if="tone === 'brand'" :size="15" class="mt-0.5 shrink-0 animate-spin" /><TriangleAlert v-else :size="15" class="mt-0.5 shrink-0" />{{ text }}
        </li>
      </ul>
      <p v-if="lastSyncLine" class="text-[0.84rem] tabular-nums text-faint">{{ lastSyncLine }}</p>
    </div>

    <section class="card min-w-0">
      <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
        <select v-model="type" class="input h-9 w-[150px] shrink-0" aria-label="유형">
          <option v-for="t in TYPE_TABS" :key="t.value || 'all'" :value="t.value">{{ t.value ? t.label : '유형 전체' }}</option>
        </select>
        <select v-model="dept" class="input h-9 w-[176px] shrink-0" aria-label="지원부서">
          <option value="">지원부서 전체</option>
          <option v-for="d in depts" :key="d" :value="d">{{ d }}</option>
        </select>
        <select v-if="isQ" v-model="qState" class="input h-9 w-[176px] shrink-0" aria-label="질문 상태" :title="`${kindSum?.name || ''} 질문의 상태로 고릅니다. 확인 필요는 개수 부족 · 대체 질문 · 실패 · 만들기 전입니다`">
          <option value="">질문 상태 전체</option>
          <option value="OK">질문 정상</option>
          <option value="CHECK">질문 확인 필요</option>
        </select>
        <select v-else v-model="brief" class="input h-9 w-[176px] shrink-0" aria-label="사전 리포트 생성 상태" title="미생성에는 만드는 중과 실패도 들어갑니다">
          <option value="">사전 리포트 상태 전체</option>
          <option v-for="[v, label] in BRIEF_OPTIONS" :key="v" :value="v">사전 리포트 {{ label }}</option>
        </select>
        <SearchBox v-model="q" placeholder="이름 또는 지원자ID" />
        <button v-if="filtered" type="button" class="btn btn-sm" title="고른 조건과 검색을 모두 지웁니다" @click="clearFilters">조건 지우기</button>
        <!-- 인원 수는 적지 않는다: 위 요약에 있다(2026-12-16 사용자 요청. 질문 탭도 같게) -->
      </div>

      <!-- 읽지 못했으면 "없습니다"가 아니라 읽지 못했다고 적는다. 이 상태에서는 가져오기 단추도 잠근다 -->
      <LoadFailed v-if="failed" title="지원자 목록을 불러오지 못했습니다" @retry="reload" />
      <template v-else-if="list.items.length">
        <table class="w-full">
          <thead>
            <tr class="border-b border-line">
              <th class="th whitespace-nowrap" :class="isQ ? 'w-[128px]' : 'w-[12%]'">지원자</th>
              <th class="th whitespace-nowrap" :class="isQ ? 'w-[140px]' : 'w-[14%]'">유형 · 지원부서</th>
              <template v-if="!isQ">
                <th class="th w-[17%] whitespace-nowrap">학력 · 대표 경력</th>
                <th class="th w-[9%] whitespace-nowrap">첨부파일</th>
                <th class="th w-[14%] whitespace-nowrap">사전 리포트 생성 상태</th>
                <th class="th w-[15%] whitespace-nowrap">질문 생성 상태</th>
                <th class="th whitespace-nowrap">면접 일정 상태</th>
              </template>
              <template v-else>
                <th class="th w-[112px] whitespace-nowrap">질문 상태</th>
                <th class="th w-[88px] whitespace-nowrap">질문 수</th>
                <th class="th w-[136px] whitespace-nowrap">만든 때</th>
                <th class="th whitespace-nowrap">확인할 내용</th>
              </template>
              <th class="th w-9" />
            </tr>
          </thead>
          <tbody>
            <tr v-for="a in list.items" :key="a.applicantId" class="row-line cursor-pointer" tabindex="0" :title="`${a.closed ? `${closedTip(a)} · ` : ''}${isQ ? '눌러서 질문 상세 보기' : '눌러서 지원자 상세 보기'}`" @click="open(a)" @keydown.enter="open(a)" @keydown.space.prevent="open(a)">
              <!-- 질문 탭: 확인이 필요한 줄은 왼쪽 세로선으로 표시한다 -->
              <td class="td border-l-2" :class="isQ && kindQ(a)?.check ? 'border-l-bad' : 'border-l-transparent'">
                <span class="flex items-center gap-1 whitespace-nowrap font-semibold">{{ a.name }}<span v-if="a.isNew" class="rounded bg-brand px-1 text-[0.68rem] font-bold leading-[1.15rem] tracking-wide text-on-tone" title="처음 받은 날과 그다음 날까지 보입니다">NEW</span><Lock v-if="a.closed" :size="12" class="shrink-0 text-faint" :aria-label="closedTip(a)" /></span>
                <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ a.applicantId }}</span>
              </td>
              <td class="td">
                <span v-if="a.applicantType" class="block whitespace-nowrap">{{ labelOf(APPLICANT_TYPE, a.applicantType) }}</span>
                <span v-else class="block whitespace-nowrap font-semibold text-warn" title="학력(졸업한 학위)과 근무경력으로 유형을 정하지 못했습니다. 맞는 면접 종류가 없어 질문과 사전 리포트를 만들지 않습니다.">유형 없음</span>
                <span class="block max-w-[128px] truncate text-[0.84rem] text-faint" :title="a.applyDeptName">{{ a.applyDeptName }}</span>
              </td>
              <template v-if="!isQ">
                <td class="td">
                  <span v-if="a.finalEducation" class="block max-w-[140px] truncate" :title="educationOf(a)">{{ educationOf(a) }}</span>
                  <span v-else class="block text-[0.86rem] text-faint">학력 없음</span>
                  <span v-if="a.mainCareer" class="block max-w-[140px] truncate text-[0.84rem] text-faint" :title="`${a.mainCareer.companyName} · ${a.mainCareer.jobDuty}`">{{ a.mainCareer.companyName }} · {{ a.mainCareer.jobDuty }}{{ a.mainCareer.employed ? ' (재직 중)' : '' }}</span>
                  <span v-else class="block text-[0.84rem] text-faint">근무경력 없음</span>
                </td>
                <td class="td"><AttachmentBadge :info="a.attachments" /></td>
                <!-- 지원자 상태 세 칸(신입과 같다): 사전 리포트는 글 배지, 질문 · 면접 일정은 수와 "상세 보기"(2026-12-16. v9). 마우스를 올리면 면접 종류마다의 내용 -->
                <td class="td"><span class="badge" :class="`tone-${toneOf(stateCells(a)[0][0], stateCells(a)[0][1])}`" :title="stateCells(a)[0][2]">{{ labelOf(stateCells(a)[0][0], stateCells(a)[0][1]) }}</span></td>
                <td class="td whitespace-nowrap" :title="stateCells(a)[1][2]">
                  <span class="tabular-nums">{{ qCell(a).text }}</span>
                  <button v-if="qCell(a).has" type="button" class="ml-2.5 text-[0.84rem] text-brand hover:underline" title="질문 탭에서 이 지원자의 질문 보기" @click.stop="rowToQuestions(a)">상세 보기</button>
                </td>
                <td class="td whitespace-nowrap" :title="stateCells(a)[2][2]">
                  <span class="tabular-nums">{{ sCell(a).text }}</span>
                  <button v-if="sCell(a).has" type="button" class="ml-2.5 text-[0.84rem] text-brand hover:underline" title="면접 일정 탭에서 이 지원자의 일정 보기" @click.stop="rowToSchedule(a)">상세 보기</button>
                </td>
              </template>
              <template v-else>
                <!-- 고른 면접 종류의 것. 그 유형에 그 면접 종류가 없으면 "해당 없음" -->
                <td class="td"><span v-if="kindQ(a)" class="badge" :class="`tone-${toneOf(QUESTION_RESULT, questionResultKey(kindQ(a)))}`">{{ labelOf(QUESTION_RESULT, questionResultKey(kindQ(a))) }}</span><span v-else class="text-faint">해당 없음</span></td>
                <td class="td whitespace-nowrap tabular-nums">{{ kindQ(a) && kindQ(a).target ? `${kindQ(a).count} / ${kindQ(a).target}` : '-' }}</td>
                <td class="td whitespace-nowrap tabular-nums text-sub">{{ kindQ(a)?.generatedAt ? mdhm(kindQ(a).generatedAt) : '-' }}</td>
                <td class="td text-[0.86rem] text-sub"><span v-if="kindQ(a)?.reason" class="block max-w-[420px] truncate" :title="kindQ(a).reason">{{ kindQ(a).reason }}</span><template v-else>-</template></td>
              </template>
              <td class="td text-faint"><ChevronRight :size="17" /></td>
            </tr>
          </tbody>
        </table>
        <Pager v-model:page="page" :size="SIZE" :total="list.total" unit="명" />
      </template>
      <template v-else-if="loaded">
        <EmptyState v-if="total && isQ && onlyCheck && !q && !type && !dept" title="확인이 필요한 지원자가 없습니다" :hint="`모든 지원자의 ${kindSum?.name ? `${kindSum.name} ` : ''}질문이 정상적으로 만들어졌습니다.`">
          <template #icon><CircleCheckBig :size="22" /></template>
        </EmptyState>
        <EmptyState v-else-if="total" title="찾는 지원자가 없습니다" :hint="filtered ? '고른 조건에 맞는 지원자가 없습니다. 조건을 바꾸거나 지워 주세요.' : '이름이나 지원자ID를 다시 확인해 주세요.'">
          <template #icon><Users :size="22" /></template>
        </EmptyState>
        <EmptyState v-else-if="isQ" title="아직 지원자가 없습니다" hint="지원자 탭에서 채용 시스템의 지원자 정보를 가져오면 질문이 만들어집니다.">
          <template #icon><ListChecks :size="22" /></template>
          <button type="button" class="btn" @click="goApplicants"><Users :size="16" />지원자 탭으로</button>
        </EmptyState>
        <EmptyState v-else title="가져온 지원자가 없습니다" hint="지원자 정보 가져오기를 눌러 채용 시스템에서 경력 지원자 정보를 가져와 주세요.">
          <template #icon><Users :size="22" /></template>
          <button type="button" class="btn" :disabled="importing" @click="runSync"><RefreshCw :size="16" :class="{ 'animate-spin': importing }" />{{ importing ? '가져오는 중…' : '지원자 정보 가져오기' }}</button>
        </EmptyState>
      </template>
      <p v-if="!failed && list.items.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
        <template v-if="isQ">‘질문 수’는 만든 질문 수 / 정한 질문 수입니다. {{ kindSum?.name }} 질문의 확인이 필요한 지원자는 왼쪽에 빨간 선이 있습니다. 지원자를 누르면 {{ kindSum?.name }} 질문이 보이고, 거기서 다시 만들 수 있습니다.</template>
        <template v-else>‘지원자 기본’에 있는 지원자가 목록에 나옵니다. 대표 경력은 근무경력 가운데 대표경력으로 표시된 줄입니다. ‘첨부파일’은 글자를 추출한 첨부파일의 수이고, 잘못 추출된 파일이 있으면 ‘확인 n’으로 나옵니다. ‘질문’과 ‘면접 일정’은 면접 종류를 모두 합쳐 보입니다(마우스를 올리면 면접 종류마다 보입니다). 지원자를 누르면 지원자 상세(사전 리포트 · 질문 · 첨부파일)가 뜹니다.</template>
      </p>
    </section>

    <!-- 지원자 탭: 지원자 상세(신입과 같은 팝업. 첨부파일은 사전 리포트 칸 아래). 질문 탭: 질문 상세 -->
    <ApplicantDetailDialog
      track="EXPERIENCED"
      v-if="openId && !isQ"
      :known="openIndex >= 0"
      :initial-type="openId === String(route.query.applicant || '') ? String(route.query.kind || '') : ''"
      :detail="detail"
      :sub="detail ? `${detail.applicant.applicantId} · ${detail.applicant.applyDeptName}` : ''"
      :index="page * SIZE + Math.max(0, openIndex)"
      :total="list.total"
      :can-prev="openIndex > 0"
      :can-next="openIndex >= 0 && openIndex < list.items.length - 1"
      :busy="busy"
      @prev="prev"
      @next="next"
      @regenerate-brief="regenerateBrief"
      @to-questions="toQuestions"
      @close="close"
    >
      <template #head-extra>
        <button type="button" class="btn btn-sm" :disabled="!files.length" :title="files.length ? '첨부파일에서 추출한 글을 보고 다시 추출합니다' : '채용 시스템에서 넘어온 첨부파일이 없습니다'" @click="filesOpen = true">
          <Paperclip :size="14" />{{ files.length ? `첨부파일 ${files.length}` : '첨부파일 없음' }}<span v-if="filesRunning" class="text-sub">추출 중</span><span v-else-if="filesCheck" class="text-bad">확인 필요 {{ filesCheck }}</span>
        </button>
      </template>
    </ApplicantDetailDialog>
    <Modal v-if="filesOpen && openId && !isQ && detail" :title="`${detail.applicant.name} 첨부파일`" max-width="760px" @close="filesOpen = false">
      <p v-if="!detail.applicant.closed" class="mb-2 text-[0.84rem] leading-snug text-faint">{{ detail.briefInfo?.locked ? '면접일이 지났거나 시작한 면접이 있어, 다시 추출해도 사전 리포트와 질문은 그대로 둡니다.' : '다시 추출한 글이 앞과 달라졌을 때만 사전 리포트와 질문을 다시 만듭니다.' }}</p>
      <AttachmentList :files="files" :owner="detail.applicant.applicantId" :busy="busy" @reextract="askReextract" />
      <template #footer><button type="button" class="btn" @click="filesOpen = false">닫기</button></template>
    </Modal>
    <ConfirmDialog v-if="asking" title="첨부파일을 다시 추출할까요?" confirm-label="다시 추출" :busy="busy" @confirm="confirmReextract" @cancel="asking = null">
      <p><b class="text-ink">{{ asking.docType || asking.fileName }}</b>의 글자를 지금 다시 추출합니다.</p>
      <p v-if="detail?.briefInfo?.locked">면접일이 지났거나 시작한 면접이 있어 사전 리포트와 질문은 그대로 둡니다.</p>
      <p v-else>추출한 글이 앞과 달라지면 사전 리포트와 질문을 새로 만들며, <b class="text-ink">되돌릴 수 없습니다.</b> 글이 같으면 그대로 둡니다.</p>
      <p v-if="asking.text">추출하지 못하면 지금 글을 그대로 둡니다.</p>
    </ConfirmDialog>
    <ApplicantQuestionDialog
      track="EXPERIENCED"
      v-if="openId && isQ"
      :detail="detail"
      :initial-type="kind"
      questions-only
      :known="openIndex >= 0"
      :persona-loader="(personaId) => experiencedApi.applicant(openId, personaId)"
      :sub="detail ? `${detail.applicant.applicantId} · ${detail.applicant.applyDeptName}` : ''"
      :index="page * SIZE + Math.max(0, openIndex)"
      :total="list.total"
      :can-prev="openIndex > 0"
      :can-next="openIndex >= 0 && openIndex < list.items.length - 1"
      :busy="busy"
      @prev="prev"
      @next="next"
      @regenerate="regenerateOne"
      @regenerate-picked="regeneratePicked"
      @regenerate-brief="regenerateBrief"
      @close="close"
    />

    <ConfirmDialog v-if="bulk === 'regen'" :title="`${kindSum?.name || ''} 질문 ${regenCount}명 ${fresh ? '만들기' : '다시 만들기'}`" :confirm-label="fresh ? '만들기' : '다시 만들기'" @confirm="confirmBulk" @cancel="bulk = ''">
      <p><b class="text-ink">{{ kindSum?.name }}</b> 질문이 정상적으로 만들어지지 않은 지원자 <b class="tabular-nums text-ink">{{ regenCount }}명</b>이 대상입니다. 먼저 <b class="text-ink">{{ kindSum?.name }} 리포트</b>를 {{ fresh ? '' : '다시 ' }}만들고, 그 리포트로 {{ kindSum?.name }} 질문을 만듭니다.</p>
      <p v-if="otherKinds">{{ otherKinds }}의 리포트와 질문은 건드리지 않습니다.</p>
      <p>지금 있는 {{ kindSum?.name }} 질문은 새 질문으로 바뀌고 <b class="text-ink">되돌릴 수 없습니다.</b> 지원자가 많으면 다 만드는 데 시간이 걸립니다.</p>
    </ConfirmDialog>
    <ConfirmDialog v-if="bulk === 'reextract'" :title="`첨부파일 ${attachmentSummary?.check || 0}명 다시 추출`" confirm-label="다시 추출" @confirm="confirmBulk" @cancel="bulk = ''">
      <p>첨부파일의 글자가 제대로 추출되지 않은 지원자 <b class="tabular-nums text-ink">{{ attachmentSummary?.check || 0 }}명</b>의 첨부파일을 지금 다시 추출합니다.</p>
      <p>추출한 글이 앞과 달라진 지원자는 사전 리포트와 질문도 새로 만들며, <b class="text-ink">되돌릴 수 없습니다.</b> 면접일이 지났거나 시작한 면접이 있는 지원자의 사전 리포트와 질문은 그대로 둡니다.</p>
    </ConfirmDialog>
  </div>
</template>
