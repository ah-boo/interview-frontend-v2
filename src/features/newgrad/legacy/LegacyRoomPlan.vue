<script setup>
// [비교용] 이전에 만든 화면이다(개발팀 interview-frontend 의 features/rooms/RoomPlanPage.vue). 2026-11-28 사용자 요청으로 신입 > 면접 일정에 "현재" 화면과 나란히 골라 볼 수 있게 넣었다.
// 동작은 그대로 두고 데이터만 바꿨다([디자인 시안 2026-11-29] 면접 종류를 탭으로 나눠 한 종류의 호실이 첫 화면에 다 들어오게 했다(고른 방이 화면 밖으로 나가지 않는다). 인원은 보통 인원과 다른 방에만 적고, 면접위원 이름은 "면접위원 이름 보기"를 켜면 칸에 나온다. 지원자를 옮기면 화면이 옮겨 간 방으로 따라간다. 칸에는 방 코드와 인원만 둔다(면접위원 이름은 칸에 올리면, 그리고 오른쪽 상세에 나온다. 건수가 많아 복잡해 보이지 않게). 손볼 곳(방이 없는 지원자, 면접위원이 없는 방)만 크게 두고 나머지 숫자는 작은 한 줄로 낮췄다. 면접위원이 없는 방은 칸에 빨간 세로선으로 표시한다. 모양은 2026-11-28 사용자 요청으로 다듬었고, 2026-11-29 에 칸을 따로 떨어진 타일에서 선이 이어진 시간표 모양으로 바꿨다: 방 코드를 가장 크게, 내 방은 왼쪽 세로선으로): 서버를 부르지 않고 legacy-store.js 가 지금의 일정을 이전 모양으로 바꿔 준다. 여기서 고친 것은 저장되지 않는다.
// 방 배치(신입 공채, 11/25 회의 반영): 호실이 줄이고 날짜가 칸인 표. 현업이 쓰는 면접방 표와 같은 모양이다.
// 칸을 누르면 오른쪽에 그 방의 면접위원과 지원자 순서가 열린다.
// 면접위원은 자기 방이 표시되어 보이고, 지원자를 누르면 그 면접의 준비 화면(질문)으로 간다.
// 관리자는 오른쪽에서 바로 고친다: 방 코드와 호실, 면접위원, 지원자 순서, 다른 방으로 옮기기, 빈 칸에 방 만들기.
// 주소와 값의 모양은 API 명세에 아직 없다(mocks/rooms.js). 가짜 데이터로 돌 때만 움직인다.
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { AlertTriangle, ArrowDown, ArrowUp, Award, Briefcase, CalendarDays, ChevronLeft, ChevronRight, DoorOpen, Pencil, Plus, Search, Trash2, UserPlus, Users, X } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { md } from '@/lib/format.js'

const props = defineProps({ store: { type: Object, required: true } }) // legacy-store.js 의 createLegacyStore
const auth = useAuth()
const ui = useUi()

const TYPES = [
  { key: 'PERSONALITY', label: '임원 면접', short: '임원', icon: Award },
  { key: 'JOB', label: '직무 면접', short: '직무', icon: Briefcase },
]
const shortOf = (type) => TYPES.find((t) => t.key === type)?.short || ''
const COLS = 5 // 한 번에 보이는 날짜 수


const data = ref(null)
const loading = ref(true)
const start = ref(0) // 보이는 첫 날짜의 순서
const sel = ref(null) // { mode: 'room', id } | { mode: 'new', date, type, roomName } | { mode: 'unassigned' }
const onlyMine = ref(false)
const typeTab = ref('PERSONALITY') // 표에 보이는 면접 종류. 한 종류의 호실이 첫 화면에 다 들어오게 탭으로 나눈다
const showNames = ref(false) // 칸에 면접위원 이름을 같이 보일지(기본은 방 코드만)

const keyOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const todayKey = keyOf(new Date())
const dayLabel = (key) => md(`${key}T00:00:00`)
// 표 머리의 날짜: 요일(작게)과 "11.28"(크게)을 따로 그린다
const WEEK = ['일', '월', '화', '수', '목', '금', '토']
const dayWeek = (key) => WEEK[new Date(`${key}T00:00:00`).getDay()]
const dayNum = (key) => `${Number(key.slice(5, 7))}.${key.slice(8, 10)}`
// 면접위원의 머리글자(오른쪽 상세의 사람 표시에 쓴다)
const initial = (name) => (name || '?').trim().charAt(0)
const isMine = (room) => room.interviewers.some((x) => x.id === auth.user?.employeeNo)

