<script setup>
// 지원자 팝업: 지원자 한 명의 사전 리포트와 만들어진 면접 질문을 나란히 본다. 관리자의 신입 · 경력 지원자 · 질문 탭이 같이 쓴다.
// 가져온 곳: 기존 목업의 "면접자 팝업" 가운데 질문 탭(면접 고르기, 생성 결과 안내, 질문 목록, 다시 만들기)과 넘기기(이전 / 다음).
// 모양은 면접위원의 경력 사전 리포트 화면과 같게 했다(왼쪽 사전 리포트 카드 + 오른쪽 질문).
// 사전 리포트와 질문의 폭은 4 : 6 이다(2026-11-27 사용자 결정 "4대 6으로 가자". 처음에는 사전 리포트가 380px 고정이었고 "비율이 작아"라는 지적을 받았다). 팝업의 폭도 1120px 에서 1240px 로 넓혔다.
// 바꾼 것: 지원서 · 일정 · 평가 탭이 없다(요청이 사전 리포트와 질문이다. 평가는 4차 미팅에서 뺐다). 질문 하나만 다시 만들기, 페르소나 고르기가 없다.
// 경력은 오른쪽 카드에서 "면접 질문" / "첨부파일"을 바꿔 본다(2026-11-27 사용자 요청: 첨부파일의 글자가 제대로 추출됐는지 보고 다시 추출한다. components/AttachmentList.vue).
//   detail.attachments 가 있을 때만 그 스위치가 나온다(신입은 엑셀로 올리므로 첨부파일이 없다).
//   실패한 첨부파일 없이 만든 질문에는 "첨부파일 없이 만듦"을 표시하고, 다시 추출한 뒤에는 질문을 저절로 바꾸지 않고 "질문을 다시 만들까요?"라고 안내만 한다(사용자 결정).
// 사전 리포트와 질문은 따로 다시 만든다(2026-12-09 사용자 결정 "1안으로 만들고". 목업 6a205c7. 2026-11-27의 "질문을 다시 만들면 사전 리포트도 함께"를 이 팝업에서는 바꿨다).
//   - 사전 리포트 카드의 머리 오른쪽 "사전 리포트 다시 만들기": 사전 리포트만 새로 만든다(API 명세 10.3 · 11.3). 누르면 카드 머리 아래에서 한 번 더 묻는다. 질문은 그대로 둔다.
//     면접일이 된(잠긴) 면접 종류가 하나라도 있거나 면접일이 지난 지원자면 단추 대신 "잠김"을 보인다(detail.briefInfo.locked · lockedDate).
//   - 사전 리포트를 다시 만든 뒤에도 질문은 그 전의 사전 리포트로 만든 것이다. 그 면접 종류에 한 줄로 알린다(interviews[].briefChanged). 질문을 저절로 바꾸지 않는다.
//   - 질문 쪽: "전체 다시 만들기"를 없앴다(2026-12-09 사용자 결정 "없애기"). 정상인 면접 종류는 체크 칸으로 골라 다시 만들고(모두 바꾸려면 "전체 선택"),
//     질문이 없으면 "질문 만들기", 개수 부족 · 대체 질문이면 "질문 다시 만들기". 이 팝업의 길은 모두 사전 리포트를 함께 만들지 않는다(없거나 "다시 만들 것"일 때만 서버가 함께 만든다).
//   다시 만든 때(질문 · 사전 리포트 가운데 늦은 쪽)는 사전 리포트 카드의 머리 오른쪽에 적는다(detail.briefInfo.regeneratedAt).
// 면접일이 지난 지원자(detail.applicant.closed)는 정보를 고칠 수 없다(2026-11-27 사용자 결정). 넘기는 줄 오른쪽에 자물쇠와 "면접일(…)이 지나 고칠 수 없습니다"를 보이고, 첨부파일의 "다시 추출"이 없다.
//   질문 다시 만들기는 그보다 먼저 면접 당일부터 잠긴다(면접 종류마다의 locked). 다만 면접 당일에 질문이 하나도 없으면 잠기지 않는다(2026-11-30. 서버가 정한다).
// 2026-12-05 경력(API 명세 11.2 · 11.3. 새 DB 구상): 사전 리포트는 지원자마다 하나이고 자기 상태(briefInfo.status)를 가진다. 만드는 중 · 다시 시도 · 실패는 사전 리포트 카드의 머리 오른쪽에 적는다.
//   질문은 면접 일정이 맞춰진 면접 종류에만 만든다. 맞춰진 일정이 없으면 "만들지 않음"(SKIPPED)이고 다시 만들기 단추가 없다(서버가 409 QUESTION_NO_SCHEDULE 로 막는다).
//   다시 추출이 끝나면 서버가 사전 리포트와 질문을 스스로 다시 만든다. "추출 내용이 바뀌었습니다" 안내는 그렇게 하지 못한 때(스스로 만들기를 끈 서버)에만 나온다.
// 2026-12-06(API 명세 10.3 · 11.3): 질문마다 체크 칸을 두고 고른 질문(과 그 예상 꼬리 질문)만 다시 만든다("고른 질문 다시 만들기"). 사전 리포트는 그대로다.
//   고르는 줄은 목록 위에 붙어 있고, 누르면 한 번 더 묻는다. 새로 만든 질문에 "다시 만듦"이 붙는다.
//   2026-12-09(라 묶음 5번, 목업 6a205c7): 서버가 기다리지 않고 접수한 모습을 돌려준다(interviews[].partialRunning). 만드는 동안 앞의 질문이 그대로 보이고,
//   고른 질문에만 "다시 만드는 중"을 붙인다(어느 질문인지는 이 팝업이 기억한다. 팝업을 닫았다 열면 위의 한 줄만 남는다). 그동안 팝업을 닫거나 다른 지원자로 넘겨도 된다.
// 2026-12-15 사용자 "여기도 수정이 필요해"(v9 목업의 "질문 상세" 창 참고. 1단계 = 화면만): questionsOnly 면 신입 질문 탭의 "{이름} 질문 상세"로 그린다.
//   사전 리포트 칸을 빼고 질문만 한 칸(사전 리포트는 지원자 탭의 지원자 상세에서 본다). 면접 종류 탭을 맨 위에 두고 확인이 필요한 면접 종류에 빨간 점.
//   상태 줄은 배지 · 만든 때 · 질문 n개. "전체 선택" 줄 대신 아래 단추 줄이 "사전 리포트 다시 만들기 · 질문 다시 만들기"이고, 질문을 고르면 "고른 질문 n개 다시 만들기"로 바뀐다.
//   "질문 다시 만들기": 확인이 필요하거나 질문이 없으면 그 면접 종류를 통째로, 정상이면 모든 질문을 고른 것과 같다(서버는 정상인 묶음의 통째 다시 만들기를 받지 않는다).
//   2026-12-15(2-A): 질문 카드를 펼치면 질문 선정 근거(바탕 확인할 점) · 우선순위 · 참고한 지원자 정보(PreparedQuestionList 의 expandable).
//   2026-12-15(2-B): 질문이 둘 이상이고 첫 질문 지수가 있으면 "정렬: 우선순위 순 / 첫 질문 지수 순"(화면에서만. 번호는 그대로). 지수가 없는 질문은 뒤로.
//   이전 · 다음 지원자는 v9 에 없지만 남겼다(면접 종류 탭 오른쪽에 작게). 자리 · 기능만 v9 에서 옮겼고 모양은 개발 화면의 것이다. 경력과 신입 지원자 탭은 그대로다.
// 이 부품은 서버를 부르지 않는다. 읽기와 다시 만들기 · 다시 추출은 부모(탭)가 하고 결과를 detail 로 내려 준다.
import { computed, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, ListChecks, Lock, Paperclip, RefreshCw } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import BriefCard from '@/components/BriefCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import PreparedQuestionList from '@/components/PreparedQuestionList.vue'
import { badgeStyle } from '@/lib/badge-colors.js'
import AttachmentList from '@/components/AttachmentList.vue'
import { hm, md, mdhm } from '@/lib/format.js'
import { APPLICANT_TYPE, QUESTION_RESULT, agentLabel, kindName, labelOf } from '@/lib/labels.js'

