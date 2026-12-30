<script setup>
// 에이전트 관리(한 화면). 관리자만 본다.
// 2026-12-14 사용자 결정("참고 목업이랑 에이전트 관리 부분에서 비교해보자" → 다른 곳 일곱 가지 → "전체를 다 가져와서 수정해줘"):
//   참고 목업 v4처럼 목록 화면(AgentListPage) → 상세 화면(AgentDetailPage)을 한 화면으로 합쳤다.
//   위에서 구분(신입 · 경력) → 유형(칩) → 면접 종류(탭)를 고르고, 그 아래에서 하위 탭을 바로 고친다.
//   하위 탭: 질문 유형 · 생성 설정(예전 "질문 준비"를 둘로 나눴다) · 꼬리 질문 추천 · 리포트 작성(면접 AI 사용 여부가 Y일 때만, 2026-11-27 결정 그대로).
//   저장은 탭마다 화면 아래의 저장 줄(SaveBar)로 한다. 면접 종류 줄의 두 스위치 · 이름 · 코드 · 지우기는 AgentKindBar.vue.
// 주소: ?track= · ?type= · ?id=(에이전트) · ?sub=(types · setting · follow-up · report). 없거나 틀리면 신입 · 첫 유형 · 첫 면접 종류 · 질문 유형.
//   예전 상세 주소(/agent/:id?tab=)는 이 화면으로 돌린다(router/index.js).
// 면접 종류는 유형마다 관리자가 추가 · 삭제하고 이름을 고친다(2026-11-27 1대N). 추가는 제목 줄 오른쪽 "면접 종류 추가"(AgentKindDialog.vue).
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bot, Briefcase, FileText, GraduationCap, ListChecks, MessagesSquare, Plus, SlidersHorizontal } from 'lucide-vue-next'
import AgentKindDialog from './AgentKindDialog.vue'
import AgentKindBar from './AgentKindBar.vue'
import AgentQuestionTab from './AgentQuestionTab.vue'
import AgentFollowUpTab from './AgentFollowUpTab.vue'
import AgentReportTab from './AgentReportTab.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { AGENT_TYPE, TRACK, kindName, kindRank, labelOf } from '@/lib/labels.js'

const ui = useUi()
const route = useRoute()
const router = useRouter()
const all = ref([])
const loaded = ref(false)
const failed = ref(false)
const adding = ref(false)

// 탭 이름은 lib/labels.js 에서 읽는다
const TRACKS = computed(() => [
  { key: 'NEW_GRAD', label: labelOf(TRACK, 'NEW_GRAD'), icon: GraduationCap },
  { key: 'EXPERIENCED', label: labelOf(TRACK, 'EXPERIENCED'), icon: Briefcase },
])

