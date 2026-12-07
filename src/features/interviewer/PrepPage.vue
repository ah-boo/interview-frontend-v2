<script setup>
// 면접위원 > 경력 > 사전 리포트(면접 전): 지원자의 사전 리포트를 읽고, 준비된 질문과 예상 꼬리 질문을 본다. 필요하면 질문을 다시 만든다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접 준비 = 사전 리포트 화면(면접 페르소나, 사전 리포트, 준비된 질문). 개발팀 원본 features/interview/PrepPage.vue 의 구성.
// 바꾼 것:
//   - "내 페르소나" 카드를 뺐다(2026-11-27 사용자 결정). 대신 신입 조 면접과 같이 **"질문 다시 만들기"**로 페르소나를 고르고 이유를 고르거나 적어 질문을 다시 만든다(RegenerateDialog.vue).
//     다시 만든 질문은 내 화면에만 적용되고(면접위원마다 따로. 4차 미팅: 한 면접에 여러 페르소나), "처음 질문으로" 되돌릴 수 있다. 면접 방에도 내가 다시 만든 질문이 나온다.
//     다시 만들지 않았으면 에이전트의 기본 페르소나 말투로 보인다. 면접이 시작되면 다시 만들 수 없다.
//   - 리포트 다시 만들기가 없다. 지원서 팝업(이름을 누르면 지원서)이 없다. 사전 리포트의 "이력"에 지원자 정보를 줄여 보여 준다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.experiencedInterview · regenerateExperiencedQuestions · resetExperiencedQuestions).
// [디자인 시안 2026-11-29] 사전 리포트와 준비된 질문을 카드 두 장 대신 세로선 하나로 나눈 두 칸으로 그렸다(위쪽 선은 단계 탭의 밑줄). 동작과 데이터는 그대로다.
// 2026-12-05(API 명세 12.2 의 defaultRenewed): 내가 다시 만든 뒤에 기본 질문이 새로 만들어졌으면(첨부파일 다시 추출 · 관리자의 다시 만들기) 띠 아래에 알린다. 내 질문은 그대로다.
// 2026-12-06(API 명세 12.2 의 questionIds): 질문마다 체크 칸을 두고 고른 질문만 새로 만든다(한 줄로 한 번 묻는다. 지금 적용된 페르소나로). 신입 조 준비와 같다.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { FileText, Info, ListChecks, Lock, Mic, RefreshCw } from 'lucide-vue-next'
import InterviewHead from './InterviewHead.vue'
import RegenerateDialog from './RegenerateDialog.vue'
import RegenBand from './RegenBand.vue'
import BriefCard from '@/components/BriefCard.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import PreparedQuestionList from '@/components/PreparedQuestionList.vue'
import { myApi, personaApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel, kindName } from '@/lib/labels.js'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const ui = useUi()
const it = ref(null)
const personas = ref([]) // 사용 중인 페르소나(질문 다시 만들기 팝업에서 고른다)
const regenOpen = ref(false)
const regenBusy = ref(false)

async function init() {
  it.value = null
  try {
    it.value = await myApi.experiencedInterview(props.id)
    // 페르소나 목록은 다시 만들기 팝업에서만 쓴다. 못 읽어도 화면은 그대로 쓴다
    personaApi.list().then((r) => (personas.value = r.items.filter((p) => p.enabled))).catch(() => {})
  } catch (e) {
    // 내가 면접위원인 면접이 아니면 목록으로 돌아간다
    ui.fail(e)
    router.replace({ name: 'iv-experienced' })
  }
}
onMounted(init)
watch(() => props.id, init)

