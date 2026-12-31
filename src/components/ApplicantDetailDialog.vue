<script setup>
// 지원자 상세: 지원자 탭에서 지원자를 누르면 뜬다. 왼쪽은 사전 리포트, 오른쪽은 질문이고 다시 만들기도 여기서 한다.
// 2026-12-30 사용자 결정 "지원자와 질문 탭을 합칠 거야 … 상세 팝업도 합칠 거야": 질문 탭의 팝업에 있던 것을 모두 옮겼다(질문 탭과 그 팝업은 지웠다).
//   - 윗줄: 첫 글자 타일 · 이름 · 유형 · 한 줄 · 이전/다음 지원자. 둘째 줄: 면접 종류 탭(확인이 필요하면 빨간 점) · 만든 때 · 상태 · "리포트와 질문 다시 만들기"
//     (보고 있는 면접 종류의 리포트를 먼저 새로 만들고 그 리포트로 질문을 만든다. API 명세 10.3 withReport. 다른 면접 종류는 그대로).
//   - 질문은 체크 칸으로 골라 그 질문만 다시 만들 수 있다("고른 질문만 다시 만들기". 리포트는 그대로). 질문 스타일 · 정렬 · 선정 근거 펼치기도 있다.
// 2026-12-15 사용자 결정 "경력 채용 화면도 신입 채용 화면과 동일한 구성으로": 신입 폴더에서 여기로 옮겨 신입 · 경력이 같이 쓴다.
//   다른 것은 부모가 준다: 머리 한 줄(sub), 경력의 첨부파일 단추(#head-extra 칸. 이름과 유형 배지 옆. 2026-12-16 사용자 결정: 사전 리포트 칸에서 뺀다). 이력 줄은 학력 · 경력 · 근무경력 · 연구경력을 보인다.
// 근거: 목업 dfe806a · e73dbe8(2026-12-14 사용자 결정 → 시안 Ⓑ 두 칸 1240px + 짝 모양 ① 확인할 점이 위, 그 아래 질문). 개발은 "1번(팝업 틀)부터"(2026-12-14).
//   - 목업의 "지원자 정보" 카드("지원자 정보는 삭제해줘")와 머리의 상태 세 배지("상태 값도 빼자")는 2026-12-14 사용자 지시로 뺐다.
//   - 왼쪽 "사전 리포트"(2026-12-14 사용자 결정 "사전 리포트 쪽에는 항목은 3개야", 12/14 DB 설계 6-1 · 6-2):
//       맨 위 최종학력(신입은 지원 학력) · 총경력(brief.finalEducation · applyEducation · totalCareer. 2026-12-15 사용자 손그림 "최종학력 | 총경력")
//       ① 학력 · 경력 요약: 면접 종류별 리포트의 kindSummary.career(2026-12-15). 없으면 공통(건수 한 줄 + AI 가 줄인 경력 · 활동 줄. 2026-12-28. PreReport 의 설명)
//       ② 면접 종류별 요약: 직무 "전문지식 · 실무역량 요약", 인성 "경험기반 행동 · 역량 요약"
//       ③ 면접 중 핵심 검증사항(면접 종류별): 그 면접 종류 질문의 확인할 점
//     ② · ③ 은 면접 종류 버튼을 따라 바뀐다. 둘 다 API 명세 10.2 의 interviews[].kindSummary(면접 종류별 리포트)에서 온다:
//     items 가 질문 유형마다 한 칸이고 ② 는 그 칸의 summary, ③ 은 그 칸의 checkPoint 제목이다(2026-12-14 사용자 결정: 요약과 핵심 검증사항을
//     면접 종류별 리포트 한 묶음에 둔다. 만드는 순서는 공통 부분 → 요약 + 확인할 점 → 질문).
//     2026-12-24 신입 · 경력: 새 Agent 가 만든 리포트는 ② 가 핵심 이력(kindSummary.keyCareers), ③ 이 검증해야 할 내용(verificationItems)이다. 화면 모양은 그대로다(PreReport.vue)
//     공통 줄의 핵심(points) · 확인할 점(checks)은 보이지 않는다.
//   - 사전 리포트 안의 소제목에는 면접 종류 이름("임원면접" 등)을 붙이지 않는다(2026-12-15 사용자 결정. 위 버튼으로 구분한다).
//   - 경력 HR면접(2026-12-21. API 명세 11.3): 기술면접이 끝나기를 기다리는 동안(interviews[].waitingFor 'TECH')은 요약 · 검증사항 · 질문 자리에 "기술면접이 끝나면 만들어집니다"를 적고,
//     끝난 기술면접의 AI 리포트가 있으면(previousInterview) 사전 리포트에 "기술면접 결과 요약"을 보인다(PreReport 의 ④).
//   - 넓은 화면(lg 이상)에서는 두 칸의 높이를 팝업에 맞추고 칸마다 따로 내린다. 지원자를 넘기거나 탭을 바꾸면 맨 위로.
// 이 부품은 서버를 부르지 않는다. 읽기와 다시 만들기는 부모(지원자 탭)가 한다.
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, FileText, ListChecks, Lock, RefreshCw } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import CardHead from '@/components/CardHead.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import PreReport from '@/components/PreReport.vue'
import PreparedQuestionList from '@/components/PreparedQuestionList.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { badgeStyle } from '@/lib/badge-colors.js'
import { initials, md, mdhm } from '@/lib/format.js'
import { APPLICANT_TYPE, QUESTION_RESULT, kindName, labelOf, questionResultKey, sortKinds } from '@/lib/labels.js'

