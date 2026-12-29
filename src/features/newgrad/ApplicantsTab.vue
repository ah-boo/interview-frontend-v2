<script setup>
// 신입 > 지원자 탭 · 질문 탭(view). 2026-12-14 사용자 결정(목업 877e77c)으로 "지원자 · 질문" 탭 하나를 둘로 나눴다. 목록 읽기와 지원자 팝업은 같고, 보이는 것만 다르다:
//   - 지원자(view 'applicants', 처음 탭): 단추 "지원자 파일 올리기", 파일 경고, 목록 열 지원자 · 지원 직군 · 전공계열 · 사전 리포트 · 질문 · 면접 일정, 거르기 지원부문 · 검색.
//     2026-12-14 사용자 결정(목업 f658ab4): "올라온 정보"를 빼고 지원자의 상태 세 칸(사전 리포트 · 질문 · 면접 일정)을 글 배지로 보인다("Y/N보다는 생성/미생성 같은 텍스트로").
//     "지원자 파일" 카드는 같은 날 지웠다("지원자 파일 설명 박스는 그냥 지우자"). 목록이 폭을 다 쓴다.
//   - 질문(view 'questions', ?tab=questions): 단추 "질문 n명 다시 만들기" · "질문 엑셀 내려받기", 다시 만들기 예약 줄, 숫자 줄(질문 확인 필요 크게), 목록 열 지원자 · 지원 직군 · 질문(다시 만들기),
//     거르기 지원부문 · 검색 · 확인 필요만, 오른쪽 "면접 질문" 카드. 확인이 필요한 줄의 왼쪽 빨간 세로선은 질문 탭에만 둔다.
//   - 열이 줄어 오른쪽 카드를 1024px 이상에서 목록 옆에 둔다(그전에는 1400px 미만이면 목록 아래로 내려갔다).
//   - 2026-12-14 사용자 지시 "유형 selet 박스는 빼자" · "목록에서도 빼자": 유형 셀렉트와 "유형" 열을 지웠다(시즌을 만들 때 유형을 하나 고른다).
//   - 2026-12-21 사용자 결정: 시즌의 유형을 없앴다. 유형은 지원자마다 기본사항의 채용차수로 서버가 정한다(한 시즌에 섞인다. API 명세 10.3).
//     그래서 유형 고르기(셀렉트)와 "유형" 열을 되살리고, 올리기 팝업 맨 위의 안내와 요약 줄의 "유형 ○○"를 바꿨다. 공채로 본 수(차수의 짝이 없음)는 올린 뒤 알림에 적는다.
// (아래는 나누기 전의 기록이다)
// 신입 > 지원자 · 질문: 지원자 엑셀 파일 8개(테이블마다 하나)를 올리고, 올라온 지원자를 목록으로 본다.
// 기존 목업의 "지원자 등록" 탭(왼쪽 목록 + 오른쪽 엑셀 업로드 카드)을 본보기로 썼다.
// 목록에서 지원자마다 면접 질문이 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만든다. 지원자를 누르면 사전 리포트와 만들어진 질문이 팝업으로 뜬다(2026-11-27 사용자 요청).
// 질문은 화면에서 만들지 않는다. 정해진 때에 도는 자동 작업이 한꺼번에 만들고(4차 미팅: 신입은 야간 일괄 생성), 이 화면은 결과만 본다.
// [디자인 시안 2026-11-29] 위쪽 숫자에서 "질문 확인 필요"만 크게(왼쪽 세로선) 두고 나머지는 작은 한 줄로 낮췄다. 확인이 필요한 줄은 왼쪽 세로선과 까닭 글로 표시하고, 정보가 모두 있는 줄은 한 줄로 조용히 적는다. 동작과 데이터는 그대로다.
// 2026-11-29 사용자 지시: (1) 목록을 읽지 못했으면 "등록된 지원자가 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 주고, 그동안 "지원자 파일 올리기"를 잠근다.
//   (2) 1366 화면에서는 오른쪽 카드가 목록 아래로 내려가 파일 경고(아직 올리지 않은 파일, 기본사항 없음, 기본사항에 없는 접수번호)가 첫 화면에 없었다. 그 경고를 목록 위에도 적는다.
//   (3) 파일 올리기 창에 유형별 지원자 수를 넘겼다(범위 "전체"로 다시 올리기 전에 묻는 데 썼다). 범위를 뺀 2026-12-03에 없앴다.
// 2026-12-03 사용자 지시: 목록의 검색 줄을 "유형 셀렉트 박스 - 지원부문 셀렉트 박스 - 지원자명 입력 - 확인 필요만" 순서로 바꿨다. 유형은 탭이었고, 지원부문으로 거르는 것은 새로 생겼다.
//   지원부문의 고를 값은 서버가 목록 응답에 함께 준다(applyDivisions. 지원자 전체에서 모은 값).
// 2026-12-03 사용자 지시: 파일 올리기 창에서 "올릴 범위"를 뺐다(위 (3)의 유형별 지원자 수도 더는 넘기지 않는다).
// 2026-12-14 사용자 결정(12/14 목업): 지원자의 유형은 시즌이 정한다. 파일의 유형 값은 보지 않고(올리는 파일이 어느 유형인지 확인할 수 없다), 다시 올리면 그 정보 전체가 바뀐다.
//   올리기 팝업 맨 위에 시즌의 유형을 한 줄로 알린다. (2026-12-21 에 바꿨다: 유형은 채용차수로 지원자마다 정한다. 맨 위 머리 주석)
// 질문 확인 부분은 기존 목업의 "질문 생성" 탭(생성 결과, 확인 필요, 줄의 다시 만들기, 확인 필요 n명 다시 만들기)과 "면접자 팝업"의 질문 탭을 본보기로 썼다. 경력 탭과 같은 부품을 쓴다.
// 2026-12-03 사용자 결정(채용 시즌): 이 탭은 고른 시즌의 지원자를 본다(시즌은 NewGradPage.vue 가 provide). 마감한 시즌이면 "지원자 파일 올리기"와 "질문 n명 다시 만들기"가 꺼지고,
//   지원자 질문 창에는 다시 만들기 단추가 없다(서버가 면접 종류마다 locked 로 준다).
// 2026-12-14 사용자 "질문 탭에 목록부터 수정을 하자. V9 목업을 좀 참고해줘" → 고른 것: 면접 종류 탭 + 표 열, 상태 요약 카드 셋, 오른쪽 카드 빼기, 줄 단추 · 지원부문 빼기.
//   질문 탭은 면접 종류(임원면접 · 기술면접) 탭으로 나눈다(고른 것은 주소의 ?kind=, 없으면 첫 면접 종류). 아래 카드 · "확인 필요만" · 표가 모두 그 면접 종류의 것이다.
//   표의 열: 지원자 · 지원 직군 · 질문 상태 · 질문 수(만든 수 / 정한 수) · 만든 때 · 확인할 내용. 줄을 누르면 그 면접 종류를 연 지원자 팝업.
//   줄의 "다시 만들기" 단추와 지원부문 고르기, 오른쪽 "면접 질문" 카드(저녁 자동 생성 안내)는 뺐다(다시 만들기는 지원자 팝업에서). 자리 · 기능만 v9 에서 옮기고 모양은 개발 화면의 것이다.
//   "질문 n명 다시 만들기"는 2026-12-18 까지 모든 면접 종류를 다시 만들었다(아래).
// 2026-12-18 사용자 지시 "n명 다시 만들기인데 직무/인성 따로따로 다시 만들기 기능이 필요한 거야. 왜냐하면 사전 리포트도 따로 만들고 사전 리포트를 참고해서 질문을 만들어야 해":
//   - 질문 탭의 단추는 보고 있는 면접 종류 탭의 것이다("기술면접 질문 n명 다시 만들기". 탭 차례 = 직무 → 인성). 수는 목록 응답의 interviewKinds[].regenTargets, 0 이면 단추가 없다.
//     누르면 그 면접 종류의 리포트를 먼저 다시 만들고 그 면접 종류의 질문을 만든다. 다른 면접 종류는 건드리지 않는다(API 명세 10.3 regenerate-check 의 interviewType).
//   - 예약(시각을 정해 만들기)은 면접 종류마다 하나다(2026-12-18 사용자 확인. 처음에는 시즌마다 하나였다): 직무 예약과 인성 예약이 함께 있을 수 있다.
//     예약 줄은 예약마다 한 줄(직무 → 인성)이고 어느 면접 종류의 것인지 · 시작 시각 · 누가 · 진행 중인지를 적는다. 취소는 그 줄의 면접 종류만 취소한다(regenerate-plan 의 plans[]).
//   - 지원자 탭 요약의 "사전 리포트 · 질문 n명 만들기"도 면접 종류마다 한 줄씩이다(components/ApplicantSummary.vue. 수는 interviewKinds[].briefTargets, 도는 동안 briefFilling).
import { computed, inject, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, CircleCheckBig, Download, ListChecks, Lock, RefreshCw, TriangleAlert, Upload, Users } from 'lucide-vue-next'
import NewGradHead from './NewGradHead.vue'
import ExcelUploadDialog from './ExcelUploadDialog.vue'
import QuestionExportDialog from './QuestionExportDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import SearchBox from '@/components/SearchBox.vue'
import Pager from '@/components/Pager.vue'
import QuestionKindStats from '@/components/QuestionKindStats.vue'
import ApplicantSummary from '@/components/ApplicantSummary.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ApplicantQuestionDialog from '@/components/ApplicantQuestionDialog.vue'
import ApplicantDetailDialog from '@/components/ApplicantDetailDialog.vue'
import RegenerateAllDialog from './RegenerateAllDialog.vue'
import { newGradApi } from '@/api/index.js'
import { usePageLimit } from '@/lib/page.js'
import { allNeverMade, useQuestionCheck } from '@/lib/question-check.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm } from '@/lib/format.js'
import { APPLICANT_QUESTION_STATE, APPLICANT_TYPE, BRIEF_STATE, QUESTION_RESULT, SCHEDULE_STATE, kindName, labelOf, sortKinds, toneOf } from '@/lib/labels.js'
import { useNewGradTypes } from './useNewGradTypes.js'

