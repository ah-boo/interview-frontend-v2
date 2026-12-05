<script setup>
// 면접위원 > 신입 > 조 면접: 한 조의 지원자를 순번대로 넘기며, 지원자의 사전 리포트와 미리 만든 질문을 보고 면접한다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 "질문 화면"(녹음을 쓰지 않는 면접의 면접 방) — 왼쪽 지원자 요약, 가운데 질문과 예상 꼬리 질문,
//            질문을 누르면 "물었음"("남은 것만" 단추는 2026-11-29 사용자 지시로 뺐다). 개발팀 원본의 면접 방(features/room)은 면접 한 건 · 녹음 기준이라 모양만 참고해 새로 썼다.
// 바꾼 것(4차 미팅):
//   - 면접 한 건이 아니라 조 단위다. 위쪽에서 조의 지원자를 고르고 "다음 지원자"로 바로 넘어간다. 평가를 적는 곳이 없다.
//   - 신입은 상태를 관리하지 않는다. "물었음" 표시는 서버에 저장하지 않고 이 브라우저 창에만 남긴다(2026-11-30부터 새로 고쳐도 남는다). 면접의 시작 · 종료를 기록하지 않는다("면접 진행"은 질문 창을 띄우는 단추다).
//   - 질문을 누른 뒤에는 그 아래 예상 꼬리 질문도 하나씩 눌러 표시할 수 있다(2026-11-27 사용자 결정). 질문의 표시를 풀면 꼬리 질문의 표시도 풀린다.
//   - 면접위원마다 질문을 다시 만들 수 있다: 페르소나를 고르고, 이유를 고르거나 적는다(RegenerateDialog.vue. 2026-11-27 사용자 결정).
//     다시 만든 질문은 내 화면에만 적용되고, "처음 질문으로" 되돌릴 수 있다. 사전 리포트 접기 단추는 같은 날 지웠다.
//   - 신입 일정 파일에 면접 종류를 가르는 칸이 없어, 그 지원자의 유형에 등록된 면접 종류의 질문을 탭으로 모두 보여 준다(2026-11-27: 면접 종류는 유형마다 수와 이름이 다르다)(정해지면 하나만 보여 준다).
//   - "면접 진행"(2026-11-27 사용자 지시로 "면접 시작"에서 바꿈. 신입은 진행 상태를 관리하지 않아 "시작"이 맞지 않는다)을 누르면 질문과 꼬리 질문이 다른 화면 위에 늘 떠 있는 작은 창으로 뜬다(2026-11-27 사용자 결정. 기존 목업의 "질문 창"과 같은 방식. lib/floatWindow.js).
//     Knox 화면을 보면서도 질문이 가려지지 않는다. 시작 · 종료는 저장하지 않는다(신입은 상태를 관리하지 않는다). 창 안에서도 지원자를 넘길 수 있다.
//     창에는 탭이 둘이다: 사전 리포트 / 질문(순서는 2026-11-28 사용자 지시.2026-11-27 사용자 결정 "팝업 안에서도 사전 리포트를 함께", "탭 방식").
//     창에서 다른 지원자로 넘어가면 사전 리포트 탭이 먼저 나온다(2026-11-27 사용자 결정 "먼저 리포트를 확인하고 질문을 확인할 수 있도록").
//   - 면접일이 지난 조(group.locked. 면접일 다음 날부터)는 볼 수만 있다(지금은 임시로 "면접 진행"만 열어 두었다. 아래 PAST_OPEN): "면접 진행"과 "질문 다시 만들기" · "처음 질문으로"가 없다(2026-11-27 사용자 결정 "면접일이 지나면 막아야").
// 가져오지 않은 것: 내 메모, 진행 시간, 면접일 전에 시작하지 못하게 막는 것.
// 2026-12-05: 조는 시즌 · 면접 종류 · 조 코드로 가린다(주소 /interviewer/new-grad/groups/{시즌}/{면접 종류}/{조}). 그 조의 면접 종류의 질문만 온다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.newGradGroup · newGradGroupApplicant · regenerateNewGradQuestions · resetNewGradQuestions).
// 2026-11-29 사용자 지시: 시안이 뺀 사전 리포트의 지원자 이름 줄을 되돌렸다(2026-11-27 결정 "신입 조 면접은 이름이 있어야 한다". 위쪽은 지원자를 고르는 탭이다).
// [디자인 시안 2026-11-29] 지금 보는 지원자의 이름을 화면에서 가장 크게 두었다(지원자는 밑줄 탭으로 고른다). 사전 리포트와 질문은 카드 대신 세로선으로 나눈 두 칸이고, 질문 글을 조금 키우고 꼬리 질문은 왼쪽 세로선으로 묶었다. 본문의 주 단추는 한 번에 하나만 파랗다. 질문 창은 이름 크기와 표시 모양만 다듬었다. 동작과 데이터는 그대로다.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, CornerDownRight, FileText, Flag, Info, ListChecks, Lock, PictureInPicture2, Play, RefreshCw, Users } from 'lucide-vue-next'
import BriefCard from '@/components/BriefCard.vue'
import RegenerateDialog from './RegenerateDialog.vue'
import RegenBand from './RegenBand.vue'
import EmptyState from '@/components/EmptyState.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import FloatModePick from '@/components/FloatModePick.vue'
import { myApi, personaApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { useAuth } from '@/stores/auth.js'
import { md } from '@/lib/format.js'
import { openFloatWindow } from '@/lib/floatWindow.js'
import { APPLICANT_TYPE, agentLabel, kindName, labelOf } from '@/lib/labels.js'

const props = defineProps({ season: { type: String, required: true }, kind: { type: String, required: true }, code: { type: String, required: true } })
const route = useRoute()
const router = useRouter()
const ui = useUi()
const auth = useAuth()

const group = ref(null)
const detail = ref(null) // 고른 지원자의 { applicant, brief, interviews }
const loadingDetail = ref(false)
const detailError = ref(false) // 고른 지원자의 사전 리포트와 질문을 읽지 못했다
const personas = ref([]) // 사용 중인 페르소나(질문 다시 만들기 팝업에서 고른다)
const regenOpen = ref(false)
const regenBusy = ref(false)
const interviewType = ref(props.kind)
// 물었음 표시: 질문은 "접수번호:질문 id", 그 질문의 예상 꼬리 질문은 "접수번호:질문 id#번호" → true.
// 이 브라우저 창에만 남긴다(sessionStorage. 2026-11-30 사용자 결정 "물었음이나 상태 체크가 필요해"): 새로 고치거나 목록에 다녀와도 남고, 창을 닫으면 사라진다.
// 서버에는 저장하지 않는다(신입은 상태를 관리하지 않는다. 기록으로 남길지는 현업에 묻는다). 열쇠는 사번 · 조 · 면접일이다
const asked = reactive({})
// 조 이름: "인성 A1 조"
const groupTitle = computed(() => `${String(group.value?.interviewTypeName || '').replace(/ 면접$/, '')} ${props.code} 조`.trim())
const askedStore = () => `iv.asked.${auth.user?.employeeNo || ''}.${props.season}.${props.kind}.${props.code}.${group.value?.date || ''}`
function restoreAsked() {
  Object.keys(asked).forEach((k) => delete asked[k])
  try {
    Object.assign(asked, JSON.parse(sessionStorage.getItem(askedStore()) || '{}'))
  } catch {
    /* 못 읽으면 빈 채로 둔다 */
  }
}
watch(asked, () => {
  if (!group.value) return
  try {
    sessionStorage.setItem(askedStore(), JSON.stringify(asked))
  } catch {
    /* 못 적어도 화면은 그대로 쓴다 */
  }
})

const dayLabel = (d) => (d ? md(`${d}T00:00:00`) : '날짜 없음')

const applicants = computed(() => group.value?.applicants || [])
// 보고 있는 지원자는 주소의 ?applicant= 에 남긴다. 없거나 이 조의 사람이 아니면 첫 번째 지원자
const currentNo = computed(() => {
  const q = String(route.query.applicant || '')
  return applicants.value.some((a) => a.applicantNo === q) ? q : applicants.value[0]?.applicantNo || ''
})
const index = computed(() => applicants.value.findIndex((a) => a.applicantNo === currentNo.value))
const current = computed(() => applicants.value[index.value] || null)
// 지금 지원자의 유형 이름(읽어 온 내용이 지금 지원자의 것일 때만)
const typeBadge = computed(() => (detail.value?.applicant.applicantNo === currentNo.value ? labelOf(APPLICANT_TYPE, detail.value.applicant.applicantType) : ''))
const pick = (no) => no !== currentNo.value && router.replace({ name: 'group-room', params: { season: props.season, kind: props.kind, code: props.code }, query: { applicant: no } })

// 지원자를 빠르게 넘기면 응답이 뒤바뀌어 올 수 있다. 마지막에 부른 요청의 답만 쓰고, 넘길 때 앞 지원자의 내용을 먼저 비운다
let detailSeq = 0
async function loadDetail() {
  const no = currentNo.value
  if (!no) return
  const seq = ++detailSeq
  detail.value = null
  detailError.value = false
  loadingDetail.value = true
  try {
    const d = await myApi.newGradGroupApplicant(props.season, props.kind, props.code, no)
    if (seq === detailSeq) detail.value = d
  } catch (e) {
    if (seq !== detailSeq) return
    detailError.value = true
    ui.fail(e)
  } finally {
    if (seq === detailSeq) loadingDetail.value = false
  }
}
async function init() {
  group.value = null
  detail.value = null
  try {
    group.value = await myApi.newGradGroup(props.season, props.kind, props.code)
    restoreAsked()
    await loadDetail()
    // 페르소나 목록은 다시 만들기 팝업에서만 쓴다. 못 읽어도 화면은 그대로 쓴다
    personaApi.list().then((r) => (personas.value = r.items.filter((p) => p.enabled))).catch(() => {})
  } catch (e) {
    // 내가 들어가는 조가 아니면 목록으로 돌아간다
    ui.fail(e)
    router.replace({ name: 'iv-newgrad' })
  }
}
onMounted(init)
// 주소의 조가 바뀌면(같은 화면에서 다른 조로) 처음부터 다시 읽는다
watch(() => `${props.season}:${props.kind}:${props.code}`, init)
watch(currentNo, (no, old) => {
  if (group.value && no && no !== old) {
    // 질문 창이 떠 있으면 다른 지원자로 넘어갈 때 사전 리포트부터 보여 준다(리포트를 먼저 보고 질문을 본다. 2026-11-27 사용자 결정)
    if (float.value) {
      floatTab.value = 'brief'
      float.value.win.scrollTo?.(0, 0)
    }
    loadDetail()
  }
})

// 면접 종류 탭: 그 지원자의 유형에 등록된 면접 종류마다 하나(2026-11-27 사용자 결정: 유형마다 면접 종류의 수와 이름이 다르다)
const TYPE_TABS = computed(() => (detail.value?.interviews || []).map((x) => ({ value: x.interviewType, label: kindName(x.interviewType, x.interviewTypeName) })))
// 고른 면접 종류가 그 지원자의 유형에 없으면 첫 면접 종류를 고른다
watch(TYPE_TABS, (tabs) => {
  if (tabs.length && !tabs.some((t) => t.value === interviewType.value)) interviewType.value = tabs[0].value
})
const interview = computed(() => detail.value?.interviews.find((x) => x.interviewType === interviewType.value) || null)
const key = (q) => `${currentNo.value}:${q.id}`
const questions = computed(() => interview.value?.questions || [])
const askedCount = computed(() => questions.value.filter((q) => asked[key(q)]).length)
// 예상 꼬리 질문의 표시. 질문을 먼저 눌러야(물었음) 고를 수 있다
const fkey = (q, i) => `${key(q)}#${i}`
const followCount = computed(() => questions.value.reduce((sum, q) => sum + q.followUps.filter((_, i) => asked[fkey(q, i)]).length, 0))
function toggle(q) {
  asked[key(q)] = !asked[key(q)]
  // 질문의 표시를 풀면 그 질문의 꼬리 질문 표시도 함께 푼다
  if (!asked[key(q)]) q.followUps.forEach((_, i) => delete asked[fkey(q, i)])
}
const toggleFollow = (q, i) => asked[key(q)] && (asked[fkey(q, i)] = !asked[fkey(q, i)])
// 조의 지원자 탭에 붙는 작은 표시: 그 지원자에게 물은 질문이 하나라도 있는가
const touched = (no) => Object.keys(asked).some((k) => k.startsWith(`${no}:`) && asked[k])

// ---- 질문 다시 만들기(내 화면에만) ----
const regen = computed(() => interview.value?.regen || null)
// 면접일이 지난 조: 볼 수만 있다
const closed = computed(() => !!group.value?.locked)
// [임시] 지난 조에서도 "면접 진행"(질문 창)을 누를 수 있게 열어 둔다(2026-11-28 사용자 지시: "우선은 지금은 지난 것도 볼 수 있게. 결과적으로는 막는 것이 맞다").
// 질문 창은 보기만 하는 것이라 저장되는 것이 없다. "질문 다시 만들기"와 "처음 질문으로"는 지난 조에서 그대로 막는다(서버도 막는다).
// 되돌릴 때는 이 값을 false 로 바꾼다.
const PAST_OPEN = true
const floatClosed = computed(() => closed.value && !PAST_OPEN)
const canRegen = computed(() => !!interview.value?.agent?.enabled && !loadingDetail.value && !closed.value)
// 그 지원자 · 그 면접 종류의 물었음 표시를 지운다(질문이 바뀌었으므로). 바뀌기 전 질문의 키로 지운다(질문 id 의 모양에 기대지 않는다)
const askedKeys = () => questions.value.map(key)
function clearAsked(keys) {
  Object.keys(asked).forEach((k) => keys.some((q) => k === q || k.startsWith(`${q}#`)) && delete asked[k])
}
async function regenerate(payload) {
  regenBusy.value = true
  const no = currentNo.value
  const oldKeys = askedKeys()
  try {
    const d = await myApi.regenerateNewGradQuestions(props.season, props.kind, props.code, no, { interviewType: interviewType.value, ...payload })
    regenOpen.value = false
    // 기다리는 동안 다른 지원자로 넘어갔으면 지금 화면을 덮지 않는다(그 지원자로 돌아가면 다시 만든 질문이 보인다)
    if (no !== currentNo.value) return
    detailSeq += 1
    detail.value = d
    clearAsked(oldKeys)
    regenOpen.value = false
    ui.toast(`${current.value.name} 지원자의 ${kindName(interviewType.value, interview.value?.interviewTypeName)} 질문 ${questions.value.length}개를 다시 만들었습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    regenBusy.value = false
  }
}
async function resetQuestions() {
  if (regenBusy.value) return
  regenBusy.value = true
  const no = currentNo.value
  const oldKeys = askedKeys()
  try {
    const d = await myApi.resetNewGradQuestions(props.season, props.kind, props.code, no, interviewType.value)
    if (no !== currentNo.value) return
    detailSeq += 1
    detail.value = d
    clearAsked(oldKeys)
    ui.toast('처음 질문으로 돌아갔습니다.', 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    regenBusy.value = false
  }
}

const prev = () => index.value > 0 && pick(applicants.value[index.value - 1].applicantNo)
// 마지막 지원자에서 누르면 첫 번째 지원자로 돌아간다(2026-11-27 사용자 지시. 예전에는 마지막에서 "조 면접 마치기"로 바뀌었다)
const next = () => applicants.value.length > 1 && pick(applicants.value[(index.value + 1) % applicants.value.length].applicantNo)
const last = computed(() => index.value === applicants.value.length - 1)
// ---- 면접 진행 · 종료와 질문 창(항상 위 창) ----
const float = shallowRef(null) // 떠 있는 질문 창 { win, root, alwaysOnTop }. 없으면 질문을 본문에 그린다
// 창 안의 탭: 사전 리포트 / 질문(2026-11-28 사용자 지시 "흐름상 사전 리포트가 먼저 있고 질문이 있는 것이 맞다").
// 창을 띄울 때도, 다른 지원자로 넘어갈 때도(위의 watch) 사전 리포트부터 보인다
const floatTab = ref('brief')
const FLOAT_TABS = [{ key: 'brief', label: '사전 리포트', icon: FileText }, { key: 'questions', label: '질문', icon: ListChecks }]
// 창의 "다음"은 한 걸음씩 간다: 사전 리포트 → 그 지원자의 질문 → 다음 지원자의 사전 리포트(2026-11-28 사용자 지시
// "면접 진행을 누르면 사전 리포트, 다음을 누르면 질문, 한 번 더 눌러야 다음 지원자"). "이전"은 그 반대로 한 걸음 돌아간다.
function floatShow(tab) {
  floatTab.value = tab
  float.value?.win.scrollTo?.(0, 0)
}
const floatNext = () => (floatTab.value === 'brief' ? floatShow('questions') : next())
const floatPrev = () => (floatTab.value === 'questions' ? floatShow('brief') : prev())
async function openFloat() {
  const f = await openFloatWindow({ title: `${groupTitle.value} 면접 질문` })
  if (!f) {
    ui.toast('질문 창을 띄우지 못했습니다. 주소창에서 팝업 차단을 풀고 ‘면접 진행’을 다시 눌러 주세요.', 'bad')
    return
  }
  floatTab.value = 'brief'
  float.value = f
  // 사용자가 창을 직접 닫으면 질문을 본문으로 되돌린다
  f.win.addEventListener('pagehide', () => {
    if (float.value?.win === f.win) float.value = null
  })
}
async function closeFloat() {
  const f = float.value
  if (!f) return
  float.value = null
  await nextTick() // 질문을 본문으로 옮긴 뒤에 창을 닫는다
  f.win.close()
}
onBeforeUnmount(() => float.value?.win.close())

async function finish() {
  await closeFloat()
  // 면접위원 각자의 화면이라 마칠 때 알리지 않고 목록으로 돌아간다(2026-11-27 사용자 결정)
  router.push({ name: 'iv-newgrad' })
}
</script>

<template>
  <div class="space-y-4">
    <button type="button" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-sub hover:text-ink" @click="router.push({ name: 'iv-newgrad' })"><ArrowLeft :size="16" />신입 면접</button>

    <div v-if="!group" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h1 class="h-page">{{ groupTitle }} 면접</h1>
          <p class="text-[0.9rem] tabular-nums text-sub">{{ dayLabel(group.date) }} · 면접위원 {{ group.interviewers.map((x) => x.name).join(', ') }}</p>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <span v-if="closed" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-faint"><Lock :size="15" />{{ floatClosed ? '면접일이 지나 볼 수만 있습니다' : '면접일이 지난 조입니다' }}</span>
          <FloatModePick v-if="!floatClosed" :disabled="!!float" />
          <template v-if="floatClosed" />
          <button v-else-if="float" type="button" class="btn" title="질문 창을 닫고 질문을 이 화면에서 봅니다" @click="closeFloat"><PictureInPicture2 :size="16" />질문 창 닫기</button>
          <button v-else type="button" class="btn btn-primary" :disabled="!applicants.length" title="누르면 질문과 꼬리 질문이 다른 화면 위에 늘 떠 있는 작은 창으로 뜹니다" @click="openFloat"><Play :size="16" />면접 진행</button>
          <!-- 조 면접 마치기: 늘 보인다(2026-11-27 사용자 지시). 질문 창을 닫고 목록으로 돌아간다 -->
          <button type="button" class="btn" title="질문 창을 닫고 신입 면접 목록으로 돌아갑니다" @click="finish"><Flag :size="15" />조 면접 마치기</button>
        </div>
      </div>

      <section v-if="!applicants.length" class="card">
        <EmptyState title="이 조에 지원자가 없습니다" hint="관리자가 올린 지원자 일정 파일에 이 조의 지원자가 없습니다.">
          <template #icon><Users :size="22" /></template>
        </EmptyState>
      </section>

      <template v-else>
        <div>
        <!-- 조의 지원자: 순번대로 고른다(밑줄 탭) -->
        <div class="flex flex-wrap border-b border-line" role="tablist" aria-label="조의 지원자">
          <button v-for="a in applicants" :key="a.applicantNo" type="button" role="tab" :aria-selected="a.applicantNo === currentNo" class="tab" :class="{ 'tab-on': a.applicantNo === currentNo }" @click="pick(a.applicantNo)">
            <span class="flex h-5 w-5 items-center justify-center rounded-full text-[0.78rem] font-bold tabular-nums" :class="touched(a.applicantNo) ? 'bg-ok-soft text-ok' : a.applicantNo === currentNo ? 'bg-ink text-surface' : 'bg-sunken text-sub'"><Check v-if="touched(a.applicantNo)" :size="12" /><template v-else>{{ a.order }}</template></span>
            {{ a.name }}<span v-if="touched(a.applicantNo)" class="sr-only">(물은 질문 있음)</span>
          </button>
        </div>

        <!-- 지금 지원자: 이 화면에서 가장 큰 글자 -->
        <div class="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-3.5">
          <div class="min-w-0 border-l-2 border-brand pl-4">
            <h2 class="flex flex-wrap items-center gap-2.5 text-[1.7rem] font-bold leading-tight tracking-tight">{{ current.name }}<span v-if="typeBadge" class="badge tone-neutral tracking-normal">{{ typeBadge }}</span></h2>
            <p class="mt-0.5 text-[0.93rem] tabular-nums text-sub">순번 {{ current.order }} · {{ current.applicantNo }} · {{ current.jobCategory }} · {{ current.applyDivision }}</p>
          </div>
          <div class="flex items-center gap-2">
            <span class="mr-1 text-[0.86rem] tabular-nums text-faint">{{ index + 1 }} / {{ applicants.length }}</span>
            <button type="button" class="btn" :disabled="index === 0" @click="prev"><ArrowLeft :size="16" />이전 지원자</button>
            <!-- 주 단추는 한 번에 하나: 위의 "면접 진행"이 파랄 때는 이 단추를 보통 단추로 둔다 -->
            <button type="button" class="btn" :class="float || floatClosed ? 'btn-primary' : ''" :disabled="applicants.length < 2" :title="last ? '첫 번째 지원자로 돌아갑니다' : ''" @click="next">다음 지원자<ArrowRight :size="16" /></button>
          </div>
        </div>

        <!-- 사전 리포트와 질문: 카드로 감싸지 않고 세로선 하나로 나눈 두 칸 -->
        <div class="grid border-y border-line lg:grid-cols-[380px_minmax(0,1fr)]">
          <!-- 사전 리포트(공통 부품. 경력의 사전 리포트 화면과 같은 모양). 신입 조 면접은 리포트 안에 지원자 이름 줄이 있어야 한다(2026-11-27 사용자 결정) -->
          <BriefCard flat class="border-b border-line lg:border-b-0 lg:border-r" :name="current.name" :badge="typeBadge" :sub="`${current.applicantNo} · ${current.jobCategory} · ${current.applyDivision}`" :side="`순번 ${current.order}`" :brief="detail?.brief || null" :loading="loadingDetail" :ready="!!detail" />

          <!-- 질문 창이 떠 있는 동안 본문의 질문 자리에 두는 안내 -->
          <div v-if="float" class="m-4 flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line px-6 py-10 text-center">
            <PictureInPicture2 :size="24" class="text-faint" />
            <p class="font-semibold">질문과 꼬리 질문이 {{ float.alwaysOnTop ? '항상 위 창' : '별도 창' }}에 떠 있습니다</p>
            <p class="max-w-md text-[0.9rem] leading-snug text-sub">{{ float.alwaysOnTop ? '다른 화면을 봐도 가려지지 않습니다.' : float.plain ? '세로를 꽉 채운 일반 창입니다(시안). 다른 화면을 누르면 그 뒤로 가려집니다.' : '이 브라우저는 항상 위 창을 지원하지 않아 일반 창으로 띄웠습니다(크롬, 엣지 권장).' }} 그 창에서 지원자를 넘기고 사전 리포트도 탭으로 볼 수 있습니다. 창을 닫으면 질문이 여기로 돌아옵니다.</p>
            <button type="button" class="btn mt-1" @click="closeFloat">이 화면으로 되돌리기</button>
          </div>

          <!-- 질문과 예상 꼬리 질문: 면접을 시작하면 항상 위 창(float.root)으로 옮겨 그린다. 떠 있지 않으면 이 자리에 그린다 -->
          <Teleport :to="float?.root || 'body'" :disabled="!float">
          <!-- 창의 머리: 지금 지원자와 넘기기(창에만 나온다) -->
          <div v-if="float" class="space-y-2">
            <div class="flex items-center gap-2.5">
              <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.9rem] font-bold tabular-nums text-sub">{{ current.order }}</span>
              <span class="min-w-0 flex-1">
                <b class="block truncate text-[1.2rem] leading-tight tracking-tight">{{ current.name }}</b>
                <span class="block truncate text-[0.8rem] tabular-nums text-faint">{{ groupTitle }} · {{ index + 1 }} / {{ applicants.length }} · {{ current.jobCategory }}</span>
              </span>
              <span class="badge shrink-0" :class="float.alwaysOnTop ? 'tone-brand' : ''">{{ float.alwaysOnTop ? '항상 위' : '일반 창' }}</span>
            </div>
            <div class="flex gap-2">
              <button type="button" class="btn btn-sm flex-1 justify-center" :disabled="floatTab === 'brief' && index === 0" @click="floatPrev"><ArrowLeft :size="15" />{{ floatTab === 'brief' ? '이전 지원자' : '사전 리포트' }}</button>
              <button type="button" class="btn btn-primary btn-sm flex-1 justify-center" :disabled="floatTab === 'questions' && applicants.length < 2" :title="floatTab === 'questions' && last ? '첫 번째 지원자로 돌아갑니다' : ''" @click="floatNext">{{ floatTab === 'brief' ? '다음 · 질문' : '다음 지원자' }}<ArrowRight :size="15" /></button>
            </div>
            <!-- 창 안의 탭: 사전 리포트 / 질문 -->
            <div class="flex border-b border-line" role="tablist" aria-label="창에서 볼 것">
              <button v-for="x in FLOAT_TABS" :key="x.key" type="button" role="tab" class="tab flex-1 justify-center" :class="{ 'tab-on': floatTab === x.key }" :aria-selected="floatTab === x.key" @click="floatTab = x.key"><component :is="x.icon" :size="15" />{{ x.label }}</button>
            </div>
          </div>
          <!-- 창의 사전 리포트 탭: 본문 왼쪽의 사전 리포트와 같은 부품 · 같은 내용 -->
          <BriefCard v-if="float && floatTab === 'brief'" :name="current.name" :badge="typeBadge" :sub="`${current.applicantNo} · ${current.jobCategory} · ${current.applyDivision}`" :side="`순번 ${current.order}`" :brief="detail?.brief || null" :loading="loadingDetail" :ready="!!detail" />
          <p v-if="float && floatTab === 'brief' && detailError" class="flex flex-wrap items-center gap-2 border-l-2 border-bad py-1 pl-3 text-[0.88rem] font-medium text-bad" role="alert">
            {{ current.name }} 지원자의 사전 리포트를 불러오지 못했습니다.
            <button type="button" class="btn btn-sm" @click="loadDetail"><RefreshCw :size="14" />다시 읽기</button>
          </p>
          <section v-show="!float || floatTab === 'questions'" class="min-w-0" :class="float ? 'card' : ''">
            <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
              <h2 class="h-sec flex items-center gap-2 px-1"><ListChecks :size="17" class="text-brand" />질문과 예상 꼬리 질문</h2>
              <FilterTabs v-model="interviewType" :options="TYPE_TABS" label="면접 종류" />
              <span class="ml-auto text-[0.88rem] tabular-nums text-faint">물은 것 {{ askedCount }} / {{ questions.length }}<template v-if="followCount"> · 꼬리 질문 {{ followCount }}</template></span>
              <!-- "질문 다시 만들기"는 본문에만 둔다. 질문 창에는 없다(2026-11-27 사용자 지시) -->
              <button v-if="!float && !closed" type="button" class="btn btn-sm" :disabled="!canRegen || regenBusy" title="페르소나와 이유를 골라 이 지원자의 질문을 다시 만듭니다" @click="regenOpen = true"><RefreshCw :size="15" />질문 다시 만들기</button>
            </div>

            <div v-if="detailError" class="flex flex-col items-center gap-2 px-4 py-10 text-center" role="alert">
              <p class="font-semibold">{{ current.name }} 지원자의 질문을 불러오지 못했습니다</p>
              <p class="text-[0.9rem] text-sub">네트워크를 확인한 뒤 다시 읽어 주세요. 다른 지원자의 내용은 보이지 않게 비워 두었습니다.</p>
              <button type="button" class="btn btn-sm mt-1" @click="loadDetail"><RefreshCw :size="14" />다시 읽기</button>
            </div>
            <div v-else-if="loadingDetail || !detail" class="space-y-2 p-4"><div v-for="n in 4" :key="n" class="h-16 animate-pulse rounded-md bg-sunken" /></div>
            <template v-else>
              <RegenBand v-if="regen" :regen="regen" :can-reset="!closed" :busy="regenBusy" @reset="resetQuestions" />
              <p v-if="interview?.agent" class="border-b border-line px-4 py-2 text-[0.82rem] text-faint">{{ agentLabel(interview.agent) }} 에이전트의 질문 유형으로 {{ regen ? '다시 만든 질문입니다. 같은 조의 다른 면접위원에게는 처음 질문이 보입니다' : '미리 만든 질문입니다' }}<template v-if="!regen && interview.defaultPersona"> · 에이전트의 기본 페르소나 ‘{{ interview.defaultPersona.name }}’의 말투입니다</template></p>
              <EmptyState v-if="!interview?.agent" title="맞는 면접 종류가 없습니다" hint="이 지원자의 유형에 맞는 면접 종류를 찾지 못했습니다. 관리자에게 알려 주세요.">
                <template #icon><ListChecks :size="22" /></template>
              </EmptyState>
              <EmptyState v-else-if="!interview.agent.enabled && !questions.length" title="이 면접 종류는 사용하지 않습니다" hint="면접 종류의 사용 여부가 N이라 질문을 만들지 않았습니다.">
                <template #icon><ListChecks :size="22" /></template>
              </EmptyState>
              <EmptyState v-else-if="!questions.length" title="미리 만든 질문이 없습니다" :hint="interview.note || '에이전트에 사용 중인 질문 유형이 없어 질문을 만들지 못했습니다.'">
                <template #icon><ListChecks :size="22" /></template>
              </EmptyState>
              <ol v-else>
                <li v-for="q in questions" :key="q.id" class="row-line px-4 py-3">
                  <button type="button" class="flex w-full items-start gap-3 text-left" :aria-pressed="!!asked[key(q)]" @click="toggle(q)">
                    <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-[0.86rem] font-bold tabular-nums" :class="asked[key(q)] ? 'bg-ok-soft text-ok' : 'bg-sunken text-sub'"><Check v-if="asked[key(q)]" :size="15" /><template v-else>{{ q.order }}</template></span>
                    <span class="min-w-0 flex-1" :class="asked[key(q)] ? 'opacity-60' : ''">
                      <span class="block text-[1.05rem] font-semibold leading-snug">{{ q.text }}</span>
                      <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.82rem] text-faint">
                        <span class="badge tone-neutral">{{ q.typeName }}</span>
                        <span>우선순위 {{ q.priority }}</span>
                        <span v-if="q.basis.length">· 참고한 지원자 정보: {{ q.basis.join(', ') }}</span>
                        <span v-if="q.fallback" class="badge tone-warn">대체 질문</span>
                      </span>
                    </span>
                    <span class="mt-0.5 w-[62px] shrink-0 text-right text-[0.82rem] font-semibold" :class="asked[key(q)] ? 'text-ok' : 'text-faint'">{{ asked[key(q)] ? '물었음' : '' }}</span>
                  </button>
                  <!-- 예상 꼬리 질문: 질문을 누른 뒤에 고를 수 있다 -->
                  <ul v-if="q.followUps.length" class="ml-10 mt-2" :aria-label="`${q.order}번 질문의 예상 꼬리 질문`">
                    <li v-for="(fu, i) in q.followUps" :key="i">
                      <button type="button" class="flex w-full items-start gap-1.5 rounded-r-md border-l-2 px-2 py-1 text-left text-[0.93rem] leading-snug transition-colors" :disabled="!asked[key(q)]" :aria-pressed="!!asked[fkey(q, i)]" :title="asked[key(q)] ? '' : '질문을 먼저 누르면 꼬리 질문을 고를 수 있습니다'" :class="!asked[key(q)] ? 'cursor-default border-line text-sub' : asked[fkey(q, i)] ? 'border-ok bg-ok-soft/40 text-ink' : 'border-line text-ink hover:bg-sunken'" @click="toggleFollow(q, i)">
                        <component :is="asked[fkey(q, i)] ? Check : CornerDownRight" :size="15" class="mt-0.5 shrink-0" :class="asked[fkey(q, i)] ? 'text-ok' : 'text-faint'" />
                        <span class="min-w-0 flex-1"><span class="mr-1.5 text-[0.8rem] font-semibold text-faint">예상 꼬리 {{ i + 1 }}</span>{{ fu }}</span>
                        <span class="w-[62px] shrink-0 text-right text-[0.8rem] font-semibold text-ok">{{ asked[fkey(q, i)] ? '물었음' : '' }}</span>
                      </button>
                    </li>
                  </ul>
                </li>
              </ol>
              <p class="flex gap-2 border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
                <Info :size="14" class="mt-0.5 shrink-0" />
                <span>질문을 누르면 ‘물었음’으로 표시합니다(다시 누르면 풀립니다). 질문을 누른 뒤에는 그 아래 예상 꼬리 질문도 눌러 표시할 수 있습니다. {{ interview?.agent?.liveEnabled ? '이 에이전트는 면접 AI 사용 여부가 Y이지만, 조 면접 화면에는 녹음과 실시간 꼬리 질문 추천이 없습니다.' : '이 에이전트는 면접 AI 사용 여부가 N이라 녹음과 실시간 꼬리 질문 추천을 쓰지 않습니다.' }} 표시는 이 브라우저 창에만 남습니다. 새로 고쳐도 남고, 창을 닫으면 사라집니다.</span>
              </p>
            </template>
          </section>
          </Teleport>
        </div>
        </div>
      </template>
    </template>

    <RegenerateDialog v-if="regenOpen" :applicant-name="current.name" :interview-label="kindName(interviewType, interview?.interviewTypeName)" :count="questions.length" :personas="personas" :persona-id="regen ? regen.personaId : interview?.defaultPersona?.id ?? null" :busy="regenBusy" @submit="regenerate" @close="regenOpen = false" />
  </div>
</template>
