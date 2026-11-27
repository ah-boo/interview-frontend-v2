<script setup>
// 만들어 둔 면접 질문의 목록(보기만): 번호, 질문 문장, 질문 유형 · 우선순위 · 참고한 지원자 정보, 대체 질문 배지, 예상 꼬리 질문.
// 면접위원의 경력 사전 리포트와 관리자의 지원자 팝업이 같이 쓴다(같은 내용을 같은 모양으로).
// 가져온 곳: 기존 목업 사전 리포트의 "준비된 질문".
// questions: [{ id, order, text, typeName, priority, basis[], fallback, followUps[] }]
import { CornerDownRight } from 'lucide-vue-next'

defineProps({ questions: { type: Array, required: true } })
</script>

<template>
  <ol>
    <li v-for="q in questions" :key="q.id" class="row-line flex items-start gap-3 px-4 py-3">
      <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-bold tabular-nums text-sub">{{ q.order }}</span>
      <span class="min-w-0 flex-1">
        <span class="block text-[1rem] font-semibold leading-snug">{{ q.text }}</span>
        <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.82rem] text-faint">
          <span class="badge tone-neutral">{{ q.typeName }}</span>
          <span>우선순위 {{ q.priority }}</span>
          <span v-if="q.basis.length">· 참고한 지원자 정보: {{ q.basis.join(', ') }}</span>
          <span v-if="q.fallback" class="badge tone-warn">대체 질문</span>
        </span>
        <span v-for="(f, i) in q.followUps" :key="i" class="mt-1.5 flex items-start gap-1.5 text-[0.9rem] leading-snug text-sub"><CornerDownRight :size="15" class="mt-0.5 shrink-0 text-faint" /><span><span class="mr-1.5 text-[0.8rem] font-semibold text-faint">예상 꼬리 {{ i + 1 }}</span>{{ f }}</span></span>
      </span>
    </li>
  </ol>
</template>
