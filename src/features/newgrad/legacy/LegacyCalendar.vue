<script setup>
// [비교용] 이전에 만든 화면이다(개발팀 interview-frontend 의 features/admin/CalendarPage.vue). 2026-11-28 사용자 요청으로 신입 > 면접 일정에 "현재" 화면과 나란히 골라 볼 수 있게 넣었다.
// 동작은 그대로 두고 데이터만 바꿨다(모양은 2026-11-28 사용자 요청으로 방 배치 화면과 같은 느낌으로 다듬었다: 날짜 칸을 타일로, 상태를 막대로, 오른쪽을 시간 줄로): 서버를 부르지 않고 legacy-store.js 가 지금의 일정을 이전 모양으로 바꿔 준다. 여기서 고친 것은 저장되지 않는다.
// 관리 > 일정 달력(관리자 전용): 면접 일정을 월 달력으로 본다. 며칠에 면접이 몰려 있는지, 일정이 아직 안 잡힌 면접이 얼마나 남았는지를 한눈에.
// 날짜를 누르면 오른쪽에 그날의 면접이 시간순으로 나온다. 위쪽 탭(신입/경력)에서 고른 채용의 면접만 보인다.
// 면접 목록 API(GET /interviews)의 값만 쓴다. 면접실(장소)은 지금 데이터에 항목이 없어 보여 주지 못한다.
import { computed, onMounted, ref, watch } from 'vue'
import { AlertTriangle, Award, Briefcase, CalendarDays, ChevronLeft, ChevronRight, Users } from 'lucide-vue-next'
import StatusBadge from '@/components/StatusBadge.vue'
import { useUi } from '@/stores/ui.js'
import { INTERVIEW_STATUS, INTERVIEW_TYPE, labelOf } from '@/lib/labels.js'
import { hm } from '@/lib/format.js'

const props = defineProps({ store: { type: Object, required: true } }) // legacy-store.js 의 createLegacyStore
const ui = useUi()
// 이전 화면의 lib/features.js 값: 평가 기능은 뺐고(4차 미팅), 상태는 숨기지 않는다
const noEvaluation = true
const hideStatus = () => false

const interviews = ref([])
const loading = ref(true)

// 날짜를 'YYYY-MM-DD'(이 PC의 시간대 기준)로
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const todayKey = keyOf(new Date())
const cursor = ref(new Date(new Date().getFullYear(), new Date().getMonth(), 1)) // 보고 있는 달의 1일
const selected = ref(todayKey)

async function load() {
  loading.value = true
  interviews.value = await props.store.interviews()
  loading.value = false
}
const reload = () => load().catch((e) => ui.fail(e))
onMounted(reload)
watch(() => props.store, reload)

// 날짜별 면접(시간순). 취소된 면접은 달력에 넣지 않는다
const byDay = computed(() => {
  const map = new Map()
  interviews.value.forEach((it) => {
    if (!it.scheduledAt || it.status === 'CANCELED') return
    const k = keyOf(new Date(it.scheduledAt))
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(it)
  })
  map.forEach((list) => list.sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)))
  return map
})

// 달력에 찍는 상태 점: 순서와 색
const DOTS = [
  { status: 'SCHEDULED', cls: 'bg-brand' },
  { status: 'IN_PROGRESS', cls: 'bg-live' },
  ...(noEvaluation ? [] : [{ status: 'EVALUATING', cls: 'bg-warn' }]),
  { status: 'DONE', cls: 'bg-ok' },
]
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
// 면접 종류의 아이콘(방 배치 화면과 같다)
const TYPE_ICON = { PERSONALITY: Award, JOB: Briefcase }
// 면접위원: 머리글자 동그라미를 셋까지 보이고 나머지는 "+N"
const FACES = 3
const initial = (name) => (name || '?').trim().charAt(0)

