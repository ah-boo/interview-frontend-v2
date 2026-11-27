<script setup>
// 에이전트 관리 = 구분 탭(신입 · 경력) → 유형 목록 → 유형의 면접 종류 카드. 관리자만 본다.
// 2026-11-27 사용자 결정(1대N): 유형 하나에 면접 종류 여러 개, 면접 종류마다 질문 유형 · 꼬리 질문 · 리포트가 붙는다. 면접 종류 하나 = 에이전트 하나(구분 · 유형 · 면접 종류).
// 면접 종류는 유형마다 관리자가 추가 · 삭제하고 이름을 고친다. 추가할 때 같은 구분의 다른 면접 종류에서 설정을 복사할 수 있다(AgentKindDialog.vue).
// 지원자의 질문은 그 유형에 등록된, 사용 여부가 Y인 면접 종류마다 만든다(1개면 1개, 3개면 3개).
// 예전 화면(에이전트 14개를 한 표로: 검색 · 전체/신입/경력 · 표)은 이 화면으로 바꿨다. 구분과 유형은 주소의 ?track= · ?type= 에 남긴다(없거나 틀리면 신입과 첫 유형).
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bot, Briefcase, ChevronRight, FileText, GraduationCap, Layers, ListChecks, MessagesSquare, Plus, TriangleAlert } from 'lucide-vue-next'
import AgentKindDialog from './AgentKindDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import NameChips from '@/components/NameChips.vue'
import YnBadge from '@/components/YnBadge.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { APPLICANT_TYPE, TRACK, kindName, labelOf } from '@/lib/labels.js'

const ui = useUi()
const route = useRoute()
const router = useRouter()
const all = ref([])
const loaded = ref(false)
const adding = ref(false)

const TRACKS = [
  { key: 'NEW_GRAD', label: labelOf(TRACK, 'NEW_GRAD'), icon: GraduationCap },
  { key: 'EXPERIENCED', label: labelOf(TRACK, 'EXPERIENCED'), icon: Briefcase },
]
const track = computed(() => (route.query.track === 'EXPERIENCED' ? 'EXPERIENCED' : 'NEW_GRAD'))

