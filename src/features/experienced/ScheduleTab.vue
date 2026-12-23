<script setup>
// 2026-12-18 사용자 지시: 장소(회의실)는 화면에서 뺐다. 받은 채용 시스템 DB 에 회의실 장소가 없어 받아 올 수 없다.
// 2026-12-18 사용자 지시 "면접방에서 어떤 면접위원이 참여했는지": 면접위원 칩에 참석 표시(체크. 도움말 "참석")를 붙인다(interviewers[].attended. API 명세 11.2). 열을 더하지 않는다.
// 경력 > 면접 일정: 지원자 정보를 가져올 때 채용 시스템에서 함께 들어온 면접 일정을 날짜별로 본다. 보기만 한다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 채용 시즌 상세 > 일정 관리 탭(경력). 개발팀 원본에 없는 화면이라 모양을 보고 새로 썼다.
// 바꾼 것:
//   - 따로 된 "일정 다시 가져오기"가 없다. 지원자 정보를 가져오면 일정이 함께 들어온다(2026-11-27 사용자 말).
//   - 질문 상태 열과 "3일 안에 질문이 준비되지 않은 면접" 경고를 뺐다. 질문 확인은 지원자 · 질문 탭에서 한다.
//   - 줄을 눌러도 열리는 것이 없다(지원자 팝업은 지원자 · 질문 탭에 있다). 지원부서 고르기는 넣었다가 뺐다(2026-11-27 사용자 지시).
//   - 들어오면 오늘 날짜 탭이 골라져 있다. 오늘 면접이 없으면 전체(2026-11-27 사용자 지시)이고, 그때는 오늘 뒤의 첫 면접일로 내려가 있다(2026-11-30).
//     2026-12-07: 전체는 모든 면접을 한 번에 읽어 느리므로, 오늘 면접이 없으면 오늘 뒤의 첫 면접일 탭을 고른다(없으면 마지막 지난 면접일). 전체는 직접 고를 수 있다.
//   - 시간이 지났는데 열리지 않은 면접은 상태 칸에 "지남 · 열리지 않음"으로 적는다(2026-11-30 사용자 결정. 상태는 바꾸지 않는다).
// 면접 일정의 값(면접일, 시간, 면접위원)은 받은 경력 DB 구조에 없는 제안 값이다(api/index.js 의 experiencedApi.schedule).
// 2026-11-29 사용자 지시: (1) 읽지 못했으면 빈 카드 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
//   (2) 1366 화면에서는 오른쪽 카드가 목록 아래로 내려가 "일정이 없는 지원자" 명단과 "마지막으로 가져온 때"가 첫 화면에 없었다. 명단을 위쪽 경고 줄 아래에도 적고(1400px 미만에서만), 가져온 때는 숫자 줄에 적는다.
// [디자인 시안 2026-11-29] 숫자 줄을 작은 한 줄로 낮추고, 손볼 것(일정이 없는 지원자, 면접 종류 확인)만 왼쪽 세로선으로 따로 적었다. 목록은 시작 시각을 굵게 하고 날짜 묶음의 머리를 선과 여백으로 바꿨으며, 오늘 묶음에는 지금 시각을 줄로 표시한다. 동작과 데이터는 그대로다.
// 2026-12-05 새 DB 구상(API 명세 11.2 의 matchStatus): 가져올 때 지원자의 유형 + 면접 종류 코드로 면접 종류를 맞춘다. 맞추지 못한 일정(겹침 · 없는 면접 종류 · 유형 없음 · 없는 지원자)은
//   줄은 보이지만 면접이 만들어지지 않아 면접위원에게 보이지 않는다. 면접 칸에 배지로 적고, 마지막 가져오기 때의 건수(lastSync.scheduleAlerts)를 위쪽 손볼 것에 적는다.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CalendarCheck, CalendarDays, CircleCheckBig, CircleOff, ShieldCheck, TriangleAlert, UserX } from 'lucide-vue-next'
import ExperiencedHead from './ExperiencedHead.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import NameChips from '@/components/NameChips.vue'
import Pager from '@/components/Pager.vue'
import SearchBox from '@/components/SearchBox.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { experiencedApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePageLimit } from '@/lib/page.js'
import { hm, md, mdhm, todayYmd } from '@/lib/format.js'
import { APPLICANT_TYPE, INTERVIEW_STATUS, SCHEDULE_MATCH, kindName, labelOf, sortKinds, toneOf } from '@/lib/labels.js'


