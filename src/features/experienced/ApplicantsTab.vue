<script setup>
// 경력 > 지원자 · 질문: 채용 시스템에서 API로 지원자 정보를 가져오고, 가져온 지원자를 목록으로 본다.
// 신입의 지원자 · 질문 탭(features/newgrad/ApplicantsTab.vue)과 같은 구성이다: 왼쪽 목록 + 오른쪽 380px 카드.
// 다른 점: 엑셀 파일을 올리지 않는다. "지원자 정보 가져오기"를 누르면 서버가 채용 시스템을 불러 지원자 정보(지원자 기본 ~ 지원동기, 첨부파일)를 채운다. 면접 일정도 함께 들어온다(면접 일정 탭).
// 목록에서 지원자마다 면접 질문이 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만든다. 지원자를 누르면 사전 리포트와 만들어진 질문이 팝업으로 뜬다(2026-11-27 사용자 요청).
// 질문은 화면에서 만들지 않는다. 정해진 때에 도는 자동 작업이 한꺼번에 만들고, 이 화면은 결과만 본다. 신입 탭과 같은 부품을 쓴다.
// 첨부파일(2026-11-27 사용자 요청): 채용 시스템은 원본(워드 · PPT · PDF · 이미지 등)을 넘겨주고 우리 시스템이 글자를 뽑는다. 순서는 가져오기 → 추출 → 사전 리포트 → 질문이다. 목록의 "첨부파일" 칸에서 제대로 뽑혔는지 보고,
//   확인이 필요한 지원자를 한꺼번에 다시 추출한다. 파일마다 뽑힌 글을 읽고 다시 추출하는 것은 지원자 팝업의 "첨부파일"에서 한다. 신입에는 없다(엑셀로 올린다).
// 2026-11-29 사용자 지시: (1) 읽지 못했으면 "가져온 지원자가 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 주고, 그동안 "지원자 정보 가져오기"를 잠근다(읽지 못한 채로 가져오기가 돌던 것을 막는다).
//   (2) 여러 명의 질문을 한꺼번에 다시 만들기 · 첨부파일을 한꺼번에 다시 추출하기 전에 한 번 묻는다(되돌릴 수 없다). 묻는 것은 이 탭이 한다(lib/question-check.js 는 그대로다).
//   (3) "마지막으로 가져온 때"를 위쪽 숫자 줄에도 적는다(1366 화면에서는 오른쪽 카드가 목록 아래에 있다).
// [디자인 시안 2026-11-29] 위쪽 숫자 줄을 둘로 나눴다: 확인이 필요한 수만 크게(빨간 왼쪽 세로선) 두고 그 옆에 그것을 고치는 단추를 붙였다. 나머지 숫자는 작은 한 줄로 낮췄다. 확인이 필요한 지원자의 줄에는 왼쪽 세로선을 그었다. 동작과 데이터는 그대로다.
// 2026-12-05 새 DB 구상(API 명세 11.2 · 11.3)에 맞췄다:
//   - 가져오기는 **새 지원자만** 받는다. 이미 있는 지원자의 정보 · 첨부파일은 다시 받지 않고, 면접 일정만 가져올 때마다 갱신한다. 오른쪽 카드에 마지막 가져오기의 결과(받음 · 새로 받음 · 건너뜀)와 새로 받은 지원자를 적는다.
//   - 가져오기는 한 번에 하나만 돈다. 다른 사람이 가져오는 중이면(running · 409 IMPORT_RUNNING) 단추를 잠그고 끝날 때까지 3초마다 다시 읽는다. 마지막 가져오기가 실패했으면(lastFailure) 까닭을 적는다.
//   - 유형은 서버가 학력 · 근무경력으로 정한다. 정하지 못한 지원자는 "유형 없음"이고 질문과 사전 리포트를 만들지 않는다.
import { computed, onMounted, ref, watch } from 'vue'
import { ChevronRight, CircleCheckBig, CircleOff, DatabaseZap, Lock, RefreshCw, ScanText, TriangleAlert, Users } from 'lucide-vue-next'
import ExperiencedHead from './ExperiencedHead.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import SearchBox from '@/components/SearchBox.vue'
import Pager from '@/components/Pager.vue'
import QuestionResultBadges from '@/components/QuestionResultBadges.vue'
import QuestionStatusCard from '@/components/QuestionStatusCard.vue'
import ApplicantQuestionDialog from '@/components/ApplicantQuestionDialog.vue'
import AttachmentBadge from '@/components/AttachmentBadge.vue'
import AttachmentStatusCard from './AttachmentStatusCard.vue'
import { experiencedApi } from '@/api/index.js'
import { neverMade, useQuestionCheck } from '@/lib/question-check.js'
import { usePolling } from '@/lib/poll.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm } from '@/lib/format.js'
import { APPLICANT_TYPE, codeOptions, labelOf } from '@/lib/labels.js'


