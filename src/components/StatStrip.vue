<script setup>
// 숫자 줄: 칸마다 카드로 만들지 않고 세로선으로 나눈 한 줄. items: [{ label, value, unit?, tone? }]
// tone 은 글자 색 클래스(text-bad, text-ok …). 없으면 본문 색.
defineProps({ items: { type: Array, required: true } })
</script>

<template>
  <div class="flex flex-wrap gap-y-2">
    <div v-for="(s, i) in items" :key="s.label" class="min-w-[104px] pr-6" :class="i ? 'border-l border-line pl-6' : ''">
      <p class="text-[0.78rem] font-semibold text-faint">{{ s.label }}</p>
      <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]" :class="s.tone || ''">{{ s.value }}<span v-if="s.unit">{{ s.unit }}</span></p>
    </div>
  </div>
</template>
