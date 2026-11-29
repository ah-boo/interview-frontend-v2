<script setup>
// 읽기에 실패했을 때의 자리(2026-11-29 사용자 지시): 목록을 읽지 못했는데 "없습니다"(EmptyState)로 보이면 정말 없는 것으로 읽힌다.
// 무엇을 읽지 못했는지(title)와 "다시 읽기" 단추를 보여 준다. 이 상태에서는 빈 화면 안내를 그리지 않고, 그 데이터에 기대는 단추를 켜지 않는다.
// busy: 다시 읽는 동안 단추를 잠근다. 다시 읽기는 부모가 한다(retry).
import { RefreshCw, TriangleAlert } from 'lucide-vue-next'

defineProps({
  title: { type: String, required: true }, // 예: "지원자 목록을 불러오지 못했습니다"
  hint: { type: String, default: '네트워크나 서버 상태를 확인한 뒤 다시 읽어 주세요.' },
  busy: Boolean,
})
const emit = defineEmits(['retry'])
</script>

<template>
  <div class="flex flex-col items-center justify-center gap-1.5 px-6 py-10 text-center" role="alert">
    <div class="mb-1 flex h-11 w-11 items-center justify-center rounded-lg bg-sunken text-bad"><TriangleAlert :size="22" /></div>
    <p class="font-semibold">{{ title }}</p>
    <p v-if="hint" class="max-w-sm text-[0.9rem] text-sub">{{ hint }}</p>
    <button type="button" class="btn btn-sm mt-2" :disabled="busy" @click="emit('retry')"><RefreshCw :size="14" :class="{ 'animate-spin': busy }" />다시 읽기</button>
  </div>
</template>
