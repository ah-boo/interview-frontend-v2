<script setup>
import { onMounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AppShell from '@/components/AppShell.vue'
import Toasts from '@/components/Toasts.vue'
import QuickNav from '@/components/QuickNav.vue'
import { useAuth } from '@/stores/auth.js'
import { clearCodes, loadCodes } from '@/stores/codes.js'
import { useUi } from '@/stores/ui.js'

const route = useRoute()
const ui = useUi()
const auth = useAuth()
auth.bindRouter(useRouter())
onMounted(() => {
  ui.applyTheme()
  ui.applyHelp()
})
// 화면이 쓰는 코드(이름 · 순서 · 배지 색)는 로그인한 뒤 한 번 받는다. 새로 고침해 로그인이 남아 있어도 받는다(2026-12-06 codes.md 0.1절 7번)
watch(() => auth.user?.employeeNo, (no) => (no ? loadCodes() : clearCodes()), { immediate: true })
</script>

<template>
  <RouterView v-if="route.meta.bare" />
  <AppShell v-else>
    <RouterView />
  </AppShell>
  <Toasts />
  <QuickNav />
</template>
