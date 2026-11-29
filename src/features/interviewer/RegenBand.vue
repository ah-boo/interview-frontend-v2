<script setup>
// "내가 다시 만든 질문" 띠: 신입 조 면접과 경력 면접 전 화면이 같이 쓴다(같은 뜻은 화면마다 따로 그리지 않는다. 2026-11-27 정밀 검토).
// 페르소나 배지(없으면 "페르소나 없이"), 다시 만든 이유, 다시 만든 때와 횟수, 오른쪽 "처음 질문으로"(되돌릴 수 있을 때만).
// [디자인 시안 2026-11-29] 띠 전체에 깔던 파란 면을 빼고 왼쪽 세로선으로 표시했다(강조는 색 면이 아니라 왼쪽 세로선). 동작과 데이터는 그대로다.
import { Sparkles } from 'lucide-vue-next'
import { mdhm } from '@/lib/format.js'
import { REGEN_REASON, labelOf } from '@/lib/labels.js'

const props = defineProps({
  regen: { type: Object, required: true }, // { personaName, personaTone, reasons[], note, at, round }
  canReset: Boolean, // "처음 질문으로"를 보이는가(면접일이 지났거나 면접이 시작되면 숨긴다)
  busy: Boolean,
})
const emit = defineEmits(['reset'])
const reasonText = () => [...props.regen.reasons.map((k) => labelOf(REGEN_REASON, k)), ...(props.regen.note ? [`“${props.regen.note}”`] : [])].join(', ')
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-l-2 border-line border-l-brand py-2.5 pl-3.5 pr-4 text-[0.86rem]">
    <span class="flex items-center gap-1.5 font-semibold text-brand-ink"><Sparkles :size="15" />내가 다시 만든 질문입니다</span>
    <span class="badge" :class="`tone-${regen.personaTone}`">{{ regen.personaName || '페르소나 없이' }}</span>
    <span v-if="reasonText()" class="min-w-0 text-sub">이유: {{ reasonText() }}</span>
    <span class="tabular-nums text-faint">{{ mdhm(regen.at) }}<template v-if="regen.round > 1"> · {{ regen.round }}번째</template></span>
    <button v-if="canReset" type="button" class="btn btn-sm ml-auto" :disabled="busy" @click="emit('reset')">처음 질문으로</button>
  </div>
</template>