const props = defineProps({
  // { applicant, brief, interviews[{ interviewType, agent, status, reason, target, locked, interviewDate, generatedAt, round, regeneratedBy, check, questions[], missingAttachments[], changedAttachments[] }],
  //   attachments?[첨부파일마다 추출 결과와 뽑힌 글. 경력만] } | null(읽는 중)
  detail: { type: Object, default: null },
  sub: { type: String, default: '' }, // 이름 아래 한 줄(번호 · 직군 등. 구분마다 달라 부모가 만든다)
  index: { type: Number, default: 0 }, // 목록에서 몇 번째인가(0부터)
  total: { type: Number, default: 0 },
  canPrev: Boolean,
  canNext: Boolean,
  busy: Boolean, // 다시 만들기를 요청하는 중
  initialType: { type: String, default: '' }, // 처음 열 면접 종류(신입 질문 탭에서 고른 면접 종류. 2026-12-14). 없으면 확인이 필요한 면접 종류부터
  questionsOnly: Boolean, // 신입 질문 탭의 "질문 상세"(2026-12-15. 위 주석)
  // 페르소나 칩(2026-12-15. 2-C): (personaId) => 그 페르소나의 질문이 든 지원자 팝업(API 명세 10.2 personaId). 주면 questionsOnly 에서 칩을 보인다
  personaLoader: { type: Function, default: null },
})
const emit = defineEmits(['close', 'prev', 'next', 'regenerate', 'regenerate-picked', 'regenerate-brief', 'reextract'])
// 고른 질문만 다시 만들기: 고른 질문 id 와 한 번 더 묻는 줄
const picked = ref([])
const confirmingPick = ref(false)
// 다시 만들고 있는 고른 질문: 면접 종류 → 질문 id(2026-12-09)
const runningPicks = ref({})
function clearPicks() {
  picked.value = []
  confirmingPick.value = false
}

