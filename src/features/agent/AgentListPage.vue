<script setup>
// 에이전트 관리 = 구분 탭(신입 · 경력) → 유형 목록 → 유형의 면접 종류 카드. 관리자만 본다.
// [디자인 시안 2026-11-29] 유형 → 면접 종류 → 단계가 읽히게 다시 그렸다: 유형 목록은 카드 없이 줄로(고른 유형은 왼쪽 세로선, 그 아래에 면접 종류 이름), 면접 종류는 이름을 가장 크게 두고 그 단계를 면접 전 · 면접 중 · 면접 후 순서의 이어진 칸으로 놓았다. 동작과 데이터는 그대로다.
// 2026-11-27 사용자 결정(1대N): 유형 하나에 면접 종류 여러 개, 면접 종류마다 질문 유형 · 꼬리 질문 · 리포트가 붙는다. 면접 종류 하나 = 에이전트 하나(구분 · 유형 · 면접 종류).
// 면접 종류는 유형마다 관리자가 추가 · 삭제하고 이름을 고친다. 추가할 때 같은 구분의 다른 면접 종류에서 설정을 복사할 수 있다(AgentKindDialog.vue).
// 지원자의 질문은 그 유형에 등록된, 사용 여부가 Y인 면접 종류마다 만든다(1개면 1개, 3개면 3개).
// 2026-11-29 사용자 지시: 시안이 넣은 "면접 AI 사용 여부가 N이라 꼬리 질문 추천 · 리포트 작성이 없다" 줄을 지웠다(2026-11-27 결정: 그 줄은 두지 않는다. N이면 질문 준비 칸만 있다).
//   목록을 읽지 못했으면 "에이전트가 없습니다" 대신 "다시 읽기"를 보여 준다.
// 예전 화면(에이전트 14개를 한 표로: 검색 · 전체/신입/경력 · 표)은 이 화면으로 바꿨다. 구분과 유형은 주소의 ?track= · ?type= 에 남긴다(없거나 틀리면 신입과 첫 유형).
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Bot, Briefcase, ChevronRight, FileText, GraduationCap, ListChecks, MessagesSquare, Plus, TriangleAlert } from 'lucide-vue-next'
import AgentKindDialog from './AgentKindDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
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
const failed = ref(false) // 목록을 읽지 못했다
const adding = ref(false)

// 탭 이름은 코드 표에서 읽는다: 코드가 늦게 와도 바뀌도록 computed 로 둔다
const TRACKS = computed(() => [
  { key: 'NEW_GRAD', label: labelOf(TRACK, 'NEW_GRAD'), icon: GraduationCap },
  { key: 'EXPERIENCED', label: labelOf(TRACK, 'EXPERIENCED'), icon: Briefcase },
])
const track = computed(() => (route.query.track === 'EXPERIENCED' ? 'EXPERIENCED' : 'NEW_GRAD'))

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
// 유형 목록의 둘째 줄: 그 유형의 면접 종류 이름들
const kindNames = (t) => t.agents.map((a) => kindName(a.interviewType, a.name)).join(' · ')
const open = (a, tab) => router.push({ name: 'agent-detail', params: { id: a.id }, query: tab ? { tab } : {} })
// 면접 종류를 더하면 그 설정 화면으로 간다
function added(a) {
  adding.value = false
  ui.toast(`‘${a.name}’ 면접 종류를 더했습니다. 설정을 확인한 뒤 사용 여부를 켜면 질문을 만들기 시작합니다.`, 'ok')
  open(a)
}
</script>

