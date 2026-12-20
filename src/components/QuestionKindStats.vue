<script setup>
// 신입 질문 탭: 고른 면접 종류의 요약 한 줄(2026-12-14 사용자 "질문 탭에 목록부터 수정을 하자. V9 목업을 좀 참고해줘" → "상태 요약 카드 셋").
// 참고 목업 v9 의 자리 · 내용(대상 지원자 · 질문 상태 비율 · 확인 필요)만 옮겼다. 모양(카드 · 글자 · 색 이름)은 개발 화면의 것을 쓴다.
// 값은 목록 응답의 interviewKinds 한 줄(API 명세 10.2): { name, total, ok, check, running, generated, byStatus }
import { computed } from 'vue'
import { QUESTION_RESULT, labelOf, toneOf } from '@/lib/labels.js'

const props = defineProps({ kind: { type: Object, default: null } })

// 막대 · 범례의 차례. 다시 시도 기다림 · 만들지 않음은 있을 때만 보인다
const ORDER = ['OK', 'SHORT', 'FALLBACK', 'FAILED', 'NONE', 'RUNNING', 'RETRY', 'SKIPPED']
const ALWAYS = ['OK', 'SHORT', 'FALLBACK', 'FAILED', 'NONE', 'RUNNING']
const TONE_VAR = { ok: 'ok', warn: 'warn', bad: 'bad', brand: 'brand' }
const colorOf = (status) => `rgb(var(--${TONE_VAR[toneOf(QUESTION_RESULT, status)] || 'faint'}))`
const parts = computed(() => {
  const by = props.kind?.byStatus || {}
  return ORDER.filter((s) => ALWAYS.includes(s) || by[s]).map((s) => ({ status: s, label: labelOf(QUESTION_RESULT, s), n: by[s] || 0, color: colorOf(s) }))
})
// 범례에는 있는 것만 적는다(2026-12-18 검토 ⑩: 0건짜리가 다섯 줄씩 나와 읽을 것이 묻혔다). 하나도 없으면(만들기 전) 모두 적는다
const legend = computed(() => (parts.value.some((p) => p.n) ? parts.value.filter((p) => p.n) : parts.value))
const sum = computed(() => parts.value.reduce((n, p) => n + p.n, 0))
const pct = (n) => (sum.value ? Math.round((n / sum.value) * 100) : 0)
</script>

<template>
  <div v-if="kind" class="grid gap-y-4 py-1 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1fr)]">
    <section class="pr-6">
      <p class="text-[0.86rem] font-semibold text-sub">{{ kind.name }} 대상 지원자</p>
      <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]">{{ kind.total }}<span class="ml-0.5 text-[0.95rem] font-semibold text-sub">명</span></p>
      <p class="mt-1 text-[0.84rem] tabular-nums text-sub">질문 생성됨 {{ kind.generated }}명 · 미생성 {{ Math.max(0, kind.total - kind.generated) }}명</p>
    </section>
    <section class="border-line md:border-l md:px-6">
      <p class="text-[0.86rem] font-semibold text-sub">질문 상태 비율</p>
      <div class="mt-2.5 flex h-2.5 overflow-hidden rounded bg-sunken" role="img" :aria-label="parts.filter((p) => p.n).map((p) => `${p.label} ${p.n}명`).join(', ')">
        <span v-for="p in parts.filter((x) => x.n)" :key="p.status" class="h-full" :style="{ width: `${(p.n / sum) * 100}%`, background: p.color }" :title="`${p.label} ${p.n}명`" />
      </div>
      <ul class="mt-2.5 flex flex-wrap gap-x-6 gap-y-1 text-[0.86rem]">
        <li v-for="p in legend" :key="p.status" class="flex items-center gap-1.5">
          <span class="h-2 w-2 shrink-0 rounded-sm" :style="{ background: p.color }" />
          <span class="text-sub">{{ p.label }}</span>
          <b class="tabular-nums">{{ p.n }}</b>
          <span class="tabular-nums text-faint">{{ pct(p.n) }}%</span>
        </li>
      </ul>
    </section>
    <section class="border-line md:border-l md:pl-6">
      <p class="text-[0.86rem] font-semibold" :class="kind.check ? 'text-bad' : 'text-sub'">{{ kind.name }} 확인 필요</p>
      <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]" :class="kind.check ? 'text-bad' : 'text-faint'">{{ kind.check }}<span class="ml-0.5 text-[0.95rem] font-semibold text-sub">명</span></p>
      <p class="mt-1 text-[0.84rem] text-sub">개수 부족 · 대체 질문 · 실패 · 만들기 전<template v-if="kind.running"> · 만드는 중 {{ kind.running }}명</template></p>
    </section>
  </div>
</template>
