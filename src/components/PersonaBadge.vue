<script setup>
// 질문 스타일 배지: 질문 스타일의 이름을 그 질문 스타일의 배지 색으로 보인다(2026-12-10. 목업의 같은 이름 부품. 질문마다 적용된 질문 스타일을 보이면서 그리는 곳이 늘어 부품으로 묶었다).
// 쓰는 곳: 면접위원의 질문 목록(신입 조 준비 · 조 면접, 경력 사전 리포트)과 "고른 질문 다시 만들기" 팝업.
// persona: { name, tone }. tone 은 배지 색 코드(고정 목록 lib/badge-colors.js)다. 색은 앞의 질문 스타일 배지와 같이 lib/badge-colors.js 로 입힌다.
// title 을 null 로 주면 풍선 글을 달지 않는다(팝업의 고르는 칸).
import { badgeStyle } from '@/lib/badge-colors.js'

defineProps({ persona: { type: Object, required: true }, title: { type: String, default: undefined } })
</script>

<template>
  <span class="badge tone-code" :style="badgeStyle(persona.tone)" :title="title === undefined ? `${persona.name} 질문 스타일로 다시 만든 질문입니다` : title || undefined">{{ persona.name }}</span>
</template>
