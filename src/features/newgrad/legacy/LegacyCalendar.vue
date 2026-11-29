<script setup>
// [비교용] 이전에 만든 화면이다(개발팀 interview-frontend 의 features/admin/CalendarPage.vue). 2026-11-28 사용자 요청으로 신입 > 면접 일정에 "현재" 화면과 나란히 골라 볼 수 있게 넣었다.
// 동작은 그대로 두고 데이터만 바꿨다(모양은 2026-11-28 사용자 요청으로 다듬었고, 2026-11-29 에 방 배치 화면과 함께 날짜 칸을 따로 떨어진 타일에서 선이 이어진 달력으로 바꿨다: 면접이 몰린 날이 색의 진하기로 한눈에 보이게, 위쪽 숫자는 세로선으로 나눈 한 줄로): 서버를 부르지 않고 legacy-store.js 가 지금의 일정을 이전 모양으로 바꿔 준다. 여기서 고친 것은 저장되지 않는다.
// 관리 > 일정 달력(관리자 전용): 면접 일정을 월 달력으로 본다. 며칠에 면접이 몰려 있는지, 일정이 아직 안 잡힌 면접이 얼마나 남았는지를 한눈에.
// 날짜를 누르면 오른쪽에 그날의 면접이 시간순으로 나온다. 위쪽 탭(신입/경력)에서 고른 채용의 면접만 보인다.
// 면접 목록 API(GET /interviews)의 값만 쓴다. 면접실(장소)은 지금 데이터에 항목이 없어 보여 주지 못한다.
import { computed, onMounted, ref, watch } from 'vue'
import { AlertTriangle, Award, Briefcase, CalendarDays, ChevronLeft, ChevronRight } from 'lucide-vue-next'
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
const shade = (c) => (!c.count ? '' : c.count >= busiest.value * 0.67 ? 'bg-brand-soft' : c.count >= busiest.value * 0.34 ? 'bg-brand-soft/60' : 'bg-brand-soft/30')
// 칸에 마우스를 올렸을 때 보이는 글: 상태마다 몇 건인지
const cellTitle = (c) => c.dots.map((x) => `${labelOf(INTERVIEW_STATUS, x.status)} ${x.n}건`).join(', ')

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
    <dl class="flex flex-wrap gap-y-2">
      <div v-for="t in tiles" :key="t.label" class="flex items-baseline gap-2 border-l border-line px-5 first:border-0 first:pl-0">
        <dt class="text-[0.86rem] font-medium text-sub">{{ t.label }}</dt>
        <dd class="text-[1.25rem] font-bold leading-none tabular-nums tracking-tight" :class="t.tone">{{ loading ? '–' : t.value }}<span class="ml-0.5 text-[0.8rem] font-medium text-faint">건</span></dd>
      </div>
    </dl>

    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
      <!-- 달력 -->
      <section class="card overflow-hidden">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <div class="flex items-center gap-1">
            <button class="btn btn-ghost btn-icon btn-sm" aria-label="이전 달" @click="move(-1)"><ChevronLeft :size="17" /></button>
            <h2 class="flex min-w-[124px] items-center justify-center gap-1.5 text-[0.98rem] font-bold tabular-nums"><CalendarDays :size="15" class="text-brand" />{{ monthLabel }}</h2>
            <button class="btn btn-ghost btn-icon btn-sm" aria-label="다음 달" @click="move(1)"><ChevronRight :size="17" /></button>
            <button class="btn btn-sm ml-1" @click="goToday">오늘</button>
          </div>
          <ul class="flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.78rem] text-sub" aria-label="막대 색의 뜻">
            <li v-for="x in DOTS" :key="x.status" class="flex items-center gap-1.5"><span class="h-1.5 w-3 rounded-full" :class="x.cls" />{{ labelOf(INTERVIEW_STATUS, x.status) }}</li>
          </ul>
        </header>

        <div class="grid grid-cols-7 border-b border-line text-center text-[0.8rem] font-semibold text-faint">
          <span v-for="(w, i) in WEEKDAYS" :key="w" class="py-1.5" :class="i === 0 ? 'text-bad' : ''">{{ w }}</span>
        </div>
        <div class="grid grid-cols-7" role="group" :aria-label="`${monthLabel} 면접 일정`">
          <button
            v-for="(c, i) in cells"
            :key="c.key"
            class="relative flex h-[56px] flex-col border-b border-line/60 px-2 py-1.5 text-left transition-colors focus-visible:z-10"
            :class="[
              i % 7 ? 'border-l' : '',
              c.inMonth ? shade(c) : 'bg-sunken/40',
              c.key === selected ? 'z-[1] ring-2 ring-inset ring-brand' : c.count && c.inMonth ? 'hover:ring-1 hover:ring-inset hover:ring-brand/50' : 'hover:bg-sunken',
            ]"
            :aria-pressed="c.key === selected"
            :aria-label="`${c.key} 면접 ${c.count}건`"
            :title="cellTitle(c)"
            @click="selected = c.key"
          >
            <span class="flex w-full items-center justify-between" :class="c.inMonth ? '' : 'opacity-50'">
              <span
                class="flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1 text-[0.84rem] tabular-nums"
                :class="c.key === todayKey ? 'bg-brand font-bold text-white dark:text-[#0d0f16]' : c.weekday === 0 ? 'text-bad' : c.key < todayKey ? 'text-faint' : 'font-medium text-sub'"
              >{{ c.day }}</span>
              <span v-if="c.count" class="text-[1.05rem] font-bold leading-none tabular-nums tracking-tight" :class="c.key < todayKey ? 'text-sub' : 'text-brand-ink'">{{ c.count }}</span>
            </span>
            <!-- 상태의 비율을 막대 하나로(예정 · 진행 중 · 완료) -->
            <span v-if="c.dots.length" class="mt-auto flex h-1 w-full gap-px" :class="c.inMonth ? '' : 'opacity-50'">
              <span v-for="x in c.dots" :key="x.status" class="h-full" :class="x.cls" :style="{ flex: x.n }" />
            </span>
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-[0.8rem] text-faint">
          <span class="flex items-center gap-1.5"><span class="h-3 w-3 ring-2 ring-inset ring-brand" />고른 날</span>
          <span class="flex items-center gap-1.5"><span class="flex"><span class="h-3 w-3 bg-brand-soft/30" /><span class="h-3 w-3 bg-brand-soft/60" /><span class="h-3 w-3 bg-brand-soft" /></span>면접이 많은 날일수록 진합니다</span>
          <span>칸의 숫자는 면접 건수입니다</span>
          <span class="ml-auto">날짜를 누르면 오른쪽에 그날의 면접이 나옵니다.</span>
        </div>
      </section>

      <div class="space-y-4">
        <!-- 고른 날의 면접 -->
        <section class="card overflow-hidden">
          <header class="border-b border-line px-4 py-3.5">
            <h2 class="flex items-baseline gap-2 text-[1.5rem] font-bold leading-none tracking-tight tabular-nums">{{ selectedLabel }}<span v-if="selected === todayKey" class="text-[0.86rem] font-bold tracking-normal text-brand">오늘</span></h2>
            <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.88rem] font-medium text-sub">
              <span class="tabular-nums">면접 {{ dayList.length }}건</span>
              <span v-for="x in dayTypes" :key="x.type" class="flex items-center gap-1 tabular-nums"><component :is="TYPE_ICON[x.type]" :size="14" class="text-faint" />{{ labelOf(INTERVIEW_TYPE, x.type) }} {{ x.n }}건</span>
            </p>
          </header>
          <p v-if="loading" class="px-4 py-6 text-center text-[0.9rem] text-sub">일정을 읽는 중입니다…</p>
          <p v-else-if="!dayList.length" class="px-4 py-8 text-center text-[0.9rem] text-sub">이날은 면접이 없습니다. 달력에서 색이 있는 날을 눌러 보세요.</p>
          <ul v-else class="max-h-[420px] overflow-y-auto px-4">
            <li v-for="it in dayList" :key="it.id" class="row-line flex items-center gap-3 py-2">
              <span class="w-11 shrink-0 text-[0.92rem] font-bold tabular-nums" :class="it.status === 'DONE' ? 'text-faint' : ''">{{ hm(it.scheduledAt) }}</span>
              <span class="min-w-0 flex-1">
                <span class="flex items-center gap-1.5 truncate font-semibold">{{ it.candidate.name }}<span class="flex items-center gap-1 text-[0.84rem] font-normal text-sub"><component :is="TYPE_ICON[it.type] || CalendarDays" :size="13" class="text-faint" />{{ labelOf(INTERVIEW_TYPE, it.type) }}</span></span>
                <span v-if="it.interviewers.length" class="block truncate text-[0.8rem] text-faint" :title="it.interviewers.map((x) => x.name).join(', ')">면접위원 {{ it.interviewers[0].name }}<template v-if="it.interviewers.length > 1"> 외 {{ it.interviewers.length - 1 }}</template></span>
                <span v-else class="flex items-center gap-1 text-[0.8rem] font-medium text-warn"><AlertTriangle :size="12" />면접위원 없음</span>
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
          <ul v-else class="max-h-52 overflow-y-auto px-4">
            <li v-for="it in unscheduled.slice(0, 30)" :key="it.id" class="row-line flex items-center gap-2.5 py-1.5">
              <span class="flex min-w-0 flex-1 items-center gap-1.5 truncate"><span class="font-semibold">{{ it.candidate.name }}</span><span class="flex items-center gap-1 text-[0.84rem] text-sub"><component :is="TYPE_ICON[it.type] || CalendarDays" :size="13" class="text-faint" />{{ labelOf(INTERVIEW_TYPE, it.type) }}</span></span>
              <span class="shrink-0 text-[0.8rem] text-faint">{{ it.candidate.jobTitle }}</span>
            </li>
          </ul>
          <p v-if="unscheduled.length > 30" class="border-t border-line px-4 py-2 text-[0.8rem] text-faint">앞의 30건만 보입니다.</p>
        </section>
      </div>
    </div>
  </div>
</template>