const props = defineProps({
  detail: { type: Object, default: null }, // API 명세 10.2 · 11.2 지원자 한 명(다시 만들기의 응답도 같은 모양)
  sub: { type: String, default: '' }, // 이름 아래 한 줄(신입: 접수번호 · 직무 · 지원부문, 경력: 지원자ID · 지원부서)
  track: { type: String, required: true }, // NEW_GRAD | EXPERIENCED. 서버가 이름을 주지 않은 면접 종류의 처음 이름을 정한다
  index: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  canPrev: Boolean,
  canNext: Boolean,
  busy: Boolean,
  known: { type: Boolean, default: true }, // 목록의 지금 쪽에 있는 지원자인가(바로가기 주소로 열면 아닐 수 있다. 그때는 순서를 보이지 않는다)
  initialType: { type: String, default: '' }, // 처음 보일 면접 종류(누른 신호등 · 바로가기 주소의 kind). 없거나 그 지원자에게 없는 종류면 확인이 필요한 것부터
  personaLoader: { type: Function, required: true }, // (personaId) => 그 질문 스타일의 질문이 든 지원자 팝업(API 명세 10.2 personaId)
})
const emit = defineEmits(['close', 'prev', 'next', 'regenerate', 'regenerate-picked'])

const a = computed(() => props.detail?.applicant || null)
const idOf = (x) => x?.applicantNo || x?.applicantId || ''

// 고른 질문만 다시 만들기: 고른 질문 id 와 한 번 더 묻는 줄
const picked = ref([])
const confirmingPick = ref(false)
const confirming = ref(false) // 리포트와 질문 다시 만들기를 한 번 더 묻는 중
const runningPicks = ref({}) // 다시 만들고 있는 고른 질문: 면접 종류 → 질문 id
function clearPicks() {
  picked.value = []
  confirmingPick.value = false
}

