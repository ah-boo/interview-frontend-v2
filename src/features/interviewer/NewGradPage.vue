<script setup>
// 면접위원 > 신입: 내가 평가위원으로 들어가는 평가위원조와 그 조의 지원자를 본다. 면접위원 메뉴는 신입 · 경력 둘이다(2026-11-27 사용자 결정).
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접관 "오늘" 화면의 구성(제목 줄의 숫자, 맨 위 "다음 면접" 카드, 왼쪽 일정 · 오른쪽 좁은 목록).
//            화면 파일은 개발팀 원본 TodayPage.vue 를 고친 것의 모양을 따라 새로 썼다(그 파일은 2026-11-27 지웠다).
// 바꾼 것(4차 미팅):
//   - 신입은 면접 한 건씩이 아니라 조 단위다. 그래서 "다음 면접" 대신 "다음 조", "오늘 일정" 대신 그 조의 지원자(순번대로)를 보여 준다.
//   - 신입은 상태를 관리하지 않는다(질문 완료 · 면접 완료 없음). 평가도 없다. 지난 면접일의 조는 흐리게만 보인다.
//   - 일정은 관리자가 올린 두 파일(지원자 일정, 면접위원)에서 온다. 면접위원 파일의 사번이 로그인한 사람과 같은 조만 나온다.
// "조 면접 입장"과 지원자 줄을 누르면 조 면접 화면(GroupRoomPage.vue)으로 간다. 면접 진행(질문 창 띄우기)은 그 화면에서 한다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.newGradGroups).
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, CalendarClock, CalendarDays, DoorOpen, Users } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import TrackBadge from '@/components/TrackBadge.vue'
import { myApi } from '@/api/index.js'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { md, todayYmd } from '@/lib/format.js'

const auth = useAuth()
const ui = useUi()
const router = useRouter()
const groups = ref([])
const loading = ref(true)
const picked = ref(null) // 보고 있는 조의 평가위원조 코드

const today = todayYmd()
const dayLabel = (d) => (d ? md(`${d}T00:00:00`) : '날짜 없음')
const isPast = (g) => !!g.date && g.date < today
const isToday = (g) => g.date === today

onMounted(async () => {
  try {
    groups.value = (await myApi.newGradGroups()).items
    // 처음에는 오늘이나 가장 가까운 앞날의 조를 고른다. 모두 지났으면 마지막 조
    const next = groups.value.find((g) => !isPast(g)) || groups.value[groups.value.length - 1]
    picked.value = next?.groupCode || null
  } catch (e) {
    ui.fail(e)
  } finally {
    loading.value = false
  }
})

const g = computed(() => groups.value.find((x) => x.groupCode === picked.value) || null)
const stats = computed(() => [
  { label: '면접일', value: `${new Set(groups.value.map((x) => x.date)).size}일` },
  { label: '맡은 조', value: `${groups.value.length}개` },
  { label: '지원자', value: `${groups.value.reduce((n, x) => n + x.applicants.length, 0)}명` },
])
// 맨 위 카드의 작은 제목: 오늘 / 다음 면접일 / 지난 면접일
const when = (x) => (isToday(x) ? '오늘' : isPast(x) ? '지난 면접일' : '다음 면접일')
const open = (applicantNo) => router.push({ name: 'group-room', params: { code: g.value.groupCode }, query: applicantNo ? { applicant: applicantNo } : {} })
</script>

