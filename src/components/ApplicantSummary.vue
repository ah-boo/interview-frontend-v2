<script setup>
// 지원자 탭 맨 위의 요약 한 줄(2026-12-16 사용자 결정: 참고 목업 v9 의 요약 4칸을 옮기되 "전체 데이터 상태"는 "사전 리포트 생성 상태"로 바꾼다).
// 자리 · 내용(지원자 수 · 사전 리포트 생성 · 면접 종류마다 질문 생성 · 면접 종류마다 일정)만 옮겼다. 모양은 질문 탭의 요약(QuestionKindStats.vue)과 같다.
// 값은 목록 응답의 것이다(API 명세 10.2 · 11.2): total(지원자 수), brief = briefSummary{ total, ready, running, failed, none }, kinds = interviewKinds[{ name, total, generated, scheduled }]
import { computed } from 'vue'

const props = defineProps({
  total: { type: Number, default: 0 },
  sub: { type: String, default: '' }, // 지원자 수 아래 한 줄(신입: 시즌의 유형, 경력: 유형 없음 n명)
  subWarn: { type: Boolean, default: false },
  brief: { type: Object, default: null },
  kinds: { type: Array, default: () => [] },
})
const pct = computed(() => (props.brief?.total ? (props.brief.ready / props.brief.total) * 100 : 0))
// 다 만들어지지 않았을 때 아래 한 줄: 미생성 · 만드는 중 · 실패 가운데 있는 것만
const briefRest = computed(() => {
  const b = props.brief
  if (!b) return ''
  return [b.none ? `미생성 ${b.none}명` : '', b.running ? `만드는 중 ${b.running}명` : '', b.failed ? `실패 ${b.failed}명` : ''].filter(Boolean).join(' · ')
})
</script>

<template>
  <div class="grid gap-y-4 py-1 md:grid-cols-2 xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]">
    <section class="pr-6">
      <p class="text-[0.86rem] font-semibold text-sub">지원자</p>
      <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]">{{ total }}<span class="ml-0.5 text-[0.95rem] font-semibold text-sub">명</span></p>
      <p v-if="sub" class="mt-1 text-[0.84rem] tabular-nums" :class="subWarn ? 'text-warn' : 'text-sub'">{{ sub }}</p>
    </section>
    <section class="border-line md:border-l md:px-6">
      <p class="text-[0.86rem] font-semibold text-sub">사전 리포트 생성 상태</p>
      <template v-if="brief">
        <!-- 가장 큰 숫자는 지원자 수 하나다. 다 만들어졌으면 숫자를 되풀이하지 않고 "모두 생성"만 적는다(2026-12-16 디자인 검토) -->
        <p v-if="briefRest || !brief.total" class="mt-1 leading-tight tabular-nums"><b class="text-[1.15rem]">{{ brief.ready }}</b><span class="ml-1 text-[0.9rem] text-faint">/ {{ brief.total }}명 생성</span></p>
        <p v-else class="mt-1 text-[1.05rem] font-semibold leading-tight text-ok">모두 생성</p>
        <div class="mt-2 h-2 overflow-hidden rounded bg-sunken" role="img" :aria-label="`사전 리포트 ${brief.ready}명 생성, 전체 ${brief.total}명`">
          <span class="block h-full bg-ok" :style="{ width: `${pct}%` }" />
        </div>
        <p v-if="briefRest" class="mt-1.5 text-[0.84rem] font-semibold tabular-nums text-warn">{{ briefRest }}</p>
      </template>
    </section>
    <section class="border-line xl:border-l xl:px-6">
      <p class="text-[0.86rem] font-semibold text-sub">질문 생성 상태</p>
      <ul v-if="kinds.length" class="mt-1.5 space-y-1 text-[0.9rem]">
        <li v-for="k in kinds" :key="k.interviewType" class="flex items-baseline gap-2">
          <span class="w-[5.2rem] shrink-0 truncate text-sub" :title="k.name">{{ k.name }}</span>
          <span v-if="k.total && k.generated >= k.total" class="text-sub">모두 생성</span>
          <template v-else><b class="text-[1.1rem] tabular-nums">{{ k.generated }}</b><span class="tabular-nums text-faint">/ {{ k.total }}명 생성</span></template>
          <span v-if="k.total - k.generated > 0" class="ml-auto whitespace-nowrap text-[0.84rem] font-semibold tabular-nums text-warn">미생성 {{ k.total - k.generated }}</span>
        </li>
      </ul>
      <p v-else class="mt-1.5 text-[0.86rem] text-faint">면접 종류 없음</p>
    </section>
    <section class="border-line md:border-l md:pl-6">
      <p class="text-[0.86rem] font-semibold text-sub">면접 일정 상태</p>
      <ul v-if="kinds.length" class="mt-1.5 space-y-1 text-[0.9rem]">
        <li v-for="k in kinds" :key="k.interviewType" class="flex items-baseline gap-2">
          <span class="w-[5.2rem] shrink-0 truncate text-sub" :title="k.name">{{ k.name }}</span>
          <span v-if="k.total && (k.scheduled ?? 0) >= k.total" class="text-sub">모두 일정 있음</span>
          <template v-else><b class="text-[1.1rem] tabular-nums">{{ k.scheduled ?? 0 }}</b><span class="tabular-nums text-faint">/ {{ k.total }}명 일정 있음</span></template>
          <span v-if="k.total - (k.scheduled ?? 0) > 0" class="ml-auto whitespace-nowrap text-[0.84rem] font-semibold tabular-nums text-warn">없음 {{ k.total - (k.scheduled ?? 0) }}</span>
        </li>
      </ul>
      <p v-else class="mt-1.5 text-[0.86rem] text-faint">면접 종류 없음</p>
    </section>
  </div>
</template>
