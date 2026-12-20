<script setup>
// 신입 > 면접 일정의 "현황판" 보기: 면접일(가로) × 조 번호(세로)의 표로 면접 기간 전체를 한눈에 본다(2026-11-27 사용자 결정).
// 보기만 한다. 고치는 것은 "목록" 보기에서 한다. 칸이나 "확인할 것"의 줄을 누르면 목록 보기에서 그 조가 열린다.
// 위: 오늘과 확인할 것의 숫자 / 가운데: 표 / 아래: 확인할 것(지나지 않은 날만), 조가 없는 지원자.
// 조가 없는 지원자의 수는 화면 맨 위 숫자 줄에 있어 여기 숫자 줄에는 두지 않는다.
// 2026-12-03 현업 요청: 한 면접위원이 여러 조에 들어가도 된다. 그래서 "같은 날 다른 조에도 든 면접위원"을 알리지 않는다(경고 · 주황 이름 · 확인 필요에서 모두 뺐다).
// [디자인 시안 2026-11-29] 둘째 숫자 줄을 작은 한 줄로 낮추고, 표의 칸은 색 면 대신 왼쪽 세로선과 까닭 글로 확인할 조를 알린다(준비된 조는 점 없이 조용히). 아래 두 목록은 카드 대신 제목 아래 가는 선으로 나누고, 되풀이되는 날짜는 첫 줄에만 적는다. 동작과 데이터는 그대로다.
import { computed } from 'vue'
import { Lock, TriangleAlert, UserX } from 'lucide-vue-next'
import { md, todayYmd } from '@/lib/format.js'
import { kindRank } from '@/lib/labels.js'
import { applicantCount, groupKey, groupLabel, kindShort } from './schedule-kind.js'

const props = defineProps({
  days: { type: Array, required: true }, // [{ date, groups, letters }]
  check: { type: Function, required: true },
  unassigned: { type: Array, default: () => [] },
  showKind: { type: Boolean, default: false }, // 면접 종류 "전체"(2026-12-03): 줄을 면접 종류 + 조 번호로 나누고(인성 1, 직무 1 …) 조 이름 앞에 면접 종류를 붙인다
})
const emit = defineEmits(['open', 'unassigned'])

const today = todayYmd()
const numOf = (g) => Number(g.groupCode.replace(/^[^0-9]+/, '')) || 0
// 줄: 조 번호마다(전체면 면접 종류 + 조 번호마다. 인성 줄이 먼저)
const rowKey = (g) => (props.showKind ? `${g.interviewType}:${numOf(g)}` : String(numOf(g)))
// 2026-12-07: 칸마다 조를 찾고 확인을 몇 번씩 다시 하지 않게, 줄 열쇠 → (면접일 → { group, check }) 를 한 번에 만든다
const lookup = computed(() => {
  const map = new Map()
  props.days.forEach((d) => d.groups.forEach((g) => {
    const k = rowKey(g)
    if (!map.has(k)) map.set(k, new Map())
    const byDate = map.get(k)
    if (!byDate.has(d.date)) byDate.set(d.date, { group: g, check: props.check(g) }) // 같은 칸에 둘이면 앞의 것(예전 find 와 같다)
  }))
  return map
})
// 줄마다 면접일 순서대로 칸({ group, check } | null)을 들고 있다
const rows = computed(() => {
  const map = new Map()
  props.days.forEach((d) => d.groups.forEach((g) => map.has(rowKey(g)) || map.set(rowKey(g), { key: rowKey(g), n: numOf(g), order: kindRank(g.interviewType), label: props.showKind ? `${kindShort(g)} ${numOf(g)}` : String(numOf(g)) })))
  return [...map.values()].sort((a, b) => a.order - b.order || a.n - b.n).map((r) => ({ ...r, cells: props.days.map((d) => lookup.value.get(r.key)?.get(d.date) || null) }))
})
const todayDay = computed(() => props.days.find((d) => d.date === today) || null)
const count = (d) => applicantCount(d.groups) // 한 지원자는 한 번만 센다(전체에서 인성 · 직무 조에 함께 든다)
// 확인할 것: 아직 지나지 않은 날의 조 가운데 준비되지 않은 것을 날짜 순으로
const todo = computed(() => props.days.filter((d) => !d.groups[0]?.locked).flatMap((d) => d.groups.map((g) => [g, props.check(g)]).filter(([, c]) => c.tone !== 'ok').map(([g, c]) => ({ date: d.date, key: groupKey(g), code: groupLabel(g, props.showKind), tone: c.tone, text: c.label }))))
const stats = computed(() => [
  { label: '오늘의 조', value: todayDay.value?.groups.length ?? 0, unit: '개' },
  { label: '오늘 지원자', value: todayDay.value ? count(todayDay.value) : 0, unit: '명' },
  { label: '남은 면접일', value: props.days.filter((d) => d.date && d.date >= today).length, unit: '일' },
  // '확인할 것'은 화면 맨 위 숫자 줄(확인 필요)과 아래 목록 제목에 이미 있어 여기서는 뺐다(2026-12-19 검토)
])
// 칸의 왼쪽 세로선과 까닭 글의 색(색 이름을 글자로 조립하면 Tailwind가 클래스를 만들지 못한다)
const LINE = { ok: 'border-l-transparent', warn: 'border-l-warn', bad: 'border-l-bad' }
const TEXT = { ok: 'text-faint', warn: 'text-warn', bad: 'text-bad' }
</script>

