<script setup>
// 열거형 값을 받아 한국어 배지로 그린다. map은 lib/labels.js의 표. 색 점은 .badge가 tone에 맞춰 그린다.
// 코드 그룹에 묶인 표는 코드 표의 이름 · 배지 색을 먼저 쓴다(2026-12-06. lib/labels.js 의 labelOf · toneOf)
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
