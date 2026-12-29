<script setup>
// 면접위원 > 면접 일정(첫 화면): 맨 위에 "다음 면접" 한 줄, 그 아래 신입 · 경력 카드 둘로 오늘 면접과 다가오는 면접을 보여 주고, 카드를 눌러 그쪽 화면으로 들어간다.
// 2026-12-16 사용자 요청("면접관이 들어 왔을 때 최초 화면은 이런 식으로 나와서 내가 면접 일정이 있는 쪽으로 선택해서 들어갈 수 있게. 메뉴는 유지")과 초안.
// 데이터는 이미 있는 두 목록(API 명세 12.1 GET /me/new-grad/groups, 12.2 GET /me/experienced/interviews)을 함께 읽어 화면에서 센다. API · DB 변경은 없다.
// - 신입: 오늘 들어가는 조 수 · 그 조의 지원자 수 · 조 이름, 내일 이후의 조 수와 가장 가까운 조.
// - 경력: 오늘 면접 건수와 시각 · 지원자, 지금 이후(오늘 남은 것 제외)의 건수와 가장 가까운 면접.
// - 맡은 면접이 없는 쪽은 흐리게 "맡은 면접이 없습니다". 그래도 눌러 들어갈 수 있다(메뉴를 유지하는 것과 같게).
// - 한쪽을 읽지 못하면 그 카드에만 LoadFailed(다시 읽기).
// - 다음 면접(2026-12-19 사용자 결정): 가장 가까운 면접 하나를 카드 위에 보여 주고 여기서 바로 들어간다. 경력 면접이면 경력 화면의 맨 윗부분과 같은 모양
//   (사전 리포트 보기 · 면접 방 입장), 신입 조이면 오늘은 "조 면접 입장"(질문 창을 띄우고 들어간다. 2026-12-20 조 준비 · 조 면접을 합침), 다른 날은 "조 준비 화면으로". 오늘이 아니면 한 줄로 작게, 잡힌 면접이 없으면 그리지 않는다.
//   같은 날에 둘 다 있으면 시각이 있는 경력 면접을 먼저 보인다(신입 조는 날짜만 있다). 고르는 규칙은 next-interview.js.
//   그래서 카드의 "오늘 면접 있음" 배지와 화면 설명 글 두 줄은 뺐다.
// - 누르는 카드라 테두리를 둔다(공용 .card 는 refresh.css 가 테두리를 지운다. 그래서 .card 를 쓰지 않는다).
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Briefcase, ChevronRight, Clock, DoorOpen, FileText, GraduationCap, Mic, Users } from 'lucide-vue-next'
import LoadFailed from '@/components/LoadFailed.vue'
import { myApi } from '@/api/index.js'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { hm, isToday, md, mdOf, todayYmd, ymd } from '@/lib/format.js'
import { APPLICANT_TYPE, kindName, labelOf, sortKinds } from '@/lib/labels.js'
import { expTo } from '@/lib/expRoute.js'
import { dropHandedFloat, openAndHandFloat } from '@/lib/floatWindow.js'
import { awayText, live, pickNext, untilText } from './next-interview.js'
import { enterGroup, groupTo } from './useNewGradGroup.js'

const auth = useAuth()
const ui = useUi()
const router = useRouter()
const today = todayYmd()

// 두 목록을 따로 읽는다(한쪽이 실패해도 다른 쪽은 보인다)
const ng = reactive({ items: [], loading: true, failed: false })
const ex = reactive({ items: [], loading: true, failed: false })
async function read(box, fetch) {
  box.loading = true
  try {
    box.items = (await fetch()).items || []
    box.failed = false
  } catch {
    box.failed = true
  } finally {
    box.loading = false
  }
}
const readNg = () => read(ng, myApi.newGradGroups)
const readEx = () => read(ex, myApi.experiencedInterviews)
onMounted(() => Promise.all([readNg(), readEx()]))

