<script setup>
// 경력 > 면접 일정: 지원자 정보를 가져올 때 채용 시스템에서 함께 들어온 면접 일정을 날짜별로 본다. 보기만 한다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 채용 시즌 상세 > 일정 관리 탭(경력). 개발팀 원본에 없는 화면이라 모양을 보고 새로 썼다.
// 바꾼 것:
//   - 따로 된 "일정 다시 가져오기"가 없다. 지원자 정보를 가져오면 일정이 함께 들어온다(2026-11-27 사용자 말).
//   - 질문 상태 열과 "3일 안에 질문이 준비되지 않은 면접" 경고를 뺐다. 질문 확인은 지원자 · 질문 탭에서 한다.
//   - 줄을 눌러도 열리는 것이 없다(지원자 팝업은 지원자 · 질문 탭에 있다). 지원부서 고르기는 넣었다가 뺐다(2026-11-27 사용자 지시).
//   - 들어오면 오늘 날짜 탭이 골라져 있다. 오늘 면접이 없으면 전체(2026-11-27 사용자 지시).
// 면접 일정의 값(면접일, 시간, 장소, 면접위원)은 받은 경력 DB 구조에 없는 제안 값이다(api/index.js 의 experiencedApi.schedule).
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarCheck, CalendarDays, CircleCheckBig, CircleOff, ShieldCheck, TriangleAlert, UserX } from 'lucide-vue-next'
import ExperiencedHead from './ExperiencedHead.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import NameChips from '@/components/NameChips.vue'
import SearchBox from '@/components/SearchBox.vue'
import StatStrip from '@/components/StatStrip.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { experiencedApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm, todayYmd } from '@/lib/format.js'
import { APPLICANT_TYPE, INTERVIEW_STATUS, kindName, labelOf } from '@/lib/labels.js'


const ui = useUi()
const router = useRouter()
const data = ref(null) // { items, days[{ date, count }], total, byType, unscheduled, applicantCount, lastSync, interviewerCount, dayCount(전체 면접일 수) }
const today = todayYmd()
const q = ref('')
const date = ref(today) // 처음에는 오늘. 오늘 면접이 없으면 아래 load 가 전체로 돌린다

// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function load() {
  const my = ++listSeq
  const r = await experiencedApi.schedule({ q: q.value.trim(), date: date.value })
  if (my !== listSeq) return
  data.value = r
  // 거른 뒤에 고른 날이 없어졌으면 전체로 돌아간다
  if (date.value && !data.value.days.some((d) => d.date === date.value)) date.value = ''
}
onMounted(() => load().catch((e) => ui.fail(e)))
watch([q, date], () => load().catch((e) => ui.fail(e)))

const synced = computed(() => !!data.value?.lastSync)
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
const stats = computed(() => [
  { label: '면접 일정', value: data.value?.total ?? 0, unit: '건' },
  { label: '면접일', value: data.value?.dayCount ?? 0, unit: '일' },
  { label: '일정이 없는 지원자', value: data.value?.unscheduled.length ?? 0, unit: '명', tone: data.value?.unscheduled.length ? 'text-warn' : '' },
])
</script>