<template>
  <div class="space-y-5">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-[0.9rem] font-medium text-sub">{{ md(new Date().toISOString()) }}</p>
        <h1 class="h-page">{{ auth.user?.name }}님의 신입 면접</h1>
      </div>
      <div class="flex">
        <div v-for="s in stats" :key="s.label" class="min-w-[88px] border-l border-line px-4 first:border-0">
          <p class="text-[0.78rem] font-semibold text-faint">{{ s.label }}</p>
          <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]">{{ s.value }}</p>
        </div>
      </div>
    </div>

    <div v-if="loading" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <section v-else-if="!groups.length" class="card">
      <EmptyState title="맡은 신입 면접이 없습니다" hint="관리자가 신입 면접 일정 파일을 올리면, 내가 평가위원으로 들어 있는 조가 여기에 보입니다.">
        <template #icon><CalendarClock :size="22" /></template>
      </EmptyState>
    </section>

    <template v-else-if="g">
      <!-- 고른 조: 언제, 어느 조, 누구와 -->
      <section class="card p-5">
        <div class="flex flex-wrap items-center gap-5">
          <div class="min-w-[150px] border-r border-line pr-5">
            <p class="label">{{ when(g) }}</p>
            <p class="text-[1.7rem] font-bold leading-tight tabular-nums tracking-[-0.03em]" :class="isPast(g) ? 'text-faint' : ''">{{ dayLabel(g.date) }}</p>
          </div>
          <div class="min-w-0 flex-1">
            <div class="mb-1 flex flex-wrap items-center gap-2">
              <TrackBadge track="NEW_GRAD" />
            </div>
            <p class="truncate text-[1.3rem] font-bold tracking-tight">{{ g.groupCode }} 조 <span class="text-[1rem] font-medium text-sub">지원자 {{ g.applicants.length }}명</span></p>
            <p class="mt-0.5 flex items-center gap-1.5 text-[0.9rem] text-sub"><Users :size="15" />면접위원 {{ g.interviewers.map((x) => x.name).join(', ') }}</p>
          </div>
          <button class="btn btn-primary btn-lg" :disabled="!g.applicants.length" @click="open()"><DoorOpen :size="18" />조 면접 입장</button>
        </div>
      </section>

      <div class="grid gap-5 lg:grid-cols-[1fr_340px]">
        <!-- 그 조의 지원자(순번대로) -->
        <section>
          <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">{{ g.groupCode }} 조 지원자 <span class="ml-1 text-[0.84rem] font-medium text-faint">순번대로</span></h2>
            <span class="text-[0.86rem] tabular-nums text-faint">{{ g.applicants.length }}명</span>
          </header>
          <EmptyState v-if="!g.applicants.length" title="이 조에 지원자가 없습니다" hint="관리자가 올린 지원자 일정 파일에 이 조의 지원자가 없습니다.">
            <template #icon><Users :size="22" /></template>
          </EmptyState>
          <ul v-else>
            <li v-for="a in g.applicants" :key="a.applicantNo">
              <button class="row-line flex w-full items-center gap-4 px-2 py-3 text-left" @click="open(a.applicantNo)">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.9rem] font-bold tabular-nums text-sub">{{ a.order }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-semibold">{{ a.name }} <span class="text-[0.84rem] font-normal tabular-nums text-faint">{{ a.applicantNo }}</span></span>
                  <span class="block truncate text-[0.84rem] text-faint">{{ a.jobCategory }} · {{ a.majorField }} · {{ a.applyDivision }}</span>
                </span>
                <span class="flex w-[104px] items-center justify-end gap-1 text-[0.88rem] font-semibold text-brand">질문 보기<ArrowRight :size="15" /></span>
              </button>
            </li>
          </ul>
          <p class="px-2 pt-3 text-[0.8rem] leading-snug text-faint">신입 면접은 조 단위로 진행합니다. 순번대로 면접을 보고, 평가는 이 시스템에 입력하지 않습니다.</p>
        </section>

        <!-- 내 면접일: 조를 고른다 -->
        <section>
          <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">내 면접일</h2>
            <span class="text-[0.86rem] tabular-nums text-faint">{{ groups.length }}개 조</span>
          </header>
          <ul>
            <li v-for="x in groups" :key="x.groupCode">
              <button class="row-line flex w-full items-center gap-3 px-2 py-2.5 text-left" :class="[x.groupCode === picked ? 'bg-sunken' : '', isPast(x) ? 'opacity-60' : '']" :aria-current="x.groupCode === picked ? 'true' : undefined" @click="picked = x.groupCode">
                <CalendarDays :size="16" class="shrink-0 text-faint" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-semibold tabular-nums">{{ dayLabel(x.date) }}<span v-if="isToday(x)" class="ml-1.5 text-[0.78rem] font-semibold text-brand">오늘</span></span>
                  <span class="text-[0.82rem] text-faint">지원자 {{ x.applicants.length }}명</span>
                </span>
                <span class="text-[0.9rem] font-semibold tabular-nums" :class="x.groupCode === picked ? 'text-brand' : 'text-sub'">{{ x.groupCode }} 조</span>
              </button>
            </li>
          </ul>
          <p class="px-2 pt-3 text-[0.8rem] leading-snug text-faint">관리자가 올린 면접 일정 파일에서 내 사번이 들어 있는 조입니다. 지난 면접일은 흐리게 보입니다.</p>
        </section>
      </div>
    </template>
  </div>
</template>