const props = defineProps({ view: { type: String, default: 'applicants' } }) // 'applicants' 지원자 탭 | 'questions' 질문 탭
const isQ = computed(() => props.view === 'questions')
const route = useRoute()
const router = useRouter()
const goApplicants = () => router.push({ name: 'newgrad-season', params: route.params })
// 지원자 상세의 "질문 탭에서 보기"(2026-12-14): 팝업을 닫고 질문 탭으로. 2026-12-15: 그 면접 종류 탭에서 그 지원자의 팝업을 연다(?kind= · ?applicant=)
function toQuestions(interviewType) {
  const applicant = detail.value?.applicant?.applicantNo || ''
  close()
  router.push({ name: 'newgrad-season', params: route.params, query: { tab: 'questions', ...(interviewType ? { kind: interviewType } : {}), ...(applicant ? { applicant } : {}) } })
}
const ui = useUi()
const files = ref(null) // { items[{ table, name, upload }], applicantCount, orphanRows }
const list = ref({ items: [], total: 0 })
const loaded = ref(false)
const failed = ref(false) // 파일 목록이나 지원자 목록을 읽지 못했다
const q = ref('')
const division = ref('') // 지원부문(기본사항의 apply_division). '' 이면 전체
// 유형(2026-12-21 되살림: 지원자마다 채용차수로 정한다). '' 이면 전체
const { types: NG_TYPES } = useNewGradTypes()
const type = ref('')
// 지원자 탭의 고르기(2026-12-16 사용자 요청): 지원 직군 · 전공계열 · 사전 리포트 생성 상태. '' 이면 전체
const job = ref('')
const major = ref('')
const brief = ref('')
// 고르기는 두 가지(2026-12-16 사용자 결정): 생성 · 미생성. 미생성(NOT_READY)은 만드는 중 · 실패도 포함한다
// "사전 리포트가 없는 지원자 모두 만들기"(2026-12-16 사용자 요청): 먼저 묻고, 접수한 수를 알려 준다. 서버가 한 명씩 차례로 접수한다
// 2026-12-18: 면접 종류마다 따로 누른다. fillAsk 는 묻는 중인 면접 종류의 요약 줄(interviewKinds 의 한 줄. 없으면 묻지 않는다)
const fillAsk = ref(null)
const fillBusy = ref(false)
const fillOthers = computed(() => qKinds.value.filter((k) => k.interviewType !== fillAsk.value?.interviewType).map((k) => k.name).join(' · '))
const askFill = (interviewType) => (fillAsk.value = qKinds.value.find((k) => k.interviewType === interviewType) || null)
async function fillMissing() {
  const k = fillAsk.value
  if (!k) return
  fillBusy.value = true
  try {
    const r = await newGradApi.regenerateMissingBriefs(k.interviewType)
    ui.toast(`${k.name}: 지원자 ${r.applicants}명의 리포트와 질문을 차례로 만듭니다.${r.skippedLocked ? ` 면접일이 지난 ${r.skippedLocked}명은 건너뛰었습니다.` : ''} 다른 면접 종류는 그대로 둡니다.`, 'ok')
  } catch (e) {
    ui.toast(e?.message || `${k.name} 리포트 만들기를 접수하지 못했습니다. 잠시 뒤에 다시 해 주세요.`)
  } finally {
    fillBusy.value = false
    fillAsk.value = null
    await reload()
  }
}
const BRIEF_OPTIONS = [['READY', '생성'], ['NOT_READY', '미생성']]
// 질문 탭도 지원자 탭과 같은 고르기를 쓴다(2026-12-16 사용자 결정 "A 고르기로 통일"): 사전 리포트 자리에 "질문 상태"(전체 · 정상 · 확인 필요)가 온다.
// "확인 필요만" 단추가 이 고르기로 바뀌었다. 값은 보고 있는 면접 종류의 것이다
const okOnly = ref(false)
const qState = computed({
  get: () => (onlyCheck.value ? 'CHECK' : okOnly.value ? 'OK' : ''),
  set: (v) => {
    okOnly.value = v === 'OK'
    onlyCheck.value = v === 'CHECK'
  },
})
// 검색어만 넣었을 때도 "조건 지우기"를 보인다(검색도 함께 지운다. 2026-12-16 점검)
const filtered = computed(() => !!(q.value || type.value || division.value || job.value || major.value || (isQ.value ? qState.value : brief.value)))
function clearFilters() {
  type.value = ''
  division.value = ''
  job.value = ''
  major.value = ''
  brief.value = ''
  qState.value = ''
  q.value = ''
}
const page = ref(0)
const SIZE = 50
const dialog = ref(false)
const openUpload = () => (dialog.value = true)
// "질문 n명 다시 만들기": 지금 바로 / 시각을 정해 고르는 창과, 예약해 둔 것(2026-11-29 사용자 지시)
const regenOpen = ref(false)
// 예약은 면접 종류마다 하나다(2026-12-18 사용자 확인): 응답의 plans[{ interviewType, startAt, requestedAt, requestedBy, started }](직무 → 인성. 없으면 빈 배열)만 쓴다.
// plans 를 주지 않는 서버(앞 판)면 최상위 칸의 예약 하나를 한 줄로 본다(interviewType 이 null 이면 모든 면접 종류의 예약)
const planRes = ref(null)
const plans = computed(() => {
  const p = planRes.value
  const list = Array.isArray(p?.plans) ? p.plans : p?.startAt ? [p] : []
  return sortKinds(list.filter((x) => x?.startAt)).map((x) => ({ ...x, name: x.interviewType ? kindName(x.interviewType, qKinds.value.find((k) => k.interviewType === x.interviewType)?.name, 'NEW_GRAD') : '모든 면접 종류' }))
})
const loadPlan = () => newGradApi.regeneratePlan().then((p) => (planRes.value = p)).catch(() => {})
async function regenerateAll(startAt) {
  await regenerateCheck(startAt, kindSum.value)
  await loadPlan()
}
/** 그 줄의 면접 종류의 예약만 취소한다 */
async function cancelPlan(p) {
  try {
    await newGradApi.cancelRegeneratePlan(p.interviewType || '')
    await loadPlan()
    ui.toast(`${p.name}의 남은 다시 만들기를 취소했습니다. 이미 만들기 시작한 것은 그대로 끝납니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  }
}

// 파일 이름으로 어느 테이블인지 알아맞히는 낱말(목업용. 실제로는 서버가 첫 행의 열 이름으로 확인한다)
const KEYWORDS = {
  applicant: ['기본'], applicant_education: ['학력'], applicant_course: ['과목'], applicant_certificate: ['어학', '자격'],
  applicant_award: ['수상'], applicant_activity: ['활동'], applicant_career: ['경력사항', '경력'], applicant_essay: ['에세이'],
}
const kinds = computed(() => (files.value?.items || []).map((t) => ({ key: t.table, name: t.name, keywords: KEYWORDS[t.table] || [t.name], existing: t.upload })))

async function loadFiles() {
  files.value = await newGradApi.applicantFiles()
}
// ---- 면접 질문: 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만든다(lib/question-check.js) ----
const { summary, onlyCheck, busy, openId, detail, openIndex, open, close, prev, next, regenerateOne, regeneratePicked, regenerateBrief, regenerateCheck } = useQuestionCheck({
  list, loadList, idOf: (a) => a.applicantNo,
  api: { detail: newGradApi.applicant, regenerate: newGradApi.regenerateQuestions, regenerateBrief: newGradApi.regenerateBrief, regenerateCheck: newGradApi.regenerateCheckQuestions },
})
// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function loadList() {
  const my = ++listSeq
  const r = await newGradApi.applicants({ q: q.value.trim(), applicantType: type.value, applyDivision: division.value, jobCategory: job.value, majorField: major.value, briefState: isQ.value ? '' : brief.value, questionState: isQ.value ? qState.value : '', interviewType: isQ.value ? kind.value : '', page: page.value, size: SIZE })
  if (my === listSeq) list.value = r
}
async function reload() {
  try {
    await Promise.all([loadFiles(), loadList()])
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
// 마감한 채용 시즌이면 보기만 한다. 올린 뒤 머리를 새로 읽는다(지원자 수 등. 상태는 2026-12-15 부터 면접 날짜로만 바뀐다)(목업 2026-12-05. 2026-12-09 옮김)
const { closed, reload: reloadSeason } = inject('ngSeason')
onMounted(reload)
onMounted(loadPlan)
// 질문 탭으로 왔을 때 ?applicant= 가 있으면 그 지원자의 팝업을 연다. 다시 읽어도 또 열리지 않게 주소에서 뺀다
onMounted(() => {
  const no = String(route.query.applicant || '')
  if (!isQ.value || !no) return
  const rest = { ...route.query }
  delete rest.applicant
  router.replace({ query: rest })
  open({ applicantNo: no })
})
// 질문 탭의 면접 종류 탭(2026-12-14): 목록 응답의 interviewKinds(면접 종류마다의 요약). 고른 것은 ?kind=
// 면접 종류는 직무 → 인성 순서로 보인다(2026-12-18 사용자 지시. lib/labels.js 의 sortKinds). 탭 · 요약 · 처음 고르는 면접 종류가 모두 이 순서를 따른다
const qKinds = computed(() => sortKinds(list.value.interviewKinds))
const kind = computed(() => (qKinds.value.find((k) => k.interviewType === String(route.query.kind || '')) || qKinds.value[0])?.interviewType || '')
const kindSum = computed(() => qKinds.value.find((k) => k.interviewType === kind.value) || null)
const setKind = (k) => router.replace({ query: { ...route.query, kind: k } })
// 그 지원자의 고른 면접 종류 줄(없으면 null: 그 유형에 그 면접 종류가 없다)
const kindQ = (a) => a.questions.find((x) => x.interviewType === kind.value) || null
// "확인 필요만"은 면접 종류마다 거르므로, 면접 종류를 바꾸면 첫 쪽부터 다시 읽는다
watch(kind, (k, old) => {
  if (!isQ.value || !old || k === old) return
  page.value = 0
  if (qState.value) readList()
})
// 지원부문의 고를 값: 서버가 지원자 전체에서 모아 준다. 파일을 다시 올려 고른 지원부문이 없어지면 "전체"로 되돌린다
const divisions = computed(() => list.value.applyDivisions || [])
watch(divisions, (d) => {
  if (division.value && !d.includes(division.value)) division.value = ''
})
const jobs = computed(() => list.value.jobCategories || [])
const majors = computed(() => list.value.majorFields || [])
watch(jobs, (d) => {
  if (job.value && !d.includes(job.value)) job.value = ''
})
watch(majors, (d) => {
  if (major.value && !d.includes(major.value)) major.value = ''
})
// 지원부문 · 검색 · "확인 필요만"을 바꾸면 첫 쪽부터 다시 읽는다
watch([q, type, division, job, major, brief, qState], () => {
  page.value = 0
  readList()
})
watch(page, readList)
usePageLimit(page, SIZE, () => list.value.total)

// 질문 엑셀 내려받기(2026-11-27 사용자 요청): 내려받을 질문(정상 · 개수 부족 · 대체 질문. 2026-12-29)이 있는 지원자 × 면접 종류가 하나라도 있어야 켜진다
const exportOpen = ref(false)
const okSets = computed(() => ['OK', 'SHORT', 'FALLBACK'].reduce((n, k) => n + (summary.value?.byStatus?.[k] || 0), 0))
const uploadedCount = computed(() => (files.value?.items || []).filter((t) => t.upload).length)
const total = computed(() => files.value?.applicantCount || 0)
// 면접일이 지난 지원자: 정보를 고칠 수 없다(이름 옆 자물쇠의 도움말. 2026-11-27 사용자 결정). 엑셀을 다시 올려도 그 지원자의 줄은 바뀌지 않는다
const closedTip = (a) => `면접일(${md(`${a.lastInterviewDate}T00:00:00`)})이 지나 고칠 수 없습니다`
const baseMissing = computed(() => uploadedCount.value > 0 && !files.value.items.find((t) => t.table === 'applicant')?.upload)
// 목록 위에 적는 파일 경고(2026-12-14 "지원자 파일" 카드를 지운 뒤로는 파일 상태를 알리는 곳이 여기뿐이다)
const missingFiles = computed(() => (uploadedCount.value ? (files.value?.items || []).filter((t) => !t.upload).map((t) => t.name) : []))
const fileWarnings = computed(() => [
  ...(baseMissing.value ? ['기본사항 파일이 없어 지원자가 목록에 나오지 않습니다. 기본사항을 올려 주세요.'] : []),
  ...(missingFiles.value.length ? [`파일 ${missingFiles.value.length}개를 아직 올리지 않았습니다: ${missingFiles.value.join(', ')}`] : []),
  ...(!baseMissing.value && files.value?.orphanRows ? [`기본사항에 없는 접수번호의 줄이 ${files.value.orphanRows}개 있습니다. 그 줄은 어느 지원자에게도 붙지 않습니다.`] : []),
])

// 유형은 지원자마다 기본사항의 채용차수로 정한다(2026-12-21). 올리기 팝업 맨 위에 알린다(2026-12-14 ~ 12-20 에는 시즌의 유형을 알렸다)
const UPLOAD_LEAD = '지원자의 유형(공채 · 인턴 · 장학생)은 기본사항 파일의 채용차수로 지원자마다 정해지고, 그 유형의 에이전트로 질문을 만듭니다. 채용차수가 비었거나 정해 둔 값이 아니면 공채로 봅니다.'
const upload = (table, file) => newGradApi.uploadApplicantFile(table, file)
function uploaded({ ok = 1, failed = 0, unmatched = 0 } = {}) {
  reload()
  // 시즌 머리(지원자 수 · 유형들)도 새로 읽는다
  if (ok) reloadSeason()
  const open = unmatched ? ` 채용차수로 유형을 찾지 못한 ${unmatched}명은 공채로 보았습니다.` : ''
  if (failed) ui.toast(`지원자 파일 ${ok}개를 올렸고 ${failed}개는 올리지 못했습니다. 팝업에서 다시 올릴 수 있습니다.${open} 목록을 새로 읽었습니다.`)
  else ui.toast(`지원자 파일을 올렸습니다.${open} 목록을 새로 읽었습니다.`, unmatched ? 'neutral' : 'ok')
}
// 지원자 상태 세 칸(지원자 탭. 2026-12-14): [표, 값, 도움말]. 질문은 모든 면접 종류가 만들기 전이면 "만들기 전".
// 서버가 OK 라고 해도(잠겨서 확인 필요에서 빠진 것) 정상이 아닌 면접 종류가 있으면 "실패"(2026-12-14 사용자 결정. 쓰다가 끈 면접 종류는 보지 않는다)
const qStateOf = (a) => {
  if (a.questions.length && a.questions.every((q) => q.status === 'NONE')) return 'NONE'
  if (a.questionState === 'OK' && a.questions.some((q) => !q.kindOff && q.status !== 'OK')) return 'FAILED'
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
const rowToQuestions = (a) => router.push({ name: 'newgrad-season', params: route.params, query: { tab: 'questions', ...(firstKind(a) ? { kind: firstKind(a) } : {}), applicant: a.applicantNo } })
// 이름은 주소에 싣지 않는다(AGENTS.md 13번: 지원자 개인정보를 URL 쿼리에 넣지 않는다. 2026-12-17 PR 검토). 접수번호만 넘기고 일정 탭이 읽은 뒤 지운다
const rowToSchedule = (a) => router.push({ name: 'newgrad-season', params: route.params, query: { tab: 'schedule', applicant: a.applicantNo } })
const kindShort = (name) => name.replace(/\s*면접$/, '')
const stateCells = (a) => [
  [BRIEF_STATE, a.briefState, { READY: '사전 리포트가 있습니다', RUNNING: '사전 리포트를 만드는 중입니다', FAILED: '사전 리포트를 만들지 못했습니다', NONE: '저녁 자동 생성이 아직 만들지 않았습니다' }[a.briefState] || ''],
  [APPLICANT_QUESTION_STATE, qStateOf(a), sortKinds(a.questions).map((q) => `${kindShort(kindName(q.interviewType, q.interviewTypeName))} ${labelOf(QUESTION_RESULT, q.status)}`).join(' · ')],
  [SCHEDULE_STATE, a.scheduleState, sortKinds(a.schedules).map((x) => `${kindShort(x.name)} ${x.date ? md(`${x.date}T00:00:00`) : '일정 없음'}`).join(' · ')],
]

// 한 번도 만든 적이 없는 것뿐이면 "다시 만들기"가 아니라 "만들기"다(2026-12-07 사용자 지시: 막 올린 지원자에게 "다시"는 말이 맞지 않는다). 2026-12-18: 보고 있는 면접 종류의 것으로 본다
const fresh = computed(() => allNeverMade(kindSum.value))
// 보고 있는 면접 종류를 골라 "모두 다시 만들기"를 누르면 접수될 지원자 수(API 명세 10.2 regenTargets)
const regenCount = computed(() => kindSum.value?.regenTargets || 0)
const otherKinds = computed(() => qKinds.value.filter((k) => k.interviewType !== kind.value).map((k) => k.name).join(' · '))
</script>

<template>
  <div class="space-y-4">
    <NewGradHead :tab="view">
      <template #actions>
        <div class="flex flex-wrap items-center justify-end gap-2">
        <template v-if="isQ">
        <button v-if="regenCount && !closed" type="button" class="btn" :disabled="busy" :title="`${kindSum.name} 질문이 ${fresh ? '아직 만들어지지 않은' : '정상적으로 만들어지지 않은'} 지원자 모두: ${kindSum.name} 리포트를 먼저 ${fresh ? '' : '다시 '}만들고 그 리포트로 질문을 만듭니다. 다른 면접 종류는 건드리지 않습니다. 지금 바로 만들지, 시각을 정할지 고릅니다`" @click="regenOpen = true"><RefreshCw :size="16" />{{ kindSum.name }} 질문 {{ regenCount }}명 {{ fresh ? '만들기' : '다시 만들기' }}</button>
        <button v-if="total" type="button" class="btn" :disabled="!okSets" :title="okSets ? '만들어진 면접 질문(정상 · 개수 부족 · 대체 질문)을 엑셀 파일로 받습니다' : '받을 수 있는 질문이 없습니다'" @click="exportOpen = true"><Download :size="16" />질문 엑셀 내려받기</button>
        </template>
        <button v-else class="btn" :class="{ 'btn-primary': loaded && !failed && !total && !closed }" :disabled="!files || failed || closed" :title="closed ? '마감한 채용 시즌입니다. 보기만 할 수 있습니다' : ''" @click="openUpload"><Upload :size="16" />지원자 파일 올리기</button>
        </div>
      </template>
    </NewGradHead>

    <!-- "모두 다시 만들기": 차례로 만드는 중이거나(지금 바로), 시각을 정해 예약해 둔 것. 남은 것을 취소할 수 있다 -->
    <!-- 면접 종류마다 한 줄(2026-12-18. 직무 → 인성): 자기 예약만 보이고 자기 것만 취소한다 -->
    <ul v-if="isQ && plans.length" class="space-y-1 border-l-2 border-brand pl-3.5 text-[0.9rem]" role="status">
      <li v-for="p in plans" :key="p.interviewType || 'ALL'" class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span v-if="p.started"><b class="font-semibold">{{ p.name }}</b>: 확인이 필요한 지원자의 {{ p.interviewType ? '리포트와 질문' : '질문' }}을 <b class="font-semibold">차례로 다시 만드는 중</b>입니다. 면접일이 가까운 지원자부터 만듭니다<template v-if="p.requestedBy"> · {{ p.requestedBy }}</template></span>
        <span v-else><b class="font-semibold">{{ p.name }}</b>: <b class="font-semibold">{{ mdhm(p.startAt) }}</b>부터 확인이 필요한 지원자의 {{ p.interviewType ? '리포트와 질문' : '질문' }}을 다시 만들도록 예약되어 있습니다<template v-if="p.requestedBy"> · {{ p.requestedBy }}</template></span>
        <button type="button" class="btn btn-sm" :aria-label="`${p.name} ${p.started ? '남은 것 취소' : '예약 취소'}`" @click="cancelPlan(p)">{{ p.started ? '남은 것 취소' : '예약 취소' }}</button>
      </li>
    </ul>

    <!-- 면접 종류 탭(2026-12-14): 면접 일정 탭과 같은 밑줄 탭. 면접 종류마다 대상 지원자 수를 흐리게 붙인다 -->
    <div v-if="isQ && qKinds.length" class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line">
      <nav class="flex" role="tablist" aria-label="면접 종류">
        <button v-for="k in qKinds" :key="k.interviewType" type="button" role="tab" :aria-selected="kind === k.interviewType" class="tab tab-sub" :class="{ 'tab-on': kind === k.interviewType }" @click="setKind(k.interviewType)">
          {{ k.name }}<span class="text-[0.82rem] font-medium tabular-nums text-faint">{{ k.total }}명</span><span v-if="k.check" class="h-1.5 w-1.5 rounded-full bg-bad" :title="`${k.name} 질문의 확인이 필요한 지원자가 있습니다`" role="img" aria-label="확인 필요" />
        </button>
      </nav>
    </div>

    <!-- 고른 면접 종류의 요약 한 줄: 대상 지원자 · 질문 상태 비율 · 확인 필요 -->
    <QuestionKindStats v-if="isQ && total && kindSum" :kind="kindSum" />

    <!-- 지원자 탭의 요약 한 줄(2026-12-16. v9): 지원자 수 · 사전 리포트 생성 · 질문 생성 · 면접 일정 -->
    <ApplicantSummary v-if="!isQ && !failed && total" :total="list.questionSummary?.total ?? total" :brief="list.briefSummary" :kinds="qKinds" :can-fill="!closed" :fill-busy="fillBusy" @fill="askFill" />

    <!-- 파일 경고: 빠진 파일 · 기본사항 없음 · 기본사항에 없는 접수번호(지원자 탭에서만) -->
    <ul v-if="!isQ && !failed && fileWarnings.length" class="space-y-0.5 border-l-2 border-warn pl-3.5 text-[0.9rem] leading-snug text-warn" role="status">
      <li v-for="w in fileWarnings" :key="w" class="flex items-start gap-2"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />{{ w }}</li>
    </ul>

    <!-- 목록은 폭을 다 쓴다(질문 탭의 오른쪽 "면접 질문" 카드는 2026-12-14 v9 처럼 뺐다) -->
    <div>
      <section class="card min-w-0">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <select v-model="type" class="input h-9 w-[120px] shrink-0" aria-label="유형">
            <option value="">유형 전체</option>
            <option v-for="t in NG_TYPES" :key="t.code" :value="t.code">{{ t.name }}</option>
          </select>
          <select v-model="division" class="input h-9 w-[176px] shrink-0" aria-label="지원부문">
            <option value="">지원부문 전체</option>
            <option v-for="d in divisions" :key="d" :value="d">{{ d }}</option>
          </select>
          <select v-model="job" class="input h-9 w-[164px] shrink-0" aria-label="지원 직군">
            <option value="">지원 직군 전체</option>
            <option v-for="d in jobs" :key="d" :value="d">{{ d }}</option>
          </select>
          <select v-model="major" class="input h-9 w-[150px] shrink-0" aria-label="전공계열">
            <option value="">전공계열 전체</option>
            <option v-for="d in majors" :key="d" :value="d">{{ d }}</option>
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
          <SearchBox v-model="q" placeholder="지원자명 또는 접수번호" />
          <button v-if="filtered" type="button" class="btn btn-sm" title="고른 조건과 검색을 모두 지웁니다" @click="clearFilters">조건 지우기</button>
          <!-- 인원 수는 적지 않는다: 위 요약에 있다(2026-12-16 사용자 요청. 질문 탭도 같게) -->
        </div>

        <!-- 읽지 못했으면 "없습니다"가 아니라 읽지 못했다고 적는다 -->
        <LoadFailed v-if="failed" title="지원자 목록을 불러오지 못했습니다" @retry="reload" />
        <template v-else-if="list.items.length">
          <table class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th whitespace-nowrap" :class="isQ ? 'w-[140px]' : 'w-[15%]'">지원자</th>
                <th class="th whitespace-nowrap" :class="isQ ? 'w-[72px]' : 'w-[7%]'">유형</th>
                <th class="th whitespace-nowrap" :class="isQ ? 'w-[160px]' : 'w-[16%]'">지원 직군</th>
                <template v-if="!isQ">
                  <th class="th w-[13%] whitespace-nowrap">전공계열</th>
                  <th class="th w-[16%] whitespace-nowrap">사전 리포트 생성 상태</th>
                  <th class="th w-[17%] whitespace-nowrap">질문 생성 상태</th>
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
              <tr v-for="a in list.items" :key="a.applicantNo" class="row-line cursor-pointer" tabindex="0" :title="`${a.closed ? `${closedTip(a)} · ` : ''}${isQ ? '눌러서 질문 상세 보기' : '눌러서 지원자 상세 보기'}`" @click="open(a)" @keydown.enter="open(a)" @keydown.space.prevent="open(a)">
                <!-- 확인이 필요한 줄은 왼쪽 세로선으로 표시한다(정상인 줄은 선이 없다) -->
                <td class="td border-l-2" :class="isQ && kindQ(a)?.check ? 'border-l-bad' : 'border-l-transparent'">
                  <span class="flex items-center gap-1 whitespace-nowrap font-semibold">{{ a.name }}<Lock v-if="a.closed" :size="12" class="shrink-0 text-faint" :aria-label="closedTip(a)" /></span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span>
                </td>
                <td class="td whitespace-nowrap">{{ labelOf(APPLICANT_TYPE, a.applicantType, '-') }}</td>
                <td class="td">
                  <span class="block max-w-[150px] truncate" :title="a.jobCategory">{{ a.jobCategory }}</span>
                  <span class="block max-w-[150px] truncate text-[0.84rem] text-faint" :title="`${a.applyDivision} · ${a.jobGroup}`">{{ a.applyDivision }} · {{ a.jobGroup }}</span>
                </td>
                <template v-if="!isQ">
                <td class="td">
                  <span class="block whitespace-nowrap">{{ a.majorField }}</span>
                  <span class="block text-[0.84rem] text-faint">{{ a.finalEducation }}</span>
                </td>
                <!-- 지원자 상태 세 칸: 사전 리포트는 글 배지(2026-12-14), 질문 · 면접 일정은 수와 "상세 보기"(2026-12-16. v9). 마우스를 올리면 면접 종류마다의 내용 -->
                <td class="td"><span class="badge" :class="`tone-${toneOf(stateCells(a)[0][0], stateCells(a)[0][1])}`" :title="stateCells(a)[0][2]">{{ labelOf(stateCells(a)[0][0], stateCells(a)[0][1]) }}</span></td>
                <td class="td whitespace-nowrap" :title="stateCells(a)[1][2]">
                  <span class="tabular-nums">{{ qCell(a).text }}</span>
                  <button v-if="qCell(a).has" type="button" class="-my-1 ml-1 rounded px-1.5 py-1 text-[0.84rem] text-brand hover:underline active:bg-sunken" title="질문 탭에서 이 지원자의 질문 보기" @click.stop="rowToQuestions(a)">상세 보기</button>
                </td>
                <td class="td whitespace-nowrap" :title="stateCells(a)[2][2]">
                  <span class="tabular-nums">{{ sCell(a).text }}</span>
                  <button v-if="sCell(a).has" type="button" class="-my-1 ml-1 rounded px-1.5 py-1 text-[0.84rem] text-brand hover:underline active:bg-sunken" title="면접 일정 탭에서 이 지원자의 일정 보기" @click.stop="rowToSchedule(a)">상세 보기</button>
                </td>
                </template>
                <template v-else>
                  <!-- 고른 면접 종류의 것. 그 유형에 그 면접 종류가 없으면 "해당 없음" -->
                  <td class="td"><span v-if="kindQ(a)" class="badge" :class="`tone-${toneOf(QUESTION_RESULT, kindQ(a).status)}`">{{ labelOf(QUESTION_RESULT, kindQ(a).status) }}</span><span v-else class="text-faint">해당 없음</span></td>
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
          <EmptyState v-if="total && onlyCheck && !q && !type && !division && !job && !major" title="확인이 필요한 지원자가 없습니다" :hint="`모든 지원자의 ${kindSum?.name ? `${kindSum.name} ` : ''}질문이 정상적으로 만들어졌습니다.`">
            <template #icon><CircleCheckBig :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="total" title="찾는 지원자가 없습니다" :hint="filtered ? '고른 조건에 맞는 지원자가 없습니다. 조건을 바꾸거나 지워 주세요.' : '지원자명이나 접수번호를 다시 확인해 주세요.'">
            <template #icon><Users :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="isQ" title="아직 지원자가 없습니다" :hint="closed ? '마감한 채용 시즌이라 지원자 파일을 올릴 수 없습니다.' : '지원자 파일을 올리면 저녁 자동 생성이 질문을 만듭니다.'">
            <template #icon><ListChecks :size="22" /></template>
            <button type="button" class="btn" @click="goApplicants"><Users :size="16" />지원자 탭으로</button>
          </EmptyState>
          <EmptyState v-else title="등록된 지원자가 없습니다" :hint="closed ? '마감한 채용 시즌이라 지원자 파일을 올릴 수 없습니다.' : baseMissing ? '기본사항 파일을 올려야 지원자가 목록에 나옵니다.' : '지원자 파일 올리기를 눌러 엑셀 파일 8개를 올려 주세요.'">
            <template #icon><Users :size="22" /></template>
            <button type="button" class="btn" :disabled="closed" @click="openUpload"><Upload :size="16" />지원자 파일 올리기</button>
          </EmptyState>
        </template>
        <p v-if="!failed && list.items.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
          <template v-if="isQ">‘질문 수’는 만든 질문 수 / 정한 질문 수입니다. {{ kindSum?.name }} 질문의 확인이 필요한 지원자는 왼쪽에 빨간 선이 있습니다. 지원자를 누르면 {{ kindSum?.name }} 질문이 보이고, 거기서 다시 만들 수 있습니다.</template>
          <template v-else>기본사항 파일에 있는 지원자가 목록에 나옵니다. ‘사전 리포트’ · ‘질문’은 저녁 자동 생성이 만든 것이고, ‘질문’과 ‘면접 일정’은 면접 종류를 모두 합쳐 보입니다(마우스를 올리면 면접 종류마다 보입니다). 지원자를 누르면 지원자 상세(사전 리포트 · 확인할 점과 질문)가 뜹니다.</template>
        </p>
      </section>

      <!-- 지원자 탭의 "지원자 파일" 카드는 2026-12-14 사용자 지시("지원자 파일 설명 박스는 그냥 지우자")로 지웠다. 빠진 파일 · 기본사항 없음 · 접수번호가 안 맞는 줄은 목록 위의 경고 줄에 그대로 적는다 -->
    </div>

    <ExcelUploadDialog
      v-if="dialog"
      title="지원자 파일 올리기"
      :kinds="kinds"
      hint="파일 8개를 한 번에 고를 수 있습니다 · 파일 하나가 정보 하나 · 첫 행은 열 이름"
      :notes="['모든 파일은 접수번호로 이어집니다. 기본사항에 있는 지원자가 목록에 나옵니다.', '여덟 개를 한 번에 올리지 않아도 됩니다. 빠진 정보는 나중에 그 파일만 올리면 됩니다.']"
      :lead="UPLOAD_LEAD"
      :upload="upload"
      @uploaded="uploaded"
      @close="dialog = false"
    />

    <QuestionExportDialog v-if="exportOpen" @close="exportOpen = false" />
    <RegenerateAllDialog v-if="regenOpen" :count="regenCount" :kind-name="kindSum?.name || ''" :others="otherKinds" :own-plan="plans.find((p) => p.interviewType === kind) || null" :fresh="fresh" :submit="regenerateAll" @close="regenOpen = false" />

    <!-- 지원자 탭: 지원자 상세(읽기 위주. 2026-12-14). 질문 탭: 지원자 팝업(질문 다시 만들기) -->
    <ApplicantDetailDialog
      track="NEW_GRAD"
      v-if="openId && !isQ"
      :detail="detail"
      :sub="detail ? `${detail.applicant.applicantNo} · ${detail.applicant.jobCategory} · ${detail.applicant.applyDivision}` : ''"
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
    />
    <ApplicantQuestionDialog
      track="NEW_GRAD"
      v-if="openId && isQ"
      :detail="detail"
      :initial-type="kind"
      questions-only
      :persona-loader="(personaId) => newGradApi.applicant(openId, personaId)"
      :sub="detail ? `${detail.applicant.applicantNo} · ${detail.applicant.jobCategory} · ${detail.applicant.applyDivision}` : ''"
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
    <ConfirmDialog v-if="fillAsk" :title="`${fillAsk.name} 리포트와 질문을 만들까요?`" confirm-label="만들기" :busy="fillBusy" @confirm="fillMissing" @cancel="fillAsk = null">
      <p><b class="text-ink">{{ fillAsk.name }}</b> 리포트가 미생성이거나 실패인 지원자 <b class="tabular-nums text-ink">{{ fillAsk.briefTargets }}명</b>이 대상입니다. 먼저 사전 리포트의 {{ fillAsk.name }} 리포트를 만들고(공통 부분은 없을 때만 만듭니다), 이어서 그 리포트로 <b class="text-ink">{{ fillAsk.name }} 질문</b>을 다시 만듭니다.</p>
      <p v-if="fillOthers">{{ fillOthers }}의 리포트와 질문은 건드리지 않습니다.</p>
      <p>한 명씩 차례로 만들어 시간이 걸립니다. {{ fillAsk.name }}의 면접일이 지난 지원자는 건너뛰고, 리포트를 만들지 못한 지원자는 질문도 만들지 않습니다.</p>
    </ConfirmDialog>
  </div>
</template>
