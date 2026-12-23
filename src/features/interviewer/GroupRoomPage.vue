<script setup>
// 면접위원 > 신입 > 조 화면(조 준비 · 조 면접을 하나로 합쳤다): 한 조의 지원자를 순번대로 넘기며 사전 리포트와 미리 만든 질문을 보고, 면접 당일에는 물은 질문을 표시한다.
// 2026-12-20 사용자 지시("조 준비를 누르면 바로 사전질문이 든 팝업이 뜨는 방향 … 한번 더 클릭하는게 귀찮음", "당일에만 팝업 띄우고 화면은 하나로 합쳐줘"):
//   조 준비 화면(GroupPrepPage.vue)을 없애고 이 화면 하나로 합쳤다. 날짜에 따라 모습이 달라진다.
//   - 면접 당일: 제목 "(조) 조 면접". 목록의 "조 면접 입장"이 누른 자리에서 질문 창을 띄워 넘겨준다(useNewGradGroup.js 의 enterGroup). 물었음 체크 · 접속 중 칩 · "조 면접 마치기"가 있다.
//   - 면접일 전(pre): 제목 "(조) 조 준비". 질문은 읽기만 한다(체크박스 없음). 질문 창은 저절로 뜨지 않고 "질문 창 띄우기"로 띄운다. 접속 중을 알리지 않는다(읽으러 온 것이 접속 중으로 보이지 않게).
//   - 면접일이 지난 조: 볼 수만 있다(질문 창 없음. 아래 PAST_OPEN).
//   경력과 같은 규칙이다: 파란 입장 단추는 질문 창을 띄우고 들어가고, 지원자 줄을 누르면 팝업 없이 읽기만 한다.
//   옛 조 준비 주소(…/groups/:season/:kind/:code)는 이 화면으로 넘긴다(router/index.js).
// 아래는 합치기 전의 기록이다.
// 2026-12-03 사용자 지시("준비 화면과 면접 화면의 분리"): 준비할 때의 일(질문 다시 만들기 · 처음 질문으로)은 조 준비 화면(GroupPrepPage.vue)으로 옮기고, 이 화면은 면접 중의 일만 둔다.
//   기존 조 면접 화면의 모양(왼쪽 메뉴, 맨 위 "← 조 준비", 제목 줄)을 그대로 쓴다. 제목 줄: 면접 종류 배지 · "(조) 조 면접" · 면접일 · 면접위원, 오른쪽 질문 창 시안 고르기 · "질문 창 띄우기" · "조 면접 마치기".
//   주소: /interviewer/new-grad/groups/:season/:kind/:code/room (group-room). 보고 있는 지원자는 ?applicant=접수번호(조 준비와 같다). ←는 조 준비로 돌아가고, "조 면접 마치기"는 신입 면접 목록으로 간다(2026-12-03 사용자 지시 "조 면접 마치기 하면 목록으로 가게").
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 "질문 화면"(녹음을 쓰지 않는 면접의 면접 방) — 왼쪽 지원자 요약, 가운데 질문과 예상 꼬리 질문,
//            질문을 누르면 "물었음". 개발팀 원본의 면접 방(features/room)은 면접 한 건 · 녹음 기준이라 모양만 참고해 새로 썼다.
// 바꾼 것(4차 미팅):
//   - 면접 한 건이 아니라 조 단위다. 위쪽에서 조의 지원자를 고르고 "다음 지원자"로 바로 넘어간다. 평가를 적는 곳이 없다.
//   - 신입은 상태를 관리하지 않는다. "물었음" 표시는 서버에 둔다(2026-12-05. 면접위원마다 따로. API 명세 12.1. 앞에는 이 브라우저 창에만 두었다). 면접의 시작 · 종료를 기록하지 않는다.
//   - 질문을 누른 뒤에는 그 아래 예상 꼬리 질문도 하나씩 눌러 표시할 수 있다(2026-11-27 사용자 결정). 질문의 표시를 풀면 꼬리 질문의 표시도 풀린다.
//   - 면접위원이 조 준비 화면에서 질문을 다시 만들었으면 그 질문이 보인다("내가 다시 만든 질문" 띠. 여기서는 "처음 질문으로"가 없다).
//   - 조는 면접 종류마다 따로다(2026-12-03 사용자 결정). 그래서 그 조의 면접 종류의 질문만 보여 준다.
//   - "질문 창 띄우기"(2026-12-03 이 화면이 면접 전용이 되며 "면접 진행"에서 이름을 바꿈. 경력 면접 방과 같은 이름)를 누르면 질문과 꼬리 질문이 다른 화면 위에 늘 떠 있는 작은 창으로 뜬다
//     Knox 화면을 보면서도 질문이 가려지지 않는다. 창 안에서도 지원자를 넘길 수 있다. 창에는 탭이 둘이다: 사전 리포트 / 질문(2026-11-28 사용자 지시).
//     창에서 다른 지원자로 넘어가면 사전 리포트 탭이 먼저 나온다(2026-11-27 사용자 결정 "먼저 리포트를 확인하고 질문을 확인할 수 있도록").
//   - 면접일이 지난 조(group.locked. 면접일 다음 날부터)는 볼 수만 있다: 질문 창을 띄우지 않고 이 화면에서 본다(2026-12-06 임시로 열어 두었던 것을 막음. 아래 PAST_OPEN).
// 가져오지 않은 것: 내 메모, 진행 시간, 면접일 전에 시작하지 못하게 막는 것.
// 2026-12-15(C-5. 12/14 설계 6-4): 다시 만든 질문의 띠 · 배지를 빼고 질문 스타일 칩을 두었다(조 준비와 같이 쓴다. 고른 칩은 이 브라우저에 기억한다).
//   물었음 표시는 늘 기본 질문에 붙는다: 질문 스타일 질문은 defaultQuestionId(짝인 기본 질문)로 표시를 찾고 보낸다. 그래서 칩을 바꿔도 표시가 그대로 보인다.
// 2026-12-23: 질문 스타일 칩을 제목 줄 오른쪽 끝의 선택 상자(PersonaSelect.vue)로 바꾸고, "물었음" 수는 제목 옆으로 옮겼다.
//   "… 에이전트의 질문 유형으로 미리 만든 질문입니다" 안내 줄은 지웠다(사용자 지시).
// 2026-12-23(사용자 결정 2안): 메인 질문에 마우스를 올리면 질문 상세 팝업이 뜬다(QuestionDetailPopup.vue). 예상 꼬리 질문의 줄에서는 뜨지 않는다.
// API 는 명세 12.1(api/index.js 의 myApi.newGradGroup · newGradGroupApplicant · newGradAsked · markNewGradAsked · newGradGroupPresence). 데이터 읽기는 조 준비와 같이 쓴다(useNewGradGroup.js).
// 2026-12-18 사용자 지시 "면접방에서 어떤 면접위원이 참여했는지 … 접속중으로 하면 좋을 거 같아": 제목 줄 아래에 면접위원 칩(PresenceChips)을 둔다. 접속 중 = 초록 점, 참석(자리 비움) = 체크, 미접속 = 흐리게.
//   조마다 본다(시즌 × 면접 종류 × 조). 들어올 때와 20초마다 …/presence 를 부르고(useGroupEnter.js), 그 호출이 면접일이면 내 참석도 남긴다(…/enter 를 따로 부르지 않는다). 질문 창에도 같은 칩을 작게 둔다.
//   칩을 아직 받지 못했으면(처음 · 실패) 앞과 같이 면접위원 이름만 적는다.
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, shallowRef } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, Check, CornerDownRight, FileText, Flag, Info, ListChecks, Lock, PictureInPicture2, RefreshCw, Users } from 'lucide-vue-next'
import BriefCard from '@/components/BriefCard.vue'
import PersonaSelect from './PersonaSelect.vue'
import QuestionDetailPopup from '@/components/QuestionDetailPopup.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import FloatModePick from '@/components/FloatModePick.vue'
import PresenceChips from '@/components/PresenceChips.vue'
import { useGroupEnter } from './useGroupEnter.js'
import { useNewGradGroup } from './useNewGradGroup.js'
import { myApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { openFloatWindow, takeFloat } from '@/lib/floatWindow.js'
import { todayYmd } from '@/lib/format.js'

const props = defineProps({ season: { type: String, required: true }, kind: { type: String, required: true }, code: { type: String, required: true } })
const router = useRouter()
const ui = useUi()
const { entered, present, people: presence, stale: presenceStale } = useGroupEnter(props)

// 물었음 표시: 질문은 "접수번호:질문 id", 그 질문의 예상 꼬리 질문은 "접수번호:질문 id#번호" → true.
// 2026-12-05부터 서버에 둔다(DB new_grad_question_asked_mark. 면접위원마다 따로). 전에는 이 브라우저 창(sessionStorage)에만 두었다.
// 조를 읽으면 그 조의 내 표시를 받고, 누를 때마다 서버에 보낸 뒤 서버의 답으로 맞춘다(꼬리 질문 ↔ 위 질문 규칙도 서버가 한다)
const asked = reactive({})
const askedFailed = ref(false) // 내 표시를 읽지 못했다(0개로 보이지 않게 적는다)
const { group, detail, loadingDetail, detailError, applicants, currentNo, index, current, last, typeBadge, interview, questions, chips, personaId, closed, dayLabel, pick, prev, next, loadDetail, pickPersona } = useNewGradGroup(props, 'group-room', {
  onGroup: () => {
    if (pre.value) return // 면접일 전에는 읽기만 한다: 접속 중을 알리지 않고 물었음 표시도 읽지 않는다(2026-12-20)
    entered() // "지금 있다"를 알리기 시작한다. 면접일이면 서버가 내 참석도 남긴다(2026-12-17 · 2026-12-18. useGroupEnter.js)
    restoreAsked()
  },
  // 질문 창이 떠 있으면 다른 지원자로 넘어갈 때 사전 리포트부터 보여 준다(2026-11-27 사용자 결정)
  onSwitch: () => {
    if (float.value) {
      floatTab.value = 'brief'
      float.value.win.scrollTo?.(0, 0)
    }
  },
})
// 면접일 전(2026-12-20): 지나지 않았고 오늘도 아닌 조. 읽기만 하는 "조 준비" 모습이다
const pre = computed(() => !!group.value && !closed.value && group.value.date !== todayYmd())
/** 서버의 답({ items: { 접수번호: [열쇠] } })으로 화면의 표시를 맞춘다 */
function setAsked(r) {
  askedFailed.value = false
  Object.keys(asked).forEach((k) => delete asked[k])
  Object.entries(r.items || {}).forEach(([no, ks]) => ks.forEach((k) => (asked[`${no}:${k}`] = true)))
}
async function restoreAsked() {
  try {
    setAsked(await myApi.newGradAsked(props.season, props.kind, props.code))
  } catch (e) {
    askedFailed.value = true
    ui.fail(e)
  }
}
/** 표시 하나를 보낸다. 누른 즉시 화면을 바꾸고, 서버가 막으면 서버의 표시로 되돌린다 */
async function sendAsked(q, followUp, on) {
  const no = currentNo.value
  try {
    setAsked(await myApi.markNewGradAsked(props.season, props.kind, props.code, no, { interviewType: props.kind, questionId: baseId(q), followUp, asked: on }))
  } catch (e) {
    ui.fail(e)
    restoreAsked()
  }
}

// 표시는 기본 질문의 id 에 붙는다(질문 스타일 질문이면 짝인 기본 질문)
const baseId = (q) => q.defaultQuestionId || q.id
const key = (q) => `${currentNo.value}:${baseId(q)}`
const askedCount = computed(() => questions.value.filter((q) => asked[key(q)]).length)
// 예상 꼬리 질문의 표시. 꼬리 질문을 누르면 그 질문도 함께 물었음이 된다(2026-12-03 "직관적으로 보이도록". 전에는 질문을 먼저 눌러야 했다)
const fkey = (q, i) => `${key(q)}#${i}`
const followCount = computed(() => questions.value.reduce((sum, q) => sum + q.followUps.filter((_, i) => asked[fkey(q, i)]).length, 0))
function toggle(q) {
  asked[key(q)] = !asked[key(q)]
  // 질문의 표시를 풀면 그 질문의 꼬리 질문 표시도 함께 푼다(서버도 같게 한다)
  if (!asked[key(q)]) q.followUps.forEach((_, i) => delete asked[fkey(q, i)])
  sendAsked(q, null, !!asked[key(q)])
}
function toggleFollow(q, i) {
  if (!asked[key(q)]) asked[key(q)] = true
  asked[fkey(q, i)] = !asked[fkey(q, i)]
  sendAsked(q, i, !!asked[fkey(q, i)])
}
// 조의 지원자 탭에 붙는 작은 표시: 그 지원자에게 물은 질문이 하나라도 있는가
const touched = (no) => Object.keys(asked).some((k) => k.startsWith(`${no}:`) && asked[k])

// 지난 조에서는 질문 창을 띄우지 않는다(2026-11-28 사용자 결정 "결과적으로는 막는 것이 맞다". 그때는 임시로 열어 두었고 2026-12-06 에 막았다).
// 사전 리포트와 질문은 이 화면에서 그대로 볼 수 있다. 다시 열어야 하면 이 값을 true 로 바꾼다.
const PAST_OPEN = false
const floatClosed = computed(() => closed.value && !PAST_OPEN)

// ---- 질문 창(항상 위 창) ----
const float = shallowRef(null) // 떠 있는 질문 창 { win, root, alwaysOnTop }. 없으면 질문을 본문에 그린다
// 창 안의 탭: 사전 리포트 / 질문(2026-11-28 사용자 지시 "흐름상 사전 리포트가 먼저 있고 질문이 있는 것이 맞다")
const floatTab = ref('brief')
const FLOAT_TABS = [{ key: 'brief', label: '사전 리포트', icon: FileText }, { key: 'questions', label: '질문', icon: ListChecks }]
// 창의 "다음"은 한 걸음씩 간다: 사전 리포트 → 그 지원자의 질문 → 다음 지원자의 사전 리포트(2026-11-28 사용자 지시). "이전"은 그 반대
function floatShow(tab) {
  floatTab.value = tab
  float.value?.win.scrollTo?.(0, 0)
}
const floatNext = () => (floatTab.value === 'brief' ? floatShow('questions') : next())
const floatPrev = () => (floatTab.value === 'questions' ? floatShow('brief') : prev())
async function openFloat() {
  const f = await openFloatWindow({ title: `${props.code} 조 면접 질문` })
  if (!f) {
    ui.toast('질문 창을 띄우지 못했습니다. 주소창에서 팝업 차단을 풀고 ‘질문 창 띄우기’를 다시 눌러 주세요.', 'bad')
    return
  }
  attachFloat(f)
}
// 띄운 창에 질문을 옮겨 그린다. 조 준비의 "조 면접 입장"이 띄워 맡긴 창도 여기로 받는다(2026-12-03 사용자 지시)
function attachFloat(f) {
  floatTab.value = 'brief'
  float.value = f
  // 사용자가 창을 직접 닫으면 질문을 본문으로 되돌린다
  f.win.addEventListener('pointerdown', present, true)
  f.win.addEventListener('keydown', present, true)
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
onMounted(() => {
  const f = takeFloat()
  if (!f) return
  if (floatClosed.value) f.win.close() // 질문 창을 열 수 없는 조(지난 조)
  else attachFloat(f)
})

// 조 면접 마치기: 질문 창을 닫고 신입 면접 목록으로 간다(2026-12-03 사용자 지시 "조 면접 마치기 하면 목록으로 가게").
// 면접위원 각자의 화면이라 마칠 때 알리지 않는다(2026-11-27 사용자 결정)
async function finish() {
  await closeFloat()
  router.push({ name: 'iv-newgrad' })
}
</script>

<template>
  <div class="space-y-4">
    <!-- 기존 조 면접 화면의 모양 그대로(왼쪽 메뉴, 맨 위 돌아가기, 제목 줄과 오른쪽 단추). 2026-12-03 나눌 때 바꿨다가 사용자 지시 "기존 디자인은 유지"로 되돌렸다 -->
    <!-- ←: 신입 면접 목록으로(2026-12-20 화면을 합치며 "조 준비"에서 바꿈). 떠 있는 질문 창은 화면이 닫히며 함께 닫힌다 -->
    <RouterLink :to="{ name: 'iv-newgrad' }" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-sub hover:text-ink"><ArrowLeft :size="16" />신입 면접</RouterLink>
    <div v-if="group" class="flex flex-wrap items-end justify-between gap-3">
      <div class="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <span class="badge tone-brand self-center">{{ group.interviewTypeName }}</span>
        <h1 class="h-page">{{ group.groupCode }} 조 {{ pre ? '준비' : '면접' }}</h1>
        <p class="text-[0.9rem] tabular-nums text-sub">{{ dayLabel(group.date) }}<template v-if="!presence.length"> · 면접위원 {{ group.interviewers.map((x) => x.name).join(', ') }}</template></p>
        <!-- 면접위원 칩(2026-12-18): 접속 중 · 참석(자리 비움) · 미접속 -->
        <PresenceChips v-if="presence.length" class="mt-1 basis-full" :people="presence" :stale="presenceStale" />
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="closed" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-faint"><Lock :size="15" />{{ floatClosed ? '면접일이 지나 질문 창은 띄울 수 없습니다' : '면접일이 지난 조입니다' }}</span>
        <FloatModePick v-if="!floatClosed" :disabled="!!float" />
        <template v-if="floatClosed" />
        <button v-else-if="float" type="button" class="btn" title="질문 창을 닫고 질문을 이 화면에서 봅니다" @click="closeFloat"><PictureInPicture2 :size="16" />질문 창 닫기</button>
        <button v-else type="button" class="btn" :class="pre ? '' : 'btn-primary'" :disabled="!applicants.length" title="누르면 질문과 꼬리 질문이 다른 화면 위에 늘 떠 있는 작은 창으로 뜹니다" @click="openFloat"><PictureInPicture2 :size="16" />질문 창 띄우기</button>
        <!-- 조 면접 마치기: 늘 보인다(2026-11-27 사용자 지시). 질문 창을 닫고 신입 면접 목록으로 간다(2026-12-03 사용자 지시) -->
        <button v-if="!pre" type="button" class="btn" title="질문 창을 닫고 신입 면접 목록으로 갑니다" @click="finish"><Flag :size="15" />조 면접 마치기</button>
      </div>
    </div>


    <div>
      <div v-if="!group" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
      <section v-else-if="!applicants.length" class="card">
        <EmptyState title="이 조에 지원자가 없습니다" hint="관리자가 올린 지원자 일정 파일에 이 조의 지원자가 없습니다.">
          <template #icon><Users :size="22" /></template>
        </EmptyState>
      </section>

      <template v-else>
        <!-- 조의 지원자: 순번대로 고른다(밑줄 탭). 물은 질문이 있으면 순번 자리에 초록 체크 -->
        <div class="flex flex-wrap border-b border-line" role="tablist" aria-label="조의 지원자">
          <button v-for="a in applicants" :key="a.applicantNo" type="button" role="tab" :aria-selected="a.applicantNo === currentNo" class="tab" :class="{ 'tab-on': a.applicantNo === currentNo }" @click="pick(a.applicantNo)">
            <span class="flex h-5 w-5 items-center justify-center rounded-md text-[0.78rem] font-bold tabular-nums" :class="touched(a.applicantNo) ? 'bg-ok-soft text-ok' : a.applicantNo === currentNo ? 'bg-ink text-surface' : 'bg-sunken text-sub'"><Check v-if="touched(a.applicantNo)" :size="12" /><template v-else>{{ a.order }}</template></span>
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
            <button type="button" class="btn" :class="float || floatClosed ? 'btn-primary' : ''" :disabled="applicants.length < 2" :title="last ? '첫 번째 지원자로 돌아갑니다' : ''" @click="next">다음 지원자<ArrowRight :size="16" /></button>
          </div>
        </div>

        <!-- 사전 리포트와 질문: 세로선 하나로 나눈 두 칸 -->
        <div class="grid border-y border-line lg:grid-cols-[380px_minmax(0,1fr)]">
          <BriefCard flat class="border-b border-line lg:border-b-0 lg:border-r" :name="current.name" :badge="typeBadge" :sub="`${current.applicantNo} · ${current.jobCategory} · ${current.applyDivision}`" :side="`순번 ${current.order}`" :brief="detail?.brief || null" :kind="interview?.kindSummary || null" :interview-type="interview?.interviewType || ''" :kind-label="interview?.interviewTypeName || ''" :compact="!pre" :loading="loadingDetail" :ready="!!detail" />

          <!-- 질문 창이 떠 있는 동안 본문의 질문 자리에 두는 안내 -->
          <div v-if="float" class="m-4 flex min-h-[240px] flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line px-6 py-10 text-center">
            <PictureInPicture2 :size="24" class="text-faint" />
            <p class="font-semibold">질문과 꼬리 질문이 {{ float.alwaysOnTop ? '항상 위 창' : '별도 창' }}에 떠 있습니다</p>
            <p class="max-w-md text-[0.9rem] leading-snug text-sub">{{ float.alwaysOnTop ? '다른 화면을 봐도 가려지지 않습니다.' : float.plain ? '세로를 꽉 채운 일반 창입니다(시안). 다른 화면을 누르면 그 뒤로 가려집니다.' : '이 브라우저는 항상 위 창을 지원하지 않아 일반 창으로 띄웠습니다(크롬, 엣지 권장).' }} 그 창에서 지원자를 넘기고 사전 리포트도 탭으로 볼 수 있습니다. 창을 닫으면 질문이 여기로 돌아옵니다.</p>
            <button type="button" class="btn mt-1" @click="closeFloat">이 화면으로 되돌리기</button>
          </div>

          <!-- 질문과 예상 꼬리 질문: 질문 창을 띄우면 그 창(float.root)으로 옮겨 그린다 -->
          <Teleport :to="float?.root || 'body'" :disabled="!float">
            <div v-if="float" class="space-y-2">
              <div class="flex items-center gap-2.5">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-sunken text-[0.9rem] font-bold tabular-nums text-sub">{{ current.order }}</span>
                <span class="min-w-0 flex-1">
                  <b class="block truncate text-[1.2rem] leading-tight tracking-tight">{{ current.name }}</b>
                  <span class="block truncate text-[0.8rem] tabular-nums text-faint">{{ group.groupCode }} 조 · {{ index + 1 }} / {{ applicants.length }} · {{ current.jobCategory }}</span>
                </span>
                <span class="badge shrink-0" :class="float.alwaysOnTop ? 'tone-brand' : ''">{{ float.alwaysOnTop ? '항상 위' : '일반 창' }}</span>
              </div>
              <PresenceChips v-if="presence.length" compact :people="presence" :stale="presenceStale" />
              <div class="flex gap-2">
                <button type="button" class="btn btn-sm flex-1 justify-center" :disabled="floatTab === 'brief' && index === 0" @click="floatPrev"><ArrowLeft :size="15" />{{ floatTab === 'brief' ? '이전 지원자' : '사전 리포트' }}</button>
                <button type="button" class="btn btn-primary btn-sm flex-1 justify-center" :disabled="floatTab === 'questions' && applicants.length < 2" :title="floatTab === 'questions' && last ? '첫 번째 지원자로 돌아갑니다' : ''" @click="floatNext">{{ floatTab === 'brief' ? '다음 · 질문' : '다음 지원자' }}<ArrowRight :size="15" /></button>
              </div>
              <div class="flex border-b border-line" role="tablist" aria-label="창에서 볼 것">
                <button v-for="x in FLOAT_TABS" :key="x.key" type="button" role="tab" class="tab flex-1 justify-center" :class="{ 'tab-on': floatTab === x.key }" :aria-selected="floatTab === x.key" @click="floatTab = x.key"><component :is="x.icon" :size="15" />{{ x.label }}</button>
              </div>
            </div>
            <BriefCard v-if="float && floatTab === 'brief'" :name="current.name" :badge="typeBadge" :sub="`${current.applicantNo} · ${current.jobCategory} · ${current.applyDivision}`" :side="`순번 ${current.order}`" :brief="detail?.brief || null" :kind="interview?.kindSummary || null" :interview-type="interview?.interviewType || ''" :kind-label="interview?.interviewTypeName || ''" compact :loading="loadingDetail" :ready="!!detail" />
            <p v-if="float && floatTab === 'brief' && detailError" class="flex flex-wrap items-center gap-2 border-l-2 border-bad py-1 pl-3 text-[0.88rem] font-medium text-bad" role="alert">
              {{ current.name }} 지원자의 사전 리포트를 불러오지 못했습니다.
              <button type="button" class="btn btn-sm" @click="loadDetail"><RefreshCw :size="14" />다시 읽기</button>
            </p>
            <section v-show="!float || floatTab === 'questions'" class="min-w-0" :class="float ? 'card' : ''">
              <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2">
                <h2 class="h-sec flex items-center gap-2 px-1"><ListChecks :size="17" class="text-faint" />질문과 예상 꼬리 질문</h2>
                <span v-if="askedFailed" class="flex items-center gap-2 text-[0.88rem] text-bad" role="alert">물었음 표시를 불러오지 못했습니다<button type="button" class="btn btn-sm" @click="restoreAsked"><RefreshCw :size="14" />다시 읽기</button></span>
                <span v-else-if="pre" class="text-[0.88rem] tabular-nums text-faint">질문 {{ questions.length }}개</span>
                <span v-else class="text-[0.88rem] tabular-nums text-faint">물었음 <b class="font-semibold" :class="askedCount ? 'text-ok' : 'text-faint'">{{ askedCount }}</b> / {{ questions.length }}<template v-if="followCount"> · 꼬리 질문 {{ followCount }}</template></span>
                <PersonaSelect v-if="chips.length" class="ml-auto" :chips="chips" :model-value="personaId" :disabled="loadingDetail" @update:model-value="pickPersona" />
              </div>

              <LoadFailed v-if="detailError" :title="`${current.name} 지원자의 질문을 불러오지 못했습니다`" hint="네트워크를 확인한 뒤 다시 읽어 주세요. 다른 지원자의 내용은 보이지 않게 비워 두었습니다." @retry="loadDetail" />
              <div v-else-if="loadingDetail || !detail" class="space-y-2 p-4"><div v-for="n in 4" :key="n" class="h-16 animate-pulse rounded-md bg-sunken" /></div>
              <template v-else>
                <p v-if="personaId && interview?.personaStale" class="border-b border-line px-4 py-2 text-[0.82rem] text-faint">앞의 기본 질문으로 만든 말투입니다. 지금 기본 질문의 말투는 아직 만들지 않았습니다.</p>
                <EmptyState v-if="!interview?.agent" title="맞는 면접 종류가 없습니다" hint="이 지원자의 유형에 맞는 면접 종류를 찾지 못했습니다. 관리자에게 알려 주세요.">
                  <template #icon><ListChecks :size="22" /></template>
                </EmptyState>
                <EmptyState v-else-if="!interview.agent.enabled && !questions.length" title="이 면접 종류는 사용하지 않습니다" hint="면접 종류를 사용하지 않아 질문을 만들지 않았습니다.">
                  <template #icon><ListChecks :size="22" /></template>
                </EmptyState>
                <EmptyState v-else-if="!questions.length" title="미리 만든 질문이 없습니다" :hint="interview.note || '에이전트에 사용 중인 질문 유형이 없어 질문을 만들지 못했습니다.'">
                  <template #icon><ListChecks :size="22" /></template>
                </EmptyState>
                <ol v-else>
                  <!-- 2026-12-03 사용자 지시("내가 질문했다를 체크하는 것과 체크가 되었다는 것을 직관적으로" → "우리 디자인 구성에 비해 과한데" → "질문앞에 체크박스 식으로"):
                       질문 앞에 체크박스를 두고, 체크하면 물었음이다(체크 색은 초록. 경력 면접 방과 같다). 줄(라벨) 어디를 눌러도 체크된다. 배지 · 색 면 · 글 흐림은 없다.
                       모양은 조 준비의 질문 줄과 같다(체크박스 → 번호 → 질문, 꼬리 질문도 체크박스) -->
                  <li v-for="q in questions" :key="q.id" class="row-line px-4 py-3 has-[#question-detail]:bg-brand-soft/50">
                    <QuestionDetailPopup :q="q" :tabindex="pre ? 0 : undefined" :aria-describedby="pre ? 'question-detail' : undefined">
                    <label class="flex items-start gap-3" :class="pre ? '' : 'cursor-pointer'">
                      <input v-if="!pre" type="checkbox" class="mt-1.5 h-4 w-4 shrink-0 cursor-pointer accent-[rgb(var(--ok))]" :checked="!!asked[key(q)]" :aria-label="`${q.order}번 질문 물었음`" aria-describedby="question-detail" @change="toggle(q)" />
                      <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sunken text-[0.86rem] font-bold tabular-nums text-sub">{{ q.order }}</span>
                      <span class="min-w-0 flex-1">
                        <span class="block text-[1.05rem] font-semibold leading-snug">{{ q.text }}</span>
                        <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.82rem] text-faint">
                          <span class="badge tone-neutral">{{ q.typeName }}</span>
                          <span v-if="q.priority">우선순위 {{ q.priority }}</span>
                          <span v-if="q.basis.length">· 참고한 지원자 정보: {{ q.basis.join(', ') }}</span>
                          <span v-if="q.fallback" class="badge tone-warn">대체 질문</span>
                        </span>
                      </span>
                    </label>
                    </QuestionDetailPopup>
                    <!-- 예상 꼬리 질문: 체크하면 물었음(위 질문도 함께 체크된다) -->
                    <ul v-if="q.followUps.length" class="mt-2" :class="pre ? 'ml-10' : 'ml-[4.25rem]'" :aria-label="`${q.order}번 질문의 예상 꼬리 질문`">
                      <li v-for="(fu, i) in q.followUps" :key="i">
                        <label class="flex items-start gap-1.5 border-l-2 border-line px-2 py-1 text-[0.93rem] leading-snug" :class="pre ? '' : 'cursor-pointer'" :title="pre || asked[key(q)] ? undefined : '체크하면 위 질문도 함께 물었음이 됩니다'">
                          <CornerDownRight v-if="pre" :size="15" class="mt-0.5 shrink-0 text-faint" />
                          <input v-else type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 cursor-pointer accent-[rgb(var(--ok))]" :checked="!!asked[fkey(q, i)]" :aria-label="`${q.order}번 질문의 예상 꼬리 ${i + 1} 물었음`" @change="toggleFollow(q, i)" />
                          <span class="min-w-0 flex-1"><span class="mr-1.5 text-[0.8rem] font-semibold text-faint">예상 꼬리 {{ i + 1 }}</span>{{ fu }}</span>
                        </label>
                      </li>
                    </ul>
                  </li>
                </ol>
                <p class="help-note flex gap-2 border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
                  <Info :size="14" class="mt-0.5 shrink-0" />
                  <span v-if="pre">면접일 전에는 사전 리포트와 질문을 읽어 두는 화면입니다. 질문 스타일을 고르면 같은 질문을 그 질문 스타일의 말투로 바꿔 보여 줍니다(고른 질문 스타일은 이 브라우저에 기억해 면접 당일에도 그대로 씁니다). 면접 당일에 ‘조 면접 입장’으로 들어오면 질문 창이 바로 뜨고, 물은 질문을 체크할 수 있습니다.</span>
                  <span v-else>물은 질문은 앞의 체크박스를 체크합니다(줄을 눌러도 됩니다. 다시 누르면 풀립니다). 예상 꼬리 질문을 체크하면 위 질문도 함께 체크됩니다. 질문 스타일을 바꿔도 표시는 그대로입니다(같은 질문의 말투만 바뀝니다). 표시는 서버에 저장되고 나에게만 보입니다(같은 조의 다른 면접위원에게는 보이지 않습니다).</span>
                </p>
              </template>
            </section>
          </Teleport>
        </div>
      </template>
    </div>
  </div>
</template>