async function load() {
  data.value = await props.store.rooms()
}
async function first() {
  loading.value = true
  try {
    await load()
    if (!data.value) return
    const { dates, items } = data.value
    // 오늘(없으면 가장 가까운 다음 날)이 둘째 칸에 오게 한다
    const at = Math.max(0, dates.findIndex((d) => d >= todayKey))
    start.value = Math.max(0, Math.min(at - 1, dates.length - COLS))
    // 처음 열어 둘 방: 오늘의 내 방 → 다가오는 내 방 → 오늘의 첫 방
    const day = dates[at] ?? dates[0]
    const pick = items.find((r) => r.date === day && isMine(r)) || items.find((r) => r.date >= todayKey && isMine(r)) || items.find((r) => r.date === day)
    sel.value = pick ? { mode: 'room', id: pick.id } : null
    if (pick) typeTab.value = pick.type // 처음 열어 둔 방의 종류가 표에 보이게
  } catch (e) {
    ui.fail(e)
  } finally {
    loading.value = false
  }
}
onMounted(first)
watch(() => props.store, first)

const dates = computed(() => data.value?.dates.slice(start.value, start.value + COLS) || [])
const canPrev = computed(() => start.value > 0)
const canNext = computed(() => start.value + COLS < (data.value?.dates.length || 0))
const byCell = computed(() => new Map((data.value?.items || []).map((r) => [`${r.date}|${r.type}|${r.roomName}`, r])))
const cell = (date, type, roomName) => byCell.value.get(`${date}|${type}|${roomName}`)
// 표의 줄: 면접 종류별 호실. "내 방만"이면 내 방이 하나라도 있는 호실만
const groups = computed(() => TYPES.map((t) => ({
  ...t,
  rows: (data.value?.roomNames[t.key] || []).filter((name) => !onlyMine.value || (data.value.items.some((r) => r.type === t.key && r.roomName === name && isMine(r)))),
})).filter((g) => g.rows.length))
// 지금 보이는 종류(탭). 그 종류에 줄이 없으면(내 방만 볼 때) 줄이 있는 첫 종류
const shown = computed(() => groups.value.filter((g) => g.key === (groups.value.some((x) => x.key === typeTab.value) ? typeTab.value : groups.value[0]?.key)))
// 방의 보통 인원(가장 흔한 지원자 수). 이것과 다른 방에만 인원을 적는다
const usual = computed(() => {
  const count = new Map()
  ;(data.value?.items || []).forEach((r) => count.set(r.candidates.length, (count.get(r.candidates.length) || 0) + 1))
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
})

const room = computed(() => (sel.value?.mode === 'room' ? data.value?.items.find((r) => r.id === sel.value.id) : null))
const noInterviewers = computed(() => (data.value?.items || []).filter((r) => !r.interviewers.length && r.candidates.length))
const myRooms = computed(() => (data.value?.items || []).filter(isMine))
// 머리의 한 줄 요약: 방과 지원자(임원 · 직무 면접을 따로 세므로 지원자는 면접 건수다)
const totals = computed(() => ({ rooms: data.value?.items.length || 0, seats: (data.value?.items || []).reduce((n, r) => n + r.candidates.length, 0) }))
// 머리의 작은 숫자 줄
const summary = computed(() => [
  { label: '방', value: `${totals.value.rooms}개` },
  { label: '면접', value: `${totals.value.seats}건` },
  ...(myRooms.value.length ? [{ label: '내 방', value: `${myRooms.value.length}개`, tone: 'text-brand-ink' }] : []),
  // 손볼 것이 없을 때는 크게 그리지 않고 이 줄에 0 으로 적는다
  ...(auth.isAdmin && !data.value?.unassigned.length ? [{ label: '방이 없는 지원자', value: '0명' }] : []),
  ...(auth.isAdmin && !noInterviewers.value.length ? [{ label: '면접위원이 없는 방', value: '0개' }] : []),
])
// 면접위원이 없는데 지원자는 있는 방(칸에 빨간 세로선으로 표시한다)
const lacks = (r) => !r.interviewers.length && !!r.candidates.length
const roomCount = (type) => (data.value?.items || []).filter((r) => r.type === type).length
const isSel = (r) => sel.value?.mode === 'room' && sel.value.id === r.id
const isNewSel = (date, type, roomName) => sel.value?.mode === 'new' && sel.value.date === date && sel.value.type === type && sel.value.roomName === roomName

