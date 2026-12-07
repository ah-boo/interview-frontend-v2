<script setup>
// 신입 > 면접 일정의 "달력" 보기(2026-12-03 사용자 지시 "현황판 옆에 달력 탭을 만들고 달력내용을 넣어줘"). 보기만 한다.
// 가져온 곳: 비교용으로 두었던 "이전 · 달력" 화면(legacy/LegacyCalendar.vue. 개발팀 interview-frontend 의 features/admin/CalendarPage.vue 를 고친 것).
//   그 화면과 "이전 · 방 배치" 화면은 같은 날 지웠다. 모양(선이 이어진 월 달력, 면접이 몰린 날일수록 진한 칸, 오른쪽에 고른 날의 조를 한 줄씩, 누르면 지원자가 순번대로)을 가져왔다.
// 바꾼 것:
//   - 이전 화면은 지금 일정을 면접 한 건씩으로 바꾸며 방 · 시각을 임의로 붙였다. 여기서는 지금 일정(고른 면접 종류의 조)을 그대로 쓴다.
//   - 칸의 큰 숫자 = 그날의 지원자 수, 아래 = 조 수(진하기도 지원자 수). 그날에 확인할 조가 있으면(지난 날은 세지 않는다) 주황 "확인 n".
//   - 상태 막대(예정 · 진행 중 · 완료)와 "일정이 안 잡힌 면접"은 신입이 상태를 관리하지 않아 뺐다. 대신 "조가 없는 지원자"를 아래에 둔다(현황판과 같다).
//   - 오른쪽 조 줄: 조 이름 · 면접위원 · 인원 · 확인 까닭. 펼치면 지원자가 순번대로 나오고 "목록에서 열기"로 목록 보기의 그 조를 연다.
import { computed, ref, watch } from 'vue'
import { ArrowRight, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Lock, UserX } from 'lucide-vue-next'
import { todayYmd } from '@/lib/format.js'
import { applicantCount, groupKey, groupLabel, kindShort } from './schedule-kind.js'

const props = defineProps({
  days: { type: Array, required: true }, // [{ date, groups }] 고른 면접 종류의 면접일마다
  date: { type: String, default: '' }, // 처음 고를 날(목록 보기에서 보던 날)
  check: { type: Function, required: true }, // (조) → { label, tone }
  unassigned: { type: Array, default: () => [] },
  showKind: { type: Boolean, default: false }, // 면접 종류 "전체"(2026-12-03): 조 이름 앞에 면접 종류를 붙인다. 지원자는 한 번만 센다
})
const emit = defineEmits(['open', 'unassigned'])

const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']
const today = todayYmd()
const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const parse = (k) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
const byDay = computed(() => new Map(props.days.filter((d) => d.date).map((d) => [d.date, d])))
const people = (d) => (d ? applicantCount(d.groups) : 0) // 한 지원자는 한 번만 센다(전체에서 인성 · 직무 조에 함께 든다)
// 확인할 조: 지난 날의 조는 고칠 수 없어 세지 않는다(현황판의 "확인할 것"과 같은 기준)
const problems = (d) => (d ? d.groups.filter((g) => !g.locked && props.check(g).tone !== 'ok').length : 0)

// 처음 고르는 날: 목록 보기에서 보던 날 → 오늘이나 가장 가까운 앞날 → 마지막 면접일 → 오늘
function firstDay() {
  if (props.date && byDay.value.has(props.date)) return props.date
  const list = [...byDay.value.keys()].sort()
  return list.find((d) => d >= today) || list[list.length - 1] || today
}
const selected = ref(firstDay())
const cursor = ref(new Date(parse(selected.value).getFullYear(), parse(selected.value).getMonth(), 1)) // 보고 있는 달의 1일
// 면접 종류를 바꾸거나 다시 올려 고른 날의 일정이 없어지면 다시 고른다
watch(byDay, (m) => {
  if (m.has(selected.value)) return
  selected.value = firstDay()
  cursor.value = new Date(parse(selected.value).getFullYear(), parse(selected.value).getMonth(), 1)
})

