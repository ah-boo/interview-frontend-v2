<script setup>
// 면접위원 > 경력: 내가 면접위원인 경력 면접을 시각 순으로 본다. 면접위원 메뉴는 신입 · 경력 둘이다(2026-11-27 사용자 결정).
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접관 "오늘" 화면. 화면 파일은 개발팀 원본 TodayPage.vue 를 고친 것을 가져와 고쳤다(그 파일 features/today/TodayPage.vue 는 2026-11-27 지웠다).
// 바꾼 것:
//   - 신입 · 경력을 합쳐 보여 주던 것을 경력만 보여 준다(신입은 옆 메뉴).
//   - 평가를 뺐다(4차 미팅): "평가 대기" · "평가를 기다리는 면접" · "평가 제출함"이 없다. 지난 면접에는 AI 리포트가 만들어졌는지를 보여 준다.
//   - 면접은 관리자가 채용 시스템에서 가져온 경력 면접 일정에서 온다(면접 종류, 장소, 면접위원). 대면 / 화상과 사전 리포트 상태는 그 값이 없어 뺐다.
// 줄을 누르면 그 면접의 사전 리포트(PrepPage.vue)나 면접 후(ReviewPage.vue)로 간다. 진행 중인 면접은 면접 방(features/room)으로 간다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.experiencedInterviews).
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, CalendarClock, Clock, FileText, MapPin, Mic } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import TrackBadge from '@/components/TrackBadge.vue'
import { myApi } from '@/api/index.js'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { hm, isToday, md, mdhm } from '@/lib/format.js'
import { APPLICANT_TYPE, INTERVIEW_STATUS, kindName, REPORT_JOB, labelOf } from '@/lib/labels.js'

const auth = useAuth()
const ui = useUi()
const router = useRouter()
const items = ref([])
const loading = ref(true)
const upcomingOpen = ref(false)
const pastOpen = ref(false)

async function load() {
  items.value = (await myApi.experiencedInterviews()).items
}
onMounted(() =>
  load()
    .catch((e) => ui.fail(e))
    .finally(() => (loading.value = false)),
)
// 면접의 상태(예정 → 진행 중 → 완료)는 시간으로 바뀐다. 1분마다 다시 읽는다
usePolling(load, { interval: 60000 })