function openRoom(r) {
  justMoved.value = null
  typeTab.value = r.type // 고른 방의 종류가 표에 보이게
  sel.value = { mode: 'room', id: r.id }
  editing.value = false
  adding.value = false
  // 고른 방의 날짜가 보이는 범위 밖이면 그쪽으로 옮긴다
  const at = data.value.dates.indexOf(r.date)
  if (at < start.value || at >= start.value + COLS) start.value = Math.max(0, Math.min(at, data.value.dates.length - COLS))
}
// 날짜 머리를 누르면 그날의 방을 연다: 지금 보는 종류에서 내 방 → 첫 호실의 방. 그 종류의 방이 없으면 다른 종류의 방.
// 이미 그날의 방을 보고 있으면 그대로 둔다
const selDate = computed(() => room.value?.date || (sel.value?.mode === 'new' ? sel.value.date : null))
const dayRooms = (d) => (data.value?.items || []).filter((r) => r.date === d)
function openDay(d) {
  if (selDate.value === d && sel.value?.mode === 'room') return
  const type = shown.value[0]?.key
  const names = data.value?.roomNames[type] || []
  const same = dayRooms(d).filter((r) => r.type === type).sort((a, b) => names.indexOf(a.roomName) - names.indexOf(b.roomName))
  const pick = same.find(isMine) || same[0] || dayRooms(d)[0]
  if (pick) openRoom(pick)
}
function openNew(date, type, roomName) {
  sel.value = { mode: 'new', date, type, roomName }
  newCode.value = ''
  nextTick(() => newInput.value?.focus())
}

