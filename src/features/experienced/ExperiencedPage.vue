<script setup>
// 경력: 탭 넷(지원자, 질문, 면접 일정, AI 리포트). 2026-11-26 사용자 결정(탭 셋), 2026-12-15 사용자 결정 "신입 채용 화면과 동일한 구성으로":
// 신입처럼 "지원자 · 질문"을 지원자 · 질문 두 탭으로 나눴다. 두 탭은 같은 파일(ApplicantsTab.vue)을 view 로 나눠 그린다.
// 탭은 주소의 ?tab= 에 남긴다(없으면 지원자. 질문은 ?tab=questions). 시즌은 두지 않는다(경력은 채용 시스템에서 수시로 가져온다).
// 경력은 엑셀을 올리지 않고 채용 시스템에서 API로 지원자 정보를 가져온다. 면접 일정도 그때 함께 들어온다(2026-11-27).
// AI 리포트 탭(2026-12-05 "면접 평가"에서 이름을 바꿈)에는 평가 입력이 없다. 끝난 면접마다 AI 리포트가 만들어졌는지, 면접위원에게 메일이 갔는지 본다(4차 미팅: 시스템 안의 평가 기능 제외).
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import ApplicantsTab from './ApplicantsTab.vue'
import ScheduleTab from './ScheduleTab.vue'
import ReportTab from './ReportTab.vue'

const route = useRoute()
const TAB = { applicants: ApplicantsTab, questions: ApplicantsTab, schedule: ScheduleTab, report: ReportTab }
const tab = computed(() => (Object.hasOwn(TAB, route.query.tab) ? String(route.query.tab) : 'applicants'))
</script>

<template>
  <component :is="TAB[tab]" :key="tab" v-bind="tab === 'questions' ? { view: 'questions' } : {}" />
</template>
