<script setup>
// 목록 카드 도구 줄의 검색 칸. 값은 부모가 든다(v-model).
import { Search } from 'lucide-vue-next'
defineProps({ modelValue: { type: String, default: '' }, placeholder: { type: String, required: true } })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="relative w-60">
    <Search :size="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
    <input class="input pl-9" :placeholder="placeholder" :aria-label="placeholder" autocomplete="off" :value="modelValue" @input="emit('update:modelValue', $event.target.value)" />
  </div>
</template>