// ---- 고치기(관리자) ----
const busy = ref(false)
/** 바꾸고 나서 표를 다시 읽는다. 실패하면 알림만 띄운다 */
async function change(fn, done) {
  if (busy.value) return
  busy.value = true
  try {
    const res = await fn()
    await load()
    if (done) ui.toast(done, 'ok')
    return res
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
const patch = (body, done) => change(() => props.store.patchRoom(room.value.id, body), done)

// 방 코드와 호실
const editing = ref(false)
const form = ref({ code: '', roomName: '' })
function startEdit() {
  form.value = { code: room.value.code, roomName: room.value.roomName }
  editing.value = true
}
async function saveEdit() {
  if (await patch({ code: form.value.code, roomName: form.value.roomName })) editing.value = false
}
// 그날 그 종류에서 비어 있는 호실(지금 호실 포함)
const freeRoomNames = computed(() => (!room.value ? [] : data.value.roomNames[room.value.type].filter((n) => n === room.value.roomName || !cell(room.value.date, room.value.type, n))))
async function removeRoom() {
  const id = room.value.id
  await change(() => props.store.removeRoom(id), '방을 지웠습니다.')
  if (!data.value.items.some((r) => r.id === id)) sel.value = null
}

// 면접위원
const candidatesToAdd = computed(() => (data.value?.interviewerPool || []).filter((u) => !room.value?.interviewers.some((x) => x.id === u.id)))
const setInterviewers = (ids) => patch({ interviewerIds: ids })
function addInterviewer(e) {
  const id = e.target.value
  e.target.value = ''
  if (id) setInterviewers([...room.value.interviewers.map((x) => x.id), id])
}

// 지원자 순서
function moveOrder(i, step) {
  const ids = room.value.candidates.map((c) => c.interviewId)
  ;[ids[i], ids[i + step]] = [ids[i + step], ids[i]]
  patch({ order: ids })
}
// 다른 방으로: 같은 종류의 방만
// 고를 방의 순서: 같은 날의 방을 먼저, 그다음 날짜순(지난 날은 맨 뒤)
const nearFirst = (list, date) => [...list.filter((r) => r.date === date), ...list.filter((r) => r.date > date), ...list.filter((r) => r.date < date)]
const otherRooms = computed(() => (!room.value ? [] : nearFirst(data.value.items.filter((r) => r.type === room.value.type && r.id !== room.value.id), room.value.date)))
// 방금 옮긴 지원자(옮겨 간 방에서 어느 줄인지 표시한다). 다른 방을 열면 지운다
const justMoved = ref(null)
async function moveTo(c, e) {
  const v = e.target.value
  e.target.value = ''
  if (!v) return
  const to = v === 'out' ? null : data.value.items.find((r) => r.id === Number(v))
  const before = busy.value
  await change(() => props.store.placeInterview(c.interviewId, to?.id ?? null), to ? `${c.candidate.name} 님을 ${to.roomCode}(${dayLabel(to.date)})로 옮겼습니다.` : `${c.candidate.name} 님을 방에서 뺐습니다.`)
  // 옮겨 간 방으로 화면이 따라간다(2026-11-29 사용자 지시 "화면도 따라가면 좋겠다"). 실제로 그 방에 들어갔을 때만
  const moved = !before && to && data.value.items.find((r) => r.id === to.id)
  if (moved && moved.candidates.some((x) => x.interviewId === c.interviewId)) {
    openRoom(moved)
    justMoved.value = c.interviewId
  }
}

// 방이 없는 지원자를 이 방에 넣기
const adding = ref(false)
const q = ref('')
const match = (c) => !q.value.trim() || `${c.candidate.name} ${c.candidate.applicantNo} ${c.candidate.jobTitle}`.includes(q.value.trim())
const addable = computed(() => (!room.value ? [] : data.value.unassigned.filter((c) => c.type === room.value.type && match(c))))
const addTo = (c, r) => change(() => props.store.placeInterview(c.interviewId, r.id), `${c.candidate.name} 님을 ${r.roomCode}에 넣었습니다.`)

// 빈 칸에 방 만들기
const newCode = ref('')
const newInput = ref(null)
async function createRoom() {
  const { date, type, roomName } = sel.value
  const made = await change(() => props.store.addRoom({ date, type, roomName, code: newCode.value }), '방을 만들었습니다.')
  if (made) sel.value = { mode: 'room', id: made.id }
}

// 방이 없는 지원자 목록
const unType = ref('PERSONALITY')
const unList = computed(() => (data.value?.unassigned || []).filter((c) => c.type === unType.value && match(c)))
function placeFromList(c, e) {
  const r = data.value.items.find((x) => x.id === Number(e.target.value))
  e.target.value = ''
  if (r) addTo(c, r)
}
const roomsOf = (type) => nearFirst((data.value?.items || []).filter((r) => r.type === type), todayKey)
function openUnassigned() {
  sel.value = { mode: 'unassigned' }
  q.value = ''
  if (!data.value.unassigned.some((c) => c.type === unType.value)) unType.value = data.value.unassigned[0]?.type || 'PERSONALITY'
}
</script>

<template>
  <div class="space-y-4">
    <h2 class="sr-only">방 배치</h2>
    <!-- 숫자 줄: 관리자가 먼저 알아야 하는 것은 "손볼 곳이 있는가"다. 그 둘만 크게, 나머지는 작은 한 줄 -->
    <div v-if="data?.items.length" class="flex flex-wrap items-end gap-x-8 gap-y-2">
      <template v-if="auth.isAdmin">
        <button v-if="data.unassigned.length" type="button" class="border-l-2 pl-3.5 text-left" :class="data.unassigned.length ? 'border-warn' : 'border-line'" :disabled="!data.unassigned.length" :aria-pressed="sel?.mode === 'unassigned'" title="누르면 오른쪽에 방이 없는 지원자가 나옵니다" @click="openUnassigned">
          <span class="block text-[0.86rem] font-semibold" :class="data.unassigned.length ? 'text-warn' : 'text-sub'">방이 없는 지원자</span>
          <span class="block text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]" :class="data.unassigned.length ? '' : 'text-faint'">{{ data.unassigned.length }}<span class="text-[1.05rem]">명</span></span>
        </button>
        <div v-if="noInterviewers.length" class="border-l-2 pl-3.5" :class="noInterviewers.length ? 'border-bad' : 'border-line'">
          <p class="text-[0.86rem] font-semibold" :class="noInterviewers.length ? 'text-bad' : 'text-sub'">면접위원이 없는 방</p>
          <p class="flex items-center gap-2">
            <span class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]" :class="noInterviewers.length ? '' : 'text-faint'">{{ noInterviewers.length }}<span class="text-[1.05rem]">개</span></span>
            <button v-for="r in noInterviewers.slice(0, 4)" :key="r.id" type="button" class="btn btn-sm tabular-nums" :title="`${dayLabel(r.date)} ${r.roomName}. 누르면 그 방이 열립니다`" @click="openRoom(r)">{{ r.roomCode }}</button>
            <span v-if="noInterviewers.length > 4" class="text-[0.84rem] tabular-nums text-faint">외 {{ noInterviewers.length - 4 }}개</span>
          </p>
        </div>
      </template>
      <dl class="flex flex-wrap gap-y-1 pb-1">
        <div v-for="x in summary" :key="x.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0">
          <dt class="text-[0.86rem] text-sub">{{ x.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums" :class="x.tone || ''">{{ x.value }}</dd>
        </div>
      </dl>
    </div>

    <div v-if="loading" class="h-64 animate-pulse rounded-lg bg-sunken" />
    <EmptyState v-else-if="!data?.items.length" title="아직 방 배치가 없습니다" hint="지원자와 방, 방과 면접위원 파일을 올리면 여기에 표로 보입니다.">
      <template #icon><DoorOpen :size="22" /></template>
    </EmptyState>

    <div v-else class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_400px]">
      <!-- 표 -->
      <section class="card overflow-hidden">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line px-4 py-2.5">
          <div class="flex items-center gap-1">
            <button class="btn btn-ghost btn-icon btn-sm" aria-label="앞 날짜" :disabled="!canPrev" @click="start -= 1"><ChevronLeft :size="17" /></button>
            <span class="flex min-w-[168px] items-center justify-center gap-1.5 text-[0.95rem] font-bold tabular-nums"><CalendarDays :size="15" class="text-brand" />{{ dayLabel(dates[0]) }} ~ {{ dayLabel(dates[dates.length - 1]) }}</span>
            <button class="btn btn-ghost btn-icon btn-sm" aria-label="뒤 날짜" :disabled="!canNext" @click="start += 1"><ChevronRight :size="17" /></button>
          </div>
          <div class="flex flex-wrap items-center gap-x-4 gap-y-1">
            <label class="flex cursor-pointer items-center gap-2 text-[0.88rem] font-medium text-sub">
              <input v-model="showNames" type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" />면접위원 이름 보기
            </label>
            <label v-if="myRooms.length" class="flex cursor-pointer items-center gap-2 text-[0.88rem] font-medium text-sub">
              <input v-model="onlyMine" type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" />내 방이 있는 호실만
            </label>
          </div>
        </header>
        <div class="flex border-b border-line px-2" role="tablist" aria-label="면접 종류">
          <button v-for="g in groups" :key="g.key" type="button" role="tab" class="tab" :class="{ 'tab-on': shown[0]?.key === g.key }" :aria-selected="shown[0]?.key === g.key" @click="typeTab = g.key">
            <component :is="g.icon" :size="15" />{{ g.label }}<span class="font-medium tabular-nums text-faint">방 {{ roomCount(g.key) }}개</span>
          </button>
        </div>

        <table class="w-full table-fixed border-collapse">
          <colgroup><col class="w-[88px]" /><col v-for="d in dates" :key="d" /></colgroup>
          <thead>
            <tr class="border-b border-line">
              <th class="px-3 py-2 text-left text-[0.76rem] font-semibold text-faint">호실</th>
              <th v-for="d in dates" :key="d" class="border-l border-line/60 p-0 text-center font-normal" :class="d === todayKey ? 'bg-brand-soft/60' : ''" scope="col">
                <!-- 날짜를 누르면 그날의 방이 열린다. 보고 있는 방의 날짜는 아래 굵은 선으로 표시한다(오늘의 색 면과 다른 표시) -->
                <button type="button" class="block w-full border-b-2 px-2 pb-1.5 pt-2 transition-colors hover:bg-sunken/70 disabled:hover:bg-transparent" :class="selDate === d ? 'border-b-brand' : 'border-b-transparent'" :disabled="!dayRooms(d).length" :aria-pressed="selDate === d" :aria-label="`${dayLabel(d)}${d === todayKey ? ' 오늘' : ''}. 누르면 이날의 방이 열립니다`" @click="openDay(d)">
                  <span class="block text-[0.76rem] font-semibold leading-tight" :class="d === todayKey ? 'text-brand' : 'text-faint'">{{ d === todayKey ? '오늘' : dayWeek(d) }}</span>
                  <span class="block text-[1.02rem] font-bold leading-tight tabular-nums tracking-tight" :class="d === todayKey ? 'text-brand-ink' : d < todayKey ? 'text-sub' : ''">{{ dayNum(d) }}<span v-if="d === todayKey" class="ml-0.5 text-[0.76rem] font-semibold">{{ dayWeek(d) }}</span></span>
                </button>
              </th>
            </tr>
          </thead>
          <tbody v-for="g in shown" :key="g.key">
            <tr v-for="name in g.rows" :key="name" class="border-b border-line/60 last:border-0">
              <th class="px-3 text-left align-middle" scope="row">
                <span class="whitespace-nowrap text-[0.9rem] font-semibold tabular-nums text-sub">{{ name }}</span>
              </th>
              <td v-for="d in dates" :key="d" class="border-l border-line/60 p-0" :class="[showNames ? 'h-[58px]' : 'h-[42px]', d === todayKey ? 'bg-brand-soft/25' : d < todayKey ? 'bg-sunken/40' : '']">
                <template v-for="r in [cell(d, g.key, name)]" :key="r?.id ?? 0">
                  <button
                    v-if="r"
                    class="relative flex h-full w-full flex-col justify-center gap-1 border-l-2 px-2.5 text-left transition-colors focus-visible:z-10"
                    :class="[
                      isMine(r) ? 'border-brand' : lacks(r) ? 'border-bad' : 'border-transparent',
                      isSel(r) ? 'z-[1] bg-brand-soft ring-2 ring-inset ring-brand' : isMine(r) ? 'bg-brand-soft/50 hover:bg-brand-soft' : 'hover:bg-sunken',
                    ]"
                    :aria-pressed="isSel(r)"
                    :aria-label="`${dayLabel(d)} ${name} ${r.roomCode}, 지원자 ${r.candidates.length}명, ${r.interviewers.length ? `면접위원 ${r.interviewers.map((x) => x.name).join(', ')}` : '면접위원 없음'}`"
                    :title="r.interviewers.length ? `면접위원 ${r.interviewers.map((x) => x.name).join(', ')}` : '면접위원이 없습니다'"
                    @click="openRoom(r)"
                  >
                    <span class="flex w-full items-center gap-1.5">
                      <span class="text-[1.08rem] font-bold leading-none tabular-nums tracking-tight" :class="isMine(r) || isSel(r) ? 'text-brand-ink' : d < todayKey ? 'text-faint' : ''">{{ r.code }}</span>
                      <span v-if="isMine(r)" class="text-[0.76rem] font-bold leading-none text-brand">내 방</span>
                      <AlertTriangle v-if="lacks(r)" :size="14" class="shrink-0 text-bad" aria-hidden="true" />
                      <span v-if="r.candidates.length !== usual" class="ml-auto text-[0.8rem] font-semibold leading-none tabular-nums" :class="r.candidates.length && d >= todayKey ? 'text-sub' : 'text-faint'">{{ r.candidates.length }}명</span>
                    </span>
                    <span v-if="showNames" class="block w-full truncate text-[0.8rem] leading-none" :class="!r.interviewers.length ? 'text-bad' : d < todayKey ? 'text-faint' : 'text-sub'">{{ r.interviewers.length ? r.interviewers.map((x) => x.name).join(', ') : '면접위원 없음' }}</span>
                  </button>
                  <button
                    v-else-if="auth.isAdmin"
                    class="flex h-full w-full items-center justify-center text-faint transition-colors hover:bg-sunken hover:text-sub focus-visible:z-10"
                    :class="isNewSel(d, g.key, name) ? 'bg-brand-soft text-brand ring-2 ring-inset ring-brand' : 'opacity-0 hover:opacity-100 focus-visible:opacity-100'"
                    :aria-label="`${dayLabel(d)} ${name}에 방 만들기`"
                    @click="openNew(d, g.key, name)"
                  ><Plus :size="15" /></button>
                </template>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-line px-4 py-2 text-[0.8rem] text-faint">
          <span class="flex items-center gap-1.5"><span class="h-3 w-3 bg-brand-soft ring-2 ring-inset ring-brand" />고른 방</span>
          <span v-if="myRooms.length" class="flex items-center gap-1.5"><span class="h-3 w-3 border-l-2 border-brand bg-brand-soft/50" />내 방</span>
          <span class="flex items-center gap-1.5"><span class="h-3 w-3 bg-sunken" />지난 날</span>
          <span v-if="noInterviewers.length" class="flex items-center gap-1.5"><span class="h-3 w-3 border-l-2 border-bad" />면접위원 없음</span>
          <span class="tabular-nums">방마다 지원자 {{ usual }}명. 다른 방에만 인원을 적습니다</span>
          <span class="flex items-center gap-1.5"><span class="h-3 w-3 border-b-2 border-brand" />보고 있는 날</span>
          <span class="ml-auto">날짜나 칸을 누르면 오른쪽에 그 방이 열립니다.<template v-if="auth.isAdmin"> 빈 칸을 누르면 방을 만듭니다.</template></span>
        </div>
      </section>

      <!-- 오른쪽: 고른 방 -->
      <aside class="card overflow-hidden lg:sticky lg:top-0">
        <!-- 방 하나 -->
        <template v-if="room">
          <header class="border-b border-line px-4 py-3.5">
            <div class="flex items-start justify-between gap-2">
              <div class="min-w-0">
                <h2 class="flex items-baseline gap-2 text-[1.9rem] font-bold leading-none tracking-tight tabular-nums">
                  {{ room.code }}
                  <span v-if="isMine(room)" class="text-[0.86rem] font-bold tracking-normal text-brand">내 방</span>
                </h2>
                <p class="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.88rem] font-medium text-sub">
                  <span class="flex items-center gap-1"><component :is="TYPES.find((t) => t.key === room.type)?.icon" :size="14" class="text-faint" />{{ shortOf(room.type) }} 면접</span>
                  <span class="flex items-center gap-1"><DoorOpen :size="14" class="text-faint" />{{ room.roomName }}</span>
                  <span class="flex items-center gap-1 tabular-nums"><CalendarDays :size="14" class="text-faint" />{{ dayLabel(room.date) }}<b v-if="room.date === todayKey" class="font-semibold text-brand">오늘</b></span>
                  <span class="flex items-center gap-1 tabular-nums"><Users :size="14" class="text-faint" />지원자 {{ room.candidates.length }}명</span>
                </p>
              </div>
              <div v-if="auth.isAdmin && !editing" class="flex shrink-0">
                <button class="btn btn-ghost btn-icon btn-sm" aria-label="방 코드와 호실 고치기" title="방 코드와 호실 고치기" @click="startEdit"><Pencil :size="16" /></button>
                <button v-if="!room.candidates.length" class="btn btn-ghost btn-icon btn-sm" aria-label="방 지우기" title="방 지우기" :disabled="busy" @click="removeRoom"><Trash2 :size="16" /></button>
              </div>
            </div>
            <form v-if="editing" class="mt-3 flex items-end gap-2" @submit.prevent="saveEdit">
              <label class="w-24"><span class="label">방 코드</span><input v-model="form.code" class="input mt-1 uppercase" maxlength="6" required /></label>
              <label class="flex-1"><span class="label">호실</span>
                <select v-model="form.roomName" class="input mt-1"><option v-for="n in freeRoomNames" :key="n" :value="n">{{ n }}</option></select>
              </label>
              <button class="btn btn-primary" :disabled="busy">저장</button>
              <button type="button" class="btn" @click="editing = false">취소</button>
            </form>
          </header>

          <div class="border-b border-line px-4 py-3">
            <p class="label mb-1.5">면접위원 {{ room.interviewers.length }}명</p>
            <p v-if="!room.interviewers.length" class="mb-2 flex items-center gap-1.5 border-l-2 border-warn pl-3 text-[0.88rem] font-medium text-warn"><AlertTriangle :size="15" />면접위원이 아직 없습니다. 아래에서 추가해 주세요.</p>
            <ul class="flex flex-wrap gap-1.5">
              <li v-for="u in room.interviewers" :key="u.id" class="flex h-8 items-center gap-1.5 rounded-md bg-sunken pl-1 text-[0.9rem] font-semibold" :class="[auth.isAdmin ? 'pr-1' : 'pr-3', u.id === auth.user?.employeeNo ? 'text-brand-ink' : '']">
                <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-surface text-[0.76rem] font-bold text-sub">{{ initial(u.name) }}</span>
                {{ u.name }}<span class="text-[0.76rem] font-normal text-faint">{{ u.department }}</span>
                <button v-if="auth.isAdmin" class="flex h-6 w-6 items-center justify-center rounded text-faint hover:bg-surface hover:text-bad" :aria-label="`${u.name} 빼기`" :disabled="busy" @click="setInterviewers(room.interviewers.filter((x) => x.id !== u.id).map((x) => x.id))"><X :size="14" /></button>
              </li>
              <li v-if="auth.isAdmin && candidatesToAdd.length">
                <select class="input h-8 w-auto text-[0.88rem] text-sub" aria-label="면접위원 추가" :disabled="busy" @change="addInterviewer">
                  <option value="">+ 면접위원 추가</option>
                  <option v-for="u in candidatesToAdd" :key="u.id" :value="u.id">{{ u.name }} · {{ u.department }}</option>
                </select>
              </li>
            </ul>
          </div>

          <div class="px-4 pb-3 pt-3">
            <div class="mb-1 flex items-center justify-between">
              <p class="label">지원자 순서 {{ room.candidates.length }}명</p>
              <button v-if="auth.isAdmin" class="btn btn-ghost btn-sm -mr-2 text-brand" @click="adding = !adding; q = ''"><UserPlus :size="15" />지원자 넣기</button>
            </div>

            <!-- 방이 없는 지원자를 이 방에 넣기 -->
            <div v-if="adding" class="mb-3 rounded-md border border-line bg-sunken/50 p-2">
              <div class="relative">
                <Search :size="15" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
                <input v-model="q" class="input pl-8" placeholder="이름, 수험번호, 직무로 찾기" aria-label="방이 없는 지원자 찾기" />
              </div>
              <p v-if="!addable.length" class="px-1 py-3 text-center text-[0.86rem] text-sub">방이 없는 {{ shortOf(room.type) }} 면접 지원자가 없습니다.</p>
              <ul v-else class="mt-1.5 max-h-48 overflow-y-auto">
                <li v-for="c in addable" :key="c.interviewId">
                  <button class="flex w-full items-center gap-2 rounded px-2 py-1.5 text-left hover:bg-surface" :disabled="busy" @click="addTo(c, room)">
                    <span class="min-w-0 flex-1 truncate text-[0.9rem]"><span class="font-semibold">{{ c.candidate.name }}</span> <span class="text-faint">{{ c.candidate.jobTitle }} · {{ c.candidate.applicantNo }}</span></span>
                    <Plus :size="15" class="shrink-0 text-brand" />
                  </button>
                </li>
              </ul>
            </div>

            <p v-if="!room.candidates.length" class="py-6 text-center text-[0.9rem] text-sub">이 방에 지원자가 없습니다.</p>
            <ol v-else>
              <li v-for="(c, i) in room.candidates" :key="c.interviewId" class="group/row row-line flex items-center gap-2.5 border-l-2 py-1.5 pl-2 pr-1 transition-colors hover:bg-sunken/60" :class="c.interviewId === justMoved ? 'border-l-brand bg-brand-soft/40' : 'border-l-transparent'">
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-bold tabular-nums text-sub">{{ c.orderNo }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-semibold">{{ c.candidate.name }}<span v-if="c.interviewId === justMoved" class="ml-1.5 text-[0.8rem] font-semibold text-brand">방금 옮김</span></span>
                  <span class="block truncate text-[0.8rem] text-faint">{{ c.candidate.jobTitle }} · {{ c.candidate.applicantNo }}</span>
                </span>
                <template v-if="auth.isAdmin">
                  <span class="flex shrink-0 opacity-0 transition-opacity focus-within:opacity-100 group-hover/row:opacity-100">
                    <button class="btn btn-ghost btn-icon btn-sm" :aria-label="`${c.candidate.name} 순서 앞으로`" :disabled="busy || i === 0" @click="moveOrder(i, -1)"><ArrowUp :size="16" /></button>
                    <button class="btn btn-ghost btn-icon btn-sm" :aria-label="`${c.candidate.name} 순서 뒤로`" :disabled="busy || i === room.candidates.length - 1" @click="moveOrder(i, 1)"><ArrowDown :size="16" /></button>
                  </span>
                  <select class="input h-8 w-[84px] shrink-0 border-transparent bg-transparent px-2 text-[0.84rem] text-sub hover:border-line focus:border-brand group-hover/row:border-line" :aria-label="`${c.candidate.name} 다른 방으로`" :disabled="busy" @change="moveTo(c, $event)">
                    <option value="">옮기기</option>
                    <option v-for="r in otherRooms" :key="r.id" :value="r.id">{{ dayLabel(r.date) }} · {{ r.roomCode }} · {{ r.roomName }}</option>
                    <option value="out">방에서 빼기</option>
                  </select>
                </template>
              </li>
            </ol>
          </div>
        </template>

        <!-- 빈 칸에 방 만들기 -->
        <template v-else-if="sel?.mode === 'new'">
          <header class="border-b border-line px-4 py-3">
            <h2 class="text-[1.25rem] font-bold tracking-tight">새 방</h2>
            <p class="text-[0.9rem] text-sub">{{ shortOf(sel.type) }} 면접 · {{ sel.roomName }} · {{ dayLabel(sel.date) }}</p>
          </header>
          <form class="space-y-3 px-4 py-4" @submit.prevent="createRoom">
            <label class="block"><span class="label">방 코드</span>
              <input v-model="newCode" class="input mt-1 uppercase" ref="newInput" placeholder="예: A1" maxlength="6" required />
            </label>
            <p class="text-[0.84rem] text-faint">만든 뒤에 면접위원과 지원자를 넣습니다.</p>
            <div class="flex justify-end gap-2">
              <button type="button" class="btn" @click="sel = null">취소</button>
              <button class="btn btn-primary" :disabled="busy">방 만들기</button>
            </div>
          </form>
        </template>

        <!-- 방이 없는 지원자 -->
        <template v-else-if="sel?.mode === 'unassigned'">
          <header class="border-b border-line px-4 py-3">
            <h2 class="text-[1.25rem] font-bold tracking-tight">방이 없는 지원자</h2>
            <p class="text-[0.9rem] text-sub">방이 정해지지 않은 면접입니다.<template v-if="auth.isAdmin"> 오른쪽 칸에서 방을 고르면 그 방의 맨 뒤 순서로 들어갑니다.</template></p>
          </header>
          <div class="px-4 py-3">
            <div class="mb-2 flex items-center gap-2">
              <div class="flex rounded-md border border-line p-0.5">
                <button v-for="t in TYPES" :key="t.key" class="h-7 rounded px-2.5 text-[0.86rem] font-semibold" :class="unType === t.key ? 'bg-ink text-surface' : 'text-sub hover:bg-sunken'" :aria-pressed="unType === t.key" @click="unType = t.key">
                  {{ t.short }} {{ data.unassigned.filter((c) => c.type === t.key).length }}
                </button>
              </div>
              <div class="relative flex-1">
                <Search :size="15" class="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-faint" />
                <input v-model="q" class="input h-8 pl-8" placeholder="이름, 수험번호로 찾기" aria-label="지원자 찾기" />
              </div>
            </div>
            <p v-if="!unList.length" class="py-6 text-center text-[0.9rem] text-sub">없습니다.</p>
            <ul v-else class="max-h-[460px] overflow-y-auto">
              <li v-for="c in unList" :key="c.interviewId" class="row-line flex items-center gap-2 py-2">
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-semibold">{{ c.candidate.name }}</span>
                  <span class="block truncate text-[0.8rem] text-faint">{{ c.candidate.jobTitle }} · {{ c.candidate.applicantNo }}</span>
                </span>
                <select v-if="auth.isAdmin" class="input h-8 w-[104px] shrink-0 px-2 text-[0.84rem] text-sub" :aria-label="`${c.candidate.name} 방 고르기`" :disabled="busy" @change="placeFromList(c, $event)">
                  <option value="">방 고르기</option>
                  <option v-for="r in roomsOf(c.type)" :key="r.id" :value="r.id">{{ dayLabel(r.date) }} · {{ r.roomCode }} · {{ r.roomName }}</option>
                </select>
              </li>
            </ul>
          </div>
        </template>

        <EmptyState v-else title="방을 골라 주세요" hint="표의 칸을 누르면 그 방의 면접위원과 지원자 순서가 여기에 나옵니다.">
          <template #icon><DoorOpen :size="22" /></template>
        </EmptyState>
      </aside>
    </div>
  </div>
</template>