async function load() {
  failed.value = false
  try {
    all.value = (await agentApi.list()).items
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
onMounted(load)

// 주소의 에이전트가 있으면 그 구분 · 유형을 따른다(예전 상세 주소에서 온 경우)
const byId = computed(() => all.value.find((a) => a.id === String(route.query.id || '')) || null)
const track = computed(() => byId.value?.track || (route.query.track === 'EXPERIENCED' ? 'EXPERIENCED' : 'NEW_GRAD'))
const types = computed(() => {
  const m = new Map()
  for (const a of all.value.filter((x) => x.track === track.value)) {
    if (!m.has(a.applicantType)) m.set(a.applicantType, [])
    m.get(a.applicantType).push(a)
  }
  // 면접 종류 탭은 직무 → 인성 → 관리자가 더한 것(order 순서)이다(2026-12-18 사용자 지시). 주소에 에이전트가 없으면 첫 탭(직무)을 연다
  return [...m].map(([key, agents]) => ({ key, agents: [...agents].sort((x, y) => kindRank(x.interviewType) - kindRank(y.interviewType) || x.order - y.order) }))
})
const type = computed(() => types.value.find((t) => t.key === (byId.value?.applicantType || route.query.type)) || types.value[0] || null)
const agent = computed(() => (byId.value && byId.value.applicantType === type.value?.key ? byId.value : type.value?.agents[0]) || null)
// 하위 탭: 면접 종류에 따라 보이는 것이 다르다
const subs = computed(() => {
  const a = agent.value
  if (!a) return []
  return [
    { key: 'types', label: '질문 유형', icon: ListChecks },
    { key: 'setting', label: '생성 설정', icon: SlidersHorizontal },
    ...(a.liveEnabled ? [{ key: 'follow-up', label: '꼬리 질문 추천', icon: MessagesSquare }, { key: 'report', label: '리포트 작성', icon: FileText }] : []),
  ]
})
const sub = computed(() => (subs.value.some((s) => s.key === route.query.sub) ? String(route.query.sub) : 'types'))
// 주소를 지금 고른 것으로 맞춘다(묻지 않는 바꿈)
watch([track, type, agent, sub, () => route.query], () => {
  if (!agent.value) return
  const q = { track: track.value, type: type.value.key, id: agent.value.id, sub: sub.value }
  if (Object.keys(q).some((k) => route.query[k] !== q[k])) router.replace({ query: q })
})

const go = (q) => router.push({ query: q })
const pickTrack = (key) => go({ track: key })
const pickType = (key) => go({ track: track.value, type: key })
const pickAgent = (a) => go({ track: track.value, type: a.applicantType, id: a.id, sub: sub.value === 'follow-up' || sub.value === 'report' ? 'types' : sub.value })
const pickSub = (key) => go({ ...route.query, sub: key })

// 면접 AI 사용을 끄기 전: 꼬리 질문 추천 · 리포트 작성을 보고 있으면 먼저 질문 유형 탭으로 옮긴다(고치던 값이 있으면 묻는다. 버리기를 누르면 탭만 옮기고, 스위치는 다시 눌러야 꺼진다)
async function beforeLiveOff() {
  if (sub.value !== 'follow-up' && sub.value !== 'report') return true
  await router.push({ query: { ...route.query, sub: 'types' } })
  return route.query.sub === 'types'
}
function removed() {
  go({ track: track.value, type: type.value.key })
  load()
}
function added(a) {
  adding.value = false
  ui.toast(`‘${a.name}’ 면접 종류를 추가했습니다. 설정을 확인한 뒤 사용 여부를 켜면 질문을 만들기 시작합니다.`, 'ok')
  load().then(() => go({ track: a.track, type: a.applicantType, id: a.id, sub: 'types' }))
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <div class="min-w-0">
        <h1 class="h-page">에이전트 관리</h1>
        <p class="text-[0.9rem] text-sub">유형과 면접 종류를 고르고, 그 아래에서 질문 유형 · 생성 설정 · 꼬리 질문 · 리포트를 바로 고칩니다</p>
      </div>
      <button v-if="type" type="button" class="btn" :title="`${labelOf(AGENT_TYPE, type.key)} 유형에 면접 종류를 추가합니다`" @click="adding = true"><Plus :size="16" />면접 종류 추가</button>
    </div>

    <!-- 구분(바꾸기 단추) · 유형(칩) -->
    <div class="flex flex-wrap items-center gap-3">
      <span class="flex items-center gap-0.5 rounded-lg bg-sunken p-1" role="radiogroup" aria-label="구분">
        <button v-for="t in TRACKS" :key="t.key" type="button" role="radio" :aria-checked="track === t.key" class="flex h-9 items-center gap-1.5 rounded-md px-3.5 text-[0.9rem] font-semibold transition" :class="track === t.key ? 'bg-surface text-ink shadow-card' : 'text-sub hover:text-ink'" @click="pickTrack(t.key)">
          <component :is="t.icon" :size="15" />{{ t.label }}
        </button>
      </span>
      <span class="h-6 border-l border-line" aria-hidden="true" />
      <span class="text-[0.86rem] text-faint">유형</span>
      <span class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="유형">
        <button v-for="t in types" :key="t.key" type="button" role="radio" :aria-checked="type?.key === t.key" class="h-9 rounded-md border px-3.5 text-[0.9rem] font-semibold transition-colors active:bg-line/60" :class="type?.key === t.key ? 'border-ink bg-sunken text-ink' : 'border-transparent text-sub hover:bg-sunken hover:text-ink'" @click="pickType(t.key)">
          {{ labelOf(AGENT_TYPE, t.key) }}
        </button>
      </span>
      <!-- 경력은 에이전트 유형이 둘이라 어느 지원자가 쓰는지 적는다(2026-12-29) -->
      <span v-if="AGENT_TYPE[type?.key]?.tip" class="text-[0.84rem] text-faint">{{ AGENT_TYPE[type.key].tip }}</span>
    </div>

    <section v-if="agent" class="card">
      <!-- 면접 종류 탭(이름 옆에 사용 여부) -->
      <nav class="flex flex-wrap gap-1 border-b border-line px-3 pt-2" role="tablist" aria-label="면접 종류">
        <button v-for="a in type.agents" :key="a.id" type="button" role="tab" :aria-selected="agent.id === a.id" class="-mb-px flex h-11 items-center gap-2 border-b-2 px-3.5 text-[0.98rem] font-bold transition" :class="agent.id === a.id ? 'border-brand text-ink' : 'border-transparent text-sub hover:text-ink'" @click="pickAgent(a)">
          {{ kindName(a.interviewType, a.name) }}<span class="badge text-[0.76rem] font-semibold" :class="a.enabled ? 'tone-ok' : 'tone-idle'">{{ a.enabled ? '사용' : '사용 안 함' }}</span>
        </button>
      </nav>
      <AgentKindBar :agent="agent" :before-live-off="beforeLiveOff" @changed="load" @removed="removed" />
      <!-- 하위 탭 -->
      <nav class="mt-1 flex border-b border-line px-3" aria-label="에이전트 하위 메뉴">
        <button v-for="s in subs" :key="s.key" type="button" class="tab" :class="{ 'tab-on': sub === s.key }" :aria-current="sub === s.key ? 'page' : undefined" @click="pickSub(s.key)">
          <component :is="s.icon" :size="15" />{{ s.label }}
        </button>
      </nav>
      <!-- 질문 유형 · 생성 설정은 한 부품을 탭마다 따로 띄운다(2026-12-15. 저장도 탭마다 따로. 옮기기 전에 저장하지 않은 값을 묻는다) -->
      <AgentQuestionTab v-if="sub === 'types' || sub === 'setting'" :key="`q:${agent.id}:${sub}`" :agent="agent" :view="sub" @changed="load" />
      <div v-else class="p-4">
        <AgentFollowUpTab v-if="sub === 'follow-up'" :key="`f:${agent.id}`" :agent="agent" @changed="load" />
        <AgentReportTab v-else :key="`r:${agent.id}`" :agent="agent" @changed="load" />
      </div>
    </section>
    <section v-else-if="failed" class="card"><LoadFailed title="에이전트 목록을 불러오지 못했습니다" @retry="load" /></section>
    <section v-else-if="loaded" class="card">
      <EmptyState title="에이전트가 없습니다" hint="유형과 면접 종류가 정해지면 여기에 보입니다.">
        <template #icon><Bot :size="22" /></template>
      </EmptyState>
    </section>
    <div v-else class="h-64 animate-pulse rounded-lg bg-sunken" />

    <AgentKindDialog v-if="adding && type" :track="track" :applicant-type="type.key" :agents="all" @added="added" @close="adding = false" />
  </div>
</template>