const ui = useUi()
const sync = ref(null) // { items[{ table, name, rows }], lastSync, applicantCount, results[{ applicantId, name, result, applicantType }](새로 받은 지원자만), lastFailure, running }
const list = ref({ items: [], total: 0 })
const loaded = ref(false)
const failed = ref(false) // 가져온 정보나 지원자 목록을 읽지 못했다
const syncing = ref(false)
const q = ref('')
const type = ref('')
const page = ref(0)
const SIZE = 50

// 유형 없음(NONE): 학력 · 근무경력으로 유형을 정할 수 없는 지원자(명세 11.2. 2026-12-06)
// 유형 고르기: 경력 유형 넷(값은 고정), 코드 표의 이름 · 순서 · 사용 여부를 따른다(2026-12-06 codes.md 0.1절)
const TYPE_TABS = computed(() => [{ value: '', label: '전체' }, ...codeOptions(APPLICANT_TYPE, { keys: ['PHD', 'CAREER', 'CAREER_PHD', 'CAREER_MASTER'], keep: type.value }), { value: 'NONE', label: '유형 없음' }])

// ---- 면접 질문: 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만든다(lib/question-check.js) ----
const { summary, attachmentSummary, onlyCheck, busy, openId, detail, openIndex, open, close, prev, next, regenerateRow, regenerateOne, regeneratePicked, regenerateBrief, regenerateCheck, reextractOne, reextractCheck } = useQuestionCheck({
  list, loadList, idOf: (a) => a.applicantId,
  api: {
    detail: experiencedApi.applicant, regenerate: experiencedApi.regenerateQuestions, regenerateBrief: experiencedApi.regenerateBrief, regenerateCheck: experiencedApi.regenerateCheckQuestions,
    reextract: experiencedApi.reextractAttachments, reextractCheck: experiencedApi.reextractCheckAttachments,
  },
})
// "확인 필요만"은 질문이나 첨부파일에 확인이 필요한 지원자를 함께 거른다
// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function loadList() {
  const my = ++listSeq
  const r = await experiencedApi.applicants({ q: q.value.trim(), applicantType: type.value, needsCheck: onlyCheck.value ? 'Y' : '', page: page.value, size: SIZE })
  if (my === listSeq) list.value = r
}
const checkCount = computed(() => list.value.checkCount || 0)
async function reload() {
  try {
    // 2026-12-07: 가져온 정보와 지원자 목록을 차례로가 아니라 함께 읽는다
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
// 검색 · 유형 · "확인 필요만"을 바꾸면 첫 쪽부터 다시 읽는다. 지원부서로 거르는 고르기는 지웠다(2026-11-27 사용자 지시). 지원부서는 목록의 칸에서 본다
watch([q, type, () => onlyCheck.value], () => {
  page.value = 0
  readList()
})
watch(page, readList)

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
    // 새 지원자만 받는다. 이미 있는 지원자는 건너뛰고, 면접 일정만 갱신한다(면접일이 지났거나 시작한 일정은 그대로 둔다)
    ui.toast(`지원자 정보를 가져왔습니다. 받은 지원자 ${s.applicants}명 가운데 새 지원자 ${s.added}명${(s.skipped ?? s.existing) ? `, 이미 있는 ${s.skipped ?? s.existing}명은 건너뜀` : ''}. 면접 일정 ${s.interviews}건.${s.untyped ? ` 유형을 정하지 못한 지원자가 ${s.untyped}명 있습니다.` : ''}${s.scheduleAlerts ? ` 맞추지 못한 면접 일정이 ${s.scheduleAlerts}건 있습니다(면접 일정 탭).` : ''}`, s.untyped || s.scheduleAlerts ? 'warn' : 'ok')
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
// 마지막 가져오기에서 새로 받은 지원자(오른쪽 카드에 적는다)
const newcomers = computed(() => (sync.value?.results || []).filter((x) => x.result === 'NEW'))
// 2026-12-07: 명단은 펼쳤을 때만 그리고, 처음 50명까지만 적는다(많으면 느리다)
const NEWCOMERS_MAX = 50
const newcomersOpen = ref(false)
const typeLabel = (t) => (t ? labelOf(APPLICANT_TYPE, t) : '유형 없음')

const educationOf = (a) => (a.finalEducation ? `${a.finalEducation.level}${a.finalEducation.integratedPhd ? '(석박사통합)' : ''} · ${a.finalEducation.majorName}` : '')
// 지원자마다 가져온 정보: [이름, 줄 수]
const infoOf = (a) => [['학력', a.counts.education], ['근무', a.counts.work], ['연구', a.counts.research], ['어학 · 자격', a.counts.certificate], ['활동', a.counts.activity], ['첨부', a.counts.attachment]]

// 위쪽의 작은 숫자 줄: 손볼 것이 아닌 숫자. 확인이 필요한 수는 그 왼쪽에 따로 크게 보여 준다
const stats = computed(() => [
  { label: '지원자', value: summary.value?.total ?? 0, unit: '명' },
  { label: '질문 정상', value: summary.value?.ok ?? 0, unit: '명' },
  ...(summary.value?.running ? [{ label: '질문 만드는 중', value: summary.value.running, unit: '명', tone: 'text-brand' }] : []),
  ...(attachmentSummary.value?.running ? [{ label: '첨부파일 추출 중', value: attachmentSummary.value.running, unit: '명', tone: 'text-brand' }] : []),
  ...(sync.value?.lastSync ? [{ label: '마지막으로 가져온 때', value: mdhm(sync.value.lastSync.at), unit: '' }] : []),
])
// ---- 한꺼번에 하는 일은 먼저 묻는다: 'regen'(질문 다시 만들기) | 'reextract'(첨부파일 다시 추출) ----
const bulk = ref('')
function confirmBulk() {
  const kind = bulk.value
  bulk.value = ''
  // 실패는 question-check 가 알림으로 띄운다
  if (kind === 'regen') regenerateCheck().catch(() => {})
  else reextractCheck()
}
// 이 줄의 지원자에게 손볼 것이 있는가(질문이나 첨부파일). 줄의 왼쪽 세로선에 쓴다
const needsCheck = (a) => a.questionState === 'CHECK' || !!a.attachments?.check
// 확인이 필요한 면접 종류의 까닭(첫 번째 것)
const reasonOf = (a) => a.questions.find((x) => x.check)?.reason || ''
// 정보 가운데 줄이 있는 것의 수와 없는 것의 이름
const infoSummary = (a) => {
  const all = infoOf(a)
  const missing = all.filter((x) => !x[1]).map((x) => x[0])
  return { have: all.length - missing.length, all: all.length, missing, title: `${all.map((x) => `${x[0]} ${x[1]}`).join(' · ')}${missing.length ? ` (없음: ${missing.join(', ')})` : ''}` }
}
</script>

<template>
  <div class="space-y-4">
    <ExperiencedHead tab="applicants">
      <template #actions>
        <button class="btn" :class="{ 'btn-primary': loaded && !failed && !total }" :disabled="!sync || importing || failed" :title="failed ? '지금 내용을 읽지 못했습니다. 먼저 다시 읽어 주세요' : '채용 시스템에서 새 지원자와 면접 일정을 가져옵니다. 이미 있는 지원자의 정보는 다시 받지 않습니다'" @click="runSync">
          <RefreshCw :size="16" :class="{ 'animate-spin': importing }" />{{ importing ? '가져오는 중…' : '지원자 정보 가져오기' }}
        </button>
      </template>
    </ExperiencedHead>

    <!-- 손볼 것(확인 필요)만 크게, 그것을 고치는 단추를 바로 옆에. 나머지 숫자는 오른쪽의 작은 한 줄 -->
    <div v-if="total && !failed" class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div v-if="summary?.check || attachmentSummary?.check" class="flex flex-wrap items-end gap-x-10 gap-y-3 border-l-2 border-bad pl-3.5">
        <div v-if="summary?.check" class="flex items-end gap-3">
          <div>
            <p class="text-[0.78rem] font-semibold text-faint">질문 확인 필요</p>
            <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em] text-bad">{{ summary.check }}명</p>
          </div>
          <button type="button" class="btn btn-sm" :disabled="busy" title="질문이 정상적으로 만들어지지 않은 지원자 모두의 질문을 다시 만듭니다" @click="bulk = 'regen'"><RefreshCw :size="15" />질문 {{ summary.check }}명 다시 만들기</button>
        </div>
        <div v-if="attachmentSummary?.check" class="flex items-end gap-3">
          <div>
            <p class="text-[0.78rem] font-semibold text-faint">첨부파일 확인 필요</p>
            <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em] text-bad">{{ attachmentSummary.check }}명</p>
          </div>
          <button type="button" class="btn btn-sm" :disabled="busy" title="첨부파일의 글자가 제대로 추출되지 않은 지원자 모두의 첨부파일을 다시 추출합니다" @click="bulk = 'reextract'"><ScanText :size="15" />첨부파일 {{ attachmentSummary.check }}명 다시 추출</button>
        </div>
      </div>
      <p v-else-if="summary" class="flex items-center gap-2 border-l-2 border-ok pl-3.5 text-[0.95rem]"><CircleCheckBig :size="17" class="shrink-0 text-ok" />확인이 필요한 지원자가 없습니다</p>
      <dl class="ml-auto flex flex-wrap gap-y-1">
        <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0 last:pr-0">
          <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums" :class="s.tone || ''">{{ s.value }}{{ s.unit }}</dd>
        </div>
      </dl>
    </div>

    <!-- 목록의 열이 넓어 화면이 1400px보다 좁으면 오른쪽 카드를 목록 아래로 내린다(좁은 칸에서 표가 찌그러지지 않게) -->
    <div class="grid items-start gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_380px]">
      <section class="card min-w-0">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <!-- 유형은 셀렉트 박스로 고르고 찾기 칸 앞에 둔다(목업 2026-12-03 사용자 결정 "유형도 셀렉트 방식으로". 2026-12-09 옮김) -->
          <select v-model="type" class="input h-9 w-[150px] shrink-0" aria-label="유형">
            <option v-for="t in TYPE_TABS" :key="t.value || 'all'" :value="t.value">{{ t.value ? t.label : '유형 전체' }}</option>
          </select>
          <SearchBox v-model="q" placeholder="이름 또는 지원자ID" style="width: 170px" />
          <button type="button" class="btn btn-sm" :aria-pressed="onlyCheck" :class="onlyCheck ? 'border-ink bg-sunken' : ''" :disabled="!checkCount && !onlyCheck" title="질문이나 첨부파일에 확인이 필요한 지원자만 봅니다" @click="onlyCheck = !onlyCheck">확인 필요만<span v-if="checkCount" class="tabular-nums text-bad">{{ checkCount }}</span></button>
          <span v-if="!failed" class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ list.total }}명</span>
        </div>

        <!-- 읽지 못했으면 "없습니다"가 아니라 읽지 못했다고 적는다. 이 상태에서는 가져오기 단추도 잠근다 -->
        <LoadFailed v-if="failed" title="지원자 목록을 불러오지 못했습니다" @retry="reload" />
        <template v-else-if="list.items.length">
          <table class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[128px] whitespace-nowrap border-l-2 border-transparent">지원자</th>
                <th class="th w-[140px] whitespace-nowrap">유형 · 지원부서</th>
                <th class="th w-[136px] whitespace-nowrap">학력 · 대표 경력</th>
                <th class="th w-[88px] whitespace-nowrap">가져온 정보</th>
                <th class="th w-[76px] whitespace-nowrap">첨부파일</th>
                <th class="th whitespace-nowrap">질문</th>
                <th class="th w-9" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="a in list.items" :key="a.applicantId" class="row-line cursor-pointer" tabindex="0" :title="a.closed ? `${closedTip(a)}. 눌러서 사전 리포트와 면접 질문, 첨부파일 보기` : '눌러서 사전 리포트와 면접 질문, 첨부파일 보기'" @click="open(a)" @keydown.enter="open(a)">
                <!-- 손볼 것이 있는 지원자는 왼쪽 세로선으로 표시한다(무엇인지는 첨부파일 · 질문 칸의 배지가 말한다) -->
                <td class="td border-l-2" :class="needsCheck(a) ? 'border-bad' : 'border-transparent'">
                  <span class="flex items-center gap-1 whitespace-nowrap font-semibold">{{ a.name }}<Lock v-if="a.closed" :size="12" class="shrink-0 text-faint" :aria-label="closedTip(a)" /></span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ a.applicantId }}</span>
                </td>
                <td class="td">
                  <span v-if="a.applicantType" class="block whitespace-nowrap">{{ labelOf(APPLICANT_TYPE, a.applicantType) }}</span>
                  <span v-else class="block whitespace-nowrap font-semibold text-warn" title="학력(졸업한 학위)과 근무경력으로 유형을 정하지 못했습니다. 맞는 면접 종류가 없어 질문과 사전 리포트를 만들지 않습니다.">유형 없음</span>
                  <span class="block max-w-[116px] truncate text-[0.84rem] text-faint" :title="a.applyDeptName">{{ a.applyDeptName }}</span>
                </td>
                <td class="td">
                  <span v-if="a.finalEducation" class="block max-w-[112px] truncate" :title="educationOf(a)">{{ educationOf(a) }}</span>
                  <span v-else class="block text-[0.86rem] text-faint">학력 없음</span>
                  <span v-if="a.mainCareer" class="block max-w-[112px] truncate text-[0.84rem] text-faint" :title="`${a.mainCareer.companyName} · ${a.mainCareer.jobDuty}`">{{ a.mainCareer.companyName }} · {{ a.mainCareer.jobDuty }}{{ a.mainCareer.employed ? ' (재직 중)' : '' }}</span>
                  <span v-else class="block text-[0.84rem] text-faint">근무경력 없음</span>
                </td>
                <td class="td whitespace-nowrap text-[0.86rem] tabular-nums" :title="infoSummary(a).title">
                  <span class="block text-sub">{{ infoSummary(a).have }} / {{ infoSummary(a).all }}가지</span>
                  <span class="block text-[0.82rem] text-faint">{{ infoSummary(a).missing.length ? `${infoSummary(a).missing.length}가지 없음` : '모두 있음' }}</span>
                </td>
                <td class="td"><AttachmentBadge :info="a.attachments" /></td>
                <td class="td">
                  <QuestionResultBadges :items="a.questions" />
                  <button v-if="a.questionState === 'CHECK'" type="button" class="btn btn-sm mt-1 h-7 px-2 text-[0.82rem]" :disabled="busy" :title="neverMade(a) ? '눌러서 이 지원자의 질문과 사전 리포트를 만듭니다' : `${reasonOf(a)} 눌러서 확인이 필요한 면접 종류의 질문을 다시 만듭니다`" @click.stop="regenerateRow(a)"><RefreshCw :size="13" />{{ neverMade(a) ? '질문 만들기' : '다시 만들기' }}</button>
                </td>
                <td class="td text-faint"><ChevronRight :size="17" /></td>
              </tr>
            </tbody>
          </table>
          <Pager v-model:page="page" :size="SIZE" :total="list.total" unit="명" />
        </template>
        <template v-else-if="loaded">
          <EmptyState v-if="total && onlyCheck && !q && !type" title="확인이 필요한 지원자가 없습니다" hint="모든 지원자의 질문이 정상적으로 만들어졌고, 첨부파일의 글자도 모두 추출됐습니다.">
            <template #icon><CircleCheckBig :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="total" title="찾는 지원자가 없습니다" hint="이름이나 지원자ID, 유형을 다시 확인해 주세요.">
            <template #icon><Users :size="22" /></template>
          </EmptyState>
          <EmptyState v-else title="가져온 지원자가 없습니다" hint="지원자 정보 가져오기를 눌러 채용 시스템에서 경력 지원자 정보를 가져와 주세요.">
            <template #icon><Users :size="22" /></template>
            <button type="button" class="btn btn-primary" :disabled="importing" @click="runSync"><RefreshCw :size="16" :class="{ 'animate-spin': importing }" />{{ importing ? '가져오는 중…' : '지원자 정보 가져오기' }}</button>
          </EmptyState>
        </template>
        <p v-if="!failed && list.items.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">‘지원자 기본’에 있는 지원자가 목록에 나옵니다. ‘가져온 정보’는 학력 · 근무 · 연구 · 어학 · 자격 · 활동 · 첨부 여섯 가지 가운데 그 지원자의 줄이 있는 정보의 수입니다(마우스를 올리면 줄 수가 보입니다). 대표 경력은 근무경력 가운데 대표경력으로 표시된 줄입니다. ‘첨부파일’은 글자를 추출한 첨부파일의 수이고, 잘못 추출된 파일이 있으면 ‘확인 n’으로 나옵니다. ‘질문’은 면접 종류마다 만들어진 질문의 수이고, 지원자를 누르면 사전 리포트와 질문, 첨부파일에서 추출된 글이 보입니다.</p>
      </section>

      <div class="flex flex-col gap-4">
      <QuestionStatusCard v-if="total" :summary="summary" />
      <AttachmentStatusCard v-if="total" :summary="attachmentSummary" />
      <section class="card">
        <CardHead :icon="DatabaseZap" title="가져온 지원자 정보"><span v-if="sync" class="text-[0.86rem] tabular-nums text-faint">{{ sync.items.length }}가지</span></CardHead>
        <div v-if="sync" class="space-y-3 p-4">
          <p class="flex items-center gap-2 text-[0.95rem]">
            <template v-if="importing"><RefreshCw :size="17" class="animate-spin text-brand" />채용 시스템에서 가져오는 중입니다…</template>
            <template v-else-if="sync.lastSync"><CircleCheckBig :size="17" class="text-ok" />지원자 {{ sync.applicantCount }}명의 정보를 가져왔습니다</template>
            <template v-else><CircleOff :size="17" class="text-faint" />아직 가져온 적이 없습니다</template>
          </p>
          <!-- 가장 최근의 가져오기가 실패했다: 아무것도 바뀌지 않았다(서버가 모두 되돌린다) -->
          <p v-if="sync.lastFailure && !importing" class="flex items-start gap-2 border-l-2 border-bad pl-3 text-[0.86rem] leading-snug text-bad"><TriangleAlert :size="15" class="mt-0.5 shrink-0" /><span>{{ mdhm(sync.lastFailure.at) }}의 가져오기({{ sync.lastFailure.by }})가 실패했습니다: {{ sync.lastFailure.reason }} 바뀐 것은 없습니다. 다시 가져와 주세요.</span></p>
          <p class="help-note text-[0.86rem] leading-relaxed text-sub">경력 지원자 정보는 엑셀로 올리지 않고 채용 시스템에서 가져옵니다. 면접 일정도 함께 들어옵니다. 지원자는 지원자ID로 찾습니다.</p>
          <ul class="divide-y divide-line rounded-md bg-sunken text-[0.88rem]">
            <li v-for="t in sync.items" :key="t.table" class="flex items-center justify-between gap-3 px-3 py-2">
              <span class="font-semibold" :class="sync.lastSync ? '' : 'text-faint'">{{ t.name }}</span>
              <span v-if="sync.lastSync" class="tabular-nums text-sub">{{ t.rows.toLocaleString() }}건</span>
              <span v-else class="text-faint">가져오지 않음</span>
            </li>
          </ul>
          <!-- 마지막 가져오기의 결과: 받은 지원자 가운데 새로 받은 수와 건너뛴 수 -->
          <div v-if="sync.lastSync" class="space-y-1.5 border-t border-line pt-3 text-[0.86rem]">
            <p class="tabular-nums text-sub">마지막으로 가져온 때 {{ mdhm(sync.lastSync.at) }} · {{ sync.lastSync.by }}</p>
            <p class="tabular-nums">받은 지원자 <b>{{ sync.lastSync.applicants }}명</b> · 새로 받음 <b :class="sync.lastSync.added ? 'text-brand' : ''">{{ sync.lastSync.added }}명</b> · 이미 있어 건너뜀 {{ sync.lastSync.skipped ?? sync.lastSync.existing }}명</p>
            <p class="tabular-nums text-sub">새 첨부파일 {{ sync.lastSync.attachments }}개 · 면접 일정 {{ sync.lastSync.interviews }}건<template v-if="sync.lastSync.kept"> · 면접일이 지나 일정을 그대로 둔 지원자 {{ sync.lastSync.kept }}명</template></p>
            <p v-if="sync.lastSync.untyped" class="flex items-start gap-2 leading-snug text-warn"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />새로 받은 지원자 가운데 {{ sync.lastSync.untyped }}명은 유형을 정하지 못했습니다. 그 지원자의 질문과 사전 리포트는 만들지 않습니다.</p>
            <p v-if="sync.lastSync.scheduleAlerts" class="flex items-start gap-2 leading-snug text-warn"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />면접 종류에 맞추지 못한 면접 일정이 {{ sync.lastSync.scheduleAlerts }}건 있습니다. 면접 일정 탭에서 확인해 주세요.</p>
            <details v-if="newcomers.length" class="rounded-md bg-sunken px-3 py-2" :open="newcomersOpen" @toggle="newcomersOpen = $event.target.open">
              <summary class="cursor-pointer font-semibold text-sub">새로 받은 지원자 {{ newcomers.length }}명</summary>
              <ul v-if="newcomersOpen" class="mt-1.5 max-h-[220px] space-y-1 overflow-y-auto">
                <li v-for="n in newcomers.slice(0, NEWCOMERS_MAX)" :key="n.applicantId" class="flex items-baseline justify-between gap-2"><span class="min-w-0 truncate"><b class="font-semibold">{{ n.name }}</b> <span class="text-[0.82rem] tabular-nums text-faint">{{ n.applicantId }}</span></span><span class="shrink-0 text-[0.82rem]" :class="n.applicantType ? 'text-sub' : 'font-semibold text-warn'">{{ typeLabel(n.applicantType) }}</span></li>
                <li v-if="newcomers.length > NEWCOMERS_MAX" class="text-[0.82rem] tabular-nums text-faint">외 {{ newcomers.length - NEWCOMERS_MAX }}명</li>
              </ul>
            </details>
          </div>
          <!-- 지금 목록의 유형 없음 · 30일이 지나 숨긴 지원자(명세 11.2. 2026-12-06) -->
          <p v-if="sync.untypedCount" class="flex items-start gap-2 border-l-2 border-warn pl-3 text-[0.86rem] leading-snug text-warn"><TriangleAlert :size="15" class="mt-0.5 shrink-0" /><span>유형을 정할 수 없는 지원자 {{ sync.untypedCount }}명이 있습니다. 질문과 사전 리포트를 만들지 않습니다. 목록의 유형에서 ‘유형 없음’으로 볼 수 있습니다.</span></p>
          <p v-if="sync.hiddenCount" class="text-[0.84rem] leading-snug text-sub">마지막 면접일에서 30일이 지난 지원자 {{ sync.hiddenCount }}명은 목록에서 뺐습니다(지우지는 않았습니다).</p>
          <p class="help-note text-[0.78rem] leading-snug text-faint">가져올 때 새 지원자만 받습니다. 이미 있는 지원자의 정보와 첨부파일은 다시 받지 않아, 채용 시스템에서 나중에 고친 내용은 들어오지 않습니다. 면접 일정은 가져올 때마다 갱신하고, 면접일이 지났거나 시작한 일정은 그대로 둡니다. 이 화면에서는 지원자 정보를 고치지 않습니다.</p>
        </div>
      </section>
      </div>
    </div>

    <ApplicantQuestionDialog
      v-if="openId"
      :detail="detail"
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
      @reextract="reextractOne"
      @close="close"
    />

    <ConfirmDialog v-if="bulk === 'regen'" :title="`질문 ${summary?.check || 0}명 다시 만들기`" confirm-label="다시 만들기" @confirm="confirmBulk" @cancel="bulk = ''">
      <p>질문이 정상적으로 만들어지지 않은 지원자 <b class="tabular-nums text-ink">{{ summary?.check || 0 }}명</b>의 질문과 사전 리포트를 지금 다시 만듭니다.</p>
      <p>지금 있는 질문은 새 질문으로 바뀌고 <b class="text-ink">되돌릴 수 없습니다.</b> 지원자가 많으면 다 만드는 데 시간이 걸립니다.</p>
    </ConfirmDialog>
    <ConfirmDialog v-if="bulk === 'reextract'" :title="`첨부파일 ${attachmentSummary?.check || 0}명 다시 추출`" confirm-label="다시 추출" @confirm="confirmBulk" @cancel="bulk = ''">
      <p>첨부파일의 글자가 제대로 추출되지 않은 지원자 <b class="tabular-nums text-ink">{{ attachmentSummary?.check || 0 }}명</b>의 첨부파일을 지금 다시 추출합니다.</p>
      <p>앞에 추출한 글은 새로 추출한 글로 바뀌고 <b class="text-ink">되돌릴 수 없습니다.</b> 추출이 끝나면 그 지원자의 사전 리포트와 질문도 다시 만듭니다(면접일이 오늘이거나 지난 면접 종류의 질문은 그대로 둡니다).</p>
    </ConfirmDialog>
  </div>
</template>
