<script setup>
// 둘 가운데 하나를 고르는 두 칸(또는 여러 칸) 버튼. 고른 쪽이 눌린 모양이다. 값은 부모가 든다(v-model).
// 2026-12-09 새로 만듦: 머리줄의 화면 전환(관리자 · 면접위원)에 쓴다. 눌린 칸의 모양은 왼쪽 메뉴에서 고른 메뉴와 같다(흰 면 + 테두리 + 파란 글자).
// options: [{ value, label, title }]
// 화면 안에서 고르는 것은 이것이 아니라 밑줄 탭(.tab)을 쓴다(2026-12-16. 지원자 상세의 면접 종류도 밑줄 탭으로 바꿨다)
defineProps({
  modelValue: { type: String, default: '' },
  options: { type: Array, required: true },
  label: { type: String, required: true },
})
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="flex h-8 shrink-0 items-center gap-0.5 rounded-md bg-sunken px-[3px]" role="group" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="flex h-[26px] items-center whitespace-nowrap rounded px-[11px] text-[0.84rem] transition-colors"
      :class="[modelValue === o.value ? 'bg-surface font-bold text-brand shadow-[0_0_0_1px_rgb(var(--line))]' : 'font-semibold text-sub hover:text-ink']"
      :aria-pressed="modelValue === o.value"
      :title="o.title"
      @click="modelValue === o.value || emit('update:modelValue', o.value)"
    >
      {{ o.label }}
    </button>
  </div>
</template>
