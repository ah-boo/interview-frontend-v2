<script setup>
// 시스템 관리 화면의 머리(탭 공통): 제목과 설명, 탭 줄, 오른쪽에 그 탭의 주요 단추(#actions).
// 가져온 곳: 개발팀 features/admin/AdminTabs.vue + 기존 목업의 탭(사용자와 권한, AI 모델, 시스템 상태). 질문 은행 탭은 2026-12-15 에 없앴다(API 명세 9.5). 2026-12-18 사용자 결정: 'AI 모델' 탭을 '시스템 상태' 탭에 합쳤다(탭 둘).
// 바꾼 것: 주소를 따로 두지 않고 ?tab= 으로 옮긴다. 개발팀 원본의 운영 현황 · 등록 · 일정 달력 · AI 품질 · 면접관 편차 · 면접 질문 스타일 탭은 가져오지 않았다.
import { useRouter } from 'vue-router'
import { HeartPulse, ShieldCheck } from 'lucide-vue-next'

const props = defineProps({ tab: { type: String, required: true } })
const router = useRouter()

const TABS = [
  { key: 'users', label: '사용자와 권한', icon: ShieldCheck },
  { key: 'system', label: '시스템 상태', icon: HeartPulse },
]
const go = (key) => {
  if (key !== props.tab) router.push({ name: 'admin', query: key === 'users' ? {} : { tab: key } })
}
</script>

<template>
  <div class="flex flex-wrap items-end justify-between gap-3">
    <div class="min-w-0">
      <h1 class="h-page">시스템 관리</h1>
      <p class="text-[0.9rem] text-sub">사용자의 역할, AI 작업에 쓰는 모델, 시스템 상태를 관리합니다</p>
      <nav class="mt-2 flex border-b border-line" aria-label="시스템 관리 하위 메뉴">
        <button v-for="t in TABS" :key="t.key" type="button" class="tab" :class="{ 'tab-on': tab === t.key }" :aria-current="tab === t.key ? 'page' : undefined" @click="go(t.key)">
          <component :is="t.icon" :size="15" />{{ t.label }}
        </button>
      </nav>
    </div>
    <slot name="actions" />
  </div>
</template>
