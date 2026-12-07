<script setup>
// 시스템 관리: 탭 다섯(사용자와 권한, AI 모델, 시스템 상태, 질문 은행, 코드 관리). 앞의 넷은 기존 목업(interview-mockup-2026-w53.html)의 "시스템 관리"에서 가져왔고, 코드 관리는 2026-12-04에 더했다(API 명세 16장).
// 탭은 주소의 ?tab= 에 남긴다(없으면 사용자와 권한). 신입 · 경력 화면과 같은 틀이다.
// 개발팀 원본은 탭마다 주소가 따로다(/admin/models, /admin/system, /question-bank). 전환할 때 탭 파일을 그 주소에 잇는다.
// 탭마다 머리 오른쪽의 주요 단추가 달라서, 머리(AdminHead)는 각 탭 파일이 그린다.
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UsersTab from './UsersTab.vue'
import ModelsTab from './ModelsTab.vue'
import SystemStatusTab from './SystemStatusTab.vue'
import SystemOverviewTab from './SystemOverviewTab.vue'
import QuestionBankTab from './QuestionBankTab.vue'
import CodesTab from './CodesTab.vue'

const route = useRoute()
const TAB = { users: UsersTab, models: ModelsTab, system: SystemStatusTab, overview: SystemOverviewTab, bank: QuestionBankTab, codes: CodesTab }
const tab = computed(() => (Object.hasOwn(TAB, route.query.tab) ? String(route.query.tab) : 'users'))
</script>

<template>
  <component :is="TAB[tab]" :key="tab" />
</template>
