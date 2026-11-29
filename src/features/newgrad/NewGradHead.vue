<script setup>
// 신입 화면의 머리(두 탭 공통): 제목과 설명, 탭 줄, 오른쪽에 그 탭의 주요 단추(#actions).
// 서브 메뉴가 있는 화면의 모양(제목 아래 탭 줄, 아이콘 15)을 따른다.
// [디자인 시안 2026-11-29] "견주어 볼 화면" 단추의 고른 표시를 그림자에서 가는 테두리로 바꿨다(그림자는 떠 있는 것에만). 동작과 데이터는 그대로다.
import { computed } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CalendarDays, Users } from 'lucide-vue-next'

const props = defineProps({ tab: { type: String, required: true } })
const router = useRouter()
const route = useRoute()

// 면접 일정 탭 옆의 "안 고르기"(2026-11-28 사용자 요청): 지금 화면과 이전에 만든 화면을 1안 · 2안처럼 골라 견주어 본다.
// 고른 값은 주소의 ?plan= 에 둔다(ScheduleTab.vue 가 읽는다). 이전 화면은 비교용이라 고쳐도 저장되지 않는다(legacy/legacy-store.js)
const PLANS = [
  { key: '', label: '현재' },
  { key: 'rooms', label: '이전 · 방 배치' },
  { key: 'calendar', label: '이전 · 달력' },
]
const plan = computed(() => (PLANS.some((p) => p.key && p.key === route.query.plan) ? String(route.query.plan) : ''))
const setPlan = (key) => router.replace({ query: { ...route.query, plan: key || undefined } })

const TABS = [
  { key: 'applicants', label: '지원자 · 질문', icon: Users },
  { key: 'schedule', label: '면접 일정', icon: CalendarDays },
]
const go = (key) => {
  if (key !== props.tab) router.push({ name: 'newgrad', query: key === 'applicants' ? {} : { tab: key } })
}
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div class="min-w-0">
      <h1 class="h-page">신입</h1>
      <p class="text-[0.9rem] text-sub">신입 지원자 정보를 올려 목록을 만들고, 면접 일정을 올립니다</p>
      <nav class="mt-2 flex border-b border-line" aria-label="신입 하위 메뉴">
        <button v-for="t in TABS" :key="t.key" type="button" class="tab" :class="{ 'tab-on': tab === t.key }" :aria-current="tab === t.key ? 'page' : undefined" @click="go(t.key)">
          <component :is="t.icon" :size="15" />{{ t.label }}
        </button>
        <span v-if="tab === 'schedule'" class="mb-1.5 ml-2 flex items-center gap-0.5 self-end rounded-md bg-sunken p-0.5" role="radiogroup" aria-label="견주어 볼 화면">
          <button v-for="p in PLANS" :key="p.key" type="button" role="radio" :aria-checked="plan === p.key" class="flex h-6 items-center whitespace-nowrap rounded border px-2 text-[0.78rem] font-semibold transition-colors" :class="plan === p.key ? 'border-line bg-surface text-ink' : 'border-transparent text-sub hover:text-ink'" @click="setPlan(p.key)">{{ p.label }}</button>
        </span>
      </nav>
    </div>
    <slot name="actions" />
  </div>
</template>
