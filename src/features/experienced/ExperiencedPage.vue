<script setup>
// 경력: 탭 셋(지원자, 면접 일정, AI 리포트). 2026-12-15 에 나눴던 질문 탭은 2026-12-30 사용자 결정으로 지원자 탭에 합치고 지웠다(신입과 같다).
// 탭은 주소의 ?tab= 에 남긴다(없거나 모르는 값이면 지원자. 예전 주소 ?tab=questions 도 지원자 탭이 나온다). 시즌은 두지 않는다(경력은 채용 시스템에서 수시로 가져온다).
// 경력은 엑셀을 올리지 않고 채용 시스템에서 API로 지원자 정보를 가져온다. 면접 일정도 그때 함께 들어온다(2026-11-27).
// AI 리포트 탭(2026-12-05 "면접 평가"에서 이름을 바꿈)에는 평가 입력이 없다. 끝난 면접마다 AI 리포트가 만들어졌는지, 면접위원에게 메일이 갔는지 본다(4차 미팅: 시스템 안의 평가 기능 제외).
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ApplicantsTab from './ApplicantsTab.vue'
import ScheduleTab from './ScheduleTab.vue'
import ReportTab from './ReportTab.vue'

const route = useRoute()
const TAB = { applicants: ApplicantsTab, schedule: ScheduleTab, report: ReportTab }
const tab = computed(() => (Object.hasOwn(TAB, route.query.tab) ? String(route.query.tab) : 'applicants'))
</script>

<template>
  <component :is="TAB[tab]" :key="tab" />
</template>