const ui = useUi()
const route = useRoute()
const router = useRouter()
const data = ref(null) // { items, days[{ date, count }], total, matched, page, size, byType, unscheduled, applicantCount, lastSync, interviewerCount, dayCount(전체 면접일 수) }
const today = todayYmd()
const q = ref(String(route.query.applicant || '')) // 지원자 탭의 "상세 보기"가 지원자ID를 넘긴다(2026-12-17: 이름 대신)
// 읽은 뒤 주소에서 지운다(새로 고침 · 뒤로 가기에 남지 않게)
if (route.query.applicant) {
  const rest = { ...route.query }
  delete rest.applicant
  router.replace({ query: rest })
}
const date = ref(today) // 처음에는 오늘. 오늘 면접이 없으면 아래 load 가 다음 면접일로 돌린다
const failed = ref(false) // 일정을 읽지 못했다
// 위쪽에 적는 "일정이 없는 지원자" 명단: 처음에는 8명까지
const UNSCHEDULED_MAX = 8
const unscheduledOpen = ref(false)
// 일정은 쪽으로 받는다(2026-12-07. "전체"가 일정 수천 건을 한 번에 받지 않게). 날짜를 고른 때도 같다
const page = ref(0)
const SIZE = 100

// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function load() {
  const my = ++listSeq
  const r = await experiencedApi.schedule({ q: q.value.trim(), date: date.value, page: page.value, size: SIZE })
  if (my !== listSeq) return
  data.value = r
  // 고른 날이 없으면: 처음 열 때(오늘 면접이 없음)는 오늘 뒤의 첫 면접일, 그런 날이 없으면 마지막 지난 면접일로 간다(2026-12-07. days 는 날짜와 상관없이 모든 면접일을 준다).
  // 거른 뒤에 고른 날이 없어졌으면 전체로 돌아간다
  if (date.value && !r.days.some((d) => d.date === date.value)) {
    const days = r.days.map((d) => d.date)
    date.value = opened ? '' : days.find((d) => d > today) || days[days.length - 1] || ''
  }
  opened = true
}
// 처음 읽기가 끝났는가
let opened = false
const read = () =>
  load()
    .then(() => (failed.value = false))
    .catch((e) => {
      failed.value = true
      ui.fail(e)
    })
onMounted(read)
// 검색어 · 날짜가 바뀌면 첫 쪽부터(쪽이 바뀌면 아래 watch 가 읽는다)
watch([q, date], () => (page.value === 0 ? read() : (page.value = 0)))
watch(page, read)
usePageLimit(page, SIZE, () => data.value?.matched)

