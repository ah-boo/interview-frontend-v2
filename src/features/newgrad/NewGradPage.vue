<script setup>
// 신입: 탭 둘(지원자 · 질문, 면접 일정). 탭은 주소의 ?tab= 에 남긴다(없으면 지원자 · 질문).
// 탭마다 머리 오른쪽의 주요 단추가 달라서, 머리(NewGradHead)는 각 탭 파일이 그린다.
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ApplicantsTab from './ApplicantsTab.vue'
import ScheduleTab from './ScheduleTab.vue'

const route = useRoute()
const TAB = { applicants: ApplicantsTab, schedule: ScheduleTab }
const tab = computed(() => (Object.hasOwn(TAB, route.query.tab) ? String(route.query.tab) : 'applicants'))
</script>

<template>
  <component :is="TAB[tab]" :key="tab" />
</template>
