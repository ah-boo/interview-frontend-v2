<script setup>
// 열거형 값을 받아 한국어 배지로 그린다. map은 lib/labels.js의 표. 색 점은 .badge가 tone에 맞춰 그린다.
// 이름 · 배지 색은 lib/labels.js 의 labelOf · toneOf 로 읽는다
import { computed } from 'vue'
import { labelOf, toneOf } from '@/lib/labels.js'
const props = defineProps({ map: { type: Object, required: true }, value: { type: String, default: null } })
const item = computed(() => ({ label: labelOf(props.map, props.value), tone: props.value ? toneOf(props.map, props.value) : 'neutral' }))
</script>

<template>
  <span class="badge" :class="`tone-${item.tone || 'neutral'}`">
    {{ item.label }}
  </span>
</template>
