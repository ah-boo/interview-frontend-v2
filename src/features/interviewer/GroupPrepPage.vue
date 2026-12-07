<script setup>
// 면접위원 > 신입 > 조 준비: 면접 전에 조의 지원자를 순번대로 넘기며 사전 리포트와 미리 만든 질문을 읽고, 필요하면 질문을 다시 만든다.
// 2026-12-03 사용자 지시("신입 조 상세 화면의 경우 준비 화면과 면접 화면의 분리가 있었으면 좋겠다는 이야기", 제안을 보고 "목업을 고치자"):
//   한 화면(GroupRoomPage.vue)에 섞여 있던 준비할 때의 일(질문 다시 만들기 · 처음 질문으로)과 면접 중의 일(물었음 표시, 질문 창)을 나눴다.
//   경력이 사전 리포트(PrepPage.vue)와 면접 방(features/room)으로 나뉜 것과 같은 흐름이다. 이 화면이 준비, GroupRoomPage.vue 가 면접이다.
// 같은 날 사용자 지시("사전준비랑 면접방이랑 화면 구성은 동일하게 해줘"): 조 면접 화면과 구성을 똑같이 맞췄다.
//   기존 조 면접 화면의 모양(왼쪽 메뉴 → 맨 위 "← 신입 면접" → 제목 줄) → 조의 지원자 탭 → 지금 지원자(가장 큰 글자)와 이전 · 다음 → 사전 리포트(380px) | 질문 두 칸. 같은 날 "기존 디자인은 유지"로 위쪽 줄 대신 기존 제목 줄로 되돌렸다.
//   다른 것은 단추와 질문뿐이다: 제목 줄 오른쪽이 "조 면접 입장"이고, 질문은 읽기만 하며(누를 수 없다) 질문 칸 머리에 "질문 다시 만들기", 띠에 "처음 질문으로"가 있다.
// 고른 질문만 다시 만들기(2026-12-05. API 명세 12.1 의 questionIds): 질문마다 체크 칸을 두고 고른 질문만 새로 만든다(팝업 없이 한 줄로 한 번 묻는다. 지금 적용된 페르소나로).
//   목업은 예상 꼬리 질문만 고르는 것도 있으나 여기서는 질문 단위만이다(Agent 에 꼬리 질문만 다시 만드는 요청이 없다). 질문을 고르면 그 꼬리 질문도 함께 새로 만들어진다.
// 개발 프런트에 옮기며 뺀 것: 목업의 "페르소나 적용하기"(페르소나만 고르는 팝업. 요청 { personaId, reasons, note } 를 깨는 변경이라 아직 합의 전).
//   모두 다시 만들기는 앞 판처럼 "질문 다시 만들기"(RegenerateDialog.vue: 페르소나 · 이유)로 한다.
//   다시 만든 질문은 면접위원마다 따로다(서버가 사번으로 나눠 둔다). 같은 조의 다른 면접위원은 각자 자기 질문을 본다.
// 주소: /interviewer/new-grad/groups/:season/:kind/:code (group-prep). 보고 있는 지원자는 ?applicant=접수번호(조 면접과 같다).
// 데이터는 조 면접 화면과 같다(useNewGradGroup.js). API는 명세에 없는 제안이다(myApi.newGradGroup · newGradGroupApplicant · regenerateNewGradQuestions · resetNewGradQuestions).
import { computed, onBeforeUnmount, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, ArrowRight, CornerDownRight, DoorOpen, Info, ListChecks, Lock, RefreshCw, Users } from 'lucide-vue-next'
import BriefCard from '@/components/BriefCard.vue'
import EmptyState from '@/components/EmptyState.vue'
import FloatModePick from '@/components/FloatModePick.vue'
import RegenerateDialog from './RegenerateDialog.vue'
import RegenBand from './RegenBand.vue'
import { useNewGradGroup } from './useNewGradGroup.js'
import { myApi, personaApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel, kindName } from '@/lib/labels.js'
import { handFloat, openFloatWindow, takeFloat } from '@/lib/floatWindow.js'

