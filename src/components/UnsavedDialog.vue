<script setup>
// "저장하지 않은 변경이 있습니다" 확인 창. lib/unsaved.js 의 useUnsavedGuard 가 돌려준 것을 guard 로 넘긴다.
// 계속 고치기: 하려던 일(탭 바꾸기, 나가기, 창 닫기, 가져오기)을 그만둔다. 버리기: 고치던 값을 버리고 그 일을 한다.
import ConfirmDialog from '@/components/ConfirmDialog.vue'

defineProps({
  guard: { type: Object, required: true },
  message: { type: String, default: '저장하지 않고 나가면 고치던 내용이 사라집니다.' },
})
</script>

<template>
  <ConfirmDialog v-if="guard.asking.value" title="저장하지 않은 변경이 있습니다" confirm-label="버리기" cancel-label="계속 고치기" danger @confirm="guard.discard()" @cancel="guard.keep()">
    <p>{{ message }}</p>
  </ConfirmDialog>
</template>
