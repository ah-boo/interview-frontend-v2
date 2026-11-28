<script setup>
// 시스템 관리: 탭 넷(사용자와 권한, AI 모델, 시스템 상태, 질문 은행). 기존 목업(interview-mockup-2026-w53.html)의 "시스템 관리"에서 가져왔다.
// 탭은 주소의 ?tab= 에 남긴다(없으면 사용자와 권한). 신입 · 경력 화면과 같은 틀이다.
// 개발팀 원본은 탭마다 주소가 따로다(/admin/models, /admin/system, /question-bank). 전환할 때 탭 파일을 그 주소에 잇는다.
// 탭마다 머리 오른쪽의 주요 단추가 달라서, 머리(AdminHead)는 각 탭 파일이 그린다.
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import UsersTab from './UsersTab.vue'
import ModelsTab from './ModelsTab.vue'
import SystemStatusTab from './SystemStatusTab.vue'
import QuestionBankTab from './QuestionBankTab.vue'

const route = useRoute()
const TAB = { users: UsersTab, models: ModelsTab, system: SystemStatusTab, bank: QuestionBankTab }
const tab = computed(() => (Object.hasOwn(TAB, route.query.tab) ? String(route.query.tab) : 'users'))
</script>

<template>
  <component :is="TAB[tab]" :key="tab" />
</template>
