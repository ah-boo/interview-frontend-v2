<script setup>
// 신입 > 면접 일정: 엑셀 파일 2개(지원자 일정, 면접위원)를 올리고, 두 파일을 평가위원조로 이어 본다.
//  - 지원자 일정 파일: 번호, 이름, 접수번호, 부문, 직군, 전공계열, 평가위원조, 평가조(그 조 안의 순번), 면접일자, 시간(오전/오후)
//    (시간 = 오전 · 오후는 조가 아니라 지원자마다의 값이다. 저장하고 엑셀로 돌려주기만 하고 화면에는 내지 않는다. 2026-11-27 사용자 지시)
//  - 면접위원 파일: 번호, 평가위원조, 평가위원번호, 평가위원아이디, 구분, 사번, 이름, 생년월일, 회사명, 부서명, 직급명, 최종로그아웃, 마감여부, 녹스아이디
//    (직급명 칸은 읽지 않고 화면에도 내지 않는다. 2026-11-27 사용자 지시)
// 보기는 셋이다(2026-11-27 사용자 결정). 고른 보기는 주소의 ?view= 에 남긴다(없으면 목록).
//   - 목록(메일함 형태. 2026-11-26 사용자 결정. idea 브랜치의 배치판 A안에서 형태만 가져옴): 맨 위 날짜 띠 → 왼쪽 조 목록 → 오른쪽에 고른 조(면접위원이 위, 지원자가 아래).
//     **여기서 바로 고친다**(GroupEditor.vue. "고치기"로 들어가는 단계가 없다). 면접 당일의 조도 고칠 수 있고, 면접일이 지난 조는 보기만 한다.
//   - 카드(ScheduleCards.vue): 고른 날의 조를 카드로. 보기만 한다.
//   - 현황판(ScheduleBoard.vue): 면접일 × 조 번호의 표로 전체를. 보기만 한다.
// 조가 없는 지원자(지원자 목록에는 있는데 어느 조에도 없다)는 날짜 띠 끝의 "조 없음"에서 따로 보고, 거기서 조에 넣을 수 있다.
// 전체 또는 하루를 올리는 양식과 같은 엑셀로 내려받을 수 있다(ScheduleExportDialog.vue).
// 끌어다 놓아 고치기, 조의 날짜 바꾸기, 조 만들기 · 지우기, "다음 문제로"는 넣지 않았다.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CalendarDays, Download, LayoutGrid, List, Lock, Table2, TriangleAlert, Upload, UserCheck, UserX, Users } from 'lucide-vue-next'
import NewGradHead from './NewGradHead.vue'
import ExcelUploadDialog from './ExcelUploadDialog.vue'
import GroupEditor from './GroupEditor.vue'
import ScheduleCards from './ScheduleCards.vue'
import ScheduleBoard from './ScheduleBoard.vue'
import ScheduleExportDialog from './ScheduleExportDialog.vue'
import LegacyRoomPlan from './legacy/LegacyRoomPlan.vue'
import LegacyCalendar from './legacy/LegacyCalendar.vue'
import { createLegacyStore } from './legacy/legacy-store.js'
import EmptyState from '@/components/EmptyState.vue'
import SearchBox from '@/components/SearchBox.vue'
import StatStrip from '@/components/StatStrip.vue'
import { newGradApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm, todayYmd } from '@/lib/format.js'

const ui = useUi()
const route = useRoute()
const router = useRouter()
const files = ref(null) // { items[{ kind, name, upload }] }
const data = ref({ items: [], unassigned: [], summary: null })
const loaded = ref(false)
const q = ref('')
const date = ref(null) // 고른 면접일('' = 면접일 없음)
const code = ref('') // 고른 평가위원조
const noGroup = ref(false) // 날짜 띠에서 "조 없음"(조가 없는 지원자)을 골랐는가
const dialog = ref(false)
const exporting = ref(false) // 엑셀 내려받기 팝업
const assigning = ref(false) // 조가 없는 지원자를 조에 넣는 중