<template>
  <div class="space-y-4 p-4">
    <!-- 숫자는 한 줄로 낮춘다(화면 맨 위에 이미 숫자 줄이 있다) -->
    <dl class="flex flex-wrap gap-y-1">
      <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0">
        <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
        <dd class="text-[1.05rem] font-bold tabular-nums" :class="s.tone || ''">{{ s.value }}{{ s.unit }}</dd>
      </div>
    </dl>

    <!-- 날이 많아 칸이 좁아지면(칸마다 150px 아래) 표 안에서만 옆으로 민다 -->
    <div class="overflow-x-auto rounded-lg border border-line">
      <table class="w-full table-fixed border-collapse text-[0.88rem]" :style="{ minWidth: `${(showKind ? 68 : 52) + days.length * 150}px` }">
        <colgroup><col :class="showKind ? 'w-[68px]' : 'w-[52px]'" /><col v-for="d in days" :key="d.date" /></colgroup>
        <thead>
          <tr>
            <th class="th border-b border-line bg-sunken text-center">조</th>
            <th v-for="d in days" :key="d.date" class="border-b border-l border-line px-2 py-2 text-left" :class="d.date === today ? 'bg-brand-soft' : 'bg-sunken'">
              <span class="flex items-center gap-1.5 whitespace-nowrap font-bold tabular-nums" :class="d.groups[0]?.locked ? 'text-faint' : ''">
                <Lock v-if="d.groups[0]?.locked" :size="12" aria-label="지난 면접일" />{{ d.date ? md(d.date) : '면접일 없음' }}
                <span v-if="d.date === today" class="badge tone-brand">오늘</span>
              </span>
              <span class="block whitespace-nowrap text-[0.78rem] font-medium text-faint">{{ d.letters }}조 · 지원자 {{ count(d) }}명</span>
            </th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="n in rows" :key="n.key">
            <td class="whitespace-nowrap border-b border-line bg-sunken text-center font-bold tabular-nums text-sub">{{ n.label }}</td>
            <td v-for="(d, i) in days" :key="d.date" class="border-b border-l border-line p-1 align-top" :class="d.date === today ? 'bg-brand-soft/40' : ''">
              <button
                v-if="n.cells[i]"
                type="button"
                class="block w-full border-l-2 px-1.5 py-1 text-left hover:bg-sunken"
                :class="LINE[n.cells[i].check.tone]"
                :title="`${groupLabel(n.cells[i].group, showKind)} 조 · ${n.cells[i].check.label} · 지원자 ${n.cells[i].group.applicants.length}명 · 면접위원 ${n.cells[i].group.interviewers.map((m) => m.name).join(', ') || '없음'} · 눌러서 목록 보기에서 열기`"
                @click="emit('open', d.date, groupKey(n.cells[i].group))"
              >
                <!-- 잠긴 날(지난 면접일)은 반투명이 아니라 흐린 글자로 알린다(2026-12-19 검토: 반투명과 흐린 글자가 겹쳐 대비가 약 2.4:1 이었다) -->
                <span class="block font-bold tabular-nums" :class="d.groups[0]?.locked ? 'text-faint' : ''">{{ n.cells[i].group.groupCode }}</span>
                <!-- 준비된 조는 숫자만 조용히, 확인이 필요한 조는 그 까닭을 글로 -->
                <span v-if="n.cells[i].check.tone === 'ok'" class="block truncate text-[0.76rem] tabular-nums tracking-[-0.02em] text-faint">지원자 {{ n.cells[i].group.applicants.length }} · 면접위원 {{ n.cells[i].group.interviewers.length }}</span>
                <span v-else class="block truncate text-[0.78rem] font-semibold tabular-nums tracking-[-0.02em]" :class="TEXT[n.cells[i].check.tone]">{{ n.cells[i].check.label }}</span>
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.8rem] text-faint">
      <span class="flex items-center gap-1.5"><span class="h-3 w-0.5 bg-warn" />확인 필요(지원자 없음, 목록에 없는 지원자)</span>
      <span class="flex items-center gap-1.5"><span class="h-3 w-0.5 bg-bad" />면접위원 없음</span>
      <span>세로선이 없는 칸은 준비된 조입니다.</span>
      <span class="flex items-center gap-1.5"><Lock :size="12" />면접일이 지난 날</span>
      <span>칸을 누르면 목록 보기에서 그 조가 열립니다. 이 보기에서는 고치지 않습니다.</span>
    </p>

    <div class="grid items-start gap-4 lg:grid-cols-2">
      <section>
        <h3 class="h-sec flex items-center gap-2 border-b border-line px-2 pb-2"><TriangleAlert :size="16" :class="todo.length ? 'text-warn' : 'text-faint'" />확인할 것 <span class="font-semibold tabular-nums text-faint">{{ todo.length }}건</span></h3>
        <ul v-if="todo.length">
          <li v-for="(x, i) in todo" :key="x.key" class="row-line">
            <button type="button" class="flex w-full items-center gap-3 px-2 py-2 text-left" :aria-label="`${x.date ? md(x.date) : '면접일 없음'} ${x.code} 조: ${x.text}. 목록 보기에서 열기`" @click="emit('open', x.date, x.key)">
              <!-- 같은 날짜가 줄마다 되풀이되지 않게 그날의 첫 줄에만 적는다 -->
              <span class="w-[88px] shrink-0 font-semibold tabular-nums" :class="i && todo[i - 1].date === x.date ? 'invisible' : ''">{{ x.date ? md(x.date) : '면접일 없음' }}</span>
              <span class="shrink-0 whitespace-nowrap font-bold tabular-nums" :class="showKind ? 'w-[84px]' : 'w-[48px]'">{{ x.code }} 조</span>
              <span class="min-w-0 flex-1 text-[0.9rem]" :class="x.tone === 'bad' ? 'text-bad' : 'text-warn'">{{ x.text }}</span>
              <span class="shrink-0 text-[0.84rem] font-semibold text-brand">열기</span>
            </button>
          </li>
        </ul>
        <p v-else class="px-2 py-4 text-[0.9rem] text-sub">앞으로 남은 면접일에 확인할 것이 없습니다.</p>
      </section>

      <section>
        <h3 class="h-sec flex items-center gap-2 border-b border-line px-2 pb-2">
          <UserX :size="16" :class="unassigned.length ? 'text-warn' : 'text-faint'" />조가 없는 지원자 <span class="font-semibold tabular-nums text-faint">{{ unassigned.length }}명</span>
          <button v-if="unassigned.length" type="button" class="ml-auto text-[0.84rem] font-semibold text-brand hover:underline" @click="emit('unassigned')">모두 보기</button>
        </h3>
        <ul v-if="unassigned.length">
          <li v-for="a in unassigned.slice(0, 6)" :key="a.applicantNo" class="row-line flex items-baseline gap-3 px-2 py-2">
            <span class="shrink-0 font-semibold">{{ a.name }}</span>
            <span class="shrink-0 text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span>
            <span class="min-w-0 flex-1 truncate text-[0.84rem] text-sub">{{ a.jobCategory }} · {{ a.applyDivision }}</span>
          </li>
          <li v-if="unassigned.length > 6" class="px-2 py-2 text-[0.84rem] text-faint">그 밖의 {{ unassigned.length - 6 }}명</li>
        </ul>
        <p v-else class="px-2 py-4 text-[0.9rem] text-sub">모든 지원자가 조에 들어 있습니다.</p>
      </section>
    </div>
  </div>
</template>
