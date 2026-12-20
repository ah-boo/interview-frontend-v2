<script setup>
// 면접위원 화면의 질문 스타일 칩: 신입 조 준비 · 조 면접(2026-12-15 C-5. 12/14 설계 6-4, API 명세 12.1 의 personas[])과
// 경력 사전 리포트 · 면접 방(2026-12-15 E4. API 명세 12.2 · 17.1).
// "기본"과 사용 중인 질문 스타일마다 칩 하나. 칩을 누르면 그 질문 스타일의 말투로 바꾼 질문을 읽는다(useNewGradGroup.js · experiencedPersona.js).
// 모양은 관리자 질문 상세(ApplicantQuestionDialog.vue)의 칩과 같다.
import { badgeStyle } from '@/lib/badge-colors.js'

defineProps({
  chips: { type: Array, required: true }, // [{ id, name, tone, state }]
  modelValue: { type: String, default: null }, // 고른 질문 스타일 ID(기본이면 null)
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])
const CHIP_STATE = { RUNNING: '만드는 중', FAILED: '실패', NONE: '없음' }
</script>

<template>
  <div class="flex flex-wrap items-center gap-1.5 text-[0.84rem]" role="radiogroup" aria-label="질문 스타일">
    <span class="mr-0.5 text-faint">질문 스타일</span>
    <button type="button" role="radio" :aria-checked="!modelValue" class="btn btn-sm h-7 px-2.5" :class="!modelValue ? 'border-ink bg-sunken font-semibold' : 'text-sub'" :disabled="disabled" @click="emit('update:modelValue', null)">기본</button>
    <button v-for="c in chips" :key="c.id" type="button" role="radio" :aria-checked="modelValue === c.id" class="btn btn-sm h-7 gap-1.5 px-2.5" :class="modelValue === c.id ? 'border-ink bg-sunken font-semibold' : 'text-sub'" :disabled="disabled" :title="c.state === 'READY' ? `${c.name} 말투로 바꾼 질문` : `${c.name}: ${CHIP_STATE[c.state]}`" @click="emit('update:modelValue', c.id)">
      <span class="tone-code h-2 w-2 shrink-0 rounded-full bg-[rgb(var(--tone))]" :style="badgeStyle(c.tone)" aria-hidden="true" />{{ c.name }}<span v-if="c.state !== 'READY'" class="text-[0.78rem] font-normal text-faint">· {{ CHIP_STATE[c.state] }}</span>
    </button>
  </div>
</template>
