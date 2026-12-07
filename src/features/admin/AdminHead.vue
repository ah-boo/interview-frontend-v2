<script setup>
// 시스템 관리 화면의 머리(다섯 탭 공통): 제목과 설명, 탭 줄, 오른쪽에 그 탭의 주요 단추(#actions).
// 가져온 곳: 개발팀 features/admin/AdminTabs.vue + 기존 목업의 탭 넷(사용자와 권한, AI 모델, 시스템 상태, 질문 은행).
// 바꾼 것: 주소를 따로 두지 않고 ?tab= 으로 옮긴다. 개발팀 원본의 운영 현황 · 등록 · 일정 달력 · AI 품질 · 면접관 편차 · 면접 페르소나 탭은 가져오지 않았다.
import { useRouter } from 'vue-router'
import { Cpu, HeartPulse, Library, ListTree, ShieldCheck } from 'lucide-vue-next'

const props = defineProps({ tab: { type: String, required: true } })
const router = useRouter()

const TABS = [
  { key: 'users', label: '사용자와 권한', icon: ShieldCheck },
  { key: 'models', label: 'AI 모델', icon: Cpu },
  { key: 'system', label: '시스템 상태', icon: HeartPulse },
  // 제안(2026-12-07): 'AI 모델'과 '시스템 상태'를 합친 안. 비교하려고 옆에 둔다. 정해지면 위의 두 탭과 하나로 정리한다
  { key: 'overview', label: '시스템 상태(합친 안)', icon: HeartPulse },
  { key: 'bank', label: '질문 은행', icon: Library },
  { key: 'codes', label: '코드 관리', icon: ListTree },
]
const go = (key) => {
  if (key !== props.tab) router.push({ name: 'admin', query: key === 'users' ? {} : { tab: key } })
}
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div class="min-w-0">
      <h1 class="h-page">시스템 관리</h1>
      <p class="text-[0.9rem] text-sub">사용자의 역할, AI 작업에 쓰는 모델, 시스템 상태, 질문 은행, 코드를 관리합니다</p>
      <nav class="mt-2 flex border-b border-line" aria-label="시스템 관리 하위 메뉴">
        <button v-for="t in TABS" :key="t.key" type="button" class="tab" :class="{ 'tab-on': tab === t.key }" :aria-current="tab === t.key ? 'page' : undefined" @click="go(t.key)">
          <component :is="t.icon" :size="15" />{{ t.label }}
        </button>
      </nav>
    </div>
    <slot name="actions" />
  </div>
</template>