// ---- 신입: 조 ----
const groupName = (g) => `${(g.interviewTypeName || '').replace(/\s*면접$/, '')} ${g.groupCode} 조`
const ngToday = computed(() => sortKinds(ng.items.filter((g) => g.date === today))) // 오늘의 조는 직무 → 인성 순서(2026-12-18 사용자 지시)
const ngUpcoming = computed(() => ng.items.filter((g) => g.date && g.date > today))
const ngApplicants = computed(() => ngToday.value.reduce((n, g) => n + (g.applicants?.length || 0), 0))

// ---- 경력: 면접 ----
const exToday = computed(() => ex.items.filter((it) => isToday(it.scheduledAt)))
const exUpcoming = computed(() => ex.items.filter((it) => !isToday(it.scheduledAt) && new Date(it.scheduledAt) > new Date() && it.status === 'SCHEDULED'))

// ---- 다음 면접 ----
const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 30000)
onBeforeUnmount(() => clearInterval(clock))
const ngNext = computed(() => ngToday.value[0] || [...ngUpcoming.value].sort((a, b) => a.date.localeCompare(b.date))[0] || null)
const exNext = computed(() => pickNext(ex.items))
// { kind: 'ex' | 'ng', it, today }. 두 목록을 다 읽은 뒤에만 고른다(한쪽만 보고 골랐다가 바뀌지 않게). 읽지 못한 쪽은 빼고 고른다
const next = computed(() => {
  if (ng.loading || ex.loading) return null
  const e = ex.failed ? null : exNext.value
  const g = ng.failed ? null : ngNext.value
  const eDay = e ? (live(e) ? '' : ymd(e.scheduledAt)) : null // 진행 중이면 무엇보다 먼저
  if (e && (!g || eDay <= g.date)) return { kind: 'ex', it: e, today: live(e) || isToday(e.scheduledAt) }
  return g ? { kind: 'ng', it: g, today: g.date === today } : null
})
const minutes = (it) => Math.round((new Date(it.endedAt) - new Date(it.scheduledAt)) / 60000)
const exKind = (it) => kindName(it.interviewType, it.interviewTypeName, 'EXPERIENCED')
const names = (list) => (list || []).map((x) => x.name).join(', ')
const prepTo = (n) => (n.kind === 'ex' ? expTo('prep', n.it) : groupTo(n.it))
// 면접 방 입장: 경력 화면과 같게, 누른 자리에서 면접 준비 창을 먼저 띄워 면접 방에 넘긴다(lib/floatWindow.js)
async function enterRoom(x) {
  await openAndHandFloat({ title: `${x.applicant.name} 면접 준비`, note: '면접 방을 여는 중입니다…' })
  router.push(expTo('room', x))
}
// 조 면접 입장(2026-12-20): 신입 화면의 단추와 같게, 누른 자리에서 질문 창을 띄워 조 화면에 넘긴다
const enterNg = (g) => enterGroup(router, ui, g)
onBeforeUnmount(() => dropHandedFloat())

const cards = computed(() => [
  {
    key: 'ng', box: ng, retry: readNg, to: 'iv-newgrad', title: '신입 면접', icon: GraduationCap, pre: '조', unit: '개',
    any: ng.items.length > 0,
    todayCount: ngToday.value.length,
    todayParts: ngToday.value.length ? [`지원자 ${ngApplicants.value}명`, ...ngToday.value.map(groupName)] : ['오늘 들어가는 조가 없습니다'],
    upCount: ngUpcoming.value.length,
    upParts: ngUpcoming.value.length ? [`가장 가까운 면접 ${mdOf(ngUpcoming.value[0].date)}`, groupName(ngUpcoming.value[0])] : ['다가오는 조가 없습니다'],
  },
  {
    key: 'ex', box: ex, retry: readEx, to: 'iv-experienced', title: '경력 면접', icon: Briefcase, pre: '', unit: '건',
    any: ex.items.length > 0,
    todayCount: exToday.value.length,
    todayParts: exToday.value.length ? exToday.value.map((it) => `${hm(it.scheduledAt)} ${it.applicant.name}`) : ['오늘 면접이 없습니다'],
    upCount: exUpcoming.value.length,
    upParts: exUpcoming.value.length ? [`가장 가까운 면접 ${md(exUpcoming.value[0].scheduledAt)} ${hm(exUpcoming.value[0].scheduledAt)}`, exUpcoming.value[0].applicant.name] : ['다가오는 면접이 없습니다'],
  },
])
const go = (c) => router.push({ name: c.to })
</script>

