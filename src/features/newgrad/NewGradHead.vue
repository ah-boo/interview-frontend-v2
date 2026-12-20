<script setup>
// 신입 > 채용 시즌 화면의 머리(두 탭 공통): 맨 윗줄에 "← 채용 시즌 목록"과 오른쪽 끝의 시즌 단추("시즌 마감" · "시즌 지우기"), 제목(시즌 이름)과 상태 배지, 탭 줄, 오른쪽에 그 탭의 주요 단추(#actions).
// 서브 메뉴가 있는 화면의 모양(제목 아래 탭 줄, 아이콘 15)을 따른다.
// 2026-12-14 사용자 결정: 탭을 셋으로 나눴다(지원자 · 질문 · 면접 일정. 그전에는 "지원자 · 질문" 하나와 면접 일정).
// 2026-12-03 사용자 지시: 면접 일정 탭 옆의 "현재 · 이전 · 방 배치 · 이전 · 달력" 고르기(2026-11-28에 넣은 비교용)를 지웠다. 달력은 면접 일정의 "달력" 보기로 옮겼다.
// 2026-12-03 사용자 결정(채용 시즌): 제목을 "신입"에서 시즌 이름으로 바꾸고, 제목 옆에 상태 배지와 "마감" · "지우기"를 둔다(다시 열기는 없다. API 명세 10.4).
//   마감한 시즌이면 탭 줄 아래에 "보기만 할 수 있습니다" 한 줄(왼쪽 세로선)을 둔다. 시즌은 NewGradPage.vue 가 provide 한다.
// 상태는 면접 날짜로 바뀐다(2026-12-15): 면접 종료일 다음 날 자동으로 마감되고(직접 마감하면 상태만 바뀐다), 종료일 + 30일이 지나면 저절로 지워진다.
//   마감 줄에 자동 마감인지(autoClosed), 아니면 마감한 때 · 사람(수정 칸)과 목록에 보이는 마지막 날을 적는다.
// 시즌 단추의 자리(목업 2026-12-09 사용자 결정 "시안 ②". 2026-12-09 옮김): 제목 옆의 글자 단추 "마감" · "지우기"는 상태 배지처럼 보여,
//   맨 윗줄("← 채용 시즌 목록" 줄)의 오른쪽 끝에 테두리 있는 작은 단추 "시즌 마감" · "시즌 지우기"로 옮겼다. 제목 옆에는 상태 배지만 남는다.
import { computed, inject } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ArrowLeft, CalendarDays, ListChecks, Lock, Trash2, Users } from 'lucide-vue-next'
import StatusBadge from '@/components/StatusBadge.vue'
import { SEASON_STATUS } from '@/lib/labels.js'
import { md, mdhm } from '@/lib/format.js'

const props = defineProps({ tab: { type: String, required: true } })
const route = useRoute()
const router = useRouter()
const { season, closed, ask } = inject('ngSeason')

// 마감 안내의 자세한 말(표시 옆 한 줄에 마우스를 올리면 보인다)
const closedTip = computed(() => {
  const s = season.value || {}
  const why = s.autoClosed ? '(면접 종료일 다음 날 자동 마감)' : s.updatedBy ? `(${mdhm(s.updatedAt)} · ${s.updatedBy})` : ''
  const until = s.listUntil ? ` ${md(`${s.listUntil}T00:00:00`)}까지 보이고, 그다음 날 저절로 지워집니다.` : ''
  return `마감한 채용 시즌입니다${why}. 보기만 할 수 있습니다.${until}`
})

const TABS = [
  { key: 'applicants', label: '지원자', icon: Users },
  { key: 'questions', label: '질문', icon: ListChecks },
  { key: 'schedule', label: '면접 일정', icon: CalendarDays },
]
const go = (key) => {
  if (key !== props.tab) router.push({ name: 'newgrad-season', params: route.params, query: key === 'applicants' ? {} : { tab: key } })
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <RouterLink :to="{ name: 'newgrad' }" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-sub hover:text-ink"><ArrowLeft :size="16" />채용 시즌 목록</RouterLink>
      <span class="flex items-center gap-1.5">
        <button v-if="!closed" type="button" class="btn btn-sm" title="이 채용 시즌을 마감합니다. 마감하면 보기만 할 수 있습니다" @click="ask('close')"><Lock :size="14" />시즌 마감</button>
        <button type="button" class="btn btn-sm" title="이 채용 시즌과 그 아래의 지원자 · 면접 일정 · 질문을 지웁니다" @click="ask('remove')"><Trash2 :size="14" />시즌 지우기</button>
      </span>
    </div>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1">
          <h1 class="h-page">{{ season.name }}</h1>
          <StatusBadge :map="SEASON_STATUS" :value="season.status" />
          <!-- 마감 안내(2026-12-18 검토 ④): 제목 아래의 회색 안내 줄을 없애고 표시 옆 한 줄로 합쳤다(같은 말을 두 번 했고 목록이 한 줄 늦게 시작했다). 자세한 것은 마우스를 올리면 보인다 -->
          <span v-if="closed" class="flex items-center gap-1.5 text-[0.84rem] text-sub" role="status" :title="closedTip">
            <Lock :size="14" class="shrink-0 text-faint" />보기만 할 수 있습니다<template v-if="season.listUntil"> · {{ md(`${season.listUntil}T00:00:00`) }}까지 보임</template>
          </span>
        </div>
        <p class="text-[0.9rem] text-sub">신입 지원자 정보를 올려 목록을 만들고, 면접 일정을 올립니다</p>
        <nav class="mt-2 flex border-b border-line" aria-label="신입 하위 메뉴">
          <button v-for="t in TABS" :key="t.key" type="button" class="tab" :class="{ 'tab-on': tab === t.key }" :aria-current="tab === t.key ? 'page' : undefined" @click="go(t.key)">
            <component :is="t.icon" :size="15" />{{ t.label }}
          </button>
        </nav>
      </div>
      <slot name="actions" />
    </div>
  </div>
</template>