// 그 달의 달력 칸(앞뒤 달의 날짜로 6주를 채운다)
const cells = computed(() => {
  const first = cursor.value
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay())
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const key = keyOf(d)
    const list = byDay.value.get(key) || []
    return {
      key, day: d.getDate(), inMonth: d.getMonth() === first.getMonth(), weekday: d.getDay(), count: list.length,
      dots: DOTS.map((x) => ({ ...x, n: list.filter((it) => it.status === x.status).length })).filter((x) => x.n),
    }
  })
})
// 가장 많은 날을 기준으로 칸의 진하기를 세 단계로
const busiest = computed(() => Math.max(1, ...cells.value.filter((c) => c.inMonth).map((c) => c.count)))
const shade = (c) => (!c.count ? 'bg-surface' : c.count >= busiest.value * 0.67 ? 'bg-brand-soft' : c.count >= busiest.value * 0.34 ? 'bg-brand-soft/60' : 'bg-brand-soft/30')

const monthLabel = computed(() => `${cursor.value.getFullYear()}년 ${cursor.value.getMonth() + 1}월`)
const move = (n) => (cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1))
function goToday() {
  cursor.value = new Date(new Date().getFullYear(), new Date().getMonth(), 1)
  selected.value = todayKey
}

const dayList = computed(() => byDay.value.get(selected.value) || [])
const selectedLabel = computed(() => {
  const [y, m, d] = selected.value.split('-').map(Number)
  return `${m}월 ${d}일 (${WEEKDAYS[new Date(y, m - 1, d).getDay()]})`
})
const unscheduled = computed(() => interviews.value.filter((it) => !it.scheduledAt && it.status !== 'CANCELED'))
// 고른 날의 면접 종류마다 건수(오른쪽 머리의 알약)
const dayTypes = computed(() => Object.keys(TYPE_ICON).map((type) => ({ type, n: dayList.value.filter((it) => it.type === type).length })).filter((x) => x.n))

