<script setup>
// 신입 화면의 머리(두 탭 공통): 제목과 설명, 탭 줄, 오른쪽에 그 탭의 주요 단추(#actions).
// 서브 메뉴가 있는 화면의 모양(제목 아래 탭 줄, 아이콘 15)을 따른다.
import { useRouter } from 'vue-router'
import { CalendarDays, Users } from 'lucide-vue-next'

const props = defineProps({ tab: { type: String, required: true } })
const router = useRouter()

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
      </nav>
    </div>
    <slot name="actions" />
  </div>
</template>
