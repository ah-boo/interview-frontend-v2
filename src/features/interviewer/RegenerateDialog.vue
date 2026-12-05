<script setup>
// 면접위원 > 신입 > 조 면접과 경력 > 사전 리포트(면접 전)의 "질문 다시 만들기" 팝업: 페르소나를 고르고, 다시 만드는 이유를 고르거나 적는다(2026-11-27 사용자 결정).
// 다시 만든 질문은 그 면접위원의 화면에만 적용된다. 같은 조(경력은 같은 면접)의 다른 면접위원에게는 처음 질문이 그대로 보인다.
// 이유는 꼭 넣지 않아도 된다(입력 부담을 줄인다). 고른 이유와 적은 글은 AI가 질문을 다시 만들 때 참고한다.
// 페르소나 카드의 모양은 예전 경력 사전 리포트의 "내 페르소나"(2026-11-27 뺌) 카드와 같다.
// [디자인 시안 2026-11-29] 고른 페르소나 카드를 규칙의 표시(border-brand bg-brand-soft/40)로, 켜고 끄는 이유 단추를 규칙의 표시(border-ink bg-sunken)로 맞추고 켠 단추에 체크를 붙였다. 동작과 데이터는 그대로다.
import { computed, ref } from 'vue'
import { Check, Info, RefreshCw } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import { REGEN_REASON } from '@/lib/labels.js'
import { badgeStyle } from '@/lib/badge-colors.js'

const props = defineProps({
  applicantName: { type: String, required: true },
  interviewLabel: { type: String, required: true }, // 면접 종류의 이름(관리자가 정한 이름)
  count: { type: Number, default: 0 }, // 지금 질문 수
  personas: { type: Array, default: () => [] }, // 사용 중인 페르소나
  personaId: { type: String, default: null }, // 앞서 다시 만들 때 고른 페르소나(처음 값)
  others: { type: String, default: '같은 조의' }, // 다른 면접위원을 가리키는 말(경력: "같은 면접의")
  busy: Boolean,
})
const emit = defineEmits(['submit', 'close'])

const picked = ref(props.personaId)
const reasons = ref([]) // 고른 이유의 키
const note = ref('')
const REASONS = Object.entries(REGEN_REASON).map(([key, v]) => ({ key, label: v.label }))
const options = computed(() => [{ id: null, name: '페르소나 없이', tone: 'neutral', description: '에이전트가 만드는 표현 그대로 다시 만듭니다.' }, ...props.personas])
const toggle = (k) => (reasons.value = reasons.value.includes(k) ? reasons.value.filter((x) => x !== k) : [...reasons.value, k])
const submit = () => !props.busy && emit('submit', { personaId: picked.value, reasons: reasons.value, note: note.value.trim() })
</script>

<template>
  <Modal title="질문 다시 만들기" wide @close="!busy && emit('close')">
    <div class="space-y-4">
      <p class="text-[0.9rem] leading-relaxed text-sub"><b class="font-semibold text-ink">{{ applicantName }}</b> 지원자의 {{ interviewLabel }} 질문 {{ count }}개를 다시 만듭니다. 내 화면에만 적용되고, {{ others }} 다른 면접위원에게는 처음 질문이 그대로 보입니다.</p>

      <div>
        <p class="label mb-1">페르소나</p>
        <div class="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="페르소나">
          <button v-for="o in options" :key="o.id ?? 'none'" type="button" role="radio" :aria-checked="o.id === picked" :disabled="busy" class="rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed" :class="o.id === picked ? 'border-brand bg-brand-soft/40' : 'border-line hover:bg-sunken'" @click="picked = o.id">
            <span class="flex items-center justify-between gap-2"><span class="badge" :class="o.id == null ? 'tone-neutral' : 'tone-code'" :style="badgeStyle(o.tone)">{{ o.name }}</span><span v-if="o.id === picked" class="text-[0.78rem] font-semibold text-brand">선택됨</span></span>
            <span class="mt-1.5 block text-[0.84rem] leading-snug text-sub">{{ o.description }}</span>
          </button>
        </div>
        <p class="mt-1 text-[0.82rem] leading-snug text-faint">고른 페르소나의 말투와 접근 방식으로 질문을 다시 만듭니다.</p>
      </div>

      <div>
        <p class="label mb-1">다시 만드는 이유 <span class="font-medium">(선택)</span></p>
        <div class="flex flex-wrap gap-1.5" aria-label="다시 만드는 이유">
          <button v-for="x in REASONS" :key="x.key" type="button" :aria-pressed="reasons.includes(x.key)" :disabled="busy" class="flex h-8 items-center gap-1 rounded-md border px-3 text-[0.88rem] font-medium transition-colors" :class="reasons.includes(x.key) ? 'border-ink bg-sunken text-ink' : 'border-line text-sub hover:bg-sunken'" @click="toggle(x.key)"><Check v-if="reasons.includes(x.key)" :size="14" class="shrink-0" />{{ x.label }}</button>
        </div>
        <label class="label mb-1 mt-3 block" for="regen-note">직접 쓰기 <span class="font-medium">(선택)</span></label>
        <textarea id="regen-note" v-model="note" rows="2" class="input" maxlength="200" :disabled="busy" placeholder="예: 프로젝트에서 본인이 맡은 역할을 더 구체적으로 묻고 싶습니다." />
        <p class="mt-1 flex gap-1.5 text-[0.82rem] leading-snug text-faint"><Info :size="14" class="mt-0.5 shrink-0" /><span>여러 개를 고를 수 있습니다. 고른 이유와 적은 글은 AI가 질문을 다시 만들 때 참고합니다.</span></p>
      </div>
    </div>
    <template #footer>
      <button class="btn" :disabled="busy" @click="emit('close')">취소</button>
      <button class="btn btn-primary" :disabled="busy" @click="submit"><RefreshCw :size="16" :class="{ 'animate-spin': busy }" />{{ busy ? '다시 만드는 중…' : '다시 만들기' }}</button>
    </template>
  </Modal>
</template>