// 위쪽 요약
const tiles = computed(() => {
  const now = new Date()
  const weekStart = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay())
  const weekEnd = new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + 7)
  const scheduled = interviews.value.filter((it) => it.scheduledAt && it.status !== 'CANCELED')
  const inMonth = scheduled.filter((it) => {
    const d = new Date(it.scheduledAt)
    return d.getFullYear() === cursor.value.getFullYear() && d.getMonth() === cursor.value.getMonth()
  })
  return [
    { label: '오늘 면접', value: byDay.value.get(todayKey)?.length ?? 0, tone: '' },
    { label: '이번 주 면접', value: scheduled.filter((it) => new Date(it.scheduledAt) >= weekStart && new Date(it.scheduledAt) < weekEnd).length, tone: '' },
    { label: `${cursor.value.getMonth() + 1}월 면접`, value: inMonth.length, tone: '' },
    { label: '일정이 안 잡힌 면접', value: unscheduled.value.length, tone: unscheduled.value.length ? 'text-warn' : '' },
    { label: '면접위원이 없는 면접', value: interviews.value.filter((it) => !it.interviewers?.length && it.status !== 'CANCELED').length, tone: '' },
  ]
})
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
      <div v-for="t in tiles" :key="t.label" class="rounded-lg border border-line bg-surface px-4 py-2.5">
        <p class="truncate text-[0.78rem] font-semibold text-faint">{{ t.label }}</p>
        <p class="text-[1.5rem] font-bold leading-tight tabular-nums tracking-tight" :class="t.tone">{{ loading ? '–' : t.value }}<span class="ml-0.5 text-[0.8rem] font-medium text-faint">건</span></p>
      </div>
    </div>

    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <!-- 달력 -->
      <section class="card overflow-hidden">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <div class="flex items-center gap-1">
            <button class="btn btn-ghost btn-icon btn-sm" aria-label="이전 달" @click="move(-1)"><ChevronLeft :size="17" /></button>
            <h2 class="flex min-w-[124px] items-center justify-center gap-1.5 text-[0.98rem] font-bold tabular-nums"><CalendarDays :size="15" class="text-brand" />{{ monthLabel }}</h2>
            <button class="btn btn-ghost btn-icon btn-sm" aria-label="다음 달" @click="move(1)"><ChevronRight :size="17" /></button>
            <button class="btn btn-sm ml-1 rounded-full" @click="goToday">오늘</button>
          </div>
          <ul class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.78rem] text-sub" aria-label="막대 색의 뜻">
            <li v-for="x in DOTS" :key="x.status" class="flex items-center gap-1.5"><span class="h-1.5 w-3 rounded-full" :class="x.cls" />{{ labelOf(INTERVIEW_STATUS, x.status) }}</li>
          </ul>
        </header>

        <div class="grid grid-cols-7 px-2 pt-2 text-center text-[0.76rem] font-semibold text-faint">
          <span v-for="(w, i) in WEEKDAYS" :key="w" class="py-1" :class="i === 0 ? 'text-bad' : ''">{{ w }}</span>
        </div>
        <div class="grid grid-cols-7 gap-1 p-2 pt-1" role="grid" :aria-label="`${monthLabel} 면접 일정`">
          <button
            v-for="c in cells"
            :key="c.key"
            class="flex h-[72px] flex-col rounded-lg border px-2 py-1.5 text-left transition"
            :class="[
              c.key === selected ? 'border-brand shadow-card ring-1 ring-brand' : !c.inMonth ? 'border-transparent hover:border-line' : c.count ? 'border-brand/20 hover:border-brand/60 hover:shadow-card' : 'border-line/60 hover:border-line hover:bg-sunken/50',
              c.inMonth ? shade(c) : 'bg-transparent opacity-40',
            ]"
            role="gridcell"
            :aria-selected="c.key === selected"
            :aria-label="`${c.key} 면접 ${c.count}건`"
            @click="selected = c.key"
          >
            <span class="flex w-full items-center justify-between">
              <span
                class="flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1 text-[0.84rem] tabular-nums"
                :class="c.key === todayKey ? 'bg-brand font-bold text-white dark:text-[#0d0f16]' : c.weekday === 0 ? 'text-bad' : c.key < todayKey ? 'text-faint' : 'font-medium text-sub'"
              >{{ c.day }}</span>
              <span v-if="c.count" class="flex items-center gap-0.5 text-[0.86rem] font-bold tabular-nums" :class="c.key < todayKey ? 'text-sub' : 'text-brand-ink'"><Users :size="12" />{{ c.count }}</span>
            </span>
            <!-- 상태의 비율을 막대 하나로(예정 · 진행 중 · 완료) -->
            <span v-if="c.dots.length" class="mt-auto block w-full">
              <span class="flex h-1.5 w-full gap-px overflow-hidden rounded-full">
                <span v-for="x in c.dots" :key="x.status" class="h-full" :class="x.cls" :style="{ flex: x.n }" />
              </span>
              <span class="mt-0.5 block truncate text-[0.7rem] tabular-nums text-faint">{{ c.dots.map((x) => `${labelOf(INTERVIEW_STATUS, x.status)} ${x.n}`).join(' · ') }}</span>
            </span>
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[0.8rem] text-faint">
          <span class="flex items-center gap-1.5"><span class="h-3 w-3 rounded border border-brand ring-1 ring-brand" />고른 날</span>
          <span class="flex items-center gap-1.5"><span class="flex gap-0.5"><span class="h-3 w-3 rounded bg-brand-soft/30" /><span class="h-3 w-3 rounded bg-brand-soft/60" /><span class="h-3 w-3 rounded bg-brand-soft" /></span>면접이 많을수록 진하게</span>
          <span class="flex items-center gap-1"><Users :size="12" />면접 건수</span>
          <span class="ml-auto">날짜를 누르면 오른쪽에 그날의 면접이 나옵니다.</span>
        </div>
      </section>

      <div class="space-y-4">
        <!-- 고른 날의 면접 -->
        <section class="card overflow-hidden">
          <header class="border-b border-line bg-brand-soft/40 px-4 py-3.5">
            <p class="mb-0.5 flex items-center gap-1.5 text-[0.78rem] font-semibold text-brand"><CalendarDays :size="13" />{{ selected === todayKey ? '오늘의 면접' : '고른 날의 면접' }}</p>
            <h2 class="text-[1.5rem] font-bold leading-tight tracking-tight">{{ selectedLabel }}</h2>
            <p class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.84rem] font-medium text-sub">
              <span class="flex h-6 items-center gap-1 rounded-full bg-surface px-2 tabular-nums"><Users :size="13" class="text-faint" />{{ dayList.length }}건</span>
              <span v-for="x in dayTypes" :key="x.type" class="flex h-6 items-center gap-1 rounded-full bg-surface px-2 tabular-nums"><component :is="TYPE_ICON[x.type]" :size="13" class="text-faint" />{{ labelOf(INTERVIEW_TYPE, x.type) }} {{ x.n }}</span>
            </p>
          </header>
          <p v-if="loading" class="px-4 py-6 text-center text-[0.9rem] text-sub">일정을 읽는 중입니다…</p>
          <p v-else-if="!dayList.length" class="px-4 py-8 text-center text-[0.9rem] text-sub">이날은 면접이 없습니다.</p>
          <ul v-else class="relative max-h-[420px] overflow-y-auto px-3 py-2">
            <li v-for="it in dayList" :key="it.id" class="group/row flex items-center gap-3 rounded-md px-1.5 py-2 transition-colors hover:bg-sunken/60">
              <span class="w-11 shrink-0 text-[0.92rem] font-bold tabular-nums" :class="it.status === 'DONE' ? 'text-faint' : ''">{{ hm(it.scheduledAt) }}</span>
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-faint group-hover/row:border-brand group-hover/row:text-brand" :title="labelOf(INTERVIEW_TYPE, it.type)"><component :is="TYPE_ICON[it.type] || CalendarDays" :size="14" /></span>
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold">{{ it.candidate.name }} <span class="text-[0.84rem] font-normal text-sub">· {{ labelOf(INTERVIEW_TYPE, it.type) }}</span></span>
                <span v-if="it.interviewers.length" class="mt-0.5 flex items-center" :title="it.interviewers.map((x) => x.name).join(', ')">
                  <span v-for="(u, i) in it.interviewers.slice(0, FACES)" :key="u.id" class="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.64rem] font-bold text-sub ring-2 ring-surface" :class="i ? '-ml-1.5' : ''">{{ initial(u.name) }}</span>
                  <span class="ml-1.5 min-w-0 truncate text-[0.78rem] text-faint">{{ it.interviewers[0].name }}<template v-if="it.interviewers.length > 1"> 외 {{ it.interviewers.length - 1 }}</template></span>
                </span>
                <span v-else class="mt-0.5 flex items-center gap-1 text-[0.78rem] font-medium text-warn"><AlertTriangle :size="12" />면접위원 미배정</span>
              </span>
              <StatusBadge v-if="!hideStatus(it.track) || it.status === 'IN_PROGRESS'" :map="INTERVIEW_STATUS" :value="it.status" />
            </li>
          </ul>
        </section>

        <!-- 일정이 안 잡힌 면접 -->
        <section class="card overflow-hidden">
          <header class="flex items-center justify-between border-b border-line px-4 py-3">
            <h2 class="h-sec flex items-center gap-2"><AlertTriangle :size="16" :class="unscheduled.length ? 'text-warn' : 'text-faint'" />일정이 안 잡힌 면접</h2>
            <span class="badge" :class="unscheduled.length ? 'tone-warn' : 'tone-neutral'">{{ unscheduled.length }}</span>
          </header>
          <p v-if="!unscheduled.length" class="px-4 py-4 text-[0.9rem] text-sub">없습니다.</p>
          <ul v-else class="max-h-52 overflow-y-auto px-3 py-1.5">
            <li v-for="it in unscheduled.slice(0, 30)" :key="it.id" class="flex items-center gap-2.5 rounded-md px-1.5 py-1.5 transition-colors hover:bg-sunken/60">
              <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-line bg-surface text-faint" :title="labelOf(INTERVIEW_TYPE, it.type)"><component :is="TYPE_ICON[it.type] || CalendarDays" :size="12" /></span>
              <span class="min-w-0 flex-1 truncate"><span class="font-semibold">{{ it.candidate.name }}</span> <span class="text-[0.84rem] text-sub">· {{ labelOf(INTERVIEW_TYPE, it.type) }}</span></span>
              <span class="shrink-0 text-[0.8rem] text-faint">{{ it.candidate.jobTitle }}</span>
            </li>
          </ul>
          <p v-if="unscheduled.length > 30" class="border-t border-line px-4 py-2 text-[0.8rem] text-faint">앞의 30건만 보입니다.</p>
        </section>
      </div>
    </div>
  </div>
</template>
