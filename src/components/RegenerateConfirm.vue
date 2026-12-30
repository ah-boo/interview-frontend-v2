<script setup>
// 지원자를 한꺼번에 다시 만들기 전에 묻는 창(신입 · 경력). 요약의 면접별 단추와 "전체 다시 만들기"가 같이 쓴다(2026-12-30 사용자 지시).
// what: 'brief'(사전 리포트가 없거나 실패한 지원자) | 'question'(질문이 정상이 아닌 지원자). 어느 쪽이든 리포트를 먼저 만들고 그 리포트로 질문을 만든다
// 신입의 질문은 시각을 고를 수 있어 이 창 대신 features/newgrad/RegenerateAllDialog.vue 를 쓴다
import { computed } from 'vue'
import { REGEN_COUNT, regenFresh } from '@/lib/question-check.js'
import ConfirmDialog from '@/components/ConfirmDialog.vue'

const props = defineProps({
  what: { type: String, required: true },
  kinds: { type: Array, required: true }, // 고른 면접 종류(목록 응답의 interviewKinds 줄)
  others: { type: String, default: '' }, // 고르지 않은 면접 종류의 이름
})
defineEmits(['confirm', 'cancel'])

const count = (k) => k[REGEN_COUNT[props.what]]
const verb = computed(() => (regenFresh(props.what, props.kinds) ? '만들기' : '다시 만들기'))
const noun = computed(() => (props.what === 'brief' ? '사전 리포트' : '질문'))
const title = computed(() => (props.kinds.length === 1 ? `${props.kinds[0].name} ${noun.value} ${count(props.kinds[0])}명 ${verb.value}` : `${noun.value} 전체 ${verb.value}`))
</script>

<template>
  <ConfirmDialog :title="title" :confirm-label="verb" @confirm="$emit('confirm')" @cancel="$emit('cancel')">
    <p>{{ what === 'brief' ? '사전 리포트가 없거나 만들지 못한' : '질문이 정상적으로 만들어지지 않은' }} 지원자가 대상입니다.</p>
    <ul class="space-y-0.5">
      <li v-for="k in kinds" :key="k.interviewType"><b class="text-ink">{{ k.name }}</b> <b class="tabular-nums text-ink">{{ count(k) }}명</b></li>
    </ul>
    <p>{{ kinds.length > 1 ? '면접마다 ' : '' }}리포트를 먼저 만들고, 그 리포트로 질문을 만듭니다. {{ others ? `${others}의 리포트와 질문은 건드리지 않습니다.` : '한 지원자의 면접 가운데 정상인 것은 그대로 둡니다.' }}</p>
    <p>대상의 지금 질문은 새 질문으로 바뀌고 <b class="text-ink">되돌릴 수 없습니다.</b> 지원자가 많으면 다 만드는 데 시간이 걸립니다.</p>
  </ConfirmDialog>
</template>
