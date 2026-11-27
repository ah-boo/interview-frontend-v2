<script setup>
// 구분(신입 · 경력) 배지. 모든 화면에서 같은 모양으로 쓴다: 신입은 파란 점, 경력은 초록 점(lib/labels.js 의 TRACK).
import { TRACK, labelOf, toneOf } from '@/lib/labels.js'
defineProps({ track: { type: String, default: null } })
</script>

<template>
  <span class="badge" :class="`tone-${toneOf(TRACK, track)}`">{{ labelOf(TRACK, track) }}</span>
</template>
