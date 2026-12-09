<script setup>
// 면접위원 > 신입 > 조 준비와 경력 > 사전 리포트(면접 전)의 "고른 질문 다시 만들기" 팝업: 고른 질문 · 예상 꼬리 질문을 어떤 페르소나로 다시 만들지 고른다.
// 2026-12-10(목업 2026-12-09 "질문별로 페르소나를 적용 … 질문 개별 선택 후 다시 만들기 버튼을 하면 페르소나 선택 팝업". API 명세 12.1 · 12.2):
//   질문을 모두 새로 만들던 "질문 다시 만들기"(페르소나 + 이유 · 직접 쓰기) 팝업을 이 팝업으로 바꿨다. 화면에서 한 줄로 묻던 것(취소 · 다시 만들기)도 이 팝업이 대신한다.
//   첫 칸 "페르소나 없이"는 말투를 바꾸지 않고 고른 질문만 새로 만든다. 하나를 골라야 다시 만들 수 있다(아무것도 고르지 않은 채로 연다).
// 다시 만든 질문은 그 면접위원의 화면에만 적용된다. 같은 조(경력은 같은 면접)의 다른 면접위원에게는 처음 질문이 그대로 보인다.
// 페르소나 카드의 모양은 예전 경력 사전 리포트의 "내 페르소나"(2026-11-27 뺌) 카드와 같다.
// 지난 기록: 2026-11-27 "질문 다시 만들기"(페르소나 + 이유 · 직접 쓰기) → 2026-12-10 이유 · 직접 쓰기를 뺌(저장하지 않았고 질문에도 반영되지 않았다).
import { ref } from 'vue'
import { RefreshCw } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import PersonaBadge from '@/components/PersonaBadge.vue'

const props = defineProps({
  applicantName: { type: String, required: true },
  pickedLabel: { type: String, required: true }, // 고른 것("질문 1개 · 꼬리 질문 3개")
  personas: { type: Array, default: () => [] }, // 사용 중인 페르소나
  others: { type: String, default: '같은 조의' }, // 다른 면접위원을 가리키는 말(경력: "같은 면접의")
  busy: Boolean,
})
const emit = defineEmits(['submit', 'close'])

// 고른 칸: 아직 고르지 않았으면 undefined, "페르소나 없이"는 null, 페르소나는 그 id
const picked = ref(undefined)
const NONE = { id: null, name: '페르소나 없이', description: '말투와 접근 방식을 바꾸지 않고, 고른 질문만 새로 만듭니다.' }
const submit = () => !props.busy && picked.value !== undefined && emit('submit', { personaId: picked.value })
const help = () => (picked.value === undefined ? '페르소나를 하나 골라 주세요. 말투를 바꾸지 않으려면 ‘페르소나 없이’를 고릅니다.' : picked.value === null ? '페르소나 없이 다시 만든 질문에는 ‘다시 만듦’ 배지가 붙습니다.' : '고른 페르소나는 다시 만든 질문마다 배지로 표시됩니다.')
</script>

<template>
  <Modal title="고른 질문 다시 만들기" wide @close="!busy && emit('close')">
    <div class="space-y-4">
      <p class="text-[0.9rem] leading-relaxed text-sub"><b class="font-semibold text-ink">{{ applicantName }}</b> 지원자의 고른 <b class="font-semibold text-ink">{{ pickedLabel }}</b>를 아래에서 고른 페르소나의 말투와 접근 방식으로 새로 만듭니다. 고르지 않은 질문은 그대로 둡니다. 내 화면에만 적용되고, {{ others }} 다른 면접위원에게는 처음 질문이 그대로 보입니다.</p>

      <div>
        <p class="label mb-1">페르소나</p>
        <div class="grid gap-2 sm:grid-cols-2" role="radiogroup" aria-label="페르소나">
          <button v-for="o in [NONE, ...personas]" :key="o.id ?? 'none'" type="button" role="radio" :aria-checked="o.id === picked" :disabled="busy" class="rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed" :class="o.id === picked ? 'border-brand bg-brand-soft/40' : 'border-line hover:bg-sunken'" @click="picked = o.id">
            <span class="flex items-center justify-between gap-2">
              <span v-if="o.id === null" class="badge tone-neutral">{{ o.name }}</span>
              <PersonaBadge v-else :persona="o" :title="null" />
              <span v-if="o.id === picked" class="text-[0.78rem] font-semibold text-brand">선택됨</span>
            </span>
            <span class="mt-1.5 block text-[0.84rem] leading-snug text-sub">{{ o.description }}</span>
          </button>
        </div>
        <p class="mt-1 text-[0.82rem] leading-snug" :class="picked === undefined ? 'text-warn' : 'text-faint'">{{ help() }}</p>
      </div>
    </div>
    <template #footer>
      <button class="btn" :disabled="busy" @click="emit('close')">취소</button>
      <button class="btn btn-primary" :disabled="busy || picked === undefined" @click="submit"><RefreshCw :size="16" :class="{ 'animate-spin': busy }" />{{ busy ? '다시 만드는 중…' : '다시 만들기' }}</button>
    </template>
  </Modal>
</template>