// 면접 일정 받기는 지원자 정보 받기와 따로 돈다(2026-12-17): 일정 화면은 면접 일정 받기의 기록만 쓴다.
// 일정을 받은 적이 없으면 지원자 정보를 받은 때를 대신 보이지 않고 "가져온 면접 일정이 없습니다"로 둔다
const lastSchedule = computed(() => data.value?.lastScheduleSync ?? null)
const synced = computed(() => !!lastSchedule.value)
const filtered = computed(() => !!q.value.trim() || !!date.value)
// 날짜 글자("2026-11-30")를 그날의 시각으로 바꿔 요일을 얻는다
const dayLabel = (d) => md(`${d}T00:00:00`)
const longDay = (d) => {
  const x = new Date(`${d}T00:00:00`)
  return `${x.getMonth() + 1}월 ${x.getDate()}일 (${'일월화수목금토'[x.getDay()]})`
}
const dayTabs = computed(() => [{ value: '', label: '전체' }, ...(data.value?.days || []).map((d) => ({ value: d.date, label: d.date === today ? `${dayLabel(d.date)} 오늘` : dayLabel(d.date) }))])
// 날짜마다 묶는다(서버가 날짜 · 시각 순으로 준다)
const groups = computed(() => {
  const map = new Map()
  ;(data.value?.items || []).forEach((x) => {
    if (!map.has(x.date)) map.set(x.date, [])
    map.get(x.date).push(x)
  })
  return [...map.entries()].map(([d, items]) => ({ date: d, items }))
})
// 위쪽의 작은 숫자 줄. 일정이 없는 지원자는 그 왼쪽에 손볼 것으로 따로 적는다
const stats = computed(() => [
  { label: '면접 일정', value: data.value?.total ?? 0, unit: '건' },
  { label: '면접일', value: data.value?.dayCount ?? 0, unit: '일' },
  ...(lastSchedule.value ? [{ label: '마지막으로 가져온 때', value: mdhm(lastSchedule.value.at), unit: '' }] : []),
])
// ---- 지금 시각 줄: 오늘 묶음에서 아직 시작 시각이 안 된 첫 면접 앞에 그린다. 첫 면접 전이거나 모두 지났으면 그리지 않는다 ----
const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 30000)
onBeforeUnmount(() => clearInterval(clock))
const nowIso = computed(() => new Date(now.value).toISOString())
// 지났는데 열리지 않은 면접: 상태가 아직 "예정"인데 끝나는 시각이 지났다(2026-11-30 사용자 결정). 상태를 바꾸지는 않고 표시만 한다(취소인지 미뤄졌는지 시스템이 알 수 없다)
// 2026-12-07: 줄마다 시각을 계산하지 않고 한 번에 번호 묶음(Set)을 만든다. 들어 있는 것이 같으면 앞의 묶음을 그대로 돌려준다
let lastMissed = new Set()
const missedIds = computed(() => {
  const s = new Set()
  ;(data.value?.items || []).forEach((x) => {
    if (x.status === 'SCHEDULED' && new Date(`${x.date}T${x.endTime || '23:59'}:00`).getTime() < now.value) s.add(x.interviewId)
  })
  if (s.size === lastMissed.size && [...s].every((id) => lastMissed.has(id))) return lastMissed
  return (lastMissed = s)
})
const nowBefore = computed(() => {
  const items = groups.value.find((g) => g.date === today)?.items || []
  const at = items.findIndex((x) => new Date(x.scheduledAt) > now.value)
  return at > 0 ? items[at].interviewId : null
})
// 면접 종류에 맞추지 못한 일정인가(matchStatus 가 없는 응답은 맞춘 것으로 본다)
const unmatched = (x) => !!x.matchStatus && x.matchStatus !== 'MATCHED'
// 마지막 가져오기가 끝났을 때 맞추지 못한 일정의 수
const alerts = computed(() => lastSchedule.value?.scheduleAlerts || 0)
// 줄의 왼쪽 세로선: 손볼 것(맞추지 못한 일정 · 면접 종류 확인)이 먼저, 그다음 진행 중
const lineOf = (x) => (unmatched(x) || x.kindMissing ? 'border-bad' : x.status === 'IN_PROGRESS' ? 'border-live' : 'border-transparent')
const typeLabel = (t) => (t ? labelOf(APPLICANT_TYPE, t) : '유형 없음')
</script>

