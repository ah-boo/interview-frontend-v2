<script setup>
// 목록 아래의 쪽 넘기기. 서버가 쪽 단위로 주는 목록에 쓴다(사용자와 권한은 화면에서 나눈다). page 는 0부터. 한 쪽에 다 들어오면 건수만 보여 준다.
import { computed } from 'vue'
import { ChevronLeft, ChevronRight } from 'lucide-vue-next'

const props = defineProps({
  page: { type: Number, required: true },
  size: { type: Number, required: true },
  total: { type: Number, required: true },
  unit: { type: String, default: '건' },
})
const emit = defineEmits(['update:page'])
const pages = computed(() => Math.max(1, Math.ceil(props.total / props.size)))
const from = computed(() => (props.total ? props.page * props.size + 1 : 0))
const to = computed(() => Math.min(props.total, (props.page + 1) * props.size))
</script>

<template>
  <div class="flex items-center justify-between gap-3 border-t border-line px-4 py-2.5 text-[0.86rem] text-faint">
    <span class="tabular-nums">{{ from }}–{{ to }} / {{ total }}{{ unit }}</span>
    <div v-if="pages > 1" class="flex items-center gap-1">
      <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="앞 쪽" :disabled="page <= 0" @click="emit('update:page', page - 1)"><ChevronLeft :size="16" /></button>
      <span class="tabular-nums text-sub">{{ page + 1 }} / {{ pages }}</span>
      <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="다음 쪽" :disabled="page >= pages - 1" @click="emit('update:page', page + 1)"><ChevronRight :size="16" /></button>
    </div>
  </div>
</template>
