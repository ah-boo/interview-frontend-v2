<script setup>
// 경력 화면의 머리(네 탭 공통. 2026-12-15 지원자 · 질문을 둘로 나눔): 제목과 설명, 탭 줄, 오른쪽에 그 탭의 주요 단추(#actions).
// 신입 화면의 머리(features/newgrad/NewGradHead.vue)와 같은 모양이다. 기능 폴더끼리 파일을 가져오지 않으므로 따로 둔다.
import { useRouter } from 'vue-router'
import { CalendarDays, FileText, ListChecks, Users } from 'lucide-vue-next'

const props = defineProps({ tab: { type: String, required: true } })
const router = useRouter()

const TABS = [
  { key: 'applicants', label: '지원자', icon: Users },
  { key: 'questions', label: '질문', icon: ListChecks },
  { key: 'schedule', label: '면접 일정', icon: CalendarDays },
  { key: 'report', label: 'AI 리포트', icon: FileText }, // 2026-12-05 "면접 평가"에서 바꿈(목업과 같다)
]
const go = (key) => {
  if (key !== props.tab) router.push({ name: 'experienced', query: key === 'applicants' ? {} : { tab: key } })
}
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div class="min-w-0">
      <h1 class="h-page">경력</h1>
      <p class="text-[0.9rem] text-sub">채용 시스템에서 경력 지원자 정보와 면접 일정을 가져오고, 면접이 끝나면 AI 리포트와 메일 발송을 확인합니다</p>
      <nav class="mt-2 flex border-b border-line" aria-label="경력 하위 메뉴">
        <button v-for="t in TABS" :key="t.key" type="button" class="tab" :class="{ 'tab-on': tab === t.key }" :aria-current="tab === t.key ? 'page' : undefined" @click="go(t.key)">
          <component :is="t.icon" :size="15" />{{ t.label }}
        </button>
      </nav>
    </div>
    <slot name="actions" />
  </div>
</template>