<template>
  <div class="max-w-6xl space-y-6">
    <header>
      <p class="text-[0.95rem] font-medium tabular-nums text-sub">{{ md(new Date().toISOString()) }}</p>
      <h1 class="h-page mt-1">{{ auth.user?.name }}님의 면접 일정</h1>
    </header>

    <!-- 다음 면접: 오늘(또는 진행 중)이면 크게, 다른 날이면 한 줄 -->
    <section v-if="next && next.today" class="border-y border-line py-5" aria-label="다음 면접">
      <div class="flex flex-wrap items-center gap-x-8 gap-y-4 border-l-2 pl-5" :class="next.kind === 'ex' && live(next.it) ? 'border-live' : 'border-brand'">
        <template v-if="next.kind === 'ex'">
          <div class="min-w-[170px]">
            <p class="text-[3rem] font-bold leading-none tabular-nums tracking-[-0.04em]">{{ hm(next.it.scheduledAt) }}</p>
            <p class="mt-2 text-[0.95rem] font-semibold" :class="live(next.it) ? 'text-live' : 'text-brand'">{{ untilText(next.it, now) }}</p>
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-[1.35rem] font-bold leading-tight">{{ next.it.applicant.name }}</p>
            <p class="mt-1 text-[0.95rem] text-sub">경력 면접 · {{ labelOf(APPLICANT_TYPE, next.it.applicant.applicantType, '유형 없음') }} · {{ next.it.applicant.applyDeptName }}</p>
            <p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9rem] text-sub">
              <span class="badge tone-neutral">{{ exKind(next.it) }}</span>
              <span class="inline-flex items-center gap-1 tabular-nums"><Clock :size="15" class="text-faint" />{{ minutes(next.it) }}분</span>
              <span class="inline-flex min-w-0 items-center gap-1"><Users :size="15" class="shrink-0 text-faint" /><span class="truncate">{{ names(next.it.interviewers) }}</span></span>
            </p>
          </div>
          <div class="flex gap-2">
            <RouterLink :to="prepTo(next)" class="btn btn-lg"><FileText :size="17" />사전 리포트 보기</RouterLink>
            <button class="btn btn-primary btn-lg" @click="enterRoom(next.it)"><Mic :size="17" />면접 방 입장</button>
          </div>
        </template>
        <template v-else>
          <div class="min-w-[170px]">
            <p class="text-[3rem] font-bold leading-none tracking-[-0.04em]">오늘</p>
            <p class="mt-2 text-[0.95rem] font-semibold text-brand">다음 면접 · 조 {{ ngToday.length }}개</p>
          </div>
          <div class="min-w-0 flex-1">
            <p class="text-[1.35rem] font-bold leading-tight">{{ groupName(next.it) }}</p>
            <p class="mt-1 text-[0.95rem] text-sub">신입 면접 · {{ next.it.seasonName }}</p>
            <p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9rem] text-sub">
              <span class="badge tone-neutral">{{ next.it.interviewTypeName }}</span>
              <span class="tabular-nums">지원자 {{ next.it.applicants?.length || 0 }}명</span>
              <span class="inline-flex min-w-0 items-center gap-1"><Users :size="15" class="shrink-0 text-faint" /><span class="truncate">{{ names(next.it.interviewers) }}</span></span>
            </p>
          </div>
          <button class="btn btn-primary btn-lg" :disabled="!next.it.applicants?.length" @click="enterNg(next.it)"><DoorOpen :size="17" />조 면접 입장</button>
        </template>
      </div>
    </section>
    <p v-else-if="next" class="flex flex-wrap items-center gap-x-3 gap-y-1 border-y border-line py-3 text-[0.95rem]">
      <span class="font-semibold text-sub">다음 면접</span>
      <template v-if="next.kind === 'ex'">
        <span class="font-bold tabular-nums">{{ md(next.it.scheduledAt) }} {{ hm(next.it.scheduledAt) }}</span>
        <span class="text-sub">{{ awayText(next.it.scheduledAt) }}</span>
        <span>{{ next.it.applicant.name }}</span>
        <span class="text-sub">경력 {{ exKind(next.it) }}</span>
      </template>
      <template v-else>
        <span class="font-bold tabular-nums">{{ mdOf(next.it.date) }}</span>
        <span class="text-sub">{{ awayText(next.it.date) }}</span>
        <span>{{ groupName(next.it) }}</span>
        <span class="text-sub">신입 · 지원자 {{ next.it.applicants?.length || 0 }}명</span>
      </template>
      <RouterLink :to="prepTo(next)" class="ml-auto inline-flex items-center gap-1 font-semibold text-brand hover:underline">{{ next.kind === 'ex' ? '사전 리포트 보기' : '조 준비 화면으로' }}<ChevronRight :size="16" /></RouterLink>
    </p>

    <div class="grid gap-4 md:grid-cols-2">
      <section
        v-for="c in cards"
        :key="c.key"
        class="cursor-pointer rounded-lg border border-line border-t-[3px] bg-surface p-6 transition-colors hover:bg-sunken/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        :class="c.box.failed ? 'border-t-line' : c.any ? 'border-t-brand' : 'border-t-line'"
        role="link"
        tabindex="0"
        :aria-label="`${c.title} 화면으로 가기`"
        @click="go(c)"
        @keydown.enter="go(c)"
      >
        <div class="flex items-center gap-3">
          <span class="flex h-12 w-12 items-center justify-center rounded-lg bg-sunken text-brand"><component :is="c.icon" :size="24" /></span>
          <h2 class="text-[1.25rem] font-bold">{{ c.title }}</h2>
          <ChevronRight :size="20" class="ml-auto text-faint" />
        </div>

        <div v-if="c.box.loading" class="mt-6 grid grid-cols-2 gap-6"><div v-for="n in 2" :key="n" class="h-20 animate-pulse rounded-md bg-sunken" /></div>
        <div v-else-if="c.box.failed" class="mt-4" @click.stop @keydown.enter.stop>
          <LoadFailed :title="`${c.title} 일정을 불러오지 못했습니다`" :busy="c.box.loading" @retry="c.retry()" />
        </div>
        <p v-else-if="!c.any" class="mt-6 text-[0.95rem] text-sub">맡은 면접이 없습니다</p>
        <div v-else class="mt-6 grid grid-cols-2 gap-6">
          <div class="min-w-0">
            <p class="text-[0.84rem] font-semibold text-faint">오늘 면접</p>
            <p class="mt-1"><span v-if="c.pre" class="mr-1.5 text-[0.95rem] text-sub">{{ c.pre }}</span><span class="text-[2.1rem] font-extrabold leading-none tabular-nums">{{ c.todayCount }}</span><span class="ml-1 text-[0.95rem] text-sub">{{ c.unit }}</span></p>
            <p class="mt-2 text-[0.88rem] leading-snug text-sub"><template v-for="(t, i) in c.todayParts" :key="i"><template v-if="i"> · </template><span class="whitespace-nowrap">{{ t }}</span></template></p>
          </div>
          <div class="min-w-0 border-l border-line pl-6">
            <p class="text-[0.84rem] font-semibold text-faint">다가오는 면접</p>
            <p class="mt-1"><span v-if="c.pre" class="mr-1.5 text-[0.95rem] text-sub">{{ c.pre }}</span><span class="text-[2.1rem] font-extrabold leading-none tabular-nums">{{ c.upCount }}</span><span class="ml-1 text-[0.95rem] text-sub">{{ c.unit }}</span></p>
            <p class="mt-2 text-[0.88rem] leading-snug text-sub"><template v-for="(t, i) in c.upParts" :key="i"><template v-if="i"> · </template><span class="whitespace-nowrap">{{ t }}</span></template></p>
          </div>
        </div>
      </section>
    </div>
  </div>
</template>
