<script setup>
// 열거형 값을 받아 한국어 배지로 그린다. map은 lib/labels.js의 표. 색 점은 .badge가 tone에 맞춰 그린다.
import { computed } from 'vue'
const props = defineProps({ map: { type: Object, required: true }, value: { type: String, default: null } })
const item = computed(() => props.map[props.value] || { label: '-', tone: 'neutral' })
</script>

<template>
  <span class="badge" :class="`tone-${item.tone || 'neutral'}`">
    {{ item.label }}
  </span>
</template>