<template>
  <div class="space-y-4">
    <ExperiencedHead tab="schedule" />

    <!-- 손볼 것만 왼쪽 세로선으로 적고, 숫자는 작은 한 줄. 이 화면에서 먼저 보이는 것은 아래의 시각 줄이다 -->
    <div v-if="synced" class="flex flex-wrap items-start justify-between gap-x-8 gap-y-2">
      <div v-if="data.unscheduled.length || data.kindMissing || alerts" class="min-w-0 border-l-2 border-warn pl-3.5">
        <p class="flex flex-wrap items-baseline gap-x-5 gap-y-1 text-[0.95rem]">
          <span v-if="data.unscheduled.length">일정이 없는 지원자 <b class="text-[1.05rem] tabular-nums text-warn">{{ data.unscheduled.length }}명</b></span>
          <span v-if="data.kindMissing">면접 종류 확인 필요 <b class="text-[1.05rem] tabular-nums text-bad">{{ data.kindMissing }}건</b></span>
          <span v-if="alerts" title="마지막으로 가져왔을 때 면접 종류에 맞추지 못한 일정입니다. 면접이 만들어지지 않아 면접위원에게 보이지 않습니다. 아래 목록의 면접 칸에 까닭이 적혀 있습니다.">맞추지 못한 일정 <b class="text-[1.05rem] tabular-nums text-bad">{{ alerts }}건</b></span>
        </p>
        <!-- 누구인지: 오른쪽 카드가 목록 아래로 내려가는 화면(1400px 미만)에서만 여기에 적는다. 넓은 화면에서는 오른쪽 카드에 있다 -->
        <ul v-if="data.unscheduled.length" class="mt-1 flex flex-wrap items-baseline gap-x-4 gap-y-0.5 text-[0.88rem] min-[1400px]:hidden">
          <li v-for="a in unscheduledOpen ? data.unscheduled : data.unscheduled.slice(0, UNSCHEDULED_MAX)" :key="a.applicantId" class="whitespace-nowrap"><b class="font-semibold">{{ a.name }}</b> <span class="text-[0.82rem] tabular-nums text-faint">{{ a.applicantId }}</span></li>
          <li v-if="data.unscheduled.length > UNSCHEDULED_MAX"><button type="button" class="font-semibold text-brand hover:underline" :aria-expanded="unscheduledOpen" @click="unscheduledOpen = !unscheduledOpen">{{ unscheduledOpen ? '접기' : `${data.unscheduled.length}명 모두 보기` }}</button></li>
        </ul>
      </div>
      <dl class="ml-auto flex flex-wrap gap-y-1">
        <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0 last:pr-0">
          <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums">{{ s.value }}{{ s.unit }}</dd>
        </div>
      </dl>
    </div>

    <div class="grid items-start gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_380px]">
      <section class="card min-w-0">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <SearchBox v-model="q" placeholder="이름 또는 지원자ID" />
          <span v-if="!failed" class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ data?.matched ?? data?.items.length ?? 0 }}건</span>
        </div>
        <!-- 면접일 탭은 날이 많아 도구 줄 아래 한 줄을 따로 쓴다. 넘치면 옆으로 민다 -->
        <div v-if="synced && dayTabs.length > 1" class="overflow-x-auto border-b border-line px-1 pb-px">
          <FilterTabs v-model="date" :options="dayTabs" label="면접일" />
        </div>

        <!-- 읽지 못했으면 빈 카드나 "없습니다"가 아니라 읽지 못했다고 적는다 -->
        <LoadFailed v-if="failed" title="면접 일정을 불러오지 못했습니다" @retry="read" />
        <template v-else-if="groups.length">
          <table class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[124px] whitespace-nowrap border-l-2 border-transparent">시간</th>
                <th class="th w-[150px] whitespace-nowrap">지원자</th>
                <th class="th w-[130px] whitespace-nowrap">면접</th>
                <th class="th whitespace-nowrap">면접위원</th>
                <th class="th w-[90px] whitespace-nowrap">상태</th>
              </tr>
            </thead>
            <tbody v-for="g in groups" :key="g.date">
              <!-- 날짜 묶음의 머리: 색 면 대신 선과 여백. 오늘은 글자로도 적는다 -->
              <tr :id="`exp-day-${g.date}`" class="scroll-mt-20 border-b border-line">
                <td colspan="5" class="border-l-2 border-transparent px-3 pb-1.5 pt-4 text-[0.93rem] font-bold">{{ longDay(g.date) }}<span v-if="g.date === today" class="ml-2 text-[0.84rem] font-semibold text-brand">오늘</span><span class="ml-2 text-[0.84rem] font-semibold tabular-nums text-faint">{{ g.items.length }}건</span></td>
              </tr>
              <template v-for="x in g.items" :key="x.interviewId">
              <tr v-if="x.interviewId === nowBefore" :aria-label="`지금 시각 ${hm(nowIso)}`">
                <td colspan="5" class="border-l-2 border-transparent px-3 py-1">
                  <span class="flex items-center gap-3">
                    <span class="text-[0.84rem] font-bold tabular-nums text-brand">{{ hm(nowIso) }}</span>
                    <span class="h-2 w-2 shrink-0 rounded-full bg-brand" />
                    <span class="h-px flex-1 bg-brand/50" />
                    <span class="text-[0.8rem] font-semibold text-brand">지금</span>
                  </span>
                </td>
              </tr>
              <tr class="row-line" :class="x.status === 'DONE' ? 'opacity-60' : ''">
                <td class="td whitespace-nowrap border-l-2 tabular-nums" :class="lineOf(x)"><b class="text-[1rem]" :class="x.status === 'IN_PROGRESS' ? 'text-live' : ''">{{ x.startTime }}</b><span v-if="x.endTime" class="text-[0.84rem] text-faint"> ~ {{ x.endTime }}</span></td>
                <td class="td">
                  <span class="block whitespace-nowrap font-semibold">{{ x.applicant.name }}</span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ x.applicant.applicantId }}</span>
                </td>
                <td class="td">
                  <span class="block whitespace-nowrap">{{ kindName(x.interviewType, x.interviewTypeName, 'EXPERIENCED') }}</span>
                  <span v-if="unmatched(x)" class="badge mt-0.5" :class="`tone-${toneOf(SCHEDULE_MATCH, x.matchStatus)}`" :title="`${SCHEDULE_MATCH[x.matchStatus]?.tip || ''} 면접이 만들어지지 않아 면접위원에게 보이지 않습니다.`">{{ labelOf(SCHEDULE_MATCH, x.matchStatus, '맞추지 못함') }}</span>
                  <span v-else-if="x.kindMissing" class="badge tone-bad mt-0.5" :title="`면접 종류 코드 ${x.interviewType}와 맞는 면접 종류가 없습니다. 에이전트 관리에서 이 유형에 그 코드의 면접 종류를 추가하거나 사용 여부를 켜 주세요.`">확인 필요</span>
                  <span class="block whitespace-nowrap text-[0.84rem] text-faint">{{ typeLabel(x.applicant.applicantType) }}</span>
                </td>
                <td class="td"><NameChips :names="x.interviewers.map((v) => v.name)" :attended="x.interviewers.map((v) => !!v.attended)" :max="3" empty="면접위원 없음" /></td>
                <td class="td whitespace-nowrap"><span v-if="missedIds.has(x.interviewId)" class="badge tone-warn" title="면접 시간이 지났는데 면접위원이 면접을 시작하지 않았습니다. 미뤄졌거나 취소됐으면 채용 시스템에서 일정을 고친 뒤 지원자 정보를 다시 가져와 주세요.">지남 · 열리지 않음</span><StatusBadge v-else :map="INTERVIEW_STATUS" :value="x.status" /></td>
              </tr>
              </template>
            </tbody>
          </table>
          <Pager v-if="(data?.matched || 0) > SIZE" v-model:page="page" :size="SIZE" :total="data.matched" unit="건" />
          <p class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">면접 일정은 채용 시스템에 등록된 그대로 보여 줍니다. 이 화면에서는 고칠 수 없습니다. 끝난 면접은 흐리게 보이고, AI 리포트와 메일 발송은 AI 리포트 탭에서 봅니다.</p>
        </template>
        <template v-else-if="data">
          <EmptyState v-if="!synced" title="가져온 면접 일정이 없습니다" hint="지원자 · 질문 탭에서 지원자 정보를 가져오면 면접 일정이 함께 들어옵니다.">
            <template #icon><CalendarDays :size="22" /></template>
            <RouterLink :to="{ name: 'experienced' }" class="btn btn-primary">지원자 정보 가져오러 가기</RouterLink>
          </EmptyState>
          <EmptyState v-else-if="filtered" title="찾는 면접 일정이 없습니다" hint="이름이나 지원자ID, 면접일을 다시 확인해 주세요.">
            <template #icon><CalendarDays :size="22" /></template>
          </EmptyState>
          <EmptyState v-else title="채용 시스템에 등록된 면접 일정이 없습니다" hint="채용 시스템에 일정을 등록한 뒤 지원자 정보를 다시 가져와 주세요.">
            <template #icon><CalendarDays :size="22" /></template>
          </EmptyState>
        </template>
      </section>

      <div class="space-y-4">
        <section class="card">
          <CardHead :icon="CalendarCheck" title="채용 시스템에서 가져온 일정"><span v-if="synced" class="text-[0.86rem] tabular-nums text-faint">{{ data.total }}건</span></CardHead>
          <div v-if="data" class="space-y-3 p-4">
            <p class="flex items-center gap-2 text-[0.95rem]">
              <template v-if="synced"><CircleCheckBig :size="17" class="text-ok" />지원자 {{ data.applicantCount - data.unscheduled.length }}명의 면접 일정을 가져왔습니다</template>
              <template v-else><CircleOff :size="17" class="text-faint" />아직 가져온 적이 없습니다</template>
            </p>
            <p class="help-note text-[0.86rem] leading-relaxed text-sub">경력은 지원자 정보를 가져올 때 채용 시스템에 등록된 면접 일정(면접일, 시간, 면접위원)도 함께 가져옵니다. 일정을 바꾸려면 채용 시스템에서 고친 뒤 지원자 · 질문 탭에서 다시 가져옵니다. 면접일이 지났거나 면접 방에서 시작한 일정은 다시 가져와도 바뀌지 않습니다.</p>
            <ul v-if="synced" class="divide-y divide-line rounded-md bg-sunken text-[0.88rem]">
              <li v-for="t in sortKinds(data.byType)" :key="t.interviewType" class="flex items-center justify-between gap-3 px-3 py-2">
                <span class="font-semibold">{{ kindName(t.interviewType, t.interviewTypeName, 'EXPERIENCED') }}</span>
                <span class="tabular-nums text-sub">{{ t.count }}건</span>
              </li>
            </ul>
            <p v-if="synced && data.kindMissing" class="flex items-start gap-2 text-[0.84rem] leading-snug text-bad"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />면접 종류 코드와 맞는 면접 종류가 없는 일정이 있습니다. 그 면접의 면접위원에게는 질문이 보이지 않습니다. 에이전트 관리에서 그 코드의 면접 종류를 추가하거나 사용 여부를 켜 주세요.</p>
            <p v-if="synced && alerts" class="flex items-start gap-2 text-[0.84rem] leading-snug text-bad"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />면접 종류에 맞추지 못한 일정이 있습니다(마지막으로 가져온 때 기준). 그 일정은 면접이 만들어지지 않아 면접위원에게 보이지 않고 질문도 만들지 않습니다.</p>
            <p v-if="synced && data.interviewerCount" class="flex items-start gap-2 text-[0.86rem] leading-snug text-sub"><ShieldCheck :size="15" class="mt-0.5 shrink-0 text-ok" />면접위원 {{ data.interviewerCount }}명에게 권한을 주었습니다. 만료일은 각자 마지막 면접일 + 3일입니다.</p>
            <p v-if="synced" class="text-[0.86rem] tabular-nums text-sub">마지막으로 가져온 때 {{ mdhm(lastSchedule.at) }} · {{ lastSchedule.by }}</p>
            <p class="help-note text-[0.78rem] leading-snug text-faint">면접의 상태(예정 · 진행 중 · 완료)는 면접위원이 면접 방에서 시작하고 종료한 대로 바뀝니다. 시간이 지났는데 시작하지 않은 면접은 ‘지남 · 열리지 않음’으로 표시합니다.</p>
          </div>
        </section>

        <section v-if="data?.unscheduled.length" class="card">
          <CardHead :icon="UserX" title="일정이 없는 지원자" />
          <ul>
            <!-- 2026-12-07: 많을 때 느려지지 않게 처음에는 8명까지(위쪽 명단과 같은 펼치기를 쓴다) -->
            <li v-for="a in unscheduledOpen ? data.unscheduled : data.unscheduled.slice(0, UNSCHEDULED_MAX)" :key="a.applicantId" class="row-line px-4 py-2.5">
              <p class="flex items-center justify-between gap-2"><b class="text-[0.93rem]">{{ a.name }}</b><span class="text-[0.84rem] tabular-nums text-faint">{{ a.applicantId }}</span></p>
              <p class="truncate text-[0.82rem] text-faint" :title="a.applyDeptName">{{ typeLabel(a.applicantType) }} · {{ a.applyDeptName }}</p>
            </li>
            <li v-if="data.unscheduled.length > UNSCHEDULED_MAX" class="row-line flex items-center justify-between gap-2 px-4 py-2.5 text-[0.86rem]">
              <span class="tabular-nums text-faint">{{ unscheduledOpen ? `모두 ${data.unscheduled.length}명` : `외 ${data.unscheduled.length - UNSCHEDULED_MAX}명` }}</span>
              <button type="button" class="font-semibold text-brand hover:underline" :aria-expanded="unscheduledOpen" @click="unscheduledOpen = !unscheduledOpen">{{ unscheduledOpen ? '접기' : '모두 보기' }}</button>
            </li>
          </ul>
          <p class="help-note border-t border-line px-4 py-2.5 text-[0.78rem] leading-snug text-faint">채용 시스템에 면접 일정이 아직 등록되지 않은 지원자입니다. 등록한 뒤 지원자 정보를 다시 가져와 주세요.</p>
        </section>
      </div>
    </div>
  </div>
</template>