// 보기: 목록 / 카드 / 현황판
const VIEWS = [{ key: 'list', label: '목록', icon: List }, { key: 'cards', label: '카드', icon: LayoutGrid }, { key: 'board', label: '현황판', icon: Table2 }]
const view = computed(() => (VIEWS.some((v) => v.key === route.query.view) ? String(route.query.view) : 'list'))
// 견주어 볼 화면(머리의 "현재 · 이전" 단추. NewGradHead.vue): '' = 지금 화면, rooms = 이전에 만든 방 배치, calendar = 이전에 만든 일정 달력
const LEGACY = { rooms: LegacyRoomPlan, calendar: LegacyCalendar }
const plan = computed(() => (Object.hasOwn(LEGACY, route.query.plan) ? String(route.query.plan) : ''))
// 이전 화면은 지금의 일정을 이전 모양으로 바꾼 것을 본다. 일정을 다시 읽으면 새로 만든다(이전 화면에서 고친 것은 버린다)
const legacyStore = computed(() => createLegacyStore(data.value, todayYmd()))
const setView = (v) => router.replace({ query: { ...route.query, view: v === 'list' ? undefined : v } })

const KEYWORDS = { APPLICANT: ['지원자'], INTERVIEWER: ['면접위원', '평가위원', '면접관', '위원'] }
const kinds = computed(() => (files.value?.items || []).map((t) => ({ key: t.kind, name: t.name, keywords: KEYWORDS[t.kind] || [t.name], existing: t.upload })))

// 같은 날 두 조 이상에 든 면접위원: 면접일 → (사번 → 그 사람이 든 조들)
const memberGroups = computed(() => {
  const byDate = new Map()
  data.value.items.forEach((g) => {
    if (!g.date) return
    if (!byDate.has(g.date)) byDate.set(g.date, new Map())
    const m = byDate.get(g.date)
    g.interviewers.forEach((x) => m.set(x.employeeNo, [...(m.get(x.employeeNo) || []), g.groupCode]))
  })
  return byDate
})
/** 그 조의 그 면접위원이 같은 날 들어 있는 다른 조들 */
const dupCodes = (g, m) => (memberGroups.value.get(g.date)?.get(m.employeeNo) || []).filter((c) => c !== g.groupCode)

// 조마다 확인할 것. 가장 급한 것 하나만 보여 준다
function checkOf(g) {
  if (!g.applicants.length) return { label: '지원자 없음', tone: 'warn' }
  if (!g.interviewers.length) return { label: '면접위원 없음', tone: 'bad' }
  const unknown = g.applicants.filter((a) => !a.known).length
  if (unknown) return { label: `목록에 없는 지원자 ${unknown}명`, tone: 'warn' }
  const dup = g.interviewers.filter((m) => dupCodes(g, m).length).length
  if (dup) return { label: `겹친 면접위원 ${dup}명`, tone: 'warn' }
  return { label: '준비됨', tone: 'ok' }
}
const isOk = (g) => checkOf(g).tone === 'ok'
// 점의 색(색 이름을 글자로 조립하면 Tailwind가 클래스를 만들지 못한다)
const DOT = { ok: 'bg-ok', warn: 'bg-warn', bad: 'bg-bad' }

