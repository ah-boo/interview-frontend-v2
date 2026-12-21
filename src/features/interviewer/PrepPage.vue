<script setup>
// 면접위원 > 경력 > 사전 리포트(면접 전): 지원자의 사전 리포트를 읽고, 준비된 질문과 예상 꼬리 질문을 본다(질문 스타일 칩으로 말투를 바꿔 볼 수 있다).
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접 준비 = 사전 리포트 화면(면접 질문 스타일, 사전 리포트, 준비된 질문). 개발팀 원본 features/interview/PrepPage.vue 의 구성.
// 바꾼 것:
//   - "내 질문 스타일" 카드를 뺐다(2026-11-27 사용자 결정). 대신 신입 조 면접과 같이 **"질문 다시 만들기"**로 질문 스타일을 고르고 이유를 고르거나 적어 질문을 다시 만든다(RegenerateDialog.vue).
//     다시 만든 질문은 내 화면에만 적용되고(면접위원마다 따로. 4차 미팅: 한 면접에 여러 질문 스타일), "처음 질문으로" 되돌릴 수 있다. 면접 방에도 내가 다시 만든 질문이 나온다.
//     다시 만들지 않았으면 에이전트의 기본 질문 스타일 말투로 보인다. 면접이 시작되면 다시 만들 수 없다.
//   - 리포트 다시 만들기가 없다. 지원서 팝업(이름을 누르면 지원서)이 없다. 사전 리포트의 "이력"에 지원자 정보를 줄여 보여 준다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.experiencedInterview).
// [디자인 시안 2026-11-29] 사전 리포트와 준비된 질문을 카드 두 장 대신 세로선 하나로 나눈 두 칸으로 그렸다(위쪽 선은 단계 탭의 밑줄). 동작과 데이터는 그대로다.
// 2026-12-15(E4. 신입 조 준비와 같다. API 명세 12.2): 면접위원의 경력 질문 다시 만들기를 없앴다. "고른 질문 다시 만들기" · 질문 스타일 팝업(RegenerateDialog) ·
//   "처음 질문으로" 띠(RegenBand) · 질문 체크 칸을 뺐다. 대신 준비된 질문 머리 아래에 질문 스타일 칩(기본 + 사용 중인 질문 스타일)을 두고, 칩을 누르면 그 말투로 바꾼 질문을 읽는다.
//   고른 칩은 이 브라우저에 기억해 면접 방과 다른 면접에도 그대로 쓴다(experiencedPersona.js). 질문은 관리자 화면에서만 다시 만든다.
// 2026-12-21 HR면접(API 명세 11.3 · 12.2): 기술면접이 끝나기를 기다리는 동안(waitingFor 'JOB')은 질문 · 요약 자리에 "기술면접이 끝나면 만들어집니다"를 적고,
//   끝난 기술면접의 AI 리포트가 있으면(previousInterview) 사전 리포트에 "기술면접 결과 요약"을 보인다.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { FileText, Info, ListChecks, Mic } from 'lucide-vue-next'
import InterviewHead from './InterviewHead.vue'
import PersonaChips from './PersonaChips.vue'
import BriefCard from '@/components/BriefCard.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import PreparedQuestionList from '@/components/PreparedQuestionList.vue'
import { myApi } from '@/api/index.js'
import { expTo } from '@/lib/expRoute.js'
import { dropHandedFloat, openAndHandFloat } from '@/lib/floatWindow.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel } from '@/lib/labels.js'
import { readExperiencedPersona, saveExperiencedPersona } from './experiencedPersona.js'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
// 면접 방 입장(2026-12-18 사용자 지시): 누른 이 자리에서 면접 준비 창을 먼저 띄워 면접 방에 넘긴다(lib/floatWindow.js 의 openAndHandFloat).
// 창은 사용자가 누른 자리에서만 뜬다. 막혀서 띄우지 못해도 면접 방으로는 간다(거기서 ‘면접 준비 창 열기’를 누른다)
async function enterRoom(x) {
  await openAndHandFloat({ title: `${x.applicant.name} 면접 준비`, note: '면접 방을 여는 중입니다…' })
  router.push(expTo('room', x))
}
onBeforeUnmount(() => dropHandedFloat()) // 면접 방이 받아 가지 않은 빈 창은 닫는다
const ui = useUi()
const it = ref(null)
const personaId = ref(readExperiencedPersona()) // 고른 질문 스타일(기본이면 null)
const loading = ref(false)
const chips = computed(() => it.value?.personas || []) // 기본 질문이 없으면 빈 배열
const picked = computed(() => chips.value.find((c) => c.id === personaId.value) || null)

