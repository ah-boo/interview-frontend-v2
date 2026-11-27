<script setup>
// 목록 카드 도구 줄의 탭(예: 전체 / 신입 / 경력). 값은 부모가 든다(v-model). options: [{ value, label }]
defineProps({
  modelValue: { type: String, default: '' },
  options: { type: Array, required: true },
  label: { type: String, required: true },
})
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <div class="ml-1 flex items-center border-l border-line pl-2" role="tablist" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value || '__all'"
      type="button"
      class="tab h-9"
      :class="{ 'tab-on': modelValue === o.value }"
      role="tab"
      :aria-selected="modelValue === o.value"
      @click="emit('update:modelValue', o.value)"
    >
      {{ o.label }}
    </button>
  </div>
</template>