async function reload() {
  try {
    const [f, s] = await Promise.all([newGradApi.scheduleFiles(), newGradApi.schedule()])
    files.value = f
    data.value = s
  } catch (e) {
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
onMounted(reload)

const uploadedCount = computed(() => (files.value?.items || []).filter((t) => t.upload).length)
// 올린 뒤 화면에서 고친 기록(두 파일 가운데 나중 것)
const edited = computed(() => (files.value?.items || []).map((t) => t.upload).filter((u) => u?.edits).sort((a, b) => String(b.editedAt).localeCompare(String(a.editedAt)))[0] || null)
// 면접일이 지난 조는 세지 않는다(고칠 수 없다. 현황판의 "확인할 것"과 같은 기준)
const problems = computed(() => data.value.items.filter((g) => !g.locked && !isOk(g)).length)
const unassigned = computed(() => data.value.unassigned || [])
const stats = computed(() => {
  const s = data.value.summary
  if (!s?.groups) return []
  return [
    { label: '면접일', value: s.days, unit: '일' },
    { label: '조', value: s.groups, unit: '개' },
    { label: '지원자', value: s.applicants, unit: '명' },
    { label: '면접위원', value: s.interviewers, unit: '명' },
    { label: '확인 필요', value: problems.value, unit: '개 조', tone: problems.value ? 'text-bad' : '' },
    { label: '조가 없는 지원자', value: unassigned.value.length, unit: '명', tone: unassigned.value.length ? 'text-warn' : '' },
  ]
})

// 날짜 띠: 면접일마다 하나. 평가위원조의 글자(A, B …)와 그날 확인할 조의 수를 함께 보여 준다
const days = computed(() => {
  const map = new Map()
  data.value.items.forEach((g) => {
    const key = g.date || ''
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(g)
  })
  return [...map.entries()].map(([d, groups]) => ({
    date: d, groups,
    letters: [...new Set(groups.map((g) => g.groupCode.replace(/[0-9]+$/, '')))].join(' · '),
    problems: groups.filter((g) => !isOk(g)).length,
  }))
})
const day = computed(() => days.value.find((d) => d.date === date.value) || null)

// 왼쪽 조 목록: 고른 날의 조를 확인 필요 → 준비됨 순서로. 검색은 조 이름 · 지원자 이름 · 접수번호 · 면접위원 이름
const textOf = (g) => [g.groupCode, ...g.applicants.map((a) => `${a.name} ${a.applicantNo}`), ...g.interviewers.map((m) => m.name)].join(' ').toLowerCase()
const shown = computed(() => {
  const k = q.value.trim().toLowerCase()
  return (day.value?.groups || []).filter((g) => !k || textOf(g).includes(k))
})
const sections = computed(() => [
  { title: '확인 필요', groups: shown.value.filter((g) => !isOk(g)) },
  { title: '준비됨', groups: shown.value.filter(isOk) },
].filter((s) => s.groups.length))
const group = computed(() => (day.value?.groups || []).find((g) => g.groupCode === code.value) || null)

// 날을 고르면 그날에서 먼저 볼 조를 고른다: 확인할 조가 있으면 그 첫 조, 없으면 첫 조
function pickDay(d) {
  noGroup.value = false
  date.value = d
  q.value = '' // 날을 바꾸면 검색을 지운다(앞의 날에서 찾던 말이 남아 조가 안 보이는 일을 막는다)
  const groups = days.value.find((x) => x.date === d)?.groups || []
  code.value = (groups.find((g) => !isOk(g)) || groups[0])?.groupCode || ''
}
// 처음 읽었거나 다시 올린 뒤: 고른 날 · 조가 없어졌으면 다시 고른다
watch(days, (list) => {
  if (!list.length) {
    date.value = null
    code.value = ''
  } else if (!list.some((d) => d.date === date.value)) pickDay((list.find((d) => !d.groups[0]?.locked) || list[list.length - 1]).date) // 처음에는 오늘이나 가장 가까운 앞날(지난 날이 아닌 첫 면접일)을 고른다
  else if (!list.find((d) => d.date === date.value).groups.some((g) => g.groupCode === code.value)) pickDay(date.value)
})
// 조가 없는 지원자가 모두 없어지면 "조 없음"에서 나온다
watch(unassigned, (list) => !list.length && (noGroup.value = false))

/** 카드 · 현황판에서 조를 누르면 목록 보기에서 그 조를 연다 */
function openGroup(d, c) {
  if (d !== date.value || noGroup.value) pickDay(d)
  code.value = c
  setView('list')
}
function showNoGroup() {
  noGroup.value = true
  if (view.value === 'board') setView('list')
}

/** 조를 고친 뒤(GroupEditor 가 바로 저장한다): 다시 읽고 알린다 */
async function saved(message) {
  await reload()
  ui.toast(message, 'ok')
}

// 조가 없는 지원자를 조에 넣는다(그 조의 맨 아래 순번). 넣을 수 있는 조: 면접일이 지나지 않은 조
const openGroups = computed(() => days.value.filter((d) => !d.groups[0]?.locked).map((d) => ({ date: d.date, groups: d.groups })))
async function assign(a, groupCode, el) {
  const g = data.value.items.find((x) => x.groupCode === groupCode)
  if (!g || assigning.value) return
  assigning.value = true
  try {
    await newGradApi.saveScheduleGroup(groupCode, { interviewers: g.interviewers.map((m) => ({ employeeNo: m.employeeNo })), applicants: [...g.applicants.map((x) => x.applicantNo), a.applicantNo] })
    await reload()
    ui.toast(`${a.name} 지원자를 ${groupCode} 조에 넣었습니다(${g.applicants.length + 1}번).`, 'ok')
  } catch (e) {
    ui.fail(e)
    if (el) el.value = '' // 넣지 못했으면 고른 조를 되돌린다
  } finally {
    assigning.value = false
  }
}

const upload = (kind, file) => newGradApi.uploadScheduleFile(kind, file)
function uploaded({ ok = 1, failed = 0 } = {}) {
  reload()
  if (failed) ui.toast(`일정 파일 ${ok}개를 올렸고 ${failed}개는 올리지 못했습니다. 팝업에서 다시 올릴 수 있습니다. 목록을 새로 읽었습니다.`)
  else ui.toast('일정 파일을 올렸습니다. 목록을 새로 읽었습니다.', 'ok')
}
</script>

<template>
  <div class="space-y-4">
    <NewGradHead tab="schedule">
      <template #actions>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <button class="btn" :disabled="!days.length" title="전체 또는 하루의 면접 일정을 올리는 양식과 같은 엑셀로 받습니다" @click="exporting = true"><Download :size="16" />엑셀 내려받기</button>
          <button class="btn" :class="{ 'btn-primary': loaded && !uploadedCount }" :disabled="!files" @click="dialog = true"><Upload :size="16" />일정 파일 올리기</button>
        </div>
      </template>
    </NewGradHead>

    <template v-if="plan">
      <p class="flex gap-2 rounded-md bg-sunken px-4 py-2.5 text-[0.86rem] leading-snug text-sub">
        <TriangleAlert :size="15" class="mt-0.5 shrink-0 text-warn" />
        <span>이전에 만든 화면입니다(비교용). 지금 올라와 있는 일정을 이전 화면의 모양으로 바꿔 보여 줍니다. 조 하나를 임원 방과 직무 방으로 나눴고, 호실과 면접 시각은 지금 데이터에 없어 임의로 붙였습니다. 여기서 고친 것은 저장되지 않습니다.</span>
      </p>
      <div v-if="!loaded" class="h-64 animate-pulse rounded-lg bg-sunken" />
      <component :is="LEGACY[plan]" v-else :store="legacyStore" />
    </template>

    <StatStrip v-if="!plan && stats.length" :items="stats" />

    <section v-if="!plan" class="card min-w-0">
      <!-- 올린 파일 한 줄 + 보기 바꾸기 -->
      <div v-if="files" class="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-line px-4 py-2.5 text-[0.86rem]">
        <span v-for="t in files.items" :key="t.kind" class="whitespace-nowrap" :title="t.upload ? `${t.upload.fileName} · ${t.upload.uploadedBy}` : ''">
          <span class="font-semibold" :class="t.upload ? '' : 'text-faint'">{{ t.name }} 파일</span>
          <span v-if="t.upload" class="ml-1.5 tabular-nums text-sub">{{ t.upload.rows }}행 · {{ mdhm(t.upload.uploadedAt) }}</span>
          <span v-else class="ml-1.5 text-faint">올리지 않음</span>
        </span>
        <span v-if="data.summary?.interviewers" class="whitespace-nowrap" title="면접위원 파일에 든 사람은 저절로 면접위원으로 추가되고 권한을 받습니다. 만료일은 각자 마지막 면접일 + 3일이고, 그다음 날 0시에 회수됩니다"><span class="font-semibold">면접위원 권한</span> <span class="tabular-nums text-sub">{{ data.summary.interviewers }}명 · 각자 마지막 면접일 + 3일까지</span></span>
        <span v-if="uploadedCount === 1" class="flex items-center gap-1.5 text-warn"><TriangleAlert :size="15" />파일 1개를 아직 올리지 않았습니다</span>
        <span v-if="data.summary?.unknownApplicants" class="flex items-center gap-1.5 text-warn"><TriangleAlert :size="15" />지원자 목록에 없는 접수번호 {{ data.summary.unknownApplicants }}명</span>
        <span v-if="edited" class="whitespace-nowrap text-sub" title="일정 파일을 올린 뒤 이 화면에서 고친 횟수입니다"><span class="font-semibold">화면에서 고침</span> <span class="tabular-nums">{{ edited.edits }}번 · {{ mdhm(edited.editedAt) }} · {{ edited.editedBy }}</span></span>
        <span v-if="days.length" class="ml-auto flex items-center gap-0.5 rounded-md bg-sunken p-1" role="radiogroup" aria-label="보기">
          <button v-for="v in VIEWS" :key="v.key" type="button" role="radio" :aria-checked="view === v.key" class="flex h-7 items-center gap-1.5 rounded px-2.5 text-[0.86rem] font-semibold transition" :class="view === v.key ? 'bg-surface text-ink shadow-card' : 'text-sub hover:text-ink'" @click="setView(v.key)"><component :is="v.icon" :size="14" />{{ v.label }}</button>
        </span>
      </div>

      <template v-if="days.length">
        <!-- 현황판: 전체를 표로 본다(보기만) -->
        <ScheduleBoard v-if="view === 'board'" :days="days" :check="checkOf" :dup-codes="dupCodes" :unassigned="unassigned" @open="openGroup" @unassigned="showNoGroup" />

        <template v-else>
          <!-- 날짜 띠. 끝에 "조 없음"(조가 없는 지원자가 있을 때) -->
          <div class="flex flex-wrap items-center gap-1.5 border-b border-line px-3 py-2.5" role="tablist" aria-label="면접일">
            <button
              v-for="d in days"
              :key="d.date || 'none'"
              type="button"
              class="btn btn-sm gap-1.5"
              :class="!noGroup && d.date === date ? 'border-brand text-brand' : ''"
              role="tab"
              :aria-selected="!noGroup && d.date === date"
              :title="d.groups[0]?.locked ? '면접일이 지나 고칠 수 없습니다' : ''"
              @click="pickDay(d.date)"
            >
              <Lock v-if="d.groups[0]?.locked" :size="13" class="text-faint" aria-label="지난 면접일" />
              <span class="tabular-nums">{{ d.date ? md(d.date) : '면접일 없음' }}</span>
              <span class="font-normal">· {{ d.letters }}조</span>
              <span v-if="d.problems" class="badge tone-warn">확인 {{ d.problems }}</span>
              <span v-else class="h-1.5 w-1.5 rounded-full bg-ok" title="모두 준비됨" />
            </button>
            <button v-if="unassigned.length" type="button" class="btn btn-sm gap-1.5" :class="noGroup ? 'border-brand text-brand' : ''" role="tab" :aria-selected="noGroup" title="지원자 목록에는 있는데 어느 조에도 들어 있지 않은 지원자" @click="noGroup = true">
              <UserX :size="14" class="text-warn" />조 없음<span class="badge tone-warn tabular-nums">{{ unassigned.length }}명</span>
            </button>
          </div>

          <!-- 조가 없는 지원자 -->
          <div v-if="noGroup">
            <div class="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <h2 class="flex items-center gap-2 text-[1.15rem] font-bold"><UserX :size="18" class="text-warn" />조가 없는 지원자</h2>
              <span class="badge tone-warn tabular-nums">{{ unassigned.length }}명</span>
              <span class="text-[0.88rem] text-sub">지원자 목록에는 있는데 어느 조에도 들어 있지 않습니다. 줄 끝에서 조를 고르면 그 조의 맨 아래 순번에 들어갑니다.</span>
            </div>
            <table class="w-full">
              <thead>
                <tr class="border-b border-line">
                  <th class="th w-[190px] whitespace-nowrap">지원자</th>
                  <th class="th w-[200px] whitespace-nowrap">지원 직군</th>
                  <th class="th whitespace-nowrap">전공계열 · 부문</th>
                  <th class="th w-[220px] whitespace-nowrap">넣을 조</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in unassigned" :key="a.applicantNo" class="row-line">
                  <td class="td"><span class="block whitespace-nowrap font-semibold">{{ a.name }}</span><span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span></td>
                  <td class="td">{{ a.jobCategory }}</td>
                  <td class="td text-sub">{{ a.majorField }} · {{ a.applyDivision }}</td>
                  <td class="td">
                    <select class="input h-8 text-[0.88rem]" :aria-label="`${a.name} 지원자를 넣을 조`" :disabled="assigning" @change="assign(a, $event.target.value, $event.target)">
                      <option value="" selected>조 고르기</option>
                      <optgroup v-for="d in openGroups" :key="d.date || 'none'" :label="d.date ? md(d.date) : '면접일 없음'">
                        <option v-for="g in d.groups" :key="g.groupCode" :value="g.groupCode">{{ g.groupCode }} 조 · 지원자 {{ g.applicants.length }}명</option>
                      </optgroup>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <!-- 카드: 고른 날의 조를 카드로(보기만) -->
          <ScheduleCards v-else-if="view === 'cards'" :groups="day?.groups || []" :check="checkOf" :dup-codes="dupCodes" @open="(c) => openGroup(date, c)" />

          <!-- 목록: 왼쪽 조 목록 → 오른쪽 고른 조. 여기서 바로 고친다 -->
          <div v-else class="grid lg:grid-cols-[290px_minmax(0,1fr)]">
            <div class="border-b border-line lg:border-b-0 lg:border-r">
              <div class="border-b border-line px-3 py-2.5"><SearchBox v-model="q" placeholder="조, 지원자, 면접위원" style="width: 100%" /></div>
              <template v-if="sections.length">
                <div v-for="s in sections" :key="s.title">
                  <p class="px-3 pb-1 pt-3 text-[0.78rem] font-semibold text-faint">{{ s.title }} {{ s.groups.length }}조</p>
                  <ul>
                    <li v-for="g in s.groups" :key="g.groupCode">
                      <button
                        type="button"
                        class="flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors hover:bg-sunken/70"
                        :class="g.groupCode === code ? 'bg-sunken' : ''"
                        :aria-current="g.groupCode === code ? 'true' : undefined"
                        @click="code = g.groupCode"
                      >
                        <span class="h-1.5 w-1.5 shrink-0 rounded-full" :class="DOT[checkOf(g).tone]" />
                        <span class="w-10 shrink-0 font-bold tabular-nums">{{ g.groupCode }}</span>
                        <span class="min-w-0 flex-1 truncate text-[0.84rem] tabular-nums text-faint">지원자 {{ g.applicants.length }} · 면접위원 {{ g.interviewers.length }}</span>
                      </button>
                    </li>
                  </ul>
                </div>
              </template>
              <p v-else class="px-3 py-6 text-center text-[0.9rem] text-sub">찾는 조가 없습니다.</p>
            </div>

            <!-- 오른쪽: 고른 조 -->
            <div v-if="group" class="min-w-0">
              <div class="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
                <h2 class="text-[1.15rem] font-bold tabular-nums">{{ group.groupCode }} 조</h2>
                <span class="badge" :class="`tone-${checkOf(group).tone}`">{{ checkOf(group).label }}</span>
                <span class="text-[0.9rem] tabular-nums text-sub">{{ group.date ? md(group.date) : '면접일 없음' }}</span>
                <span v-if="group.locked" class="ml-auto flex items-center gap-1.5 text-[0.86rem] font-semibold text-faint"><Lock :size="14" />면접일이 지나 고칠 수 없습니다</span>
                <span v-else class="ml-auto text-[0.84rem] text-faint">누르면 바로 저장됩니다</span>
              </div>

              <!-- 고칠 수 있는 조: 그 자리에서 바로 고친다 -->
              <GroupEditor v-if="!group.locked" :group="group" :dup-codes="(m) => dupCodes(group, m)" :unassigned="unassigned" :after-save="saved" />

              <!-- 면접일이 지난 조: 보기만 -->
              <template v-else>
                <div class="border-b border-line px-4 py-3">
                  <p class="mb-1 flex items-center gap-2 text-[0.86rem] font-semibold text-sub"><UserCheck :size="15" />면접위원 {{ group.interviewers.length }}명</p>
                  <ul v-if="group.interviewers.length">
                    <li v-for="m in group.interviewers" :key="m.employeeNo" class="row-line flex items-center gap-3 py-2">
                      <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-bold text-sub">{{ m.name.slice(0, 1) }}</span>
                      <span class="min-w-0 flex-1">
                        <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ m.name }}</span><span class="text-[0.84rem] tabular-nums text-faint">{{ m.employeeNo }}</span></span>
                        <span class="block truncate text-[0.84rem] text-sub">{{ m.department }}<template v-if="m.knoxId"> · Knox {{ m.knoxId }}</template></span>
                      </span>
                    </li>
                  </ul>
                  <p v-else class="py-3 text-[0.9rem] text-faint">이 조에 면접위원이 없습니다.</p>
                </div>
                <div class="px-4 py-3">
                  <p class="mb-1 flex items-center gap-2 text-[0.86rem] font-semibold text-sub"><Users :size="15" />지원자 {{ group.applicants.length }}명 <span class="font-normal text-faint">순번대로</span></p>
                  <ol v-if="group.applicants.length">
                    <li v-for="a in group.applicants" :key="a.applicantNo" class="row-line flex items-center gap-3 py-2">
                      <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-semibold tabular-nums text-sub">{{ a.order }}</span>
                      <span class="min-w-0 flex-1">
                        <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ a.name }}</span><span class="text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span></span>
                        <span class="block truncate text-[0.84rem] text-sub">{{ a.jobCategory }} · {{ a.majorField }} · {{ a.applyDivision }}</span>
                      </span>
                      <span v-if="!a.known" class="badge tone-warn shrink-0">지원자 목록에 없음</span>
                    </li>
                  </ol>
                  <p v-else class="py-3 text-[0.9rem] text-faint">이 조에 지원자가 없습니다.</p>
                </div>
              </template>
            </div>
            <EmptyState v-else title="조를 골라 주세요" hint="왼쪽에서 조를 누르면 지원자와 면접위원이 보입니다.">
              <template #icon><CalendarDays :size="22" /></template>
            </EmptyState>
          </div>
        </template>

        <p class="border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">두 파일에서 평가위원조가 같은 줄을 한 조로 묶었습니다. 평가위원조의 글자는 면접일마다 다릅니다(첫날 A, 다음 날 B …). ‘목록’ 보기에서 조를 고르면 면접위원과 지원자를 바로 고칠 수 있고, 누를 때마다 저장됩니다. 면접 당일의 조도 고칠 수 있고, 면접일이 지난 조는 고칠 수 없습니다. ‘카드’와 ‘현황판’은 보기만 합니다. 일정 파일을 다시 올리면 화면에서 고친 내용이 새 파일의 내용으로 바뀌니, 먼저 엑셀로 내려받아 두세요.</p>
      </template>

      <EmptyState v-else-if="loaded" title="등록된 면접 일정이 없습니다" hint="일정 파일 올리기를 눌러 지원자 일정 파일과 면접위원 파일을 올려 주세요.">
        <template #icon><CalendarDays :size="22" /></template>
        <button type="button" class="btn btn-primary" @click="dialog = true"><Upload :size="16" />일정 파일 올리기</button>
      </EmptyState>
    </section>

    <ExcelUploadDialog
      v-if="dialog"
      title="일정 파일 올리기"
      :kinds="kinds"
      hint="파일 2개를 한 번에 고를 수 있습니다 · 지원자 일정 파일과 면접위원 파일 · 첫 행은 열 이름"
      :notes="['두 파일은 평가위원조로 이어집니다. 평가위원조가 같은 지원자와 면접위원이 한 조가 됩니다.', '지원자 일정 파일의 접수번호로 지원자 목록의 지원자를 찾습니다.', '같은 파일을 다시 올리면 그 파일의 내용 전체가 새로 바뀝니다. 화면에서 고친 내용도 새 파일의 내용으로 바뀝니다.']"
      :upload="upload"
      @uploaded="uploaded"
      @close="dialog = false"
    />
    <ScheduleExportDialog v-if="exporting" :days="days" :date="date || ''" :files="files.items" @close="exporting = false" />
  </div>
</template>