async function read() {
  loading.value = true
  try {
    it.value = await myApi.experiencedInterview(props.id, personaId.value)
  } catch (e) {
    // 고른 질문 스타일을 지웠거나 껐다: 기본으로 돌아간다
    if (personaId.value && ['PERSONA_NOT_FOUND', 'PERSONA_NOT_AVAILABLE'].includes(e?.code)) {
      pickPersona(null)
      return
    }
    // 내가 면접위원인 면접이 아니면 목록으로 돌아간다(로그인 시간이 지났으면 로그인 화면으로 가는 중이라 돌아올 주소를 지우지 않는다)
    if (e?.status === 401) return
    ui.fail(e)
    router.replace({ name: 'iv-experienced' })
  } finally {
    loading.value = false
  }
}
function init() {
  it.value = null
  read()
}
onMounted(init)
watch(() => props.id, init)

function pickPersona(id) {
  personaId.value = id || null
  saveExperiencedPersona(personaId.value)
  read()
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="!it" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <InterviewHead :it="it" step="prep">
        <template #actions>
          <RouterLink v-if="it.status === 'DONE'" :to="expTo('review', it)" class="btn btn-primary"><FileText :size="16" />면접 후 보기</RouterLink>
          <button v-else class="btn btn-primary" @click="enterRoom(it)"><Mic :size="16" />면접 방 입장</button>
        </template>
      </InterviewHead>

      <!-- 두 칸을 카드로 감싸지 않고 세로선 하나로 나눈다. 단계 탭의 밑줄이 위쪽 선이 된다 -->
      <div class="!mt-0 grid border-b border-line lg:grid-cols-[380px_minmax(0,1fr)]">
        <BriefCard flat person="none" class="border-b border-line lg:border-b-0 lg:border-r" :name="it.applicant.name" :brief="it.brief" :kind="it.kindSummary || null" :interview-type="it.interviewType || ''" :kind-label="it.interviewTypeName || ''" :previous="it.previousInterview || null" :waiting-for="it.waitingFor || ''" ready />

        <!-- 준비된 질문 -->
        <section class="min-w-0">
          <CardHead :icon="ListChecks" title="준비된 질문">
            <span class="text-[0.86rem] tabular-nums text-faint">{{ it.questions.length }}개</span>
          </CardHead>
          <PersonaChips v-if="chips.length" class="border-b border-line px-4 py-2" :chips="chips" :model-value="personaId" :disabled="loading" @update:model-value="pickPersona" />
          <p v-if="it.agent" class="border-b border-line px-4 py-2 text-[0.82rem] text-faint">{{ agentLabel(it.agent) }} 에이전트의 질문 유형으로 미리 만든 질문입니다<template v-if="picked"> · ‘{{ picked.name }}’ 질문 스타일의 말투로 바꿔 보여 줍니다(면접 방에도 같은 말투로 나옵니다)</template><template v-else-if="it.defaultPersona"> · 에이전트의 기본 질문 스타일 ‘{{ it.defaultPersona.name }}’의 말투입니다</template></p>
          <EmptyState v-if="it.kindMissing" title="맞는 면접 종류가 없습니다" hint="이 면접에 맞는 면접 종류가 없습니다. 관리자에게 알려 주세요.">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="!it.agent.enabled && !it.questions.length" title="이 면접 종류는 사용하지 않습니다" hint="면접 종류를 사용하지 않아 질문을 만들지 않았습니다.">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="it.waitingFor === 'JOB' && !it.questions.length" title="기술면접이 끝나면 만들어집니다" hint="이 지원자의 기술면접이 끝나면 그 AI 리포트를 반영해 요약과 질문을 만듭니다.">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="!it.questions.length" title="미리 만든 질문이 없습니다" :hint="it.questionNote || '에이전트에 사용 중인 질문 유형이 없어 질문을 만들지 못했습니다.'">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <template v-else>
            <PreparedQuestionList :questions="it.questions" />
          </template>
          <p v-if="it.questions.length" class="help-note flex gap-2 border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
            <Info :size="14" class="mt-0.5 shrink-0" />
            <span v-if="it.agent?.liveEnabled">가지는 질문을 만들 때 미리 붙인 예상 꼬리 질문입니다. 면접 중에는 답변을 듣고 실시간 꼬리 질문을 따로 추천합니다(면접 방).</span>
            <span v-else>가지는 질문을 만들 때 미리 붙인 예상 꼬리 질문입니다. 이 면접은 면접 AI를 사용하지 않아, 녹음과 실시간 꼬리 질문 추천 없이 이 질문들로 면접합니다. 면접 뒤 AI 리포트도 만들지 않습니다.</span>
          </p>
        </section>
      </div>
    </template>
  </div>
</template>