const ended = (it) => it.status === 'DONE'
const todays = computed(() => items.value.filter((it) => isToday(it.scheduledAt)))
// 날짜가 지났는데 시작하지 않은 면접(2026-11-28): "다음 면접"과 "다가오는 면접"에 넣지 않고 "지난 면접"에 "시작하지 않음"으로 보여 준다
const missed = (it) => it.status === 'SCHEDULED' && !isToday(it.scheduledAt) && new Date(it.scheduledAt) < new Date()
const upcoming = computed(() => items.value.filter((it) => !isToday(it.scheduledAt) && !ended(it) && !missed(it)))
// 지난 면접: 오늘이 아닌 날에 끝났거나, 날짜가 지나도록 시작하지 않은 면접. 최근 것이 위
const past = computed(() => items.value.filter((it) => !isToday(it.scheduledAt) && (ended(it) || missed(it))).reverse())
// 다음 면접: 진행 중인 면접, 없으면 오늘 가장 이른 예정 면접, 그것도 없으면 가장 가까운 앞날의 면접
const next = computed(() => items.value.find((it) => it.status === 'IN_PROGRESS') || items.value.find((it) => it.status === 'SCHEDULED' && !missed(it)) || null)
const stats = computed(() => [
  { label: '오늘 면접', value: todays.value.length, tone: '' },
  { label: '남은 면접', value: items.value.filter((it) => !ended(it) && !missed(it)).length, tone: '' },
  { label: '끝난 면접', value: items.value.filter(ended).length, tone: 'text-ok' },
])
const minutes = (it) => Math.round((new Date(it.endedAt) - new Date(it.scheduledAt)) / 60000)
const others = (it) => it.interviewers.map((x) => x.name).join(', ')
// 리포트를 만들지 않는 면접(에이전트의 면접 AI 사용 여부 N 등)은 "리포트 보기"라고 하지 않는다
const action = (it) => (ended(it) ? (it.report?.status === 'SKIPPED' ? '면접 후' : '리포트 보기') : it.status === 'IN_PROGRESS' ? '면접 방' : '준비하기')
const go = (it) => router.push({ name: ended(it) ? 'review' : it.status === 'IN_PROGRESS' ? 'room' : 'prep', params: { id: it.interviewId } })
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-[0.9rem] font-medium text-sub">{{ md(new Date().toISOString()) }}</p>
        <h1 class="h-page">{{ auth.user?.name }}님의 경력 면접</h1>
      </div>
      <div class="flex">
        <div v-for="s in stats" :key="s.label" class="min-w-[88px] border-l border-line px-4 first:border-0">
          <p class="text-[0.78rem] font-semibold text-faint">{{ s.label }}</p>
          <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]" :class="s.tone">{{ s.value }}</p>
        </div>
      </div>
    </div>

    <div v-if="loading" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <section v-else-if="!items.length" class="card">
      <EmptyState title="맡은 경력 면접이 없습니다" hint="관리자가 채용 시스템에서 지원자 정보와 면접 일정을 가져오면, 내가 면접위원인 면접이 여기에 보입니다.">
        <template #icon><CalendarClock :size="22" /></template>
      </EmptyState>
    </section>

    <template v-else>
      <!-- 다음 면접 -->
      <section v-if="next" class="card p-5">
        <div class="flex flex-wrap items-center gap-5">
          <div class="min-w-[150px] border-r border-line pr-5">
            <p class="label">{{ next.status === 'IN_PROGRESS' ? labelOf(INTERVIEW_STATUS, 'IN_PROGRESS') : '다음 면접' }}</p>
            <p class="text-[2.1rem] font-bold leading-tight tabular-nums tracking-[-0.03em]" :class="next.status === 'IN_PROGRESS' ? 'text-live' : ''">{{ hm(next.scheduledAt) }}</p>
            <p class="text-[0.84rem] tabular-nums text-sub">{{ isToday(next.scheduledAt) ? '오늘' : md(next.scheduledAt) }} · {{ minutes(next) }}분</p>
          </div>
          <div class="min-w-0 flex-1">
            <div class="mb-1 flex flex-wrap items-center gap-2">
              <TrackBadge track="EXPERIENCED" />
              <span class="badge tone-neutral">{{ kindName(next.interviewType, next.interviewTypeName) }}</span>
              <span class="flex items-center gap-1 text-[0.86rem] text-sub"><MapPin :size="15" />{{ next.room }}</span>
            </div>
            <p class="truncate text-[1.3rem] font-bold tracking-tight">{{ next.applicant.name }} <span class="text-[1rem] font-medium text-sub">{{ labelOf(APPLICANT_TYPE, next.applicant.applicantType) }} · {{ next.applicant.applyDeptName }}</span></p>
            <p class="mt-0.5 text-[0.9rem] text-sub">면접위원 {{ others(next) }}</p>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-lg" @click="router.push({ name: 'prep', params: { id: next.interviewId } })"><FileText :size="18" />사전 리포트 보기</button>
            <button class="btn btn-primary btn-lg" @click="router.push({ name: 'room', params: { id: next.interviewId } })"><Mic :size="18" />면접 방 입장</button>
          </div>
        </div>
      </section>

      <div class="grid gap-5 lg:grid-cols-[1fr_340px]">
        <!-- 오늘 일정 -->
        <section>
          <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">오늘 일정</h2>
            <span class="text-[0.86rem] tabular-nums text-faint">{{ todays.length }}건</span>
          </header>
          <EmptyState v-if="!todays.length" title="오늘 예정된 경력 면접이 없습니다" hint="다가오는 면접과 지난 면접은 오른쪽에서 볼 수 있습니다.">
            <template #icon><CalendarClock :size="22" /></template>
          </EmptyState>
          <ul v-else>
            <li v-for="it in todays" :key="it.interviewId">
              <button class="row-line flex w-full items-center gap-4 px-2 py-3 text-left" @click="go(it)">
                <span class="w-14 text-[1.05rem] font-bold tabular-nums" :class="ended(it) ? 'text-faint' : ''">{{ hm(it.scheduledAt) }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-semibold">{{ it.applicant.name }} <span class="font-normal text-sub">· {{ labelOf(APPLICANT_TYPE, it.applicant.applicantType) }}</span></span>
                  <span class="block truncate text-[0.84rem] text-faint">{{ kindName(it.interviewType, it.interviewTypeName) }} · {{ it.room }} · {{ it.applicant.applyDeptName }}</span>
                </span>
                <StatusBadge :map="INTERVIEW_STATUS" :value="it.status" />
                <span class="flex w-[104px] items-center justify-end gap-1 text-[0.88rem] font-semibold text-brand">{{ action(it) }}<ArrowRight :size="15" /></span>
              </button>
            </li>
          </ul>
        </section>

        <div class="space-y-5">
          <section>
            <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
              <h2 class="h-sec">다가오는 면접</h2>
              <span class="text-[0.86rem] tabular-nums text-faint">{{ upcoming.length }}건</span>
            </header>
            <p v-if="!upcoming.length" class="px-2 py-5 text-[0.9rem] text-sub">예정된 면접이 없습니다.</p>
            <ul v-else>
              <li v-for="it in upcomingOpen ? upcoming : upcoming.slice(0, 6)" :key="it.interviewId">
                <button class="row-line flex w-full items-center gap-3 px-2 py-2.5 text-left" @click="go(it)">
                  <Clock :size="16" class="shrink-0 text-faint" />
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-semibold">{{ it.applicant.name }}</span>
                    <span class="block truncate text-[0.82rem] text-faint">{{ kindName(it.interviewType, it.interviewTypeName) }} · {{ it.room }}</span>
                  </span>
                  <span class="whitespace-nowrap text-[0.86rem] font-medium tabular-nums text-sub">{{ mdhm(it.scheduledAt) }}</span>
                </button>
              </li>
            </ul>
            <button v-if="upcoming.length > 6" type="button" class="btn btn-ghost btn-sm mt-1 w-full justify-center" @click="upcomingOpen = !upcomingOpen">
              {{ upcomingOpen ? '접기' : `${upcoming.length}건 모두 보기` }}
            </button>
          </section>

          <section>
            <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
              <h2 class="h-sec">지난 면접</h2>
              <span class="text-[0.86rem] tabular-nums text-faint">{{ past.length }}건</span>
            </header>
            <p v-if="!past.length" class="px-2 py-5 text-[0.9rem] text-sub">끝난 면접이 여기에 모입니다.</p>
            <ul v-else>
              <li v-for="it in pastOpen ? past : past.slice(0, 4)" :key="it.interviewId">
                <button class="row-line flex w-full items-center gap-3 px-2 py-2.5 text-left" @click="go(it)">
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-semibold">{{ it.applicant.name }}</span>
                    <span class="block truncate text-[0.82rem] tabular-nums text-faint">{{ kindName(it.interviewType, it.interviewTypeName) }} · {{ mdhm(it.scheduledAt) }}</span>
                  </span>
                  <span v-if="missed(it)" class="badge tone-neutral" title="면접일이 지났지만 면접 방을 열지 않았습니다">시작하지 않음</span>
                  <StatusBadge v-else-if="it.report" :map="REPORT_JOB" :value="it.report.status" :title="`AI 리포트 ${labelOf(REPORT_JOB, it.report.status)}`" />
                </button>
              </li>
            </ul>
            <button v-if="past.length > 4" type="button" class="btn btn-ghost btn-sm mt-1 w-full justify-center" @click="pastOpen = !pastOpen">
              {{ pastOpen ? '접기' : `${past.length}건 모두 보기` }}
            </button>
            <p class="px-2 pt-3 text-[0.8rem] leading-snug text-faint">배지는 그 면접의 AI 리포트가 만들어졌는지를 보여 줍니다. 만들어지면 메일로도 받습니다. ‘시작하지 않음’은 면접일이 지났지만 면접 방을 열지 않은 면접입니다.</p>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