<template>
  <div class="space-y-4">
    <ExperiencedHead tab="schedule" />

    <StatStrip v-if="synced" :items="stats" />

    <div class="grid items-start gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_380px]">
      <section class="card min-w-0">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <SearchBox v-model="q" placeholder="이름 또는 지원자ID" />
          <span class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ data?.items.length ?? 0 }}건</span>
        </div>
        <!-- 면접일 탭은 날이 많아 도구 줄 아래 한 줄을 따로 쓴다. 넘치면 옆으로 민다 -->
        <div v-if="synced && dayTabs.length > 1" class="overflow-x-auto border-b border-line px-1">
          <FilterTabs v-model="date" :options="dayTabs" label="면접일" />
        </div>

        <template v-if="groups.length">
          <table class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[120px] whitespace-nowrap">시간</th>
                <th class="th w-[150px] whitespace-nowrap">지원자</th>
                <th class="th w-[130px] whitespace-nowrap">면접</th>
                <th class="th w-[110px] whitespace-nowrap">장소</th>
                <th class="th whitespace-nowrap">면접위원</th>
                <th class="th w-[90px] whitespace-nowrap">상태</th>
              </tr>
            </thead>
            <tbody v-for="g in groups" :key="g.date">
              <tr>
                <td colspan="6" class="bg-sunken/60 px-3 py-1.5 text-[0.82rem] font-bold text-sub">{{ longDay(g.date) }} <span class="ml-1 font-semibold tabular-nums text-faint">{{ g.items.length }}건</span></td>
              </tr>
              <tr v-for="x in g.items" :key="x.interviewId" class="row-line" :class="x.status === 'DONE' ? 'opacity-60' : ''">
                <td class="td whitespace-nowrap tabular-nums">{{ x.startTime }} ~ {{ x.endTime }}</td>
                <td class="td">
                  <span class="block whitespace-nowrap font-semibold">{{ x.applicant.name }}</span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ x.applicant.applicantId }}</span>
                </td>
                <td class="td">
                  <span class="block whitespace-nowrap">{{ kindName(x.interviewType, x.interviewTypeName) }}</span>
                  <span v-if="x.kindMissing" class="badge tone-bad mt-0.5" :title="`면접 종류 코드 ${x.interviewType}와 맞는 면접 종류가 없습니다. 에이전트 관리에서 이 유형에 그 코드의 면접 종류를 더하거나 사용 여부를 켜 주세요.`">확인 필요</span>
                  <span class="block whitespace-nowrap text-[0.84rem] text-faint">{{ labelOf(APPLICANT_TYPE, x.applicant.applicantType) }}</span>
                </td>
                <td class="td whitespace-nowrap">{{ x.room }}</td>
                <td class="td"><NameChips :names="x.interviewers.map((v) => v.name)" :max="3" empty="면접위원 없음" /></td>
                <td class="td whitespace-nowrap"><StatusBadge :map="INTERVIEW_STATUS" :value="x.status" /></td>
              </tr>
            </tbody>
          </table>
          <p class="border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">면접 일정은 채용 시스템에 등록된 그대로 보여 줍니다. 이 화면에서는 고칠 수 없습니다. 끝난 면접은 흐리게 보이고, AI 리포트와 메일 발송은 면접 평가 탭에서 봅니다.</p>
        </template>
        <template v-else-if="data">
          <EmptyState v-if="!synced" title="가져온 면접 일정이 없습니다" hint="지원자 · 질문 탭에서 지원자 정보를 가져오면 면접 일정이 함께 들어옵니다.">
            <template #icon><CalendarDays :size="22" /></template>
            <button type="button" class="btn btn-primary" @click="router.push({ name: 'experienced' })">지원자 정보 가져오러 가기</button>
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
            <p class="text-[0.86rem] leading-relaxed text-sub">경력은 지원자 정보를 가져올 때 채용 시스템에 등록된 면접 일정(면접일, 시간, 장소, 면접위원)도 함께 가져옵니다. 일정을 바꾸려면 채용 시스템에서 고친 뒤 지원자 · 질문 탭에서 다시 가져옵니다.</p>
            <ul v-if="synced" class="divide-y divide-line rounded-md bg-sunken text-[0.88rem]">
              <li v-for="t in data.byType" :key="t.interviewType" class="flex items-center justify-between gap-3 px-3 py-2">
                <span class="font-semibold">{{ kindName(t.interviewType, t.interviewTypeName) }}</span>
                <span class="tabular-nums text-sub">{{ t.count }}건</span>
              </li>
            </ul>
            <p v-if="synced && data.kindMissing" class="flex items-start gap-2 text-[0.84rem] leading-snug text-bad"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />면접 종류 코드와 맞는 면접 종류가 없는 일정이 {{ data.kindMissing }}건 있습니다. 그 면접의 면접위원에게는 질문이 보이지 않습니다. 에이전트 관리에서 그 코드의 면접 종류를 더하거나 사용 여부를 켜 주세요.</p>
            <p v-if="synced && data.interviewerCount" class="flex items-start gap-2 text-[0.86rem] leading-snug text-sub"><ShieldCheck :size="15" class="mt-0.5 shrink-0 text-ok" />면접위원 {{ data.interviewerCount }}명에게 권한을 주었습니다. 만료일은 각자 마지막 면접일 + 3일입니다.</p>
            <p v-if="synced" class="text-[0.86rem] tabular-nums text-sub">마지막으로 가져온 때 {{ mdhm(data.lastSync.at) }} · {{ data.lastSync.by }}</p>
            <p class="text-[0.78rem] leading-snug text-faint">면접의 상태(예정 · 진행 중 · 완료)는 면접 시간으로 정합니다.</p>
          </div>
        </section>

        <section v-if="data?.unscheduled.length" class="card">
          <CardHead :icon="UserX" title="일정이 없는 지원자"><span class="text-[0.86rem] tabular-nums text-warn">{{ data.unscheduled.length }}명</span></CardHead>
          <ul>
            <li v-for="a in data.unscheduled" :key="a.applicantId" class="row-line px-4 py-2.5">
              <p class="flex items-center justify-between gap-2"><b class="text-[0.93rem]">{{ a.name }}</b><span class="text-[0.84rem] tabular-nums text-faint">{{ a.applicantId }}</span></p>
              <p class="truncate text-[0.82rem] text-faint" :title="a.applyDeptName">{{ labelOf(APPLICANT_TYPE, a.applicantType) }} · {{ a.applyDeptName }}</p>
            </li>
          </ul>
          <p class="border-t border-line px-4 py-2.5 text-[0.78rem] leading-snug text-faint">채용 시스템에 면접 일정이 아직 등록되지 않은 지원자입니다. 등록한 뒤 지원자 정보를 다시 가져와 주세요.</p>
        </section>
      </div>
    </div>
  </div>
</template>
