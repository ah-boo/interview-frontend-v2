<script setup>
// 신입 > 지원자: "질문 n명 다시 만들기"(확인이 필요한 지원자 모두)를 누르면 뜨는 창(2026-11-29 사용자 지시).
// 지금 바로 만들지, 시각을 정해 그때부터 만들지 고른다. 모양은 질문 엑셀 내려받기 창(QuestionExportDialog.vue)의 범위 고르기와 같다.
//  - 지금 바로: 지금부터 면접일이 가까운 지원자부터 차례로 만든다(한꺼번에 접수하지 않는다. 사내 LLM 의 호출 제한 때문이다).
//  - 시각을 정해: 그 시각부터 면접일이 가까운 지원자부터 차례로 만든다. 오늘 그 시각이 지났으면 내일이다. 예약은 하나만 둔다.
// 저장은 부모가 한다(submit 이 약속을 돌려준다. 끝나면 창을 닫는다).
// 2026-12-18 사용자 지시 "직무/인성 따로따로 다시 만들기": 면접 종류마다 만든다(kinds. 2026-12-30: "전체 다시 만들기"는 여러 면접 종류를 한 번에 준다). 그 면접 종류의 리포트를 먼저 다시 만들고 그 리포트로 질문을 만든다고 적고,
//   다른 면접 종류(others)는 건드리지 않는다고 알린다. 예약은 면접 종류마다 하나다(2026-12-18 사용자 확인): 다른 면접 종류의 예약은 그대로이고,
//   이 면접 종류의 예약이 이미 있으면(plans) 이번에 누른 것으로 바뀐다고 한 줄로 알린다.
import { computed, ref } from 'vue'
import { RefreshCw } from 'lucide-vue-next'
import { mdhm } from '@/lib/format.js'
import { regenFresh } from '@/lib/question-check.js'
import Modal from '@/components/Modal.vue'

const props = defineProps({
  kinds: { type: Array, required: true }, // 다시 만들 면접 종류(목록 응답의 interviewKinds 줄). 접수될 지원자 수는 regenTargets
  others: { type: String, default: '' }, // 고르지 않은 면접 종류 이름("임원면접"). 건드리지 않는다고 적는다
  plans: { type: Array, default: () => [] }, // 고른 면접 종류에 이미 있는 예약 [{ name, started, startAt }]
  submit: { type: Function, required: true }, // (startAt | '') => Promise. '' 이면 지금 바로
})
const emit = defineEmits(['close'])

const fresh = computed(() => regenFresh('question', props.kinds)) // 모두 한 번도 만든 적이 없다("다시"를 빼고 적는다)
const title = computed(() => `${props.kinds.length === 1 ? `${props.kinds[0].name} 질문 ${props.kinds[0].regenTargets}명` : '질문 전체'} ${fresh.value ? '만들기' : '다시 만들기'}`)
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
  <Modal :title="title" @close="emit('close')">
    <div class="space-y-3">
      <p class="text-[0.93rem] leading-relaxed text-sub">질문이 {{ fresh ? '아직 만들어지지 않은' : '정상적으로 만들어지지 않은' }} 지원자가 대상입니다: <template v-for="(k, i) in kinds" :key="k.interviewType">{{ i ? ' · ' : '' }}<b class="font-semibold tabular-nums text-ink">{{ k.name }} {{ k.regenTargets }}명</b></template>. {{ kinds.length > 1 ? '면접마다 ' : '' }}리포트를 먼저 {{ fresh ? '' : '다시 ' }}만들고, 그 리포트로 질문을 만듭니다.</p>
      <p class="text-[0.93rem] text-sub">{{ others ? `${others}의 리포트와 질문은 건드리지 않습니다.` : '한 지원자의 면접 가운데 정상인 것은 그대로 둡니다.' }}</p>
      <p v-for="p in plans" :key="p.interviewType" class="border-l-2 border-brand pl-3 text-[0.88rem] leading-snug text-sub" role="status">{{ p.name }} 다시 만들기가 이미 {{ p.started ? '차례로 진행 중입니다' : `${mdhm(p.startAt)}부터로 예약되어 있습니다` }}. 여기서 누르면 그 예약이 이번 것으로 바뀝니다.</p>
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
      <p class="text-[0.82rem] leading-snug text-faint">예약은 면접 종류마다 따로 둡니다. 다른 면접 종류의 예약은 그대로입니다.</p>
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