const type = ref('PERSONALITY')
const confirming = ref(false)
// 오른쪽 카드에서 볼 것: 면접 질문 / 첨부파일(경력만)
const panel = ref('questions')
const files = computed(() => props.detail?.attachments || null)
const fileCheck = computed(() => (files.value || []).filter((f) => f.check).length)
// 사전 리포트 카드의 머리 오른쪽: 상태 또는 다시 만든 때, 그리고 "사전 리포트 다시 만들기"(2026-12-09)
const briefSide = computed(() => {
  const b = props.detail?.briefInfo
  // 사전 리포트의 상태(신입 · 경력 모두 briefInfo.status)
  if (b?.status === 'RUNNING' || b?.status === 'PENDING') return '만드는 중'
  if (b?.status === 'RETRY') return `오류가 나서 다시 시도합니다${b.nextRetryAt ? `(${mdhm(b.nextRetryAt)})` : ''}`
  if (b?.status === 'FAILED') return b.showingPrevious ? '다시 만들지 못해 앞서 만든 것을 보여 줍니다' : '만들지 못했습니다'
  return b?.regeneratedAt ? `${md(b.regeneratedAt)} ${hm(b.regeneratedAt)} 다시 만듦` : ''
})
// 사전 리포트를 만드는 중 · 다시 시도를 기다리는 중이면 단추를 감춘다(서버도 409 BRIEF_RUNNING 으로 막는다)
const briefRunning = computed(() => ['RUNNING', 'PENDING', 'RETRY'].includes(props.detail?.briefInfo?.status))
const briefLocked = computed(() => !!props.detail?.applicant.closed || !!props.detail?.briefInfo?.locked)
const briefLockTitle = computed(() => (props.detail?.briefInfo?.lockedDate ? `면접일(${md(`${props.detail.briefInfo.lockedDate}T00:00:00`)})부터는 사전 리포트를 다시 만들 수 없습니다` : '면접일이 지나 다시 만들 수 없습니다'))
const confirmingBrief = ref(false)
function regenerateBrief() {
  if (!confirmingBrief.value) return (confirmingBrief.value = true)
  confirmingBrief.value = false
  emit('regenerate-brief')
}
const ownerId = computed(() => props.detail?.applicant.applicantNo || props.detail?.applicant.applicantId || '')
// 지원자가 바뀌면 확인이 필요한 면접 종류부터 보여 준다
watch(() => props.detail?.applicant, (a, old) => {
  if (!a || (old && (old.applicantNo || old.applicantId) === (a.applicantNo || a.applicantId))) return
  type.value = (props.detail.interviews.find((x) => x.interviewType === props.initialType) || props.detail.interviews.find((x) => x.check) || props.detail.interviews[0]).interviewType
  confirming.value = false
  confirmingBrief.value = false
  runningPicks.value = {}
  clearPicks()
  // 질문은 괜찮고 첨부파일에만 확인할 것이 있으면 첨부파일부터 보여 준다
  panel.value = files.value && fileCheck.value && !props.detail.interviews.some((x) => x.check) ? 'attachments' : 'questions'
}, { immediate: true })
watch(type, () => {
  confirming.value = false
  clearPicks()
})

