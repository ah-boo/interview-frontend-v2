<script setup>
// 확인 창: 되돌릴 수 없거나 여러 건에 한꺼번에 미치는 일을 하기 전에 한 번 묻는다(2026-11-29 사용자 지시).
// 본문(기본 슬롯)에는 "무엇이 어떻게 되는지"를 적는다. 단추는 둘이다: 그만두기(cancel) / 하기(confirm).
// danger: 지우기 · 버리기처럼 없어지는 일이면 빨간 단추. busy: 하는 동안 두 단추를 잠그고 닫히지 않게 한다.
// window.confirm 은 쓰지 않는다(화면의 다른 창과 모양 · 글이 달라지고 Esc · 바깥 누르기가 다르게 먹는다).
import Modal from '@/components/Modal.vue'

defineProps({
  title: { type: String, required: true },
  confirmLabel: { type: String, default: '확인' },
  cancelLabel: { type: String, default: '취소' },
  danger: Boolean,
  busy: Boolean,
})
const emit = defineEmits(['confirm', 'cancel'])
</script>

<template>
  <Modal :title="title" @close="!busy && emit('cancel')">
    <div class="space-y-2 text-[0.93rem] leading-relaxed text-sub"><slot /></div>
    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="emit('cancel')">{{ cancelLabel }}</button>
      <button type="button" class="btn" :class="danger ? 'btn-danger' : 'btn-primary'" :disabled="busy" @click="emit('confirm')">{{ confirmLabel }}</button>
    </template>
  </Modal>
</template>
