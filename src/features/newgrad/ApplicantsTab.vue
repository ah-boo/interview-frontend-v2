<script setup>
// 신입 > 지원자 탭 · 질문 탭(view). 2026-12-14 사용자 결정(목업 877e77c)으로 "지원자 · 질문" 탭 하나를 둘로 나눴다. 목록 읽기와 지원자 팝업은 같고, 보이는 것만 다르다:
//   - 지원자(view 'applicants', 처음 탭): 단추 "지원자 파일 올리기", 파일 경고, 목록 열 지원자 · 유형 · 지원 직군 · 전공계열 · 올라온 정보, 거르기 유형 · 지원부문 · 검색, 오른쪽 "지원자 파일" 카드.
//   - 질문(view 'questions', ?tab=questions): 단추 "질문 n명 다시 만들기" · "질문 엑셀 내려받기", 다시 만들기 예약 줄, 숫자 줄(질문 확인 필요 크게), 목록 열 지원자 · 유형 · 지원 직군 · 질문(다시 만들기),
//     거르기 유형 · 지원부문 · 검색 · 확인 필요만, 오른쪽 "면접 질문" 카드. 확인이 필요한 줄의 왼쪽 빨간 세로선은 질문 탭에만 둔다.
//   - 열이 줄어 오른쪽 카드를 1100px 이상에서 목록 옆에 둔다(그전에는 1400px 미만이면 목록 아래로 내려갔다. 목업은 1024px 인데 개발에는 아직 유형 열이 있다).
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
// 2026-12-03 사용자 지시: 파일 올리기 창에서 "올릴 범위"를 뺐다. 올리는 파일에 유형 값이 있어, 서버가 그 값을 읽어 파일에 든 유형의 줄만 바꾼다(위 (3)의 유형별 지원자 수도 더는 넘기지 않는다).
// 질문 확인 부분은 기존 목업의 "질문 생성" 탭(생성 결과, 확인 필요, 줄의 다시 만들기, 확인 필요 n명 다시 만들기)과 "면접자 팝업"의 질문 탭을 본보기로 썼다. 경력 탭과 같은 부품을 쓴다.
// 2026-12-03 사용자 결정(채용 시즌): 이 탭은 고른 시즌의 지원자를 본다(시즌은 NewGradPage.vue 가 provide). 마감한 시즌이면 "지원자 파일 올리기"와 "질문 n명 다시 만들기"가 꺼지고,
//   지원자 질문 창에는 다시 만들기 단추가 없다(서버가 면접 종류마다 locked 로 준다).
import { computed, inject, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronRight, CircleCheckBig, CircleOff, Download, ListChecks, Lock, RefreshCw, TriangleAlert, Upload, Users } from 'lucide-vue-next'
import NewGradHead from './NewGradHead.vue'
import ExcelUploadDialog from './ExcelUploadDialog.vue'
import QuestionExportDialog from './QuestionExportDialog.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import SearchBox from '@/components/SearchBox.vue'
import Pager from '@/components/Pager.vue'
import QuestionResultBadges from '@/components/QuestionResultBadges.vue'
import QuestionStatusCard from '@/components/QuestionStatusCard.vue'
import ApplicantQuestionDialog from '@/components/ApplicantQuestionDialog.vue'
import RegenerateAllDialog from './RegenerateAllDialog.vue'
import { newGradApi, systemApi } from '@/api/index.js'
import { allNeverMade, neverMade, useQuestionCheck } from '@/lib/question-check.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm } from '@/lib/format.js'
import { useNewGradTypes } from './useNewGradTypes.js'