// 그 달의 달력 칸(앞뒤 달의 날짜로 6주를 채운다)
const cells = computed(() => {
  const first = cursor.value
  const start = new Date(first.getFullYear(), first.getMonth(), 1 - first.getDay())
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i)
    const key = keyOf(d)
    const day = byDay.value.get(key)
    return { key, day: d.getDate(), inMonth: d.getMonth() === first.getMonth(), weekday: d.getDay(), count: people(day), groups: day?.groups.length || 0, problems: problems(day) }
  })
})
// 가장 많은 날을 기준으로 칸의 진하기를 세 단계로
const busiest = computed(() => Math.max(1, ...cells.value.filter((c) => c.inMonth).map((c) => c.count)))
const shade = (c) => (!c.count ? '' : c.count >= busiest.value * 0.67 ? 'bg-brand-soft' : c.count >= busiest.value * 0.34 ? 'bg-brand-soft/60' : 'bg-brand-soft/30')
const cellTitle = (c) => (c.groups ? `지원자 ${c.count}명 · 조 ${c.groups}개${c.problems ? ` · 확인할 조 ${c.problems}개` : ''}` : '')

const monthLabel = computed(() => `${cursor.value.getFullYear()}년 ${cursor.value.getMonth() + 1}월`)
const move = (n) => (cursor.value = new Date(cursor.value.getFullYear(), cursor.value.getMonth() + n, 1))
function goToday() {
  cursor.value = new Date(parse(today).getFullYear(), parse(today).getMonth(), 1)
  selected.value = today
}

// 위쪽 작은 숫자 줄
const stats = computed(() => {
  const t = parse(today)
  const weekStart = keyOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() - t.getDay()))
  const weekEnd = keyOf(new Date(t.getFullYear(), t.getMonth(), t.getDate() - t.getDay() + 6))
  const all = [...byDay.value.values()]
  const inMonth = all.filter((d) => parse(d.date).getFullYear() === cursor.value.getFullYear() && parse(d.date).getMonth() === cursor.value.getMonth())
  return [
    { label: '오늘 지원자', value: `${people(byDay.value.get(today))}명` },
    { label: '이번 주 지원자', value: `${all.filter((d) => d.date >= weekStart && d.date <= weekEnd).reduce((n, d) => n + people(d), 0)}명` },
    { label: `${cursor.value.getMonth() + 1}월 면접일`, value: `${inMonth.length}일` },
    { label: `${cursor.value.getMonth() + 1}월 지원자`, value: `${inMonth.reduce((n, d) => n + people(d), 0)}명` },
  ]
})

// 고른 날
const day = computed(() => byDay.value.get(selected.value) || null)
const selectedLabel = computed(() => {
  const d = parse(selected.value)
  return `${d.getMonth() + 1}월 ${d.getDate()}일 (${WEEKDAYS[d.getDay()]})`
})
const openCode = ref(null) // 펼친 조
watch(selected, () => (openCode.value = null))
const TEXT = { warn: 'text-warn', bad: 'text-bad' }
</script>

