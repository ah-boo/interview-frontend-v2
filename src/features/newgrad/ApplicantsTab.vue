<script setup>
// 신입 > 지원자 탭: 지원자 엑셀 파일 8개(테이블마다 하나)를 올리고, 지원자마다 사전 리포트와 질문이 제대로 만들어졌는지 보고, 필요한 것만 다시 만든다.
// 2026-12-30 사용자 결정 "지원자와 질문 탭을 합칠 거야" · "질문 탭을 아예 삭제하고": 2026-12-14 에 나눴던 질문 탭을 지우고 이 탭 하나로 합쳤다(?tab=questions 로 오면 이 탭이 나온다).
//   - 머리 단추 "질문 엑셀 내려받기" · "지원자 파일 올리기", 다시 만들기 예약 줄, 요약 줄(components/ApplicantSummary.vue. 면접 종류마다 "n명 다시 만들기"와 "전체 다시 만들기"), 파일 경고 줄.
//   - 목록 열: 지원자 · 유형 · 지원 직군 · 전공계열 · 사전 리포트 · 질문 · 면접. 뒤의 세 칸은 면접 종류마다 동그라미 하나다(components/ApplicantLights.vue). 고르기 여섯과 검색.
//   - 줄을 누르면 지원자 상세(components/ApplicantDetailDialog.vue: 사전 리포트와 질문), 동그라미(사전 리포트 · 질문)를 누르면 그 면접 종류로 연다.
// 질문은 저녁 자동 작업이 한꺼번에 만든다(4차 미팅: 신입은 야간 일괄 생성).
// 목록을 읽지 못했으면 "등록된 지원자가 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 주고, 그동안 "지원자 파일 올리기"를 잠근다(2026-11-29 사용자 지시).
// 지원부문 · 지원 직군 · 전공계열의 고를 값은 서버가 목록 응답에 함께 준다(지원자 전체에서 모은 값).
// 유형은 지원자마다 기본사항의 채용차수로 서버가 정한다(2026-12-21 사용자 결정. 한 시즌에 섞인다. API 명세 10.3). 공채로 본 수(차수의 짝이 없음)는 올린 뒤 알림에 적는다.
// 채용 시즌(2026-12-03 사용자 결정): 고른 시즌의 지원자를 본다(시즌은 NewGradPage.vue 가 provide). 마감한 시즌이면 올리기와 다시 만들기가 꺼진다(서버가 면접 종류마다 locked 로 준다).
// 다시 만들기는 면접 종류마다 한다(2026-12-18 사용자 지시): 그 면접 종류의 리포트를 먼저 만들고 그 리포트로 질문을 만든다. 다른 면접 종류는 건드리지 않는다(API 명세 10.3 regenerate-check 의 interviewType).
//   예약(시각을 정해 만들기)도 면접 종류마다 하나다. 예약 줄은 예약마다 한 줄(직무 → 인성)이고, 취소는 그 줄의 면접 종류만 취소한다(regenerate-plan 의 plans[]).
import { computed, inject, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, CircleCheckBig, Download, Lock, TriangleAlert, Upload, Users } from 'lucide-vue-next'
import NewGradHead from './NewGradHead.vue'
import ExcelUploadDialog from './ExcelUploadDialog.vue'
import QuestionExportDialog from './QuestionExportDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import SearchBox from '@/components/SearchBox.vue'
import Pager from '@/components/Pager.vue'
import ApplicantLights from '@/components/ApplicantLights.vue'
import ApplicantSummary from '@/components/ApplicantSummary.vue'
import ApplicantDetailDialog from '@/components/ApplicantDetailDialog.vue'
import RegenerateAllDialog from './RegenerateAllDialog.vue'
import RegenerateConfirm from '@/components/RegenerateConfirm.vue'
import { newGradApi } from '@/api/index.js'
import { usePageLimit } from '@/lib/page.js'
import { useQuestionCheck } from '@/lib/question-check.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm } from '@/lib/format.js'
import { APPLICANT_TYPE, kindName, labelOf, sortKinds } from '@/lib/labels.js'
import { useNewGradTypes } from './useNewGradTypes.js'