// ---- 질문 다시 만들기(내 화면에만) ----
const regen = computed(() => it.value?.regen || null)
const canRegen = computed(() => !!it.value?.agent?.enabled && !it.value.kindMissing && !it.value.regenLocked)
async function regenerate(payload) {
  regenBusy.value = true
  try {
    it.value = await myApi.regenerateExperiencedQuestions(props.id, payload)
    regenOpen.value = false
    clearPicks()
    ui.toast(`${it.value.applicant.name} 지원자의 ${kindName(it.value.interviewType, it.value.interviewTypeName)} 질문 ${it.value.questions.length}개를 다시 만들었습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    regenBusy.value = false
  }
}
// ---- 고른 질문만 다시 만들기 ----
const picked = ref([]) // 고른 질문의 id
const confirmingPick = ref(false)
const appliedPersona = computed(() => regen.value?.personaName || '')
const pickable = computed(() => canRegen.value && !regenBusy.value && !!it.value?.questions.length)
const allPicked = computed(() => !!it.value?.questions.length && picked.value.length === it.value.questions.length)
function clearPicks() {
  picked.value = []
  confirmingPick.value = false
}
function toggleAll() {
  picked.value = allPicked.value ? [] : it.value.questions.map((q) => q.id)
  confirmingPick.value = false
}
async function regeneratePicked() {
  if (regenBusy.value || !picked.value.length) return
  regenBusy.value = true
  const count = picked.value.length
  try {
    it.value = await myApi.regenerateExperiencedQuestions(props.id, { questionIds: [...picked.value] })
    clearPicks()
    ui.toast(`${it.value.applicant.name} 지원자의 고른 질문 ${count}개를 다시 만들었습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
    // 그 사이 질문이 바뀌었으면 새로 읽는다
    if (e?.code === 'QUESTION_CHANGED') {
      clearPicks()
      myApi.experiencedInterview(props.id).then((d) => (it.value = d)).catch(() => {})
    }
  } finally {
    regenBusy.value = false
  }
}
watch(() => props.id, clearPicks)
async function resetQuestions() {
  if (regenBusy.value) return
  regenBusy.value = true
  try {
    it.value = await myApi.resetExperiencedQuestions(props.id)
    clearPicks()
    ui.toast('처음 질문으로 돌아갔습니다.', 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    regenBusy.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="!it" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <InterviewHead :it="it" step="prep">
        <template #actions>
          <button v-if="it.status === 'DONE'" class="btn btn-primary" @click="router.push({ name: 'review', params: { id: it.interviewId } })"><FileText :size="16" />면접 후 보기</button>
          <button v-else class="btn btn-primary" @click="router.push({ name: 'room', params: { id: it.interviewId } })"><Mic :size="16" />면접 방 입장</button>
        </template>
      </InterviewHead>

      <!-- 두 칸을 카드로 감싸지 않고 세로선 하나로 나눈다. 단계 탭의 밑줄이 위쪽 선이 된다 -->
      <div class="!mt-0 grid border-b border-line lg:grid-cols-[380px_minmax(0,1fr)]">
        <BriefCard flat person="none" class="border-b border-line lg:border-b-0 lg:border-r" :name="it.applicant.name" :brief="it.brief" ready />

        <!-- 준비된 질문 -->
        <section class="min-w-0">
          <CardHead :icon="ListChecks" title="준비된 질문">
            <span class="flex items-center gap-3">
              <span class="text-[0.86rem] tabular-nums text-faint">{{ it.questions.length }}개</span>
              <button v-if="!it.regenLocked" type="button" class="btn btn-sm" :disabled="!canRegen || regenBusy" title="페르소나와 이유를 골라 이 면접의 질문을 다시 만듭니다" @click="regenOpen = true"><RefreshCw :size="15" />질문 다시 만들기</button>
            </span>
          </CardHead>
          <RegenBand v-if="regen" :regen="regen" :can-reset="!it.regenLocked" :busy="regenBusy" @reset="resetQuestions" />
          <p v-if="regen && it.defaultRenewed" class="flex gap-2 border-b border-l-2 border-line border-l-warn py-2 pl-3.5 pr-4 text-[0.84rem] leading-snug text-warn"><Info :size="14" class="mt-0.5 shrink-0" /><span>내가 질문을 다시 만든 뒤에 기본 질문이 새로 만들어졌습니다(첨부파일을 다시 추출했거나 관리자가 다시 만들었습니다). 내 질문은 그대로입니다.<template v-if="!it.regenLocked"> 새 기본 질문을 보려면 ‘처음 질문으로’를 눌러 주세요.</template></span></p>
          <p v-if="it.agent" class="border-b border-line px-4 py-2 text-[0.82rem] text-faint">{{ agentLabel(it.agent) }} 에이전트의 질문 유형으로 {{ regen ? '다시 만든 질문입니다. 같은 면접의 다른 면접위원에게는 처음 질문이 보입니다' : '미리 만든 질문입니다' }}<template v-if="!regen && it.defaultPersona"> · 에이전트의 기본 페르소나 ‘{{ it.defaultPersona.name }}’의 말투입니다</template></p>
          <EmptyState v-if="it.kindMissing" title="맞는 면접 종류가 없습니다" hint="이 면접에 맞는 면접 종류가 없습니다. 관리자에게 알려 주세요.">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="!it.agent.enabled && !it.questions.length" title="이 면접 종류는 사용하지 않습니다" hint="면접 종류의 사용 여부가 N이라 질문을 만들지 않았습니다.">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="!it.questions.length" title="미리 만든 질문이 없습니다" :hint="it.questionNote || '에이전트에 사용 중인 질문 유형이 없어 질문을 만들지 못했습니다.'">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <template v-else>
            <!-- 고른 질문만 다시 만들기: 고르는 줄. 면접이 시작되면 없다 -->
            <div v-if="canRegen" class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line bg-sunken px-4 py-2 text-[0.86rem]">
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
            <PreparedQuestionList v-model="picked" :questions="it.questions" :selectable="canRegen" :disabled="!pickable || confirmingPick" />
          </template>
          <p v-if="it.questions.length" class="help-note flex gap-2 border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
            <Info :size="14" class="mt-0.5 shrink-0" />
            <span v-if="it.agent?.liveEnabled">가지는 질문을 만들 때 미리 붙인 예상 꼬리 질문입니다. 면접 중에는 답변을 듣고 실시간 꼬리 질문을 따로 추천합니다(면접 방).</span>
            <span v-else>가지는 질문을 만들 때 미리 붙인 예상 꼬리 질문입니다. 이 면접의 에이전트는 면접 AI 사용 여부가 N이라, 녹음과 실시간 꼬리 질문 추천 없이 이 질문들로 면접합니다. 면접 뒤 AI 리포트도 만들지 않습니다.</span>
          </p>
          <p v-if="it.regenLocked" class="flex items-center gap-1.5 border-t border-line px-4 py-2.5 text-[0.8rem] text-faint"><Lock :size="13" class="shrink-0" />면접이 시작된 뒤에는 질문을 다시 만들 수 없습니다.</p>
        </section>
      </div>
    </template>

    <RegenerateDialog v-if="regenOpen" :applicant-name="it.applicant.name" :interview-label="kindName(it.interviewType, it.interviewTypeName)" :count="it.questions.length" :personas="personas" :persona-id="regen ? regen.personaId : it.defaultPersona?.id ?? null" others="같은 면접의" :busy="regenBusy" @submit="regenerate" @close="regenOpen = false" />
  </div>
</template>