// 면접 종류 탭(두 칸을 함께 바꾼다). 직무 → 인성 순서(2026-12-18 사용자 지시)
const kindTabs = computed(() => sortKinds(props.detail?.interviews))
const nameOf = (x) => kindName(x.interviewType, x.interviewTypeName, props.track)
const type = ref('')
const leftEl = ref(null)
const listEl = ref(null)
const toTop = () => nextTick(() => [leftEl, listEl].forEach((e) => e.value && (e.value.scrollTop = 0)))
watch(type, () => {
  toTop()
  confirming.value = false
  clearPicks()
})
watch(a, (x, old) => {
  if (!x || (old && idOf(old) === idOf(x))) return
  toTop()
  type.value = (kindTabs.value.find((i) => i.interviewType === props.initialType) || kindTabs.value.find((i) => i.check) || kindTabs.value[0])?.interviewType || ''
  confirming.value = false
  runningPicks.value = {}
  clearPicks()
}, { immediate: true })
const set = computed(() => props.detail?.interviews.find((x) => x.interviewType === type.value) || null)
const kindLabel = computed(() => (set.value ? nameOf(set.value) : ''))

// ---- 왼쪽: 사전 리포트(내용은 components/PreReport.vue 가 그린다. 면접위원 화면과 같이 쓴다) ----
const brief = computed(() => props.detail?.brief || null)
// 공통 부분을 만드는 중인지와, 보고 있는 면접 종류의 리포트를 만드는 중인지. 공통 부분이 이미 있으면 가리지 않는다
const commonRunning = computed(() => ['RUNNING', 'PENDING', 'RETRY'].includes(props.detail?.briefInfo?.status))
const briefRunning = computed(() => commonRunning.value || ['RUNNING', 'RETRY'].includes(set.value?.kindSummary?.status))
const briefLoading = computed(() => commonRunning.value && !props.detail?.briefInfo?.generatedAt)
const briefSide = computed(() => {
  const b = props.detail?.briefInfo
  if (b?.status === 'RETRY') return `오류가 나서 다시 시도합니다${b.nextRetryAt ? `(${mdhm(b.nextRetryAt)})` : ''}`
  if (briefRunning.value) return '만드는 중입니다'
  if (b?.status === 'FAILED') return b.showingPrevious ? '다시 만들지 못해 앞서 만든 것을 보여 줍니다' : '만들지 못했습니다'
  return ''
})