const set = computed(() => props.detail?.interviews.find((x) => x.interviewType === type.value) || null)
// 만드는 중이거나, 오류가 나서 다시 시도를 기다리는 중(RETRY. 신입. API 명세 10.2)
const running = computed(() => set.value?.status === 'RUNNING' || set.value?.status === 'RETRY')
// 고른 질문만 다시 만드는 중(2026-12-09): 앞의 질문이 그대로 보인다
const partialRunning = computed(() => !!set.value?.partialRunning)
const partialIds = computed(() => (partialRunning.value ? runningPicks.value[type.value] || [] : []))
// 만들지 않는 면접 종류(SKIPPED: 사용하지 않거나, 경력에서 맞춰진 면접 일정이 없다)는 다시 만들 수 없다
const canRegen = computed(() => !!set.value?.agent?.enabled && !set.value.locked && set.value.status !== 'SKIPPED')
// 면접 종류의 질문을 통째로 만드는 단추는 질문이 없거나 확인이 필요할 때만 보인다(2026-12-09 사용자 결정 "없애기". 정상이면 체크 칸으로 고른다)
const wholeRegen = computed(() => !!set.value && (!set.value.questions.length || !!set.value.check))
const meta = computed(() => {
  const s = set.value
  if (!s || !s.generatedAt) return ''
  return `질문 ${s.questions.length}개 · ${mdhm(s.generatedAt)}에 ${s.round ? `다시 만듦${s.regeneratedBy ? `(${s.regeneratedBy})` : ''}` : '만듦'}`
})
// 처음 만들 때 같이 만드는 다른 면접 종류: 질문이 하나도 없고 만들 수 있는 것(2026-11-30 사용자 결정 "한 지원자당 직무, 인성을 같이").
// 이미 질문이 있는 면접 종류는 건드리지 않는다(지워지는 질문이 없어 묻지 않고 만든다)
const emptyOthers = computed(() => (props.detail?.interviews || []).filter((x) => x.interviewType !== type.value && x.agent?.enabled && !x.locked && x.status !== 'RUNNING' && x.status !== 'SKIPPED' && !x.questions.length))
const withOthers = computed(() => (set.value && !set.value.questions.length ? emptyOthers.value : []))
const othersLabel = computed(() => withOthers.value.map((x) => kindName(x.interviewType, x.interviewTypeName)).join(' · '))
// 고르기: 다시 만들 수 있고, 만드는 중이 아니고, 정상으로 만든 질문이 있을 때
const pickable = computed(() => !persona.value && canRegen.value && !running.value && !partialRunning.value && !confirming.value && (['OK', 'SHORT', 'FALLBACK'].includes(set.value?.status) || (set.value?.status === 'FAILED' && set.value?.showingPrevious)) && !!set.value?.questions.length)
// 고른 것: 질문은 질문 id, 예상 꼬리 질문은 "질문 id#f순번"(2026-12-09 라 묶음 4번). 고른 질문의 꼬리 질문은 따로 세지 않는다
const pickedMains = computed(() => picked.value.filter((k) => !k.includes('#f')))
const pickedFollows = computed(() => picked.value.filter((k) => k.includes('#f') && !pickedMains.value.includes(k.split('#f')[0])).length)
const pickedLabel = computed(() => [pickedMains.value.length ? `질문 ${pickedMains.value.length}개` : '', pickedFollows.value ? `꼬리 질문 ${pickedFollows.value}개` : ''].filter(Boolean).join(' · '))
const allPicked = computed(() => !!set.value?.questions.length && pickedMains.value.length === set.value.questions.length)
const toggleAll = () => (picked.value = allPicked.value ? [] : set.value.questions.map((q) => q.id))
function regeneratePicked() {
  if (!confirmingPick.value) return (confirmingPick.value = true)
  runningPicks.value = { ...runningPicks.value, [type.value]: [...picked.value] }
  emit('regenerate-picked', { interviewType: type.value, questionIds: [...picked.value] })
  clearPicks()
}
// 아래 단추 줄의 "질문 다시 만들기"(questionsOnly): 정상인 묶음은 모든 질문을 고른 것과 같다
const footRegenLabel = computed(() => (picked.value.length ? `고른 ${pickedLabel.value} 다시 만들기` : set.value?.questions.length ? '질문 다시 만들기' : othersLabel.value ? `질문 만들기 (${kindName(type.value, set.value?.interviewTypeName)} · ${othersLabel.value})` : '질문 만들기'))
const footRegenOk = computed(() => canRegen.value && !running.value && !partialRunning.value && (picked.value.length > 0 || wholeRegen.value || pickable.value))
function footRegen() {
  if (picked.value.length) return regeneratePicked()
  if (wholeRegen.value) return regenerate()
  picked.value = set.value.questions.map((q) => q.id)
  confirmingPick.value = true
}
const shortMeta = computed(() => [set.value?.generatedAt ? `만든 때 ${mdhm(set.value.generatedAt)}${set.value.round ? ` (다시 만듦${set.value.regeneratedBy ? ` · ${set.value.regeneratedBy}` : ''})` : ''}` : '', set.value?.questions.length ? `질문 ${set.value.questions.length}개` : ''].filter(Boolean).join(' · '))
// 질문 정렬(questionsOnly. 2026-12-15): 'priority'(서버 순서) · 'score'(첫 질문 지수가 높은 것부터)
const sortBy = ref('priority')
// 페르소나 칩(2026-12-15. 2-C): null = 기본 질문. 페르소나 질문은 보기만 한다(고르기 · 다시 만들기는 기본 질문에서)
const persona = ref(null)
const personaDetail = ref(null)
const personaLoading = ref(false)
const personaError = ref('')
const chips = computed(() => (props.questionsOnly && props.personaLoader && set.value?.personas?.length ? set.value.personas : []))
const personaSet = computed(() => personaDetail.value?.interviews.find((x) => x.interviewType === type.value) || null)
const viewQuestions = computed(() => (persona.value ? personaSet.value?.questions || [] : set.value?.questions || []))
const CHIP_STATE = { RUNNING: '만드는 중', FAILED: '실패', NONE: '없음' }
let personaSeq = 0
async function loadPersona() {
  const seq = ++personaSeq
  personaError.value = ''
  if (!persona.value || !props.personaLoader) return (personaDetail.value = null)
  personaLoading.value = true
  try {
    const d = await props.personaLoader(persona.value)
    if (seq === personaSeq) personaDetail.value = d
  } catch (e) {
    if (seq === personaSeq) personaError.value = e?.message || '페르소나 질문을 불러오지 못했습니다.'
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
// 지원자 팝업을 새로 읽으면(다른 지원자 · 다시 만든 뒤) 고른 페르소나의 질문도 다시 읽는다. 그 페르소나를 더 쓰지 않으면 기본으로
watch(() => props.detail, () => {
  if (!persona.value) return
  if (props.detail && !(props.detail.interviews || []).some((x) => (x.personas || []).some((p) => p.id === persona.value))) return pickPersona(null)
  loadPersona()
})
const canSort = computed(() => viewQuestions.value.length > 1 && viewQuestions.value.some((q) => q.firstScore != null))
const shownQuestions = computed(() => {
  const qs = viewQuestions.value
  if (!props.questionsOnly || sortBy.value !== 'score' || !canSort.value) return qs
  return [...qs].sort((a, b) => (b.firstScore ?? -1) - (a.firstScore ?? -1) || a.order - b.order)
})
function regenerate() {
  clearPicks()
  // 지워지는 질문이 있으면 한 번 더 묻는다
  if (set.value.questions.length && !confirming.value) return (confirming.value = true)
  confirming.value = false
  // 보고 있는 면접 종류를 먼저, 질문이 없는 다른 면접 종류를 그 뒤에 차례로 만든다
  emit('regenerate', withOthers.value.length ? [type.value, ...withOthers.value.map((x) => x.interviewType)] : type.value)
}
</script>

<template>
  <Modal :title="questionsOnly ? `${detail?.applicant.name || '지원자'} 질문 상세` : '지원자'" :max-width="questionsOnly ? '1080px' : '1240px'" @close="emit('close')">
    <div v-if="!questionsOnly" class="mb-3 flex items-center gap-2">
      <button type="button" class="btn btn-sm" :disabled="!canPrev" @click="emit('prev')"><ArrowLeft :size="15" />이전 지원자</button>
      <span class="text-[0.86rem] tabular-nums text-faint">{{ index + 1 }} / {{ total }}</span>
      <button type="button" class="btn btn-sm" :disabled="!canNext" @click="emit('next')">다음 지원자<ArrowRight :size="15" /></button>
      <span v-if="detail?.applicant.closed" class="ml-auto flex items-center gap-1.5 text-[0.86rem] font-semibold text-faint"><Lock :size="14" />면접일({{ md(`${detail.applicant.lastInterviewDate}T00:00:00`) }})이 지나 고칠 수 없습니다</span>
    </div>

    <div v-if="!detail" class="space-y-2"><div v-for="n in 5" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <div v-else :class="questionsOnly ? '' : 'grid items-start gap-4 lg:grid-cols-[minmax(0,4fr)_minmax(0,6fr)]'">
      <BriefCard v-if="!questionsOnly" :name="detail.applicant.name" :badge="labelOf(APPLICANT_TYPE, detail.applicant.applicantType)" :sub="sub" :brief="detail.brief" :loading="briefRunning && !detail.briefInfo?.generatedAt" ready>
        <template #side>
          <span class="flex min-w-0 items-center gap-2">
            <span v-if="briefRunning" class="flex items-center gap-1.5 text-[0.86rem] text-sub"><RefreshCw :size="14" class="text-brand" :class="{ 'animate-spin': detail.briefInfo.status !== 'RETRY' }" />{{ briefSide }}</span>
            <template v-else>
              <span v-if="briefSide" class="truncate text-[0.84rem] tabular-nums text-faint" :title="detail.briefInfo?.regeneratedBy ? `${briefSide}(${detail.briefInfo.regeneratedBy})` : briefSide">{{ briefSide }}</span>
              <span v-if="briefLocked" class="flex shrink-0 items-center gap-1 text-[0.84rem] font-semibold text-faint" :title="briefLockTitle"><Lock :size="13" />잠김</span>
              <button v-else-if="!confirmingBrief" type="button" class="btn btn-sm shrink-0" :disabled="busy" title="사전 리포트만 새로 만듭니다. 질문은 그대로 둡니다" @click="regenerateBrief"><RefreshCw :size="14" />사전 리포트 다시 만들기</button>
            </template>
          </span>
        </template>
        <!-- 사전 리포트를 덮어쓰므로 한 번 더 묻는다(질문 쪽의 묻는 줄과 같은 모양) -->
        <template v-if="confirmingBrief && !briefRunning" #notice>
          <div class="flex flex-wrap items-center gap-2 border-b border-line bg-warn-soft px-4 py-2.5 text-[0.88rem] text-warn" role="alert">
            <span class="min-w-0 flex-1 font-medium">사전 리포트를 새로 만듭니다. 질문은 그대로 둡니다. 되돌릴 수 없습니다.</span>
            <button type="button" class="btn btn-sm" @click="confirmingBrief = false">취소</button>
            <button type="button" class="btn btn-primary btn-sm" :disabled="busy" @click="regenerateBrief">다시 만들기</button>
          </div>
        </template>
      </BriefCard>

      <section class="min-w-0" :class="{ card: !questionsOnly }">
        <!-- 질문 상세(questionsOnly): 면접 종류 탭(확인이 필요하면 빨간 점) · 오른쪽에 이전 / 다음 지원자 -->
        <div v-if="questionsOnly" class="-mt-1 flex flex-wrap items-center gap-2 border-b border-line">
          <nav class="flex" role="tablist" aria-label="면접 종류">
            <button v-for="x in detail.interviews" :key="x.interviewType" type="button" class="tab" :class="{ 'tab-on': type === x.interviewType }" role="tab" :aria-selected="type === x.interviewType" @click="type = x.interviewType">
              {{ kindName(x.interviewType, x.interviewTypeName) }}<span v-if="x.check" class="h-1.5 w-1.5 rounded-full bg-bad" :title="`${kindName(x.interviewType, x.interviewTypeName)} 질문의 확인이 필요합니다`" aria-label="확인 필요" />
            </button>
          </nav>
          <span class="ml-auto flex items-center gap-1 pb-1">
            <span v-if="detail.applicant.closed" class="mr-2 flex items-center gap-1 text-[0.84rem] font-semibold text-faint" :title="`면접일(${md(`${detail.applicant.lastInterviewDate}T00:00:00`)})이 지나 고칠 수 없습니다`"><Lock :size="13" />면접일이 지남</span>
            <button type="button" class="btn btn-ghost btn-sm h-8 px-2" :disabled="!canPrev" title="이전 지원자" aria-label="이전 지원자" @click="emit('prev')"><ArrowLeft :size="15" /></button>
            <span class="text-[0.84rem] tabular-nums text-faint">{{ index + 1 }} / {{ total }}</span>
            <button type="button" class="btn btn-ghost btn-sm h-8 px-2" :disabled="!canNext" title="다음 지원자" aria-label="다음 지원자" @click="emit('next')"><ArrowRight :size="15" /></button>
          </span>
        </div>
        <div v-else class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <!-- 첨부파일이 있는 구분(경력)에서는 제목 자리에 스위치를 둔다 -->
          <span v-if="files" class="flex items-center gap-0.5 rounded-md bg-sunken p-1" role="radiogroup" aria-label="볼 것">
            <button type="button" role="radio" :aria-checked="panel === 'questions'" class="flex h-7 items-center gap-1.5 rounded px-2.5 text-[0.86rem] font-semibold transition" :class="panel === 'questions' ? 'bg-surface text-ink shadow-card' : 'text-sub hover:text-ink'" @click="panel = 'questions'"><ListChecks :size="14" />면접 질문</button>
            <button type="button" role="radio" :aria-checked="panel === 'attachments'" class="flex h-7 items-center gap-1.5 rounded px-2.5 text-[0.86rem] font-semibold transition" :class="panel === 'attachments' ? 'bg-surface text-ink shadow-card' : 'text-sub hover:text-ink'" @click="panel = 'attachments'">
              <Paperclip :size="14" />첨부파일 <span class="tabular-nums">{{ files.length }}</span><span v-if="fileCheck" class="text-[0.78rem] font-semibold text-bad">확인 필요 {{ fileCheck }}</span>
            </button>
          </span>
          <h2 v-else class="h-sec flex items-center gap-2 px-1"><ListChecks :size="17" class="text-brand" />면접 질문</h2>
          <span v-if="panel === 'attachments'" class="ml-auto pr-1 text-[0.84rem] text-faint">파일을 누르면 추출된 글이 보입니다</span>
          <div v-else class="ml-1 flex items-center border-l border-line pl-2" role="tablist" aria-label="면접 종류">
            <button v-for="x in detail.interviews" :key="x.interviewType" type="button" class="tab h-9" :class="{ 'tab-on': type === x.interviewType }" role="tab" :aria-selected="type === x.interviewType" @click="type = x.interviewType">
              {{ kindName(x.interviewType, x.interviewTypeName) }}<span v-if="x.check" class="text-[0.78rem] font-semibold text-bad">확인 필요</span>
            </button>
          </div>
        </div>

        <!-- 첨부파일: 추출 결과와 뽑힌 글, 다시 추출 -->
        <template v-if="panel === 'attachments'">
          <!-- 다시 추출이 끝나면 서버가 사전 리포트와 기본 질문을 저절로 다시 만든다(2026-12-05. 묻는 띠는 없앴다) -->
          <p class="border-b border-line px-4 py-2 text-[0.82rem] leading-snug text-faint">다시 추출이 끝나면 사전 리포트와 질문을 저절로 다시 만듭니다. 면접일이 지난 면접 종류는 다시 만들지 않습니다.</p>
          <AttachmentList :files="files" :owner="ownerId" :busy="busy" @reextract="emit('reextract', $event)" />
        </template>
        <template v-else>
        <!-- 생성 결과 한 줄 -->
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line py-2.5 text-[0.88rem]" :class="questionsOnly ? 'px-1' : 'px-4'">
          <StatusBadge :map="QUESTION_RESULT" :value="set.status" />
          <span v-if="set.missingAttachments?.length && !running" class="badge tone-warn" :title="`쓰지 못한 첨부파일(${set.missingAttachments.join(', ')}) 없이 나머지 정보로 만든 질문입니다.`">첨부파일 없이 만듦</span>
          <span v-if="set.status === 'RETRY'" class="flex items-center gap-1.5 text-warn"><RefreshCw :size="14" />오류가 나서 다시 시도합니다<template v-if="set.nextRetryAt">({{ mdhm(set.nextRetryAt) }}<template v-if="set.maxAttempts"> · {{ set.attempts }} / {{ set.maxAttempts }}번 시도</template>)</template>. 끝나면 저절로 바뀝니다.</span>
          <span v-else-if="running" class="flex items-center gap-1.5 text-sub"><RefreshCw :size="14" class="animate-spin text-brand" />질문을 만드는 중입니다. 끝나면 저절로 바뀝니다.</span>
          <span v-else-if="partialRunning" class="flex items-center gap-1.5 text-sub"><RefreshCw :size="14" class="animate-spin text-brand" />고른 질문을 다시 만드는 중입니다. 끝나면 저절로 바뀝니다.</span>
          <template v-else>
            <!-- "만들기 전"의 까닭은 아래 빈 자리 안내가 말한다(같은 말을 두 번 적지 않는다) -->
            <span v-if="set.reason && set.status !== 'NONE'" class="min-w-0" :class="set.status === 'FAILED' ? 'text-bad' : 'text-sub'">{{ set.reason }}</span>
            <span v-if="set.showingPrevious" class="text-sub">앞서 만든 질문을 보여 줍니다.</span>
            <span v-if="questionsOnly ? shortMeta : meta" class="tabular-nums text-faint">{{ questionsOnly ? shortMeta : meta }}</span>
          </template>
          <span v-if="set.locked" class="ml-auto flex items-center gap-1 text-[0.84rem] font-semibold text-faint"><Lock :size="13" />잠김</span>
          <button v-else-if="!questionsOnly && canRegen && wholeRegen && !confirming && !running && !partialRunning" type="button" class="btn btn-sm ml-auto" :class="{ 'btn-primary': set.check }" :disabled="busy || running" :title="othersLabel ? `${kindName(type, set.interviewTypeName)} 질문을 만들고, 질문이 없는 ${othersLabel} 질문도 이어서 만듭니다` : undefined" @click="regenerate"><RefreshCw :size="14" />{{ set.questions.length ? '질문 다시 만들기' : othersLabel ? `질문 만들기 (${kindName(type, set.interviewTypeName)} · ${othersLabel})` : '질문 만들기' }}</button>
        </div>
        <!-- 지워지는 질문이 있을 때 한 번 더 묻는다 -->
        <div v-if="confirming" class="flex flex-wrap items-center gap-2 border-b border-line bg-warn-soft px-4 py-2.5 text-[0.88rem] text-warn">
          <span class="min-w-0 flex-1 font-medium">{{ kindName(type, set.interviewTypeName) }} 질문 {{ set.questions.length }}개를 지우고 새로 만듭니다. 사전 리포트는 그대로 둡니다. 되돌릴 수 없습니다.</span>
          <button type="button" class="btn btn-sm" @click="confirming = false">취소</button>
          <button type="button" class="btn btn-primary btn-sm" :disabled="busy" @click="regenerate">지우고 다시 만들기</button>
        </div>
        <!-- 질문 상세: 사전 리포트 다시 만들기를 한 번 더 묻는다(아래 단추 줄에서 누른다) -->
        <div v-if="questionsOnly && confirmingBrief && !briefRunning" class="flex flex-wrap items-center gap-2 border-b border-line bg-warn-soft px-4 py-2.5 text-[0.88rem] text-warn" role="alert">
          <span class="min-w-0 flex-1 font-medium">사전 리포트를 새로 만듭니다. 질문은 그대로 둡니다. 되돌릴 수 없습니다.</span>
          <button type="button" class="btn btn-sm" @click="confirmingBrief = false">취소</button>
          <button type="button" class="btn btn-primary btn-sm" :disabled="busy" @click="regenerateBrief">다시 만들기</button>
        </div>
        <p v-if="set.needsRegeneration && !running" class="border-b border-line px-4 py-2 text-[0.82rem] leading-snug text-warn">이 질문을 만든 뒤에 지원자 정보가 바뀌었습니다. 저녁 자동 생성이 다시 만듭니다.<template v-if="!set.locked && canRegen"> 지금 바꾸려면 질문을 다시 만들어 주세요.</template></p>
        <p v-if="set.missingAttachments?.length && !running" class="border-b border-line px-4 py-2 text-[0.82rem] leading-snug text-warn">쓰지 못한 첨부파일({{ set.missingAttachments.join(', ') }}) 없이 나머지 정보로 만든 질문입니다(추출 실패 · 글자 적음 · 받기 실패).<template v-if="!set.locked && canRegen"> 첨부파일 탭에서 다시 추출하면 사전 리포트와 질문을 다시 만듭니다.</template></p>
        <p v-if="set.briefChanged && !running && !partialRunning" class="border-b border-line px-4 py-2 text-[0.82rem] leading-snug text-warn">사전 리포트를 다시 만들기 전에 만든 질문입니다.<template v-if="!set.locked && canRegen"> 새 사전 리포트로 만들려면 {{ questionsOnly ? '아래의 질문 다시 만들기를' : '전체 선택 뒤 고른 질문 다시 만들기를' }} 눌러 주세요.</template></p>
        <p v-if="set.locked" class="border-b border-line px-4 py-2 text-[0.82rem] leading-snug text-faint">면접일({{ set.interviewDate ? md(`${set.interviewDate}T00:00:00`) : '오늘' }})부터는 질문을 다시 만들 수 없습니다. 면접에 쓴 질문을 기록으로 그대로 둡니다.</p>
        <p v-else-if="!questionsOnly && set.agent && set.questions.length" class="border-b border-line px-4 py-2 text-[0.82rem] text-faint">{{ agentLabel(set.agent) }} 에이전트의 질문 유형으로 만든 질문입니다. 마음에 들지 않는 질문을 골라 다시 만들 수 있습니다. 모두 바꾸려면 전체 선택을 누르세요. 사전 리포트는 그대로 둡니다.<template v-if="set.defaultPersona"> 면접위원 화면에서는 기본 페르소나 ‘{{ set.defaultPersona.name }}’의 말투로 보입니다.</template></p>

        <EmptyState v-if="!set.agent" title="맞는 면접 종류가 없습니다" hint="이 지원자의 유형에 맞는 면접 종류를 찾지 못했습니다.">
          <template #icon><ListChecks :size="22" /></template>
        </EmptyState>
        <EmptyState v-else-if="set.status === 'SKIPPED' && set.agent.enabled" title="질문을 만들지 않았습니다" :hint="set.reason || '이 면접 종류에 맞춰진 면접 일정이 없어 질문을 만들지 않았습니다. 일정이 맞춰지면 다음에 가져올 때 만듭니다.'">
          <template #icon><ListChecks :size="22" /></template>
        </EmptyState>
        <EmptyState v-else-if="set.status === 'SKIPPED'" title="이 면접 종류는 사용하지 않습니다" hint="면접 종류의 사용 여부가 N이라 질문을 만들지 않습니다.">
          <template #icon><ListChecks :size="22" /></template>
        </EmptyState>
        <div v-else-if="running" class="space-y-2 p-4"><div v-for="n in 4" :key="n" class="h-16 animate-pulse rounded-md bg-sunken" /></div>
        <EmptyState v-else-if="set.status === 'NONE'" title="아직 이 지원자의 질문을 만들지 않았습니다" :hint="set.locked ? '면접일이 지나 만들 수 없습니다.' : canRegen ? `지금 만들려면 ‘질문 만들기’를 눌러 주세요.${othersLabel ? ` 질문이 없는 ${othersLabel} 질문도 함께 만듭니다.` : ''} 누르지 않으면 다음 자동 생성 때 만들어집니다.` : '다음 자동 생성 때 만들어집니다.'">
          <template #icon><ListChecks :size="22" /></template>
        </EmptyState>
        <EmptyState v-else-if="!set.questions.length" title="질문을 만들지 못했습니다" :hint="`${set.reason} ${set.locked ? '' : `‘질문 만들기’를 눌러 다시 만들어 주세요.${othersLabel ? ` 질문이 없는 ${othersLabel} 질문도 함께 만듭니다.` : ''}`}`">
          <template #icon><ListChecks :size="22" /></template>
        </EmptyState>
        <template v-else>
          <!-- 고른 질문만 다시 만들기: 고르는 줄과 한 번 더 묻는 줄 -->
          <div v-if="!questionsOnly && pickable && !confirmingPick" class="sticky top-0 z-10 flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-sunken px-4 py-2 text-[0.86rem]">
            <label class="flex items-center gap-2 font-semibold text-ink"><input type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" :checked="allPicked" :indeterminate.prop="!!picked.length && !allPicked" :disabled="busy" @change="toggleAll" />전체 선택</label>
            <span :class="picked.length ? 'font-semibold text-brand' : 'text-faint'">{{ picked.length ? `${pickedLabel} 골랐습니다` : '다시 만들 질문이나 꼬리 질문을 고르세요' }}</span>
            <button v-if="picked.length" type="button" class="btn btn-ghost btn-sm h-7 px-2" @click="picked = []">고르기 해제</button>
            <button type="button" class="btn btn-sm ml-auto" :class="{ 'btn-primary': picked.length }" :disabled="!picked.length || busy" @click="regeneratePicked"><RefreshCw :size="14" :class="{ 'animate-spin': busy }" />{{ busy ? '다시 만드는 중…' : '고른 질문 다시 만들기' }}</button>
          </div>
          <div v-if="confirmingPick" class="sticky top-0 z-10 flex flex-wrap items-center gap-2 border-b border-line border-l-2 border-l-warn bg-surface px-4 py-2.5 text-[0.88rem]" role="alert">
            <span class="min-w-0 flex-1 font-medium text-ink"><template v-if="allPicked">질문 {{ set.questions.length }}개와 그 예상 꼬리 질문을 모두 새로 만듭니다. 사전 리포트는 그대로 둡니다. 되돌릴 수 없습니다.</template><template v-else-if="pickedMains.length">고른 {{ pickedLabel }}를 새로 만듭니다. 고른 질문은 그 예상 꼬리 질문도 함께 새로 만들고, 고르지 않은 것과 사전 리포트는 그대로 둡니다.</template><template v-else>고른 꼬리 질문 {{ pickedFollows }}개를 새로 만듭니다. 질문과 고르지 않은 꼬리 질문, 사전 리포트는 그대로 둡니다.</template></span>
            <button type="button" class="btn btn-sm" @click="confirmingPick = false">취소</button>
            <button type="button" class="btn btn-primary btn-sm" :disabled="busy" @click="regeneratePicked">다시 만들기</button>
          </div>
          <div v-if="chips.length" class="flex flex-wrap items-center gap-1.5 border-b border-line px-1 py-2 text-[0.84rem]" role="radiogroup" aria-label="페르소나">
            <span class="mr-0.5 text-faint">페르소나</span>
            <button type="button" role="radio" :aria-checked="!persona" class="btn btn-sm h-7 px-2.5" :class="!persona ? 'border-ink bg-sunken font-semibold' : 'text-sub'" @click="pickPersona(null)">기본</button>
            <button v-for="c in chips" :key="c.id" type="button" role="radio" :aria-checked="persona === c.id" class="btn btn-sm h-7 gap-1.5 px-2.5" :class="persona === c.id ? 'border-ink bg-sunken font-semibold' : 'text-sub'" :title="c.state === 'READY' ? `${c.name} 말투로 바꾼 질문` : `${c.name}: ${CHIP_STATE[c.state]}`" @click="pickPersona(c.id)">
              <span class="tone-code h-2 w-2 shrink-0 rounded-full bg-[rgb(var(--tone))]" :style="badgeStyle(c.tone)" aria-hidden="true" />{{ c.name }}<span v-if="c.state !== 'READY'" class="text-[0.78rem] font-normal text-faint">· {{ CHIP_STATE[c.state] }}</span>
            </button>
          </div>
          <p v-if="persona && personaSet?.personaStale" class="px-1 pt-2 text-[0.82rem] text-faint">앞의 기본 질문으로 만든 말투입니다. 지금 기본 질문의 말투는 아직 만들지 않았습니다.</p>
          <p v-if="persona && !personaLoading && !personaError && personaSet && !personaSet.questions.length" class="px-1 py-6 text-center text-[0.88rem] text-sub">{{ personaSet.note || '이 페르소나의 질문이 없습니다.' }}</p>
          <p v-if="persona && personaError" class="px-1 py-6 text-center text-[0.88rem] text-bad">{{ personaError }}</p>
          <div v-if="persona && personaLoading" class="space-y-2 py-2"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
          <div v-if="questionsOnly && canSort && !(persona && personaLoading)" class="flex items-center gap-2 border-b border-line px-1 py-2 text-[0.84rem]" role="radiogroup" aria-label="질문 정렬">
            <span class="text-faint">정렬</span>
            <button v-for="[k, label] in [['priority', '우선순위 순'], ['score', '첫 질문 지수 순']]" :key="k" type="button" role="radio" :aria-checked="sortBy === k" class="btn btn-sm h-7 px-2.5" :class="sortBy === k ? 'border-ink bg-sunken font-semibold' : 'text-sub'" @click="sortBy = k">{{ label }}</button>
          </div>
          <PreparedQuestionList v-if="!(persona && personaLoading)" v-model="picked" :questions="shownQuestions" :selectable="pickable" :disabled="busy || confirmingPick" :running-ids="partialIds" :expandable="questionsOnly" />
        </template>
        </template>
      </section>
    </div>

    <template #footer>
      <!-- 질문 상세(2026-12-15. v9): 안내 · 사전 리포트 다시 만들기 · 질문 다시 만들기(고르면 "고른 질문 n개 다시 만들기") · 닫기 -->
      <template v-if="questionsOnly && detail && set">
        <span class="mr-auto flex min-w-0 items-center gap-2 self-center text-[0.84rem] text-faint">
          <template v-if="picked.length"><b class="font-semibold text-brand">{{ pickedLabel }} 골랐습니다</b><button type="button" class="btn btn-ghost btn-sm h-7 px-2" @click="clearPicks">고르기 해제</button></template>
          <template v-else-if="detail.applicant.closed">면접일이 지나 다시 만들 수 없습니다</template>
          <template v-else-if="pickable">질문을 골라 그 질문만 다시 만들 수 있습니다</template>
          <span v-if="briefSide" class="truncate border-l border-line pl-2" :title="detail.briefInfo?.regeneratedBy ? `사전 리포트 ${briefSide}(${detail.briefInfo.regeneratedBy})` : `사전 리포트 ${briefSide}`">사전 리포트 {{ briefSide }}</span>
        </span>
        <button type="button" class="btn" :disabled="busy || briefLocked || briefRunning || confirmingBrief" :title="briefLocked ? briefLockTitle : '이 지원자의 사전 리포트만 새로 만듭니다. 질문은 그대로 둡니다'" @click="regenerateBrief"><RefreshCw :size="15" :class="{ 'animate-spin': briefRunning }" />사전 리포트 다시 만들기</button>
        <button v-if="!set.locked && set.agent" type="button" class="btn" :class="{ 'btn-primary': picked.length || set.check }" :disabled="busy || !footRegenOk || confirming || confirmingPick" :title="othersLabel ? `${kindName(type, set.interviewTypeName)} 질문을 만들고, 질문이 없는 ${othersLabel} 질문도 이어서 만듭니다` : undefined" @click="footRegen"><RefreshCw :size="15" />{{ footRegenLabel }}</button>
      </template>
      <button type="button" class="btn" @click="emit('close')">닫기</button>
    </template>
  </Modal>
</template>
