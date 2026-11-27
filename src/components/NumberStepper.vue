<script setup>
// − 숫자 + 로 작은 수를 고른다. 값은 부모가 든다(v-model).
defineProps({ modelValue: { type: Number, required: true }, min: { type: Number, default: 0 }, max: { type: Number, default: 99 }, disabled: Boolean })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="flex items-center gap-2">
    <button type="button" class="btn btn-sm btn-icon" aria-label="줄이기" :disabled="disabled || modelValue <= min" @click="emit('update:modelValue', modelValue - 1)">−</button>
    <span class="w-8 text-center text-[0.95rem] font-semibold tabular-nums">{{ modelValue }}</span>
    <button type="button" class="btn btn-sm btn-icon" aria-label="늘리기" :disabled="disabled || modelValue >= max" @click="emit('update:modelValue', modelValue + 1)">+</button>
  </div>
</template>
