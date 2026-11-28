<script setup>
// [시안] 질문 창을 어떤 창으로 띄울지 고른다: 항상 위 창(세로는 화면의 80%쯤까지) / 일반 창(세로를 꽉 채우지만 다른 화면에 가려진다).
// 2026-11-29 사용자 지시 "일반 창으로 바꾸는 시안도 목업에 우선". 가짜 데이터로 도는 화면(목업)에서만 보인다. 정해지면 이 부품은 없앤다.
import { isMock } from '@/api/http.js'
import { floatMode, setFloatMode } from '@/lib/floatWindow.js'

defineProps({ disabled: { type: Boolean, default: false } })

const MODES = [
  { key: 'top', label: '항상 위 창', title: '다른 화면을 봐도 가려지지 않습니다. 세로는 화면의 80%쯤까지만 커집니다' },
  { key: 'plain', label: '일반 창', title: '화면 오른쪽에 세로를 꽉 채워 띄웁니다. 다른 화면을 누르면 그 뒤로 가려집니다' },
]
</script>

<template>
  <div v-if="isMock" class="flex items-center gap-1.5" role="group" aria-label="질문 창 방식(시안)">
    <span class="text-[0.8rem] font-semibold text-faint">질문 창 시안</span>
    <div class="flex overflow-hidden rounded-md border border-line">
      <button
        v-for="m in MODES"
        :key="m.key"
        type="button"
        class="h-8 px-2.5 text-[0.84rem] font-semibold transition-colors disabled:opacity-50"
        :class="floatMode === m.key ? 'bg-brand-soft text-brand-ink' : 'text-sub hover:bg-sunken'"
        :aria-pressed="floatMode === m.key"
        :title="disabled ? '질문 창을 닫은 뒤에 바꿀 수 있습니다' : m.title"
        :disabled="disabled"
        @click="setFloatMode(m.key)"
      >
        {{ m.label }}
      </button>
    </div>
  </div>
</template>
