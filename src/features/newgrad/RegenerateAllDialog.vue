<script setup>
// 신입 > 지원자 · 질문: "질문 n명 다시 만들기"(확인이 필요한 지원자 모두)를 누르면 뜨는 창(2026-11-29 사용자 지시).
// 지금 바로 만들지, 시각을 정해 그때부터 만들지 고른다. 모양은 질문 엑셀 내려받기 창(QuestionExportDialog.vue)의 범위 고르기와 같다.
//  - 지금 바로: 지금부터 면접일이 가까운 지원자부터 차례로 만든다(한꺼번에 접수하지 않는다. 사내 LLM 의 호출 제한 때문이다).
//  - 시각을 정해: 그 시각부터 면접일이 가까운 지원자부터 차례로 만든다. 오늘 그 시각이 지났으면 내일이다. 예약은 하나만 둔다.
// 저장은 부모가 한다(submit 이 약속을 돌려준다. 끝나면 창을 닫는다).
import { computed, ref } from 'vue'
import { RefreshCw } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'

const props = defineProps({
  count: { type: Number, required: true }, // 확인이 필요한 지원자 수
  fresh: Boolean, // 모두 한 번도 만든 적이 없다("다시"를 빼고 적는다)
  submit: { type: Function, required: true }, // (startAt | '') => Promise. '' 이면 지금 바로
})
const emit = defineEmits(['close'])

const mode = ref('NOW') // NOW | LATER
const hour = ref('21:00')
// 고를 수 있는 시각: 한 시간 단위
const HOURS = Array.from({ length: 24 }, (_, h) => `${String(h).padStart(2, '0')}:00`)
const busy = ref(false)
// 고른 시각이 오늘 이미 지났으면 내일 그 시각이다
const dayWord = computed(() => {
  const now = new Date()
  return Number(hour.value.slice(0, 2)) * 60 <= now.getHours() * 60 + now.getMinutes() ? '내일' : '오늘'
})

async function go() {
  if (busy.value) return
  busy.value = true
  try {
    await props.submit(mode.value === 'LATER' ? hour.value : '')
    emit('close')
  } catch {
    // 알림은 부모가 띄운다. 창은 그대로 둔다
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal :title="`질문 ${count}명 ${fresh ? '만들기' : '다시 만들기'}`" @close="emit('close')">
    <div class="space-y-3">
      <p class="text-[0.93rem] text-sub">{{ fresh ? `아직 질문을 만들지 않은 지원자 ${count}명의 질문과 사전 리포트를 만듭니다.` : `질문이 정상적으로 만들어지지 않은 지원자 ${count}명의 질문과 사전 리포트를 다시 만듭니다.` }} 지금 바로 만들까요?</p>
      <div class="space-y-1.5" role="radiogroup" aria-label="만드는 때">
        <label class="flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5" :class="mode === 'NOW' ? 'border-brand bg-brand-soft/40' : 'border-line'">
          <input v-model="mode" type="radio" value="NOW" class="h-4 w-4 accent-[rgb(var(--brand))]" :disabled="busy" />
          <span class="font-semibold">지금 바로 만들기</span><span class="text-[0.88rem] text-sub">지금부터 면접일이 가까운 지원자부터 차례로 만듭니다</span>
        </label>
        <label class="flex cursor-pointer flex-wrap items-center gap-2.5 rounded-md border px-3 py-2.5" :class="mode === 'LATER' ? 'border-brand bg-brand-soft/40' : 'border-line'">
          <input v-model="mode" type="radio" value="LATER" class="h-4 w-4 accent-[rgb(var(--brand))]" :disabled="busy" />
          <span class="font-semibold">시각을 정해 만들기</span>
          <select v-model="hour" class="input h-8 w-[104px] text-[0.9rem] tabular-nums" aria-label="시작 시각" :disabled="busy" @change="mode = 'LATER'">
            <option v-for="h in HOURS" :key="h" :value="h">{{ h }}</option>
          </select>
          <span class="text-[0.88rem] text-sub">{{ dayWord }} {{ hour }}부터 면접일이 가까운 지원자부터 차례로 만듭니다</span>
        </label>
      </div>
      <p class="text-[0.82rem] leading-snug text-faint">한 번에 한두 명씩 차례로 만들어서, 지원자가 많으면 다 만드는 데 시간이 오래 걸립니다. 만드는 동안에도 화면은 그대로 쓸 수 있고, 남은 것은 취소할 수 있습니다.</p>
    </div>
    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="emit('close')">취소</button>
      <button type="button" class="btn btn-primary" :disabled="busy" @click="go">
        <RefreshCw :size="16" />{{ busy ? '요청하는 중…' : mode === 'LATER' ? `${dayWord} ${hour}에 만들기` : '지금 만들기' }}
      </button>
    </template>
  </Modal>
</template>