// ---- 오른쪽: 질문 ----
// 만드는 중이거나, 오류가 나서 다시 시도를 기다리는 중(RETRY)
const running = computed(() => set.value?.status === 'RUNNING' || set.value?.status === 'RETRY')
// 고른 질문만 다시 만드는 중: 앞의 질문이 그대로 보인다
const partialRunning = computed(() => !!set.value?.partialRunning)
const partialIds = computed(() => (partialRunning.value ? runningPicks.value[type.value] || [] : []))
// 만들지 않는 면접 종류(SKIPPED: 사용하지 않는다)는 다시 만들 수 없다
const canRegen = computed(() => !!set.value?.agent?.enabled && !set.value.locked && set.value.status !== 'SKIPPED')
// 처음 만들 때 같이 만드는 다른 면접 종류: 질문이 하나도 없고 만들 수 있는 것(2026-11-30 사용자 결정 "한 지원자당 직무, 인성을 같이")
const withOthers = computed(() => (set.value && !set.value.questions.length ? kindTabs.value.filter((x) => x.interviewType !== type.value && x.agent?.enabled && !x.locked && !['RUNNING', 'RETRY', 'SKIPPED'].includes(x.status) && !x.waitingFor && !x.questions.length) : []))
const othersLabel = computed(() => withOthers.value.map(nameOf).join(' · '))
const wholeLabel = computed(() => (set.value?.questions.length ? '리포트와 질문 다시 만들기' : `리포트와 질문 만들기${othersLabel.value ? ` (${kindLabel.value} · ${othersLabel.value})` : ''}`))
// 고르기: 다시 만들 수 있고, 만드는 중이 아니고, 만든 질문이 있을 때(기본 질문에서만)
const pickable = computed(() => !persona.value && canRegen.value && !running.value && !partialRunning.value && (['OK', 'SHORT', 'FALLBACK'].includes(set.value.status) || (set.value.status === 'FAILED' && set.value.showingPrevious)) && !!set.value.questions.length)
// 고른 것: 질문은 질문 id, 예상 꼬리 질문은 "질문 id#f순번". 고른 질문의 꼬리 질문은 따로 세지 않는다
const pickedMains = computed(() => picked.value.filter((k) => !k.includes('#f')))
const pickedFollows = computed(() => picked.value.filter((k) => k.includes('#f') && !pickedMains.value.includes(k.split('#f')[0])).length)
const pickedLabel = computed(() => [pickedMains.value.length ? `질문 ${pickedMains.value.length}개` : '', pickedFollows.value ? `꼬리 질문 ${pickedFollows.value}개` : ''].filter(Boolean).join(' · '))
function regeneratePicked() {
  runningPicks.value = { ...runningPicks.value, [type.value]: [...picked.value] }
  emit('regenerate-picked', { interviewType: type.value, questionIds: [...picked.value] })
  clearPicks()
}
function regenerate() {
  // 지워지는 질문이 있으면 한 번 더 묻는다
  if (set.value.questions.length && !confirming.value) return (confirming.value = true)
  confirming.value = false
  clearPicks()
  // 보고 있는 면접 종류를 먼저, 질문이 없는 다른 면접 종류를 그 뒤에 차례로 만든다
  emit('regenerate', [type.value, ...withOthers.value.map((x) => x.interviewType)])
}
// 질문 정렬: 'priority'(서버 순서) · 'score'(첫 질문 지수가 높은 것부터)
const sortBy = ref('priority')
// 질문 스타일 칩(2026-12-15. 2-C): null = 기본 질문. 질문 스타일 질문은 보기만 한다(고르기 · 다시 만들기는 기본 질문에서)
const persona = ref(null)
// 고른 사이에 그 질문을 만들기 시작했거나 질문이 바뀌었으면(다른 관리자 · 자동 생성) 고른 것을 비운다: 단추가 남으면 눌러도 거절된다(2026-12-30 PR 검토)
watch(() => pickable.value && set.value.questions.map((q) => q.id).join(), clearPicks)
const personaDetail = ref(null)
const personaLoading = ref(false)
const personaError = ref('')
const chips = computed(() => set.value?.personas || [])
const personaSet = computed(() => personaDetail.value?.interviews.find((x) => x.interviewType === type.value) || null)
const viewQuestions = computed(() => (persona.value ? personaSet.value?.questions || [] : set.value?.questions || []))
const CHIP_STATE = { RUNNING: '만드는 중', FAILED: '실패', NONE: '없음' }
let personaSeq = 0
async function loadPersona() {
  const seq = ++personaSeq
  personaError.value = ''
  if (!persona.value) return (personaDetail.value = null)
  personaLoading.value = true
  try {
    const d = await props.personaLoader(persona.value)
    if (seq === personaSeq) personaDetail.value = d
  } catch (e) {
    if (seq === personaSeq) personaError.value = e?.message || '이 질문 스타일의 질문을 불러오지 못했습니다.'
  } finally {
    if (seq === personaSeq) personaLoading.value = false
  }
}
function pickPersona(id) {
  if (persona.value === id) return
  persona.value = id
  personaDetail.value = null
  clearPicks()
  loadPersona()
}
// 지원자 팝업을 새로 읽으면(다른 지원자 · 다시 만든 뒤) 고른 질문 스타일의 질문도 다시 읽는다. 그 질문 스타일을 더 쓰지 않으면 기본으로
watch(() => props.detail, () => {
  if (!persona.value) return
  if (props.detail && !(props.detail.interviews || []).some((x) => (x.personas || []).some((p) => p.id === persona.value))) return pickPersona(null)
  loadPersona()
})
const canSort = computed(() => viewQuestions.value.length > 1 && viewQuestions.value.some((q) => q.firstScore != null))
const shownQuestions = computed(() => {
  const qs = viewQuestions.value
  if (sortBy.value !== 'score' || !canSort.value) return qs
  return [...qs].sort((a, b) => (b.firstScore ?? -1) - (a.firstScore ?? -1) || a.order - b.order)
})
// 질문이 없을 때의 안내(제목 · 글). 질문이 있으면 null
const empty = computed(() => {
  const s = set.value
  if (!s || s.questions.length) return null
  const make = '‘리포트와 질문 만들기’'
  const others = othersLabel.value ? ` 아직 없는 ${othersLabel.value}도 함께 만듭니다.` : ''
  if (!s.agent) return { title: '맞는 면접 종류가 없습니다', hint: '이 지원자의 유형에 맞는 면접 종류를 찾지 못했습니다.' }
  if (s.status === 'SKIPPED') return s.agent.enabled ? { title: '질문을 만들지 않았습니다', hint: s.reason || '이 면접 종류의 질문을 만들지 않았습니다.' } : { title: '이 면접 종류는 사용하지 않습니다', hint: '면접 종류를 사용하지 않아 질문을 만들지 않습니다.' }
  if (s.status === 'NONE' && s.waitingFor === 'TECH') return { title: '기술면접이 끝나면 만들어집니다', hint: s.locked ? '면접일이 지나 만들 수 없습니다.' : `기술면접의 AI 리포트를 반영해 요약과 질문을 만듭니다.${canRegen.value ? ` 기다리지 않고 지금 만들려면 ${make}를 눌러 주세요.` : ''}` }
  if (s.status === 'NONE') return { title: '아직 이 지원자의 질문을 만들지 않았습니다', hint: s.locked ? '면접일이 지나 만들 수 없습니다.' : canRegen.value ? `지금 만들려면 ${make}를 눌러 주세요.${others} 누르지 않으면 다음 자동 생성 때 만들어집니다.` : '다음 자동 생성 때 만들어집니다.' }
  return { title: '질문을 만들지 못했습니다', hint: `${s.reason || ''}${s.locked ? '' : ` ${make}를 눌러 다시 만들어 주세요.${others}`}` }
})
</script>

