<script setup>
// 위쪽 줄의 시스템 상태 버튼: 면접위원이 음성 인식과 LLM이 지금 괜찮은지, 얼마나 기다리는지 한눈에 본다.
// 누르면 서비스별 상태와 예상 대기 시간이 뜬다. 30초마다 다시 읽는다.
// API 명세 2.13(api/index.js 의 systemApi).
import { computed, onMounted, ref } from 'vue'
import LoadFailed from '@/components/LoadFailed.vue'
import Modal from '@/components/Modal.vue'
import SystemStatusPanel from '@/components/SystemStatusPanel.vue'
import { systemApi } from '@/api/index.js'
import { usePolling } from '@/lib/poll.js'
import { SYSTEM_STATUS, labelOf, toneOf } from '@/lib/labels.js'
import { useAuth } from '@/stores/auth.js'

const status = ref(null)
const open = ref(false)

const failed = ref(false) // 마지막 읽기가 실패했다(알림은 띄우지 않고 칩에만 적는다)
const reading = ref(false)

async function load() {
  reading.value = true
  try {
    status.value = await systemApi.status()
    failed.value = false
  } catch {
    failed.value = true
  } finally {
    reading.value = false
  }
}
onMounted(load)
usePolling(load, { interval: 30000 })

// 가장 나쁜 상태 하나로 요약한다
const auth = useAuth()
const RANK = { OK: 0, DEGRADED: 1, DOWN: 2 }
const worst = computed(() => (status.value?.services || []).reduce((w, s) => (RANK[s.status] > RANK[w.status] ? s : w), { status: 'OK' }))
const briefing = computed(() => status.value?.waits?.find((w) => w.key === 'BRIEFING'))
const text = computed(() => {
  if (failed.value) return '상태를 읽지 못함'
  if (!status.value) return '상태 확인 중'
  if (worst.value.status === 'OK') return 'AI 정상'
  // 서비스 이름(LLM · DB 같은 개발 말)은 관리자에게만 보인다. 면접위원에게는 "AI"라고만 적는다
  return `${auth.isAdmin ? worst.value.name : 'AI'} ${labelOf(SYSTEM_STATUS, worst.value.status)}`
})
</script>

<template>
  <button class="badge h-7 cursor-pointer px-2.5 hover:bg-sunken" :class="`tone-${failed ? 'warn' : status ? toneOf(SYSTEM_STATUS, worst.status) : 'neutral'}`" title="시스템 상태 보기" @click="open = true">
    {{ text }}<template v-if="status && !failed && briefing && worst.status !== 'OK'"> · 사전 리포트 약 {{ briefing.seconds }}초</template>
  </button>

  <Modal v-if="open && (status || failed)" title="시스템 상태" @close="open = false">
    <LoadFailed v-if="failed" title="시스템 상태를 불러오지 못했습니다" :busy="reading" @retry="load" />
    <SystemStatusPanel v-else :status="status" />
    <p class="mt-3 text-[0.8rem] leading-snug text-faint">AI가 늦거나 멈춰도 면접은 계속할 수 있습니다. 준비된 질문은 그대로 쓸 수 있고, 밀린 작업은 상태가 풀리면 이어서 처리됩니다.</p>
    <template #footer><button class="btn" @click="open = false">닫기</button></template>
  </Modal>
</template>