async function load() {
  try {
    all.value = (await agentApi.list()).items
  } catch (e) {
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
onMounted(load)

// 유형 목록: 서버가 준 순서대로, 그 구분의 유형마다 면접 종류(에이전트)를 순서대로 묶는다
const types = computed(() => {
  const m = new Map()
  for (const a of all.value.filter((x) => x.track === track.value)) {
    if (!m.has(a.applicantType)) m.set(a.applicantType, [])
    m.get(a.applicantType).push(a)
  }
  return [...m].map(([key, agents]) => ({ key, agents: [...agents].sort((x, y) => x.order - y.order), needSetup: agents.filter((a) => a.enabled && !a.questionTypes?.length).length }))
})
const type = computed(() => types.value.find((t) => t.key === route.query.type) || types.value[0] || null)
watch(type, (t) => {
  if (t && (route.query.type !== t.key || route.query.track !== track.value)) router.replace({ query: { track: track.value, type: t.key } })
})

const pickTrack = (key) => router.push({ query: { track: key } })
const pickType = (key) => router.push({ query: { track: track.value, type: key } })
const open = (a, tab) => router.push({ name: 'agent-detail', params: { id: a.id }, query: tab ? { tab } : {} })
// 면접 종류를 더하면 그 설정 화면으로 간다
function added(a) {
  adding.value = false
  ui.toast(`‘${a.name}’ 면접 종류를 더했습니다. 설정을 확인한 뒤 사용 여부를 켜면 질문을 만들기 시작합니다.`, 'ok')
  open(a)
}
</script>

<template>
  <div class="space-y-4">
    <!-- 머리는 신입 · 시스템 관리 화면과 같은 구조(탭 밑줄은 탭 너비만큼, 오른쪽 위에 주요 단추) -->
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <h1 class="h-page">에이전트 관리</h1>
        <p class="text-[0.9rem] text-sub">유형마다 면접 종류가 있고, 면접 종류마다 질문 유형 · 꼬리 질문 · 리포트를 정합니다</p>
        <nav class="mt-2 flex border-b border-line" aria-label="구분">
          <button v-for="t in TRACKS" :key="t.key" type="button" class="tab" :class="{ 'tab-on': track === t.key }" :aria-current="track === t.key ? 'page' : undefined" @click="pickTrack(t.key)">
            <component :is="t.icon" :size="15" />{{ t.label }}
          </button>
        </nav>
      </div>
      <!-- 면접 종류 추가(2026-11-27 사용자 결정: 다른 화면처럼 제목 줄 오른쪽의 단추로). 고른 유형에 더한다 -->
      <button v-if="type" type="button" class="btn btn-primary" :title="`${labelOf(APPLICANT_TYPE, type.key)} 유형에 면접 종류를 더합니다`" @click="adding = true"><Plus :size="16" />면접 종류 추가</button>
    </div>

    <div v-if="types.length" class="grid items-start gap-4 lg:grid-cols-[280px_minmax(0,1fr)]">
      <section class="card overflow-hidden">
        <header class="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 class="h-sec flex items-center gap-2"><Layers :size="17" class="text-brand" />유형</h2>
          <span class="text-[0.88rem] tabular-nums text-faint">{{ types.length }}개</span>
        </header>
        <button
          v-for="t in types"
          :key="t.key"
          type="button"
          class="block w-full border-b border-line px-4 py-3 text-left last:border-b-0"
          :class="type?.key === t.key ? 'bg-brand-soft shadow-[inset_3px_0_0] shadow-brand' : 'hover:bg-sunken'"
          :aria-current="type?.key === t.key ? 'true' : undefined"
          @click="pickType(t.key)"
        >
          <span class="block font-semibold" :class="type?.key === t.key ? 'text-brand' : 'text-ink'">{{ labelOf(APPLICANT_TYPE, t.key) }}</span>
          <span class="text-[0.84rem] text-sub">면접 종류 {{ t.agents.length }}개</span>
          <span v-if="t.needSetup" class="text-[0.84rem] text-warn"> · 질문 유형 없음 {{ t.needSetup }}</span>
        </button>
      </section>

      <section v-if="type" class="min-w-0">
        <div class="mb-2 flex items-end justify-between">
          <h2 class="h-sec">{{ labelOf(APPLICANT_TYPE, type.key) }}의 면접 종류 <span class="font-normal text-faint">{{ type.agents.length }}개</span></h2>
        </div>
        <div class="grid gap-3 md:grid-cols-2">
          <article v-for="a in type.agents" :key="a.id" class="card" :class="a.enabled ? '' : 'opacity-60'">
            <header class="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
              <button type="button" class="h-sec flex min-w-0 items-center gap-2 hover:text-brand" title="눌러서 설정 보기" @click="open(a)">
                <Bot :size="17" class="shrink-0 text-brand" /><span class="truncate">{{ kindName(a.interviewType, a.name) }}</span><ChevronRight :size="16" class="shrink-0 text-faint" />
              </button>
              <span class="flex shrink-0 items-center gap-3 text-[0.84rem] text-sub">
                <span class="flex items-center gap-1.5">면접 AI 사용 여부 <YnBadge :value="a.liveEnabled" /></span>
                <span class="flex items-center gap-1.5">사용 여부 <YnBadge :value="a.enabled" /></span>
              </span>
            </header>
            <!-- 카드의 줄 = 상세의 탭(2026-11-27: 면접 AI가 N이면 꼬리 질문 추천 · 리포트 작성 탭이 없으므로 그 줄도 없다) -->
            <button type="button" class="flex w-full items-start gap-3 px-4 py-2.5 text-left hover:bg-sunken" :class="a.liveEnabled ? 'border-b border-line' : ''" @click="open(a)">
              <ListChecks :size="16" class="mt-0.5 shrink-0 text-sub" />
              <span class="w-[104px] shrink-0 font-semibold">질문 준비</span>
              <span class="min-w-0 flex-1 space-y-1">
                <NameChips v-if="a.questionTypes?.length" :names="a.questionTypes.map((q) => q.name)" :max="2" />
                <span v-else class="flex items-center gap-1 text-[0.86rem] text-warn"><TriangleAlert :size="14" />질문 유형 없음</span>
                <span class="block text-[0.82rem] tabular-nums text-faint">질문 유형 {{ a.questionTypes?.length || 0 }}개 · 질문 최대 {{ a.maxQuestions }}개 · 예상 꼬리 질문 {{ a.maxFollowUps }}개</span>
              </span>
              <ChevronRight :size="16" class="mt-0.5 shrink-0 text-faint" />
            </button>
            <template v-if="a.liveEnabled">
              <button type="button" class="flex w-full items-center gap-3 border-b border-line px-4 py-2.5 text-left hover:bg-sunken" @click="open(a, 'follow-up')">
                <MessagesSquare :size="16" class="shrink-0 text-sub" />
                <span class="w-[104px] shrink-0 font-semibold">꼬리 질문 추천</span>
                <span class="flex-1 text-[0.9rem] tabular-nums">실시간 추천 · 한 번에 {{ a.followUpCount }}개</span>
                <ChevronRight :size="16" class="shrink-0 text-faint" />
              </button>
              <button type="button" class="flex w-full items-center gap-3 px-4 py-2.5 text-left hover:bg-sunken" @click="open(a, 'report')">
                <FileText :size="16" class="shrink-0 text-sub" />
                <span class="w-[104px] shrink-0 font-semibold">리포트 작성</span>
                <span class="flex-1 text-[0.9rem] tabular-nums">리포트 항목 {{ a.reportItemCount }}개</span>
                <ChevronRight :size="16" class="shrink-0 text-faint" />
              </button>
            </template>
          </article>
        </div>
        <p class="mt-2 text-[0.8rem] leading-snug text-faint">면접 종류 이름을 누르면 설정 화면으로, 줄을 누르면 그 탭으로 바로 갑니다. 면접 AI 사용 여부가 N이면 꼬리 질문 추천 · 리포트 작성이 없고 질문 준비만 있습니다. 지원자의 질문은 그 유형에서 사용 여부가 Y인 면접 종류마다 만듭니다.</p>
      </section>
    </div>
    <section v-else-if="loaded" class="card">
      <EmptyState title="에이전트가 없습니다" hint="유형과 면접 종류가 정해지면 여기에 보입니다.">
        <template #icon><Bot :size="22" /></template>
      </EmptyState>
    </section>

    <AgentKindDialog v-if="adding && type" :track="track" :applicant-type="type.key" :agents="all" @added="added" @close="adding = false" />
  </div>
</template>