const route = useRoute()
const router = useRouter()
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
// 고르기(2026-12-16 사용자 요청): 지원 직군 · 전공계열 · 사전 리포트 생성 상태. '' 이면 전체
const job = ref('')
const major = ref('')
const brief = ref('')
// 고르기는 두 가지(2026-12-16 사용자 결정): 생성 · 미생성. 미생성(NOT_READY)은 만드는 중 · 실패도 포함한다
const BRIEF_OPTIONS = [['READY', '생성'], ['NOT_READY', '미생성']]
// 질문 상태 고르기: 전체 · 정상 · 확인 필요(면접 종류 가운데 하나라도 확인이 필요하면 확인 필요)
const okOnly = ref(false)
const qState = computed({
  get: () => (onlyCheck.value ? 'CHECK' : okOnly.value ? 'OK' : ''),
  set: (v) => {
    okOnly.value = v === 'OK'
    onlyCheck.value = v === 'CHECK'
  },
})
// 검색어만 넣었을 때도 "조건 지우기"를 보인다(검색도 함께 지운다. 2026-12-16 점검)
const filtered = computed(() => !!(q.value || type.value || division.value || job.value || major.value || brief.value || qState.value))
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
// 한꺼번에 다시 만들기: 무엇을(what: 'brief' | 'question') 어느 면접 종류에(types). 누르면 먼저 묻는 창을 띄운다(2026-12-30)
const regen = ref(null)
const regenKinds = computed(() => qKinds.value.filter((k) => regen.value?.types.includes(k.interviewType)))
const regenOthers = computed(() => qKinds.value.filter((k) => !regen.value?.types.includes(k.interviewType)).map((k) => k.name).join(' · '))
const askRegen = (what, types) => (regen.value = { what, types })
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
  await regenerateBulk('question', regenKinds.value, startAt)
  await loadPlan()
}
/** 사전 리포트가 없는 지원자 모두: 지금부터 한 명씩 차례로(시각을 정할 수 없다). 실패는 question-check 가 알림으로 띄운다 */
function confirmBriefs() {
  const kinds = regenKinds.value
  regen.value = null
  regenerateBulk('brief', kinds).catch(() => {})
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
const { summary, onlyCheck, busy, openId, detail, openIndex, open, close, prev, next, regenerateOne, regeneratePicked, regenerateBulk } = useQuestionCheck({
  list, loadList, idOf: (a) => a.applicantNo,
  api: { detail: newGradApi.applicant, regenerate: newGradApi.regenerateQuestions, regenerateCheck: newGradApi.regenerateCheckQuestions, regenerateMissing: newGradApi.regenerateMissingBriefs },
})
// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function loadList() {
  const my = ++listSeq
  const r = await newGradApi.applicants({ q: q.value.trim(), applicantType: type.value, applyDivision: division.value, jobCategory: job.value, majorField: major.value, briefState: brief.value, questionState: qState.value, page: page.value, size: SIZE })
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
// 면접 종류마다의 요약(목록 응답의 interviewKinds). 직무 → 인성 순서로 보인다(2026-12-18 사용자 지시. lib/labels.js 의 sortKinds)
const qKinds = computed(() => sortKinds(list.value.interviewKinds))
const pickKind = ref('') // 누른 동그라미의 면접 종류. 지원자 상세를 그 면접 종류로 연다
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
// 줄을 누르면 지원자 상세, 동그라미를 누르면 그 면접 종류로 연다. 면접 동그라미는 일정 탭으로 간다(2026-12-30)
function openAt(a, type = '') {
  pickKind.value = type
  open(a)
}
// 이름은 주소에 싣지 않는다(AGENTS.md 13번: 지원자 개인정보를 URL 쿼리에 넣지 않는다. 2026-12-17 PR 검토). 접수번호만 넘기고 일정 탭이 읽은 뒤 지운다
const rowToSchedule = (a) => router.push({ name: 'newgrad-season', params: route.params, query: { tab: 'schedule', applicant: a.applicantNo } })
</script>

<template>
  <div class="space-y-4">
    <NewGradHead tab="applicants">
      <template #actions>
        <div class="flex flex-wrap items-center justify-end gap-2">
        <button v-if="total" type="button" class="btn" :disabled="!okSets" :title="okSets ? '만들어진 면접 질문(정상 · 개수 부족 · 대체 질문)을 엑셀 파일로 받습니다' : '받을 수 있는 질문이 없습니다'" @click="exportOpen = true"><Download :size="16" />질문 엑셀 내려받기</button>
        <button class="btn" :class="{ 'btn-primary': loaded && !failed && !total && !closed }" :disabled="!files || failed || closed" :title="closed ? '마감한 채용 시즌입니다. 보기만 할 수 있습니다' : ''" @click="openUpload"><Upload :size="16" />지원자 파일 올리기</button>
        </div>
      </template>
    </NewGradHead>

    <!-- "모두 다시 만들기": 차례로 만드는 중이거나(지금 바로), 시각을 정해 예약해 둔 것. 남은 것을 취소할 수 있다 -->
    <!-- 면접 종류마다 한 줄(2026-12-18. 직무 → 인성): 자기 예약만 보이고 자기 것만 취소한다 -->
    <ul v-if="plans.length" class="space-y-1 border-l-2 border-brand pl-3.5 text-[0.9rem]" role="status">
      <li v-for="p in plans" :key="p.interviewType || 'ALL'" class="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span v-if="p.started"><b class="font-semibold">{{ p.name }}</b>: 확인이 필요한 지원자의 {{ p.interviewType ? '리포트와 질문' : '질문' }}을 <b class="font-semibold">차례로 다시 만드는 중</b>입니다. 면접일이 가까운 지원자부터 만듭니다<template v-if="p.requestedBy"> · {{ p.requestedBy }}</template></span>
        <span v-else><b class="font-semibold">{{ p.name }}</b>: <b class="font-semibold">{{ mdhm(p.startAt) }}</b>부터 확인이 필요한 지원자의 {{ p.interviewType ? '리포트와 질문' : '질문' }}을 다시 만들도록 예약되어 있습니다<template v-if="p.requestedBy"> · {{ p.requestedBy }}</template></span>
        <button type="button" class="btn btn-sm" :aria-label="`${p.name} ${p.started ? '남은 것 취소' : '예약 취소'}`" @click="cancelPlan(p)">{{ p.started ? '남은 것 취소' : '예약 취소' }}</button>
      </li>
    </ul>

    <!-- 요약 한 줄(2026-12-16. v9): 지원자 수 · 사전 리포트 생성 · 질문 생성 · 면접 일정 -->
    <ApplicantSummary v-if="!failed && total" :total="list.questionSummary?.total ?? total" :kinds="qKinds" :can-regen="!closed" :regen-busy="busy" @regen="askRegen" />

    <!-- 파일 경고: 빠진 파일 · 기본사항 없음 · 기본사항에 없는 접수번호 -->
    <ul v-if="!failed && fileWarnings.length" class="space-y-0.5 border-l-2 border-warn pl-3.5 text-[0.9rem] leading-snug text-warn" role="status">
      <li v-for="w in fileWarnings" :key="w" class="flex items-start gap-2"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />{{ w }}</li>
    </ul>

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
          <select v-model="qState" class="input h-9 w-[150px] shrink-0" aria-label="질문 상태" title="면접 종류 가운데 하나라도 확인이 필요하면 확인 필요입니다. 확인 필요는 개수 부족 · 대체 질문 · 실패 · 만들기 전입니다">
            <option value="">질문 상태 전체</option>
            <option value="OK">질문 정상</option>
            <option value="CHECK">질문 확인 필요</option>
          </select>
          <select v-model="brief" class="input h-9 w-[176px] shrink-0" aria-label="사전 리포트 생성 상태" title="미생성에는 만드는 중과 실패도 들어갑니다">
            <option value="">사전 리포트 상태 전체</option>
            <option v-for="[v, label] in BRIEF_OPTIONS" :key="v" :value="v">사전 리포트 {{ label }}</option>
          </select>
          <SearchBox v-model="q" placeholder="지원자명 또는 접수번호" />
          <button v-if="filtered" type="button" class="btn btn-sm" title="고른 조건과 검색을 모두 지웁니다" @click="clearFilters">조건 지우기</button>
          <!-- 인원 수는 적지 않는다: 위 요약에 있다(2026-12-16 사용자 요청) -->
        </div>

        <!-- 읽지 못했으면 "없습니다"가 아니라 읽지 못했다고 적는다 -->
        <LoadFailed v-if="failed" title="지원자 목록을 불러오지 못했습니다" @retry="reload" />
        <template v-else-if="list.items.length">
          <table class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[15%] whitespace-nowrap">지원자</th>
                <th class="th w-[7%] whitespace-nowrap">유형</th>
                <th class="th w-[16%] whitespace-nowrap">지원 직군</th>
                <th class="th w-[13%] whitespace-nowrap">전공계열</th>
                <th class="th w-[16%] whitespace-nowrap">사전 리포트</th>
                <th class="th w-[17%] whitespace-nowrap">질문</th>
                <th class="th whitespace-nowrap">면접</th>
                <th class="th w-9" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in list.items" :key="a.applicantNo" class="row-line cursor-pointer" tabindex="0" :title="`${a.closed ? `${closedTip(a)} · ` : ''}눌러서 지원자 상세 보기`" @click="openAt(a)" @keydown.enter="openAt(a)" @keydown.space.prevent="openAt(a)">
                <td class="td border-l-2 border-l-transparent">
                  <span class="flex items-center gap-1 whitespace-nowrap font-semibold">{{ a.name }}<Lock v-if="a.closed" :size="12" class="shrink-0 text-faint" :aria-label="closedTip(a)" /></span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span>
                </td>
                <td class="td whitespace-nowrap">{{ labelOf(APPLICANT_TYPE, a.applicantType, '-') }}</td>
                <td class="td">
                  <span class="block max-w-[150px] truncate" :title="a.jobCategory">{{ a.jobCategory }}</span>
                  <span class="block max-w-[150px] truncate text-[0.84rem] text-faint" :title="`${a.applyDivision} · ${a.jobGroup}`">{{ a.applyDivision }} · {{ a.jobGroup }}</span>
                </td>
                <td class="td">
                  <span class="block whitespace-nowrap">{{ a.majorField }}</span>
                  <span class="block text-[0.84rem] text-faint">{{ a.finalEducation }}</span>
                </td>
                <!-- 신호등 세 칸(2026-12-30 사용자 결정): 면접 종류마다 동그라미 하나, 마우스를 올리면 자세한 내용 -->
                <td class="td"><ApplicantLights :applicant="a" of="brief" @pick="(type) => openAt(a, type)" /></td>
                <td class="td"><ApplicantLights :applicant="a" of="question" @pick="(type) => openAt(a, type)" /></td>
                <td class="td"><ApplicantLights :applicant="a" of="schedule" @pick="rowToSchedule(a)" /></td>
                <td class="td text-faint"><ChevronRight :size="17" /></td>
              </tr>
            </tbody>
          </table>
          <Pager v-model:page="page" :size="SIZE" :total="list.total" unit="명" />
        </template>
        <template v-else-if="loaded">
          <EmptyState v-if="total && onlyCheck && !q && !type && !division && !job && !major && !brief" title="확인이 필요한 지원자가 없습니다" hint="모든 지원자의 질문이 정상적으로 만들어졌습니다.">
            <template #icon><CircleCheckBig :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="total" title="찾는 지원자가 없습니다" :hint="filtered ? '고른 조건에 맞는 지원자가 없습니다. 조건을 바꾸거나 지워 주세요.' : '지원자명이나 접수번호를 다시 확인해 주세요.'">
            <template #icon><Users :size="22" /></template>
          </EmptyState>
          <EmptyState v-else title="등록된 지원자가 없습니다" :hint="closed ? '마감한 채용 시즌이라 지원자 파일을 올릴 수 없습니다.' : baseMissing ? '기본사항 파일을 올려야 지원자가 목록에 나옵니다.' : '지원자 파일 올리기를 눌러 엑셀 파일 8개를 올려 주세요.'">
            <template #icon><Users :size="22" /></template>
            <button type="button" class="btn" :disabled="closed" @click="openUpload"><Upload :size="16" />지원자 파일 올리기</button>
          </EmptyState>
        </template>
        <p v-if="!failed && list.items.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
          기본사항 파일에 있는 지원자가 목록에 나옵니다. 사전 리포트와 질문은 저녁 자동 생성이 만듭니다. ‘사전 리포트’ · ‘질문’ · ‘면접’의 동그라미는 면접 종류마다 하나이고, 초록은 정상, 빨강은 이상, 회색은 아직 없음(만드는 중 포함)입니다. 마우스를 올리면 자세한 내용이 보입니다. 지원자를 누르면 지원자 상세가 뜨고, 거기서 사전 리포트와 질문을 보고 다시 만들 수 있습니다.
        </p>
      </section>

      <!-- "지원자 파일" 카드는 2026-12-14 사용자 지시("지원자 파일 설명 박스는 그냥 지우자")로 지웠다. 빠진 파일 · 기본사항 없음 · 접수번호가 안 맞는 줄은 목록 위의 경고 줄에 그대로 적는다 -->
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
    <RegenerateAllDialog v-if="regen?.what === 'question'" :kinds="regenKinds" :others="regenOthers" :plans="plans.filter((p) => regen.types.includes(p.interviewType))" :submit="regenerateAll" @close="regen = null" />
    <RegenerateConfirm v-else-if="regen" :what="regen.what" :kinds="regenKinds" :others="regenOthers" @confirm="confirmBriefs" @cancel="regen = null" />

    <!-- 지원자 상세(사전 리포트와 질문. 2026-12-30) -->
    <ApplicantDetailDialog
      track="NEW_GRAD"
      v-if="openId"
      :detail="detail"
      :initial-type="pickKind"
      :persona-loader="(personaId) => newGradApi.applicant(openId, personaId)"
      :sub="detail ? `${detail.applicant.applicantNo} · ${detail.applicant.jobCategory} · ${detail.applicant.applyDivision}` : ''"
      :index="page * SIZE + Math.max(0, openIndex)"
      :total="list.total"
      :can-prev="openIndex > 0"
      :can-next="openIndex >= 0 && openIndex < list.items.length - 1"
      :busy="busy"
      @prev="prev"
      @next="next"
      @regenerate="(types) => regenerateOne(types, true)"
      @regenerate-picked="regeneratePicked"
      @close="close"
    />
  </div>
</template>