<template>
  <Modal title="지원자 상세" max-width="1240px" @close="emit('close')">
    <div v-if="!detail" class="space-y-2"><div v-for="n in 5" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <div v-else>
      <!-- 윗줄: 첫 글자 타일 + 이름 + 유형 배지 + 한 줄, 오른쪽에 이전 / 다음 지원자 -->
      <div class="flex flex-wrap items-center gap-3">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sunken text-[1rem] font-bold text-sub">{{ initials(a.name) }}</span>
        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap items-center gap-2 font-semibold">{{ a.name }}<span class="badge tone-neutral">{{ labelOf(APPLICANT_TYPE, a.applicantType, '유형 없음') }}</span><slot name="head-extra" /></p>
          <p class="truncate text-[0.84rem] tabular-nums text-faint" :title="sub">{{ sub }}</p>
        </div>
        <span v-if="a.closed" class="flex items-center gap-1.5 text-[0.84rem] font-semibold text-faint"><Lock :size="13" />면접일({{ md(`${a.lastInterviewDate}T00:00:00`) }})이 지나 고칠 수 없습니다</span>
        <span class="flex items-center gap-2">
          <button type="button" class="btn btn-sm" :disabled="!canPrev" @click="emit('prev')"><ArrowLeft :size="15" />이전 지원자</button>
          <span v-if="known" class="text-[0.84rem] tabular-nums text-faint">{{ index + 1 }} / {{ total }}</span>
          <button type="button" class="btn btn-sm" :disabled="!canNext" @click="emit('next')">다음 지원자<ArrowRight :size="15" /></button>
        </span>
      </div>

      <EmptyState v-if="!set" title="맞는 면접 종류가 없습니다" hint="이 지원자의 유형에 맞는 면접 종류가 없어 질문을 만들지 않았습니다.">
        <template #icon><ListChecks :size="22" /></template>
      </EmptyState>
      <!-- 둘째 줄: 면접 종류 탭(왼쪽 사전 리포트의 ② · ③ 과 오른쪽 질문을 함께 바꾼다) · 만든 때 · 상태 · 다시 만들기 -->
      <div v-else class="-mx-4 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line px-4">
        <nav class="flex" role="tablist" aria-label="면접 종류">
          <button v-for="x in kindTabs" :key="x.interviewType" type="button" role="tab" class="tab" :class="{ 'tab-on': type === x.interviewType }" :aria-selected="type === x.interviewType" @click="type = x.interviewType">
            {{ nameOf(x) }}<span v-if="x.check" class="h-1.5 w-1.5 rounded-full bg-bad" :title="`${nameOf(x)} 질문의 확인이 필요합니다`" role="img" aria-label="확인 필요" />
          </button>
        </nav>
        <span class="ml-auto flex flex-wrap items-center gap-2.5 pb-1.5">
          <span v-if="set.generatedAt && !running" class="text-[0.84rem] tabular-nums text-faint">{{ set.round ? '다시 만든 때' : '만든 때' }} {{ mdhm(set.generatedAt) }}<template v-if="set.round && set.regeneratedBy"> · {{ set.regeneratedBy }}</template></span>
          <StatusBadge :map="QUESTION_RESULT" :value="questionResultKey(set)" />
          <span v-if="set.locked" class="flex items-center gap-1 text-[0.84rem] font-semibold text-faint"><Lock :size="13" />잠김</span>
          <button v-else-if="set.agent" type="button" class="btn btn-sm" :class="{ 'btn-primary': set.check }" :disabled="busy || !canRegen || running || partialRunning" :title="`${kindLabel} 리포트를 먼저 만들고 그 리포트로 ${kindLabel} 질문을 만듭니다${othersLabel ? `. 아직 없는 ${othersLabel}도 이어서 만듭니다` : '. 다른 면접 종류는 그대로 둡니다'}`" @click="regenerate"><RefreshCw :size="14" />{{ wholeLabel }}</button>
        </span>
      </div>

      <!-- 넓은 화면에서는 두 칸의 높이를 팝업에 맞추고 칸마다 따로 내린다. 폭은 사전 리포트 4 : 질문 6 -->
      <div class="-mx-4 grid items-start gap-y-4 [&>section>header]:min-h-[54px] lg:h-[calc(88vh-250px)] lg:items-stretch lg:divide-x lg:divide-line" :class="set ? 'lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]' : ''">
        <section class="flex min-w-0 flex-col lg:min-h-0">
          <CardHead :icon="FileText" title="사전 리포트">
            <span v-if="briefSide" class="flex min-w-0 items-center gap-1.5 text-[0.86rem]" :class="briefRunning ? 'text-sub' : 'text-bad'"><RefreshCw v-if="briefRunning" :size="14" class="shrink-0 animate-spin text-brand" />{{ briefSide }}</span>
          </CardHead>
          <div ref="leftEl" class="space-y-4 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            <div v-if="briefLoading" class="space-y-2"><div v-for="n in 3" :key="n" class="h-10 animate-pulse rounded-md bg-sunken" /></div>
            <p v-else-if="!brief" class="rounded-md bg-sunken p-3 text-[0.88rem] leading-snug text-sub">이 지원자의 지원자 정보가 없어 사전 리포트를 만들지 못했습니다. 지원자 정보가 들어오면 여기에 보입니다.</p>
            <PreReport v-else :brief="brief" :kind="set?.kindSummary || null" :interview-type="set?.interviewType || ''" :kind-label="kindLabel" :previous="set?.previousInterview || null" :waiting-for="set?.waitingFor || ''" />
          </div>
        </section>

        <section v-if="set" class="flex min-w-0 flex-col lg:min-h-0">
          <CardHead :icon="ListChecks" :title="set.questions.length ? `질문 ${set.questions.length}개` : '질문'">
            <!-- 고른 질문만 다시 만들기. 리포트는 그대로 둔다 -->
            <span v-if="picked.length" class="flex flex-wrap items-center justify-end gap-2 text-[0.86rem]">
              <b class="font-semibold text-brand">{{ pickedLabel }} 골랐습니다</b>
              <button type="button" class="btn btn-ghost btn-sm px-2" @click="clearPicks">고르기 해제</button>
              <button type="button" class="btn btn-sm btn-primary" :disabled="busy" @click="confirmingPick = true"><RefreshCw :size="14" />고른 질문만 다시 만들기</button>
            </span>
            <span v-else-if="partialRunning" class="flex items-center gap-1.5 text-[0.86rem] text-sub"><RefreshCw :size="14" class="animate-spin text-brand" />고른 질문을 다시 만드는 중입니다</span>
            <span v-else-if="pickable" class="text-[0.84rem] text-faint">질문을 골라 그 질문만 다시 만들 수 있습니다</span>
          </CardHead>
          <div ref="listEl" class="lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            <!-- 알림 줄: "만들기 전"의 까닭은 아래 빈 자리 안내가 말한다(같은 말을 두 번 적지 않는다) -->
            <p v-if="set.status === 'RETRY'" class="note text-warn">오류가 나서 다시 시도합니다<template v-if="set.nextRetryAt">({{ mdhm(set.nextRetryAt) }}<template v-if="set.maxAttempts"> · {{ set.attempts }} / {{ set.maxAttempts }}번 시도</template>)</template>. 끝나면 저절로 바뀝니다.</p>
            <p v-else-if="running" class="note text-sub">질문을 만드는 중입니다. 끝나면 저절로 바뀝니다.</p>
            <p v-else-if="set.questions.length && (set.reason || set.showingPrevious)" class="note" :class="set.status === 'FAILED' ? 'text-bad' : 'text-sub'">{{ set.reason }}<template v-if="set.showingPrevious"> 앞서 만든 질문을 보여 줍니다.</template></p>
            <p v-if="set.needsRegeneration && !running" class="note text-warn">이 질문을 만든 뒤에 지원자 정보가 바뀌었습니다. 저녁 자동 생성이 다시 만듭니다.<template v-if="canRegen"> 지금 바꾸려면 ‘리포트와 질문 다시 만들기’를 눌러 주세요.</template></p>
            <p v-if="set.briefChanged && !running && !partialRunning" class="note text-warn">사전 리포트를 다시 만들기 전에 만든 질문입니다.<template v-if="canRegen"> 둘을 맞추려면 ‘리포트와 질문 다시 만들기’를 눌러 주세요.</template></p>
            <p v-if="set.locked" class="note text-faint">{{ set.interviewDate ? `면접일(${md(`${set.interviewDate}T00:00:00`)})이 지났거나 면접을 시작해` : '면접이 끝나' }} 다시 만들 수 없습니다. 면접에 쓴 질문을 기록으로 그대로 둡니다.</p>

            <div v-if="running" class="space-y-2 p-4"><div v-for="n in 4" :key="n" class="h-16 animate-pulse rounded-md bg-sunken" /></div>
            <EmptyState v-else-if="empty" :title="empty.title" :hint="empty.hint"><template #icon><ListChecks :size="22" /></template></EmptyState>
            <template v-else>
              <div v-if="chips.length" class="flex flex-wrap items-center gap-1.5 border-b border-line px-4 py-2 text-[0.84rem]" role="radiogroup" aria-label="질문 스타일">
                <span class="mr-0.5 text-faint">질문 스타일</span>
                <button type="button" role="radio" :aria-checked="!persona" class="btn btn-sm h-7 px-2.5" :class="!persona ? 'border-ink bg-sunken font-semibold' : 'text-sub'" @click="pickPersona(null)">기본</button>
                <button v-for="c in chips" :key="c.id" type="button" role="radio" :aria-checked="persona === c.id" class="btn btn-sm h-7 gap-1.5 px-2.5" :class="persona === c.id ? 'border-ink bg-sunken font-semibold' : 'text-sub'" :title="c.state === 'READY' ? `${c.name} 말투로 바꾼 질문` : `${c.name}: ${CHIP_STATE[c.state]}`" @click="pickPersona(c.id)">
                  <span class="tone-code h-2 w-2 shrink-0 rounded-full bg-[rgb(var(--tone))]" :style="badgeStyle(c.tone)" aria-hidden="true" />{{ c.name }}<span v-if="c.state !== 'READY'" class="text-[0.78rem] font-normal text-faint">· {{ CHIP_STATE[c.state] }}</span>
                </button>
              </div>
              <div v-if="canSort && !personaLoading" class="flex items-center gap-2 border-b border-line px-4 py-2 text-[0.84rem]" role="radiogroup" aria-label="질문 정렬">
                <span class="text-faint">정렬</span>
                <button v-for="[k, label] in [['priority', '우선순위 순'], ['score', '첫 질문 지수 순']]" :key="k" type="button" role="radio" :aria-checked="sortBy === k" class="btn btn-sm h-7 px-2.5" :class="sortBy === k ? 'border-ink bg-sunken font-semibold' : 'text-sub'" @click="sortBy = k">{{ label }}</button>
              </div>
              <p v-if="persona && personaSet?.personaStale" class="px-4 pt-2 text-[0.82rem] text-faint">앞의 기본 질문으로 만든 말투입니다. 지금 기본 질문의 말투는 아직 만들지 않았습니다.</p>
              <div v-if="personaLoading" class="space-y-2 p-4"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
              <p v-else-if="personaError" class="px-4 py-6 text-center text-[0.88rem] text-bad">{{ personaError }}</p>
              <p v-else-if="persona && personaSet && !personaSet.questions.length" class="px-4 py-6 text-center text-[0.88rem] text-sub">{{ personaSet.note || '이 질문 스타일의 질문이 없습니다.' }}</p>
              <PreparedQuestionList v-else v-model="picked" :questions="shownQuestions" :selectable="pickable" :disabled="busy || confirmingPick" :running-ids="partialIds" expandable />
            </template>
          </div>
        </section>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn" @click="emit('close')">닫기</button>
    </template>
  </Modal>

  <!-- 다시 만들기는 앞의 것을 덮어쓰므로 한 번 더 묻는다 -->
  <ConfirmDialog v-if="set && confirming" :title="`${kindLabel} 리포트와 질문을 다시 만들까요?`" confirm-label="다시 만들기" :busy="busy" @confirm="regenerate" @cancel="confirming = false">
    <p>{{ kindLabel }} 리포트를 먼저 새로 만들고, 그 리포트로 질문 {{ set.questions.length }}개를 새로 만듭니다. 다른 면접 종류는 그대로 둡니다. <b class="text-ink">되돌릴 수 없습니다.</b></p>
  </ConfirmDialog>
  <ConfirmDialog v-if="set && confirmingPick" title="고른 질문만 다시 만들까요?" confirm-label="다시 만들기" :busy="busy" @confirm="regeneratePicked" @cancel="confirmingPick = false">
    <p v-if="pickedMains.length">고른 {{ pickedLabel }}를 새로 만듭니다. 고른 질문은 그 예상 꼬리 질문도 함께 새로 만들고, 고르지 않은 것과 사전 리포트는 그대로 둡니다. <b class="text-ink">되돌릴 수 없습니다.</b></p>
    <p v-else>고른 꼬리 질문 {{ pickedFollows }}개를 새로 만듭니다. 질문과 고르지 않은 꼬리 질문, 사전 리포트는 그대로 둡니다. <b class="text-ink">되돌릴 수 없습니다.</b></p>
  </ConfirmDialog>
</template>

<style scoped>
.note { @apply border-b border-line px-4 py-2 text-[0.84rem] leading-snug; }
</style>