<template>
  <div class="space-y-3 p-4">
    <dl class="flex flex-wrap gap-y-1">
      <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0">
        <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
        <dd class="text-[1.05rem] font-bold tabular-nums">{{ s.value }}</dd>
      </div>
    </dl>

    <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
      <!-- 달력 -->
      <section class="overflow-hidden rounded-lg border border-line">
        <header class="flex flex-wrap items-center gap-1 border-b border-line px-3 py-2">
          <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="이전 달" @click="move(-1)"><ChevronLeft :size="17" /></button>
          <h3 class="flex min-w-[124px] items-center justify-center gap-1.5 text-[0.98rem] font-bold tabular-nums"><CalendarDays :size="15" class="text-brand" />{{ monthLabel }}</h3>
          <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="다음 달" @click="move(1)"><ChevronRight :size="17" /></button>
          <button type="button" class="btn btn-sm ml-1" @click="goToday">오늘</button>
        </header>
        <div class="grid grid-cols-7 border-b border-line text-center text-[0.8rem] font-semibold text-faint">
          <span v-for="(w, i) in WEEKDAYS" :key="w" class="py-1.5" :class="i === 0 ? 'text-bad' : ''">{{ w }}</span>
        </div>
        <div class="grid grid-cols-7" role="group" :aria-label="`${monthLabel} 면접 일정`">
          <button
            v-for="(c, i) in cells"
            :key="c.key"
            type="button"
            class="relative flex h-[62px] flex-col border-b border-line/60 px-2 py-1.5 text-left transition-colors focus-visible:z-10"
            :class="[
              i % 7 ? 'border-l' : '',
              c.inMonth ? shade(c) : 'bg-sunken/40',
              c.key === selected ? 'z-[1] ring-2 ring-inset ring-brand' : c.count && c.inMonth ? 'hover:ring-1 hover:ring-inset hover:ring-brand/50' : 'hover:bg-sunken',
            ]"
            :aria-pressed="c.key === selected"
            :aria-label="`${c.key} ${cellTitle(c) || '면접 없음'}`"
            :title="cellTitle(c)"
            @click="selected = c.key"
          >
            <span class="flex w-full items-center justify-between" :class="c.inMonth ? '' : 'opacity-50'">
              <span
                class="flex h-[22px] min-w-[22px] items-center justify-center rounded-full px-1 text-[0.84rem] tabular-nums"
                :class="c.key === today ? 'bg-brand font-bold text-white dark:text-[#0d0f16]' : c.weekday === 0 ? 'text-bad' : c.key < today ? 'text-faint' : 'font-medium text-sub'"
              >{{ c.day }}</span>
              <span v-if="c.count" class="text-[1.05rem] font-bold leading-none tabular-nums tracking-tight" :class="c.key < today ? 'text-sub' : 'text-brand-ink'">{{ c.count }}<span class="text-[0.76rem] font-semibold">명</span></span>
            </span>
            <span v-if="c.groups" class="mt-auto flex items-center justify-between text-[0.76rem] tabular-nums" :class="c.inMonth ? '' : 'opacity-50'">
              <span class="text-faint">조 {{ c.groups }}</span>
              <span v-if="c.problems" class="font-semibold text-warn">확인 {{ c.problems }}</span>
            </span>
          </button>
        </div>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 text-[0.8rem] text-faint">
          <span class="flex items-center gap-1.5"><span class="h-3 w-3 ring-2 ring-inset ring-brand" />고른 날</span>
          <span class="flex items-center gap-1.5"><span class="flex"><span class="h-3 w-3 bg-brand-soft/30" /><span class="h-3 w-3 bg-brand-soft/60" /><span class="h-3 w-3 bg-brand-soft" /></span>지원자가 많은 날일수록 진합니다</span>
          <span>큰 숫자는 지원자 수, 아래는 조 수입니다</span>
          <span class="ml-auto">날짜를 누르면 오른쪽에 그날의 조가 나옵니다.</span>
        </div>
      </section>

      <div class="space-y-3">
        <!-- 고른 날의 조 -->
        <section class="overflow-hidden rounded-lg border border-line">
          <header class="border-b border-line px-4 py-3">
            <h3 class="flex items-baseline gap-2 text-[1.4rem] font-bold leading-none tracking-tight tabular-nums">
              {{ selectedLabel }}
              <span v-if="selected === today" class="text-[0.86rem] font-bold tracking-normal text-brand">오늘</span>
              <Lock v-if="day?.groups[0]?.locked" :size="14" class="self-center text-faint" aria-label="면접일이 지난 날" />
            </h3>
            <p v-if="day" class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.88rem] font-medium text-sub">
              <span class="tabular-nums">조 {{ day.groups.length }}개</span>
              <span class="tabular-nums">지원자 {{ people(day) }}명</span>
              <span v-if="problems(day)" class="font-semibold tabular-nums text-warn">확인할 조 {{ problems(day) }}개</span>
            </p>
          </header>
          <p v-if="!day" class="px-4 py-8 text-center text-[0.9rem] text-sub">이날은 면접이 없습니다. 달력에서 색이 있는 날을 눌러 보세요.</p>
          <template v-else>
            <ul class="max-h-[404px] overflow-y-auto">
              <li v-for="g in day.groups" :key="groupKey(g)" class="border-b border-line last:border-0">
                <button
                  type="button"
                  class="flex w-full items-center gap-3 border-l-2 py-2 pl-3.5 pr-3 text-left"
                  :class="openCode === groupKey(g) ? 'border-l-brand bg-brand-soft/40' : !g.locked && check(g).tone === 'bad' ? 'border-l-bad hover:bg-sunken/70' : !g.locked && check(g).tone === 'warn' ? 'border-l-warn hover:bg-sunken/70' : 'border-l-transparent hover:bg-sunken/70'"
                  :aria-expanded="openCode === groupKey(g)"
                  @click="openCode = openCode === groupKey(g) ? null : groupKey(g)"
                >
                  <span class="shrink-0 whitespace-nowrap text-[1.08rem] font-bold tabular-nums tracking-tight" :class="[openCode === groupKey(g) ? 'text-brand-ink' : '', showKind ? 'w-[76px]' : 'w-10']"><span v-if="showKind" class="mr-1 text-[0.86rem] font-semibold text-sub">{{ kindShort(g) }}</span>{{ g.groupCode }}</span>
                  <span class="min-w-0 flex-1">
                    <span v-if="g.interviewers.length" class="block truncate text-[0.88rem] text-sub" :title="g.interviewers.map((x) => x.name).join(', ')">{{ g.interviewers.map((x) => x.name).join(', ') }}</span>
                    <span v-else class="block text-[0.88rem] text-faint">면접위원이 아직 없습니다</span>
                    <span v-if="!g.locked && check(g).tone !== 'ok'" class="block text-[0.8rem] font-semibold" :class="TEXT[check(g).tone]">{{ check(g).label }}</span>
                  </span>
                  <span class="w-9 shrink-0 text-right text-[0.84rem] tabular-nums text-sub">{{ g.applicants.length }}명</span>
                  <ChevronDown :size="16" class="shrink-0 text-faint transition-transform" :class="openCode === groupKey(g) ? 'rotate-180' : ''" />
                </button>
                <div v-if="openCode === groupKey(g)" class="border-l-2 border-l-brand bg-brand-soft/20 py-1.5 pl-3.5 pr-3">
                  <ol v-if="g.applicants.length">
                    <li v-for="a in g.applicants" :key="a.applicantNo" class="flex items-center gap-2.5 py-1 text-[0.9rem]">
                      <span class="w-10 shrink-0 text-[0.86rem] font-bold tabular-nums text-faint">{{ a.order }}</span>
                      <span class="shrink-0 font-semibold">{{ a.name }}</span>
                      <span class="min-w-0 truncate text-[0.82rem] text-faint">{{ a.jobCategory }}</span>
                    </li>
                  </ol>
                  <p v-else class="py-1 text-[0.88rem] text-faint">이 조에는 지원자가 아직 없습니다.</p>
                  <button type="button" class="mt-1 flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline" :title="`목록 보기에서 ${groupLabel(g, showKind)} 조를 엽니다`" @click="emit('open', selected, groupKey(g))">목록에서 열기<ArrowRight :size="14" /></button>
                </div>
              </li>
            </ul>
            <p class="help-note border-t border-line px-4 py-2 text-[0.8rem] text-faint">조를 누르면 그 조의 지원자가 순번대로 나옵니다. 이 보기에서는 고치지 않습니다.</p>
          </template>
        </section>

        <!-- 조가 없는 지원자(현황판과 같다) -->
        <section v-if="unassigned.length" class="flex items-center gap-2 rounded-lg border border-line border-l-2 border-l-warn px-4 py-3">
          <UserX :size="16" class="shrink-0 text-warn" />
          <span class="min-w-0 flex-1 text-[0.9rem]"><b class="text-warn">조가 없는 지원자 {{ unassigned.length }}명</b><span class="text-sub"> · 지원자 목록에는 있는데 어느 조에도 없습니다</span></span>
          <button type="button" class="btn btn-sm shrink-0" @click="emit('unassigned')">모두 보기</button>
        </section>
      </div>
    </div>
  </div>
</template>