<template>
  <div class="space-y-5">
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

    <div v-if="types.length" class="grid items-start gap-x-8 gap-y-5 lg:grid-cols-[240px_minmax(0,1fr)]">
      <!-- 유형: 카드 없이 줄로. 고른 유형은 왼쪽 세로선, 둘째 줄에 그 유형의 면접 종류 이름 -->
      <section>
        <header class="flex items-center justify-between border-b border-line pb-2.5">
          <h2 class="h-sec">유형</h2>
          <span class="text-[0.86rem] tabular-nums text-faint">{{ types.length }}개</span>
        </header>
        <button
          v-for="t in types"
          :key="t.key"
          type="button"
          class="block w-full border-b border-l-2 border-b-line py-3 pl-3.5 pr-2 text-left"
          :class="type?.key === t.key ? 'border-l-brand bg-brand-soft/40' : 'border-l-transparent hover:bg-sunken/70'"
          :aria-current="type?.key === t.key ? 'true' : undefined"
          @click="pickType(t.key)"
        >
          <span class="flex items-baseline justify-between gap-2">
            <span class="font-semibold" :class="type?.key === t.key ? 'text-brand' : 'text-ink'">{{ labelOf(APPLICANT_TYPE, t.key) }}</span>
            <span class="shrink-0 text-[0.84rem] tabular-nums text-faint">면접 종류 {{ t.agents.length }}개</span>
          </span>
          <span class="mt-0.5 block truncate text-[0.84rem] text-sub" :title="kindNames(t)">{{ kindNames(t) }}</span>
          <span v-if="t.needSetup" class="mt-0.5 flex items-center gap-1 text-[0.84rem] text-warn"><TriangleAlert :size="14" class="shrink-0" />질문 유형 없음 {{ t.needSetup }}</span>
        </button>
      </section>

      <section v-if="type" class="min-w-0">
        <header class="flex items-center justify-between border-b border-line pb-2.5">
          <h2 class="h-sec">{{ labelOf(APPLICANT_TYPE, type.key) }}의 면접 종류</h2>
          <span class="text-[0.86rem] tabular-nums text-faint">{{ type.agents.length }}개</span>
        </header>
        <!-- 면접 종류 하나 = 이름 줄 + 단계 칸(면접 전 → 면접 중 → 면접 후). 칸 = 상세의 탭 -->
        <article v-for="a in type.agents" :key="a.id" class="border-b border-line py-4" :class="a.enabled ? '' : 'opacity-60'">
          <header class="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
            <button type="button" class="flex min-w-0 items-center gap-1 text-[1.2rem] font-bold tracking-[-0.01em] hover:text-brand" title="눌러서 설정 보기" @click="open(a)">
              <span class="truncate">{{ kindName(a.interviewType, a.name) }}</span><ChevronRight :size="18" class="shrink-0 text-faint" />
            </button>
            <span class="flex shrink-0 items-center gap-4 text-[0.84rem] text-sub">
              <span class="flex items-center gap-1.5">면접 AI 사용 여부 <YnBadge :value="a.liveEnabled" /></span>
              <span class="flex items-center gap-1.5">사용 여부 <YnBadge :value="a.enabled" /></span>
            </span>
          </header>
          <!-- 면접 AI가 N이면 꼬리 질문 추천 · 리포트 작성 탭이 없으므로 그 칸도 없다(2026-11-27). 질문 준비 칸이 줄 전체를 쓴다 -->
          <div class="mt-3 grid gap-px overflow-hidden rounded-lg border border-line bg-line md:grid-cols-3">
            <button type="button" class="bg-surface px-4 py-3 text-left hover:bg-sunken" :class="a.liveEnabled ? '' : 'md:col-span-3'" @click="open(a)">
              <span class="flex items-center justify-between gap-2"><span class="label">면접 전</span><ChevronRight :size="16" class="shrink-0 text-faint" /></span>
              <span class="mt-0.5 flex items-center gap-1.5 font-semibold"><ListChecks :size="16" class="shrink-0 text-sub" />질문 준비</span>
              <span class="mt-2 block">
                <NameChips v-if="a.questionTypes?.length" :names="a.questionTypes.map((q) => q.name)" :max="2" />
                <span v-else class="flex items-center gap-1 text-[0.86rem] text-warn"><TriangleAlert :size="14" class="shrink-0" />질문 유형 없음</span>
              </span>
              <span class="mt-1 block text-[0.82rem] leading-snug tabular-nums text-faint">질문 유형 {{ a.questionTypes?.length || 0 }}개 · 질문 최대 {{ a.maxQuestions }}개 · 예상 꼬리 질문 {{ a.maxFollowUps }}개</span>
            </button>
            <template v-if="a.liveEnabled">
              <button type="button" class="bg-surface px-4 py-3 text-left hover:bg-sunken" @click="open(a, 'follow-up')">
                <span class="flex items-center justify-between gap-2"><span class="label">면접 중</span><ChevronRight :size="16" class="shrink-0 text-faint" /></span>
                <span class="mt-0.5 flex items-center gap-1.5 font-semibold"><MessagesSquare :size="16" class="shrink-0 text-sub" />꼬리 질문 추천</span>
                <span class="mt-2 block text-[0.9rem] tabular-nums">실시간 추천 · 한 번에 {{ a.followUpCount }}개</span>
              </button>
              <button type="button" class="bg-surface px-4 py-3 text-left hover:bg-sunken" @click="open(a, 'report')">
                <span class="flex items-center justify-between gap-2"><span class="label">면접 후</span><ChevronRight :size="16" class="shrink-0 text-faint" /></span>
                <span class="mt-0.5 flex items-center gap-1.5 font-semibold"><FileText :size="16" class="shrink-0 text-sub" />리포트 작성</span>
                <span class="mt-2 block text-[0.9rem] tabular-nums">리포트 항목 {{ a.reportItemCount }}개</span>
              </button>
            </template>
          </div>
        </article>
        <p class="help-note mt-3 max-w-[70ch] text-[0.8rem] leading-snug text-faint">면접 종류 이름을 누르면 설정 화면으로, 칸을 누르면 그 탭으로 바로 갑니다. 지원자의 질문은 그 유형에서 사용 여부가 Y인 면접 종류마다 만듭니다.</p>
      </section>
    </div>
    <section v-else-if="failed" class="card"><LoadFailed title="에이전트 목록을 불러오지 못했습니다" @retry="load" /></section>
    <section v-else-if="loaded" class="card">
      <EmptyState title="에이전트가 없습니다" hint="유형과 면접 종류가 정해지면 여기에 보입니다.">
        <template #icon><Bot :size="22" /></template>
      </EmptyState>
    </section>

    <AgentKindDialog v-if="adding && type" :track="track" :applicant-type="type.key" :agents="all" @added="added" @close="adding = false" />
  </div>
</template>
