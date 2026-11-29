<script setup>
import { onBeforeUnmount, onMounted } from 'vue'
import { X } from 'lucide-vue-next'
// maxWidth: 넓은 팝업이 필요할 때 폭을 직접 준다(예: "1080px"). 개발팀 원본에 보탠 속성이다.
defineProps({ title: { type: String, required: true }, wide: Boolean, maxWidth: { type: String, default: '' } })
const emit = defineEmits(['close'])
const onKey = (e) => e.key === 'Escape' && emit('close')
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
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