const props = defineProps({ season: { type: String, required: true }, kind: { type: String, required: true }, code: { type: String, required: true } })
const router = useRouter()
const ui = useUi()
const personas = ref([]) // 사용 중인 페르소나(질문 다시 만들기 팝업에서 고른다)
const { group, detail, loadingDetail, detailError, applicants, currentNo, index, current, last, typeBadge, interview, questions, closed, dayLabel, params, pick, prev, next, loadDetail, setDetail } = useNewGradGroup(props, 'group-prep', {
  onSwitch: () => clearPicks(),
  onGroup: () => personaApi.list().then((r) => (personas.value = r.items.filter((p) => p.enabled))).catch(() => {}),
})

// ---- 질문 다시 만들기(내 화면에만) ----
const regenOpen = ref(false)
const regenBusy = ref(false)
// ---- 고른 질문만 다시 만들기 ----
const picked = ref([]) // 고른 질문의 id
const confirmingPick = ref(false) // 한 번 더 묻는 줄
const has = (id) => picked.value.includes(id)
const appliedPersona = computed(() => interview.value?.regen?.personaName || '')
const pickable = computed(() => !closed.value && !!interview.value?.agent?.enabled && !loadingDetail.value && !regenBusy.value && questions.value.length > 0)
const allPicked = computed(() => !!questions.value.length && picked.value.length === questions.value.length)
function clearPicks() {
  picked.value = []
  confirmingPick.value = false
}
function toggleAll() {
  picked.value = allPicked.value ? [] : questions.value.map((q) => q.id)
  confirmingPick.value = false
}
function toggleQuestion(q) {
  picked.value = has(q.id) ? picked.value.filter((k) => k !== q.id) : [...picked.value, q.id]
  confirmingPick.value = false
}
async function regeneratePicked() {
  if (regenBusy.value || !picked.value.length) return
  regenBusy.value = true
  const no = currentNo.value
  const count = picked.value.length
  try {
    const d = await myApi.regenerateNewGradQuestions(props.season, props.kind, props.code, no, { interviewType: props.kind, questionIds: [...picked.value] })
    if (no !== currentNo.value) return
    setDetail(d)
    clearPicks()
    ui.toast(`${current.value.name} 지원자의 고른 질문 ${count}개를 다시 만들었습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
    // 그 사이 질문이 바뀌었으면 새로 읽는다
    if (e?.code === 'QUESTION_CHANGED' && no === currentNo.value) {
      clearPicks()
      loadDetail()
    }
  } finally {
    regenBusy.value = false
  }
}
const regen = () => interview.value?.regen || null
const canRegen = () => !!interview.value?.agent?.enabled && !loadingDetail.value && !closed.value
// 질문이 바뀌면 그 지원자의 그때 보이던 질문에 한 내 물었음 표시는 서버가 지운다(API 명세 12.1)
/** 그 지원자의 질문을 모두 새로 만든다. payload: 팝업의 { personaId, reasons, note } */
async function regenerate(payload) {
  regenBusy.value = true
  const no = currentNo.value
  try {
    const d = await myApi.regenerateNewGradQuestions(props.season, props.kind, props.code, no, { interviewType: props.kind, ...payload })
    regenOpen.value = false
    // 기다리는 동안 다른 지원자로 넘어갔으면 지금 화면을 덮지 않는다(그 지원자로 돌아가면 다시 만든 질문이 보인다)
    if (no !== currentNo.value) return
    setDetail(d)
    clearPicks()
    ui.toast(`${current.value.name} 지원자의 ${kindName(props.kind, interview.value?.interviewTypeName)} 질문 ${questions.value.length}개를 다시 만들었습니다.`, 'ok')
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
  try {
    const d = await myApi.resetNewGradQuestions(props.season, props.kind, props.code, no, props.kind)
    if (no !== currentNo.value) return
    setDetail(d)
    clearPicks()
    ui.toast('처음 질문으로 돌아갔습니다.', 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    regenBusy.value = false
  }
}

// 조 면접 입장: 고른 방식(항상 위 창 / 일반 창)으로 질문 창을 띄우고 조 면접 화면으로 간다(2026-12-03 사용자 지시 "조면접 입장을 누르면 체크한 방식으로 팝업을 띄여줘").
// 창은 누른 이 자리에서 띄워야 브라우저가 막지 않으므로 여기서 띄워 조 면접 화면에 넘긴다(lib/floatWindow.js 의 handFloat).
// 팝업이 막혀 띄우지 못해도 조 면접 화면으로는 간다(거기서 "질문 창 띄우기"를 다시 누를 수 있다).
// 면접일이 지난 조는 질문 창을 띄우지 않고 들어간다(조 면접 화면에서 볼 수만 있다. 2026-12-06).
async function enter() {
  if (closed.value) return router.push({ name: 'group-room', params: params(), query: currentNo.value ? { applicant: currentNo.value } : {} })
  const f = await openFloatWindow({ title: `${props.code} 조 면접 질문` })
  if (f) handFloat(f)
  else ui.toast('질문 창을 띄우지 못했습니다. 주소창에서 팝업 차단을 풀고 조 면접 화면의 ‘질문 창 띄우기’를 눌러 주세요.', 'bad')
  router.push({ name: 'group-room', params: params(), query: currentNo.value ? { applicant: currentNo.value } : {} })
}
// 조 면접 화면으로 가지 못하고 이 화면이 닫히면 맡겨 둔 빈 창을 닫는다
onBeforeUnmount(() => setTimeout(() => takeFloat()?.win.close(), 3000))
</script>

<template>
  <div class="space-y-4">
    <!-- 기존 조 면접 화면과 같은 모양(왼쪽 메뉴, 맨 위 돌아가기, 제목 줄과 오른쪽 단추). 사용자 지시 "기존 디자인은 유지" -->
    <button type="button" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-sub hover:text-ink" @click="router.push({ name: 'iv-newgrad' })"><ArrowLeft :size="16" />신입 면접</button>
    <div v-if="group" class="flex flex-wrap items-end justify-between gap-3">
      <div class="flex min-w-0 flex-wrap items-baseline gap-x-3">
        <span class="badge tone-brand self-center">{{ group.interviewTypeName }}</span>
        <h1 class="h-page">{{ group.groupCode }} 조 준비</h1>
        <p class="text-[0.9rem] tabular-nums text-sub">{{ dayLabel(group.date) }} · 면접위원 {{ group.interviewers.map((x) => x.name).join(', ') }}</p>
      </div>
      <div class="flex flex-wrap items-center gap-2">
        <span v-if="closed" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-faint"><Lock :size="15" />면접일이 지나 질문을 다시 만들 수 없습니다</span>
        <!-- 질문 창 방식 고르기(조 면접 화면과 같은 단추. 목업에서만 보인다). 입장하면 고른 방식으로 질문 창이 뜬다 -->
        <FloatModePick v-if="!closed" />
        <button type="button" class="btn" :class="closed ? '' : 'btn-primary'" :disabled="!applicants.length" :title="closed ? '면접일이 지나 볼 수만 있습니다. 질문 창은 띄우지 않습니다' : current ? `질문 창을 띄우고 조 면접 화면으로 들어갑니다(${current.name} 지원자부터)` : ''" @click="enter"><DoorOpen :size="16" />{{ closed ? '조 면접 보기' : '조 면접 입장' }}</button>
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
        <!-- 조의 지원자: 순번대로 고른다(밑줄 탭) -->
        <div class="flex flex-wrap border-b border-line" role="tablist" aria-label="조의 지원자">
          <button v-for="a in applicants" :key="a.applicantNo" type="button" role="tab" :aria-selected="a.applicantNo === currentNo" class="tab" :class="{ 'tab-on': a.applicantNo === currentNo }" @click="pick(a.applicantNo)">
            <span class="flex h-5 w-5 items-center justify-center rounded-full text-[0.78rem] font-bold tabular-nums" :class="a.applicantNo === currentNo ? 'bg-ink text-surface' : 'bg-sunken text-sub'">{{ a.order }}</span>
            {{ a.name }}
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
            <button type="button" class="btn" :disabled="applicants.length < 2" :title="last ? '첫 번째 지원자로 돌아갑니다' : ''" @click="next">다음 지원자<ArrowRight :size="16" /></button>
          </div>
        </div>

        <!-- 사전 리포트와 질문: 세로선 하나로 나눈 두 칸(조 면접과 같다) -->
        <div class="grid border-y border-line lg:grid-cols-[380px_minmax(0,1fr)]">
          <BriefCard flat class="border-b border-line lg:border-b-0 lg:border-r" :name="current.name" :badge="typeBadge" :sub="`${current.applicantNo} · ${current.jobCategory} · ${current.applyDivision}`" :side="`순번 ${current.order}`" :brief="detail?.brief || null" :loading="loadingDetail" :ready="!!detail" />

          <section class="min-w-0">
            <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
              <h2 class="h-sec flex items-center gap-2 px-1"><ListChecks :size="17" class="text-brand" />질문과 예상 꼬리 질문</h2>
              <span class="ml-auto text-[0.88rem] tabular-nums text-faint">질문 {{ questions.length }}개</span>
              <button v-if="!closed" type="button" class="btn btn-sm" :disabled="!canRegen() || regenBusy" title="페르소나와 이유를 골라 이 지원자의 질문을 모두 새로 만듭니다" @click="regenOpen = true"><RefreshCw :size="15" />질문 다시 만들기</button>
            </div>

            <div v-if="detailError" class="flex flex-col items-center gap-2 px-4 py-10 text-center" role="alert">
              <p class="font-semibold">{{ current.name }} 지원자의 질문을 불러오지 못했습니다</p>
              <p class="text-[0.9rem] text-sub">네트워크를 확인한 뒤 다시 읽어 주세요. 다른 지원자의 내용은 보이지 않게 비워 두었습니다.</p>
              <button type="button" class="btn btn-sm mt-1" @click="loadDetail"><RefreshCw :size="14" />다시 읽기</button>
            </div>
            <div v-else-if="loadingDetail || !detail" class="space-y-2 p-4"><div v-for="n in 4" :key="n" class="h-16 animate-pulse rounded-md bg-sunken" /></div>
            <template v-else>
              <p v-if="interview?.agent" class="border-b border-line px-4 py-2 text-[0.82rem] text-faint">{{ agentLabel(interview.agent) }} 에이전트의 질문 유형으로 {{ regen() ? '다시 만든 질문입니다. 같은 조의 다른 면접위원에게는 처음 질문이 보입니다' : '미리 만든 질문입니다' }}</p>
              <RegenBand v-if="regen()" :regen="regen()" :can-reset="!closed" :busy="regenBusy" @reset="resetQuestions" />
              <EmptyState v-if="!interview?.agent" title="맞는 면접 종류가 없습니다" hint="이 지원자의 유형에 맞는 면접 종류를 찾지 못했습니다. 관리자에게 알려 주세요.">
                <template #icon><ListChecks :size="22" /></template>
              </EmptyState>
              <EmptyState v-else-if="!interview.agent.enabled && !questions.length" title="이 면접 종류는 사용하지 않습니다" hint="면접 종류의 사용 여부가 N이라 질문을 만들지 않았습니다.">
                <template #icon><ListChecks :size="22" /></template>
              </EmptyState>
              <EmptyState v-else-if="!questions.length" title="미리 만든 질문이 없습니다" :hint="interview.note || '에이전트에 사용 중인 질문 유형이 없어 질문을 만들지 못했습니다.'">
                <template #icon><ListChecks :size="22" /></template>
              </EmptyState>
              <template v-else>
              <!-- 고른 질문만 다시 만들기: 고르는 줄. 면접일이 지난 조에는 없다 -->
              <div v-if="!closed && interview.agent.enabled" class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-sunken px-4 py-2 text-[0.86rem]">
                <label class="flex items-center gap-2 font-semibold text-ink"><input type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" :checked="allPicked" :indeterminate.prop="!!picked.length && !allPicked" :disabled="!pickable" @change="toggleAll" />전체 선택</label>
                <span :class="picked.length ? 'font-semibold text-brand' : 'text-faint'">{{ picked.length ? `질문 ${picked.length}개 골랐습니다` : '다시 만들 질문을 고르세요' }}</span>
                <button v-if="picked.length" type="button" class="btn btn-ghost btn-sm h-7 px-2" :disabled="regenBusy" @click="clearPicks">고르기 해제</button>
                <button type="button" class="btn btn-sm ml-auto" :class="{ 'btn-primary': picked.length }" :disabled="!picked.length || !pickable || confirmingPick" :title="appliedPersona ? `고른 질문만 지금 적용한 ${appliedPersona} 페르소나로 다시 만듭니다` : '고른 질문만 다시 만듭니다'" @click="confirmingPick = true"><RefreshCw :size="14" />고른 질문 다시 만들기</button>
              </div>
              <!-- 한 번 더 묻는 줄. 페르소나 · 이유는 묻지 않는다 -->
              <div v-if="confirmingPick && picked.length" class="flex flex-wrap items-center gap-2 border-b border-line border-l-2 border-l-warn bg-surface px-4 py-2.5 text-[0.88rem]" role="alert">
                <span class="min-w-0 flex-1 font-medium text-ink">고른 질문 {{ picked.length }}개와 그 예상 꼬리 질문을 <template v-if="appliedPersona">지금 적용한 <b class="font-semibold">{{ appliedPersona }}</b> 페르소나로 </template>새로 만듭니다. 고르지 않은 질문은 그대로 두고, 다시 만든 질문은 내 화면에만 보입니다.</span>
                <button type="button" class="btn btn-sm" :disabled="regenBusy" @click="confirmingPick = false">취소</button>
                <button type="button" class="btn btn-primary btn-sm" :disabled="regenBusy" @click="regeneratePicked"><RefreshCw :size="14" :class="{ 'animate-spin': regenBusy }" />{{ regenBusy ? '다시 만드는 중…' : '다시 만들기' }}</button>
              </div>
              <!-- 질문을 고를 수 있다(물었음 표시는 조 면접 화면에서). 모양은 조 면접의 질문 줄과 같다 -->
              <ol>
                <li v-for="q in questions" :key="q.id" class="border-b border-line px-4 py-3 last:border-0" :class="{ 'bg-brand-soft/40': has(q.id) }">
                  <div class="flex items-start gap-3">
                    <input v-if="!closed && interview.agent.enabled" type="checkbox" class="mt-1.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" :checked="has(q.id)" :disabled="!pickable" :aria-label="`${q.order}번 질문 고르기`" @change="toggleQuestion(q)" />
                    <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-bold tabular-nums text-sub">{{ q.order }}</span>
                    <span class="min-w-0 flex-1">
                      <span class="block text-[1.05rem] font-semibold leading-snug">{{ q.text }}</span>
                      <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.82rem] text-faint">
                        <span class="badge tone-neutral">{{ q.typeName }}</span>
                        <span v-if="q.priority">우선순위 {{ q.priority }}</span>
                        <span v-if="q.basis.length">· 참고한 지원자 정보: {{ q.basis.join(', ') }}</span>
                        <span v-if="q.fallback" class="badge tone-warn">대체 질문</span>
                        <span v-if="q.regenerated" class="badge tone-brand">다시 만듦</span>
                      </span>
                    </span>
                  </div>
                  <ul v-if="q.followUps.length" class="mt-2" :class="!closed && interview.agent.enabled ? 'ml-[4.25rem]' : 'ml-10'" :aria-label="`${q.order}번 질문의 예상 꼬리 질문`">
                    <li v-for="(fu, i) in q.followUps" :key="i" class="flex items-start gap-1.5 border-l-2 border-line px-2 py-1 text-[0.93rem] leading-snug">
                      <CornerDownRight :size="15" class="mt-0.5 shrink-0 text-faint" />
                      <span class="min-w-0 flex-1"><span class="mr-1.5 text-[0.8rem] font-semibold text-faint">예상 꼬리 {{ i + 1 }}</span>{{ fu }}</span>
                    </li>
                  </ul>
                </li>
              </ol>
              </template>
              <p class="help-note flex gap-2 border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
                <Info :size="14" class="mt-0.5 shrink-0" />
                <span>면접 전에 지원자마다 사전 리포트와 질문을 읽어 두는 화면입니다. 마음에 들지 않는 질문은 골라 다시 만들고, ‘질문 다시 만들기’로 이 지원자의 질문을 모두 새로 만들 수 있습니다. 다시 만든 질문은 내 화면에만 보이고, 같은 조의 다른 면접위원은 각자 자기 질문을 봅니다. 질문을 ‘물었음’으로 표시하거나 질문 창을 띄우는 것은 ‘조 면접 입장’ 뒤의 조 면접 화면에서 합니다.</span>
              </p>
            </template>
          </section>
        </div>
      </template>
    </div>

    <RegenerateDialog v-if="regenOpen" :applicant-name="current.name" :interview-label="kindName(props.kind, interview?.interviewTypeName)" :count="questions.length" :personas="personas" :persona-id="regen() ? regen().personaId : null" :busy="regenBusy" @submit="regenerate" @close="regenOpen = false" />
  </div>
</template>
