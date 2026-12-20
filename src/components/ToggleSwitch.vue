<script setup>
// 켜고 끄는 스위치. 값은 부모가 들고 있고, 누르면 바꿀 값을 알려 준다.
// 모양(2026-12-18 사용자 결정 "표시가 든 각진 스위치"): 알약 대신 버튼과 같은 모서리(6px), 손잡이 안에 체크(켬) · 선(끔)을 넣어 색을 못 봐도 상태가 읽힌다.
// 꺼진 트랙은 배경과 3:1 이 넘게(bg-faint/75), 못 쓰는 상태는 반투명 대신 옅은 트랙 + 흐린 표시로 알린다(2026-12-19 검토).
// 크기는 모두 px 로 적는다(화면의 기준 글자 크기가 15px 이라 rem 으로 쓴 폭 w-10 은 37.5px 이 되어 손잡이가 트랙 밖으로 나갔다).
import { Check, Minus } from 'lucide-vue-next'
defineProps({ modelValue: Boolean, label: { type: String, required: true }, disabled: Boolean })
const emit = defineEmits(['update:modelValue'])
</script>

<template>
  <button
    type="button"
    role="switch"
    class="relative h-[22px] w-[40px] shrink-0 rounded-md transition-colors disabled:cursor-not-allowed disabled:bg-line"
    :class="modelValue ? 'bg-brand hover:bg-brand/90' : 'bg-faint/75 hover:bg-faint/90'"
    :aria-checked="modelValue"
    :aria-label="label"
    :title="label"
    :disabled="disabled"
    @click="emit('update:modelValue', !modelValue)"
  >
    <span class="absolute left-0.5 top-0.5 grid h-[18px] w-[18px] place-items-center rounded bg-surface transition-transform" :class="[modelValue ? 'translate-x-[18px]' : '', disabled ? 'text-faint' : modelValue ? 'text-brand' : 'text-faint']" aria-hidden="true">
      <component :is="modelValue ? Check : Minus" :size="12" :stroke-width="2.6" />
    </span>
  </button>
</template>
