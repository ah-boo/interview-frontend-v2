<script>
// 겹쳐 뜬 창의 순서(맨 뒤가 맨 위). 창 위에 확인 창이 떴을 때 Esc 는 맨 위 창만 닫는다(2026-11-29 사용자 지시: 둘이 함께 닫히던 것을 막는다)
const stack = []
</script>

<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import { X } from 'lucide-vue-next'
// maxWidth: 넓은 팝업이 필요할 때 폭을 직접 준다(예: "1080px"). 개발팀 원본에 보탠 속성이다.
defineProps({ title: { type: String, required: true }, wide: Boolean, maxWidth: { type: String, default: '' } })
const emit = defineEmits(['close'])
const id = Symbol('modal')
const onKey = (e) => e.key === 'Escape' && stack[stack.length - 1] === id && emit('close')
onMounted(() => {
  stack.push(id)
  window.addEventListener('keydown', onKey)
})
onBeforeUnmount(() => {
  const at = stack.indexOf(id)
  if (at >= 0) stack.splice(at, 1)
  window.removeEventListener('keydown', onKey)
})
</script>

<template>
  <Teleport to="body">
    <div class="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]" @mousedown.self="emit('close')">
      <div class="card flex max-h-[88vh] w-full animate-pop flex-col shadow-pop" :class="maxWidth ? '' : wide ? 'max-w-3xl' : 'max-w-lg'" :style="maxWidth ? { maxWidth } : null" role="dialog" aria-modal="true" :aria-label="title">
        <header class="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 class="h-sec">{{ title }}</h2>
          <button class="btn btn-ghost btn-icon btn-sm" aria-label="닫기" @click="emit('close')"><X :size="18" /></button>
        </header>
        <div class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"><slot /></div>
        <footer v-if="$slots.footer" class="flex justify-end gap-2 border-t border-line px-5 py-3"><slot name="footer" /></footer>
      </div>
    </div>
  </Teleport>
</template>