const props = defineProps({ view: { type: String, default: 'applicants' } }) // 'applicants' 지원자 탭 | 'questions' 질문 탭
const isQ = computed(() => props.view === 'questions')
const route = useRoute()
const router = useRouter()
const goApplicants = () => router.push({ name: 'newgrad-season', params: route.params })
const ui = useUi()
const files = ref(null) // { items[{ table, name, upload }], applicantCount, orphanRows }
const list = ref({ items: [], total: 0 })
const loaded = ref(false)
const failed = ref(false) // 파일 목록이나 지원자 목록을 읽지 못했다
const q = ref('')
const type = ref('')
const division = ref('') // 지원부문(기본사항의 apply_division). '' 이면 전체
const page = ref(0)
const SIZE = 50
const dialog = ref(false)
const openUpload = () => (dialog.value = true)
// "질문 n명 다시 만들기": 지금 바로 / 시각을 정해 고르는 창과, 예약해 둔 것(2026-11-29 사용자 지시)
const regenOpen = ref(false)
const plan = ref(null) // { startAt, requestedAt, requestedBy }. 예약이 없으면 startAt 이 null
const loadPlan = () => newGradApi.regeneratePlan().then((p) => (plan.value = p)).catch(() => {})
async function regenerateAll(startAt) {
  await regenerateCheck(startAt)
  await loadPlan()
}
async function cancelPlan() {
  try {
    await newGradApi.cancelRegeneratePlan()
    await loadPlan()
    ui.toast('남은 다시 만들기를 취소했습니다. 이미 만들기 시작한 것은 그대로 끝납니다.', 'ok')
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
// 유형은 코드 그룹 APPLICANT_TYPE 의 신입 코드다(코드 관리에서 더하면 여기에도 나온다)
const { types, typeName } = useNewGradTypes()
const TYPE_TABS = computed(() => [{ value: '', label: '전체' }, ...types.value.map((t) => ({ value: t.code, label: t.name }))])

async function loadFiles() {
  files.value = await newGradApi.applicantFiles()
}
// ---- 면접 질문: 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만든다(lib/question-check.js) ----
const { summary, onlyCheck, busy, openId, detail, openIndex, open, close, prev, next, regenerateRow, regenerateOne, regeneratePicked, regenerateBrief, regenerateCheck } = useQuestionCheck({
  list, loadList, idOf: (a) => a.applicantNo,
  api: { detail: newGradApi.applicant, regenerate: newGradApi.regenerateQuestions, regenerateBrief: newGradApi.regenerateBrief, regenerateCheck: newGradApi.regenerateCheckQuestions },
})
// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function loadList() {
  const my = ++listSeq
  const r = await newGradApi.applicants({ q: q.value.trim(), applicantType: type.value, applyDivision: division.value, questionState: onlyCheck.value ? 'CHECK' : '', page: page.value, size: SIZE })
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
// 오른쪽 카드의 "밤 자동 생성" 세 줄. 못 읽어도 목록은 그대로 보여 준다
const night = ref(null)
const nightFailed = ref(false)
async function loadNight() {
  try {
    night.value = await systemApi.nightBatch()
    nightFailed.value = false
  } catch {
    nightFailed.value = true
  }
}
// 마감한 채용 시즌이면 보기만 한다. 준비 중인 시즌은 지원자 파일을 처음 올리면 진행 중이 되므로 머리를 새로 읽는다(목업 2026-12-05. 2026-12-09 옮김)
const { closed, season, reload: reloadSeason } = inject('ngSeason')
onMounted(reload)
onMounted(loadPlan)
onMounted(loadNight)
// 지원부문의 고를 값: 서버가 지원자 전체에서 모아 준다. 파일을 다시 올려 고른 지원부문이 없어지면 "전체"로 되돌린다
const divisions = computed(() => list.value.applyDivisions || [])
watch(divisions, (d) => {
  if (division.value && !d.includes(division.value)) division.value = ''
})
// 유형 · 지원부문 · 검색 · "확인 필요만"을 바꾸면 첫 쪽부터 다시 읽는다
watch([q, type, division, () => onlyCheck.value], () => {
  page.value = 0
  readList()
})
watch(page, readList)

// 질문 엑셀 내려받기(2026-11-27 사용자 요청): 정상으로 만들어진 지원자 × 면접 종류가 하나라도 있어야 켜진다
const exportOpen = ref(false)
const okSets = computed(() => summary.value?.byStatus?.OK || 0)
const uploadedCount = computed(() => (files.value?.items || []).filter((t) => t.upload).length)
const total = computed(() => files.value?.applicantCount || 0)
// 면접일이 지난 지원자: 정보를 고칠 수 없다(이름 옆 자물쇠의 도움말. 2026-11-27 사용자 결정). 엑셀을 다시 올려도 그 지원자의 줄은 바뀌지 않는다
const closedTip = (a) => `면접일(${md(`${a.lastInterviewDate}T00:00:00`)})이 지나 고칠 수 없습니다`
const baseMissing = computed(() => uploadedCount.value > 0 && !files.value.items.find((t) => t.table === 'applicant')?.upload)
// 목록 위에 적는 파일 경고(오른쪽 카드와 같은 내용. 1366 화면에서는 카드가 목록 아래에 있다)
const missingFiles = computed(() => (uploadedCount.value ? (files.value?.items || []).filter((t) => !t.upload).map((t) => t.name) : []))
const fileWarnings = computed(() => [
  ...(baseMissing.value ? ['기본사항 파일이 없어 지원자가 목록에 나오지 않습니다. 기본사항을 올려 주세요.'] : []),
  ...(missingFiles.value.length ? [`파일 ${missingFiles.value.length}개를 아직 올리지 않았습니다: ${missingFiles.value.join(', ')}`] : []),
  ...(!baseMissing.value && files.value?.orphanRows ? [`기본사항에 없는 접수번호의 줄이 ${files.value.orphanRows}개 있습니다. 그 줄은 어느 지원자에게도 붙지 않습니다.`] : []),
])

// 올릴 범위는 고르지 않는다(2026-12-03 사용자 결정). 파일의 유형 값으로 바꿀 줄이 정해진다
const upload = (table, file) => newGradApi.uploadApplicantFile(table, file)
function uploaded({ ok = 1, failed = 0 } = {}) {
  reload()
  if (season.value?.status === 'READY' && ok) reloadSeason()
  if (failed) ui.toast(`지원자 파일 ${ok}개를 올렸고 ${failed}개는 올리지 못했습니다. 팝업에서 다시 올릴 수 있습니다. 목록을 새로 읽었습니다.`)
  else ui.toast('지원자 파일을 올렸습니다. 목록을 새로 읽었습니다.', 'ok')
}
// 지원자마다 올라온 정보: [이름, 줄 수]
const infoOf = (a) => [['학력', a.counts.education], ['과목', a.counts.course], ['어학 · 자격', a.counts.certificate], ['수상', a.counts.award], ['활동', a.counts.activity], ['경력', a.counts.career], ['에세이', a.counts.essay ? 1 : 0]]

// 위쪽 숫자: "질문 확인 필요"만 크게 따로 그리고(checkCount), 나머지는 작은 한 줄이다
// 이름은 경력 탭과 같게 쓴다(2026-11-27 전체 점검: 같은 단추 · 숫자의 이름이 신입과 경력에서 달랐다)
const checkCount = computed(() => summary.value?.check ?? 0)
const stats = computed(() => [
  { label: '지원자', value: summary.value?.total ?? 0, unit: '명' },
  { label: '질문 정상', value: summary.value?.ok ?? 0, unit: '명' },
  ...(summary.value?.running ? [{ label: '질문 만드는 중', value: summary.value.running, unit: '명', tone: 'text-brand' }] : []),
])
// 확인이 필요한 면접 종류의 까닭(첫 번째 것)
const reasonOf = (a) => a.questions.find((x) => x.check)?.reason || ''
// 한 번도 만든 적이 없는 것뿐이면 "다시 만들기"가 아니라 "만들기"다(2026-12-07 사용자 지시: 막 올린 지원자에게 "다시"는 말이 맞지 않는다)
const fresh = computed(() => allNeverMade(summary.value))
// 정보 가운데 줄이 있는 것의 수와 없는 것의 이름
const infoSummary = (a) => {
  const all = infoOf(a)
  const missing = all.filter((x) => !x[1]).map((x) => x[0])
  return { have: all.length - missing.length, all: all.length, missing, title: `${all.map((x) => `${x[0]} ${x[1]}`).join(' · ')}${missing.length ? ` (없음: ${missing.join(', ')})` : ''}` }
}
</script>

<template>
  <div class="space-y-4">
    <NewGradHead :tab="view">
      <template #actions>
        <div class="flex flex-wrap items-center justify-end gap-2">
        <template v-if="isQ">
        <button v-if="summary?.check && !closed" type="button" class="btn" :disabled="busy" :title="`${fresh ? '아직 질문을 만들지 않은 지원자 모두의 질문을 만듭니다' : '질문이 정상적으로 만들어지지 않은 지원자 모두의 질문을 다시 만듭니다'}. 지금 바로 만들지, 시각을 정할지 고릅니다`" @click="regenOpen = true"><RefreshCw :size="16" />질문 {{ summary.check }}명 {{ fresh ? '만들기' : '다시 만들기' }}</button>
        <button v-if="total" type="button" class="btn" :disabled="!okSets" :title="okSets ? '정상적으로 만들어진 면접 질문을 엑셀 파일로 받습니다' : '정상적으로 만들어진 질문이 없습니다'" @click="exportOpen = true"><Download :size="16" />질문 엑셀 내려받기</button>
        </template>
        <button v-else class="btn" :class="{ 'btn-primary': loaded && !failed && !total && !closed }" :disabled="!files || failed || closed" :title="closed ? '마감한 채용 시즌입니다. 보기만 할 수 있습니다' : ''" @click="openUpload"><Upload :size="16" />지원자 파일 올리기</button>
        </div>
      </template>
    </NewGradHead>

    <!-- "모두 다시 만들기": 차례로 만드는 중이거나(지금 바로), 시각을 정해 예약해 둔 것. 남은 것을 취소할 수 있다 -->
    <p v-if="isQ && plan?.startAt" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-l-2 border-brand pl-3.5 text-[0.9rem]" role="status">
      <span v-if="plan.started">확인이 필요한 지원자의 질문을 <b class="font-semibold">차례로 다시 만드는 중</b>입니다. 면접일이 가까운 지원자부터 만듭니다<template v-if="plan.requestedBy"> · {{ plan.requestedBy }}</template></span>
      <span v-else><b class="font-semibold">{{ mdhm(plan.startAt) }}</b>부터 확인이 필요한 지원자의 질문을 다시 만들도록 예약되어 있습니다<template v-if="plan.requestedBy"> · {{ plan.requestedBy }}</template></span>
      <button type="button" class="btn btn-sm" @click="cancelPlan">{{ plan.started ? '남은 것 취소' : '예약 취소' }}</button>
    </p>

    <!-- 숫자 줄: 이 화면에서 먼저 알아야 하는 것은 "질문 확인 필요"다. 그것만 크게, 나머지는 작은 한 줄 -->
    <div v-if="isQ && total" class="flex flex-wrap items-end gap-x-8 gap-y-2">
      <div class="border-l-2 pl-3.5" :class="checkCount ? 'border-bad' : 'border-line'">
        <p class="text-[0.86rem] font-semibold" :class="checkCount ? 'text-bad' : 'text-sub'">질문 확인 필요</p>
        <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]" :class="checkCount ? '' : 'text-faint'">{{ checkCount }}명</p>
      </div>
      <dl class="flex flex-wrap gap-y-1 pb-1">
        <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0">
          <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums" :class="s.tone || ''">{{ s.value }}{{ s.unit }}</dd>
        </div>
      </dl>
    </div>

    <!-- 파일 경고: 오른쪽 카드가 목록 아래로 내려가는 화면(1400px 미만)에서도 첫 화면에 보이게 목록 위에 적는다 -->
    <ul v-if="!isQ && !failed && fileWarnings.length" class="space-y-0.5 border-l-2 border-warn pl-3.5 text-[0.9rem] leading-snug text-warn" role="status">
      <li v-for="w in fileWarnings" :key="w" class="flex items-start gap-2"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />{{ w }}</li>
    </ul>

    <!-- 탭을 나눠 열이 줄었으므로 1100px 이상이면 오른쪽 카드를 목록 옆에 둔다(2026-12-14. 그전에는 1400px 미만이면 목록 아래로 내렸다).
         목업은 1024px 이지만, 개발에는 아직 "유형" 열이 있어 질문 탭의 표가 1024px 에서 넘친다(유형 열을 빼면 1024px 로 내린다) -->
    <div class="grid items-start gap-4 min-[1100px]:grid-cols-[minmax(0,1fr)_380px]">
      <section class="card min-w-0">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <select v-model="type" class="input h-9 w-[124px] shrink-0" aria-label="유형">
            <option v-for="t in TYPE_TABS" :key="t.value || 'all'" :value="t.value">{{ t.value ? t.label : '유형 전체' }}</option>
          </select>
          <select v-model="division" class="input h-9 w-[176px] shrink-0" aria-label="지원부문">
            <option value="">지원부문 전체</option>
            <option v-for="d in divisions" :key="d" :value="d">{{ d }}</option>
          </select>
          <SearchBox v-model="q" placeholder="지원자명 또는 접수번호" />
          <button v-if="isQ" type="button" class="btn btn-sm" :aria-pressed="onlyCheck" :class="onlyCheck ? 'border-ink bg-sunken' : ''" :disabled="!summary?.check && !onlyCheck" title="질문이 정상적으로 만들어지지 않은 지원자만 봅니다" @click="onlyCheck = !onlyCheck">확인 필요만<span v-if="summary?.check" class="tabular-nums">{{ summary.check }}</span></button>
          <span v-if="!failed" class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ list.total }}명</span>
        </div>

        <!-- 읽지 못했으면 "없습니다"가 아니라 읽지 못했다고 적는다 -->
        <LoadFailed v-if="failed" title="지원자 목록을 불러오지 못했습니다" @retry="reload" />
        <template v-else-if="list.items.length">
          <table class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[140px] whitespace-nowrap">지원자</th>
                <th class="th w-[70px] whitespace-nowrap">유형</th>
                <th class="th w-[160px] whitespace-nowrap">지원 직군</th>
                <template v-if="!isQ">
                  <th class="th w-[100px] whitespace-nowrap">전공계열</th>
                  <th class="th whitespace-nowrap">올라온 정보</th>
                </template>
                <th v-else class="th whitespace-nowrap">질문</th>
                <th class="th w-9" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in list.items" :key="a.applicantNo" class="row-line cursor-pointer" tabindex="0" :title="a.closed ? `${closedTip(a)} · 눌러서 사전 리포트와 면접 질문 보기` : '눌러서 사전 리포트와 면접 질문 보기'" @click="open(a)" @keydown.enter="open(a)">
                <!-- 확인이 필요한 줄은 왼쪽 세로선으로 표시한다(정상인 줄은 선이 없다) -->
                <td class="td border-l-2" :class="isQ && a.questionState === 'CHECK' ? 'border-l-bad' : 'border-l-transparent'">
                  <span class="flex items-center gap-1 whitespace-nowrap font-semibold">{{ a.name }}<Lock v-if="a.closed" :size="12" class="shrink-0 text-faint" :aria-label="closedTip(a)" /></span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span>
                </td>
                <td class="td whitespace-nowrap">{{ typeName(a.applicantType) }}</td>
                <td class="td">
                  <span class="block max-w-[150px] truncate" :title="a.jobCategory">{{ a.jobCategory }}</span>
                  <span class="block max-w-[150px] truncate text-[0.84rem] text-faint" :title="`${a.applyDivision} · ${a.jobGroup}`">{{ a.applyDivision }} · {{ a.jobGroup }}</span>
                </td>
                <template v-if="!isQ">
                <td class="td">
                  <span class="block whitespace-nowrap">{{ a.majorField }}</span>
                  <span class="block text-[0.84rem] text-faint">{{ a.finalEducation }}</span>
                </td>
                <td class="td whitespace-nowrap text-[0.86rem] tabular-nums" :title="infoSummary(a).title">
                  <!-- 모두 있는 줄(대부분)은 한 줄로 조용히. 빠진 것이 있는 줄만 두 줄 -->
                  <span v-if="!infoSummary(a).missing.length" class="block text-faint">모두 있음</span>
                  <template v-else>
                    <span class="block text-sub">{{ infoSummary(a).have }} / {{ infoSummary(a).all }}가지</span>
                    <span class="block text-[0.82rem] text-faint">{{ infoSummary(a).missing.length }}가지 없음</span>
                  </template>
                </td>
                </template>
                <td v-else class="td">
                  <QuestionResultBadges :items="a.questions" />
                  <span v-if="a.questionState === 'CHECK'" class="mt-1 flex items-start gap-2">
                    <button v-if="!closed" type="button" class="btn btn-sm h-7 shrink-0 px-2 text-[0.82rem]" :disabled="busy" :title="neverMade(a) ? '눌러서 이 지원자의 질문과 사전 리포트를 만듭니다' : `${reasonOf(a)} 눌러서 확인이 필요한 면접 종류의 질문을 다시 만듭니다`" @click.stop="regenerateRow(a)"><RefreshCw :size="13" />{{ neverMade(a) ? '질문 만들기' : '다시 만들기' }}</button>
                    <!-- "만들기 전"은 배지가 이미 말한다. 까닭을 또 적으면 좁은 칸에서 줄이 여러 번 꺾여 줄이 높아진다 -->
                    <span v-if="reasonOf(a) && !neverMade(a)" class="min-w-0 pt-1 text-[0.82rem] leading-snug text-sub">{{ reasonOf(a) }}</span>
                  </span>
                </td>
                <td class="td text-faint"><ChevronRight :size="17" /></td>
              </tr>
            </tbody>
          </table>
          <Pager v-model:page="page" :size="SIZE" :total="list.total" unit="명" />
        </template>
        <template v-else-if="loaded">
          <EmptyState v-if="total && onlyCheck && !q && !type && !division" title="확인이 필요한 지원자가 없습니다" hint="모든 지원자의 질문이 정상적으로 만들어졌습니다.">
            <template #icon><CircleCheckBig :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="total" title="찾는 지원자가 없습니다" hint="유형과 지원부문, 지원자명을 다시 확인해 주세요.">
            <template #icon><Users :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="isQ" title="아직 지원자가 없습니다" :hint="closed ? '마감한 채용 시즌이라 지원자 파일을 올릴 수 없습니다.' : '지원자 파일을 올리면 밤 자동 생성이 질문을 만듭니다.'">
            <template #icon><ListChecks :size="22" /></template>
            <button type="button" class="btn" @click="goApplicants"><Users :size="16" />지원자 탭으로</button>
          </EmptyState>
          <EmptyState v-else title="등록된 지원자가 없습니다" :hint="closed ? '마감한 채용 시즌이라 지원자 파일을 올릴 수 없습니다.' : baseMissing ? '기본사항 파일을 올려야 지원자가 목록에 나옵니다.' : '지원자 파일 올리기를 눌러 엑셀 파일 8개를 올려 주세요.'">
            <template #icon><Users :size="22" /></template>
            <button type="button" class="btn" :disabled="closed" @click="openUpload"><Upload :size="16" />지원자 파일 올리기</button>
          </EmptyState>
        </template>
        <p v-if="!failed && list.items.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
          <template v-if="isQ">‘질문’은 면접 종류마다 만들어진 질문의 수입니다. 확인이 필요한 지원자는 왼쪽에 빨간 선이 있고, 그 줄에서 바로 다시 만들 수 있습니다. 지원자를 누르면 사전 리포트와 질문이 보입니다.</template>
          <template v-else>기본사항 파일에 있는 지원자가 목록에 나옵니다. ‘올라온 정보’는 나머지 일곱 파일 가운데 그 지원자의 줄이 있는 파일의 수입니다(마우스를 올리면 줄 수가 보입니다). 지원자를 누르면 사전 리포트와 질문이 보입니다.</template>
        </p>
      </section>

      <div class="flex flex-col gap-4">
      <QuestionStatusCard v-if="isQ" :summary="summary" :night="night" :night-failed="nightFailed" />
      <section v-else class="card">
        <CardHead :icon="Upload" title="지원자 파일"><span v-if="files" class="text-[0.86rem] tabular-nums text-faint">{{ uploadedCount }} / {{ files.items.length }}개</span></CardHead>
        <div v-if="files" class="space-y-3 p-4">
          <p class="flex items-center gap-2 text-[0.95rem]">
            <template v-if="uploadedCount === files.items.length"><CircleCheckBig :size="17" class="text-ok" />파일 8개를 모두 올렸습니다</template>
            <template v-else-if="uploadedCount"><TriangleAlert :size="17" class="text-warn" />파일 {{ files.items.length - uploadedCount }}개를 아직 올리지 않았습니다</template>
            <template v-else><CircleOff :size="17" class="text-faint" />아직 올린 파일이 없습니다</template>
          </p>
          <p class="help-note text-[0.86rem] leading-relaxed text-sub">신입 지원자 정보는 엑셀 파일 8개로 받습니다. 파일 하나가 정보 하나입니다. 지원자는 접수번호로 찾습니다.</p>
          <ul class="divide-y divide-line rounded-md bg-sunken text-[0.88rem]">
            <li v-for="t in files.items" :key="t.table" class="flex items-center justify-between gap-3 px-3 py-2">
              <span class="font-semibold" :class="t.upload ? '' : 'text-faint'">{{ t.name }}</span>
              <span v-if="t.upload" class="min-w-0 truncate text-right tabular-nums text-sub">{{ [mdhm(t.upload.uploadedAt), t.upload.uploadedBy].filter(Boolean).join(' · ') }}</span>
              <span v-else class="text-faint">올리지 않음</span>
            </li>
          </ul>
          <p v-if="baseMissing" class="flex items-start gap-2 text-[0.84rem] leading-snug text-warn"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />기본사항 파일이 없어 지원자가 목록에 나오지 않습니다. 기본사항을 올려 주세요.</p>
          <p v-else-if="files.orphanRows" class="flex items-start gap-2 text-[0.84rem] leading-snug text-warn"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />기본사항에 없는 접수번호의 줄이 {{ files.orphanRows }}개 있습니다. 그 줄은 어느 지원자에게도 붙지 않습니다.</p>
          <p class="help-note text-[0.78rem] leading-snug text-faint">같은 정보의 파일을 다시 올리면 파일에 든 유형(공채 · 인턴 · 장학생)의 지원자 줄이 새 파일의 내용으로 바뀝니다. 파일에 없는 유형의 줄과 다른 정보는 그대로입니다.</p>
        </div>
      </section>
      </div>
    </div>

    <ExcelUploadDialog
      v-if="dialog"
      title="지원자 파일 올리기"
      :kinds="kinds"
      hint="파일 8개를 한 번에 고를 수 있습니다 · 파일 하나가 정보 하나 · 첫 행은 열 이름"
      :notes="['모든 파일은 접수번호로 이어집니다. 기본사항에 있는 지원자가 목록에 나옵니다.', '파일의 유형 값(공채 · 인턴 · 장학생)을 읽어 그 유형 지원자의 줄만 바꿉니다. 파일에 없는 유형의 줄은 그대로 둡니다.', '여덟 개를 한 번에 올리지 않아도 됩니다. 빠진 정보는 나중에 그 파일만 올리면 됩니다.']"
      by-file-type
      :upload="upload"
      @uploaded="uploaded"
      @close="dialog = false"
    />

    <QuestionExportDialog v-if="exportOpen" @close="exportOpen = false" />
    <RegenerateAllDialog v-if="regenOpen" :count="summary?.check || 0" :fresh="fresh" :submit="regenerateAll" @close="regenOpen = false" />

    <ApplicantQuestionDialog
      v-if="openId"
      :detail="detail"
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
  </div>
</template>
