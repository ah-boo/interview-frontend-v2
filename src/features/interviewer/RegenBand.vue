<script setup>
// "내가 다시 만든 질문" 띠: 신입 조 면접과 경력 면접 전 화면이 같이 쓴다(같은 뜻은 화면마다 따로 그리지 않는다. 2026-11-27 정밀 검토).
// 다시 만든 질문 수와 따로 다시 만든 꼬리 질문 수, 마지막으로 만든 때, 오른쪽 "처음 질문으로"(되돌릴 수 있을 때만).
// 2026-12-10(목업 2026-12-09 "질문별로 페르소나를 적용". API 명세 12.1 의 regen.mains · follows): 묶음 전체의 페르소나 배지(없으면 "페르소나 없이")와
//   다시 만든 이유를 뺐다. 페르소나는 질문마다 배지로 보인다. "n번째"도 지금 다시 만든 수로 바꿨다.
// [디자인 시안 2026-11-29] 띠 전체에 깔던 파란 면을 빼고 왼쪽 세로선으로 표시했다(강조는 색 면이 아니라 왼쪽 세로선). 동작과 데이터는 그대로다.
// 2026-11-29 사용자 지시: "처음 질문으로"는 되돌릴 수 없으므로(다시 만든 질문을 되찾을 수 없다) 누르면 먼저 묻는다. 묻는 창은 이 띠가 띄우고, 확인하면 reset 을 알린다.
import { ref } from 'vue'
import { Sparkles } from 'lucide-vue-next'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { mdhm } from '@/lib/format.js'

const props = defineProps({
  regen: { type: Object, required: true }, // { at(마지막으로 만든 때), round, mains(다시 만든 질문 수), follows(따로 다시 만든 꼬리 질문 수) }
  canReset: Boolean, // "처음 질문으로"를 보이는가(면접일이 지났거나 면접이 시작되면 숨긴다)
  busy: Boolean,
})
const emit = defineEmits(['reset'])
const asking = ref(false)
function confirm() {
  asking.value = false
  emit('reset')
}
const countText = () => [props.regen.mains ? `질문 ${props.regen.mains}개` : '', props.regen.follows ? `꼬리 질문 ${props.regen.follows}개` : ''].filter(Boolean).join(' · ')
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-l-2 border-line border-l-brand py-2.5 pl-3.5 pr-4 text-[0.86rem]">
    <span class="flex items-center gap-1.5 font-semibold text-brand-ink"><Sparkles :size="15" />내가 다시 만든 질문입니다</span>
    <span class="tabular-nums text-faint"><template v-if="countText()">{{ countText() }} · </template>마지막 {{ mdhm(regen.at) }}</span>
    <button v-if="canReset" type="button" class="btn btn-sm ml-auto" :disabled="busy" @click="asking = true">처음 질문으로</button>
    <ConfirmDialog v-if="asking" title="처음 질문으로 돌아갈까요?" confirm-label="처음 질문으로" danger @confirm="confirm" @cancel="asking = false">
      <p>내가 다시 만든 질문이 모두 없어지고 <b class="text-ink">되찾을 수 없습니다.</b> 이 질문에 해 둔 ‘물었음’ 표시도 지워집니다.</p>
      <p>처음 질문은 정해진 때에 시스템이 만든 질문입니다. 다시 만들려면 질문을 골라 ‘고른 질문 다시 만들기’를 새로 눌러야 합니다.</p>
    </ConfirmDialog>
  </div>
</template>
