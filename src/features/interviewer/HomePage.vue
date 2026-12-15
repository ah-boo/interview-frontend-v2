<script setup>
// 면접위원 > 면접 일정(첫 화면): 신입 · 경력 카드 둘로 오늘 면접과 다가오는 면접을 보여 주고, 카드를 눌러 그쪽 화면으로 들어간다.
// 2026-12-16 사용자 요청("면접관이 들어 왔을 때 최초 화면은 이런 식으로 나와서 내가 면접 일정이 있는 쪽으로 선택해서 들어갈 수 있게. 메뉴는 유지")과 초안.
// 데이터는 이미 있는 두 목록(API 명세 12.1 GET /me/new-grad/groups, 12.2 GET /me/experienced/interviews)을 함께 읽어 화면에서 센다. API · DB 변경은 없다.
// - 신입: 오늘 들어가는 조 수 · 그 조의 지원자 수 · 조 이름, 내일 이후의 조 수와 가장 가까운 조.
// - 경력: 오늘 면접 건수와 시각 · 지원자, 지금 이후(오늘 남은 것 제외)의 건수와 가장 가까운 면접.
// - 맡은 면접이 없는 쪽은 흐리게 "맡은 면접이 없습니다". 그래도 눌러 들어갈 수 있다(메뉴를 유지하는 것과 같게).
// - 한쪽을 읽지 못하면 그 카드에만 LoadFailed(다시 읽기).
// - 누르는 카드라 테두리를 둔다(공용 .card 는 refresh.css 가 테두리를 지운다. 그래서 .card 를 쓰지 않는다).
import { computed, onMounted, reactive } from 'vue'
import { useRouter } from 'vue-router'
import { Briefcase, ChevronRight, GraduationCap } from 'lucide-vue-next'
import LoadFailed from '@/components/LoadFailed.vue'
import { myApi } from '@/api/index.js'
import { useAuth } from '@/stores/auth.js'
import { hm, isToday, md, mdOf, todayYmd } from '@/lib/format.js'

const auth = useAuth()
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
const groupName = (g) => `${(g.interviewTypeName || '').replace(/ 면접$/, '')} ${g.groupCode}조`
const ngToday = computed(() => ng.items.filter((g) => g.date === today))
const ngUpcoming = computed(() => ng.items.filter((g) => g.date && g.date > today))
const ngApplicants = computed(() => ngToday.value.reduce((n, g) => n + (g.applicants?.length || 0), 0))

// ---- 경력: 면접 ----
const exToday = computed(() => ex.items.filter((it) => isToday(it.scheduledAt)))
const exUpcoming = computed(() => ex.items.filter((it) => !isToday(it.scheduledAt) && new Date(it.scheduledAt) > new Date() && it.status === 'SCHEDULED'))

const cards = computed(() => [
  {
    key: 'ng', box: ng, retry: readNg, to: 'iv-newgrad', title: '신입 면접', icon: GraduationCap, unit: '개 조',
    any: ng.items.length > 0,
    todayCount: ngToday.value.length,
    todayLine: ngToday.value.length ? `지원자 ${ngApplicants.value}명 · ${ngToday.value.map(groupName).join(', ')}` : '오늘 들어가는 조가 없습니다',
    upCount: ngUpcoming.value.length,
    upLine: ngUpcoming.value.length ? `가장 가까운 면접 ${mdOf(ngUpcoming.value[0].date)} · ${groupName(ngUpcoming.value[0])}` : '다가오는 조가 없습니다',
  },
  {
    key: 'ex', box: ex, retry: readEx, to: 'iv-experienced', title: '경력 면접', icon: Briefcase, unit: '건',
    any: ex.items.length > 0,
    todayCount: exToday.value.length,
    todayLine: exToday.value.length ? exToday.value.map((it) => `${hm(it.scheduledAt)} ${it.applicant.name}`).join(' · ') : '오늘 면접이 없습니다',
    upCount: exUpcoming.value.length,
    upLine: exUpcoming.value.length ? `가장 가까운 면접 ${md(exUpcoming.value[0].scheduledAt)} ${hm(exUpcoming.value[0].scheduledAt)} · ${exUpcoming.value[0].applicant.name}` : '다가오는 면접이 없습니다',
  },
])
const go = (c) => router.push({ name: c.to })
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6">
    <header>
      <p class="text-[0.95rem] font-medium tabular-nums text-sub">{{ md(new Date().toISOString()) }}</p>
      <h1 class="mt-1 text-[1.6rem] font-bold tracking-tight">{{ auth.user?.name }}님의 면접 일정</h1>
      <p class="mt-1 text-[0.93rem] text-sub">신입 또는 경력을 골라 맡은 면접을 확인하세요</p>
    </header>

    <div class="grid gap-4 md:grid-cols-2">
      <section
        v-for="c in cards"
        :key="c.key"
        class="group cursor-pointer rounded-lg border border-line border-t-[3px] bg-surface p-6 transition-shadow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand"
        :class="c.box.failed ? 'border-t-line' : c.any ? 'border-t-brand' : 'border-t-line opacity-70'"
        role="link"
        tabindex="0"
        :aria-label="`${c.title} 화면으로 가기`"
        @click="go(c)"
        @keydown.enter="go(c)"
      >
        <div class="flex items-center gap-3">
          <span class="flex h-12 w-12 items-center justify-center rounded-lg bg-sunken text-brand"><component :is="c.icon" :size="24" /></span>
          <h2 class="text-[1.25rem] font-bold">{{ c.title }}</h2>
          <span v-if="!c.box.loading && !c.box.failed && c.todayCount" class="badge tone-bad">오늘 면접 있음</span>
          <ChevronRight :size="20" class="ml-auto text-faint transition-transform group-hover:translate-x-0.5" />
        </div>

        <div v-if="c.box.loading" class="mt-6 grid grid-cols-2 gap-6"><div v-for="n in 2" :key="n" class="h-20 animate-pulse rounded-md bg-sunken" /></div>
        <div v-else-if="c.box.failed" class="mt-4" @click.stop>
          <LoadFailed :title="`${c.title} 일정을 불러오지 못했습니다`" :busy="c.box.loading" @retry="c.retry()" />
        </div>
        <p v-else-if="!c.any" class="mt-6 text-[0.95rem] text-sub">맡은 면접이 없습니다</p>
        <div v-else class="mt-6 grid grid-cols-2 gap-6">
          <div class="min-w-0">
            <p class="text-[0.84rem] font-semibold text-faint">오늘 면접</p>
            <p class="mt-1"><span class="text-[2.1rem] font-extrabold leading-none tabular-nums">{{ c.todayCount }}</span><span class="ml-1 text-[0.95rem] text-sub">{{ c.unit }}</span></p>
            <p class="mt-2 text-[0.88rem] leading-snug text-sub">{{ c.todayLine }}</p>
          </div>
          <div class="min-w-0">
            <p class="text-[0.84rem] font-semibold text-faint">다가오는 면접</p>
            <p class="mt-1"><span class="text-[2.1rem] font-extrabold leading-none tabular-nums">{{ c.upCount }}</span><span class="ml-1 text-[0.95rem] text-sub">{{ c.unit }}</span></p>
            <p class="mt-2 text-[0.88rem] leading-snug text-sub">{{ c.upLine }}</p>
          </div>
        </div>
      </section>
    </div>

    <p class="text-[0.84rem] text-faint">카드를 누르면 신입 · 경력 면접 화면으로 들어갑니다. 왼쪽 위 ‘면접 일정’으로 언제든 이 화면에 돌아올 수 있습니다.</p>
  </div>
</template>
