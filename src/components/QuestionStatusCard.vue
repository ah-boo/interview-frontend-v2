<script setup>
// 지원자 · 질문 탭의 오른쪽 카드 "면접 질문": 질문이 정상적으로 만들어졌는지의 요약과 설명. 신입 · 경력이 같이 쓴다.
// 질문은 정해진 때에 도는 자동 작업이 한꺼번에 만든다(2026-11-27 사용자 결정). 이 화면에서는 결과를 보고 필요한 지원자만 다시 만든다.
// summary: { total, ok, check, running, byStatus{ OK, SHORT, FALLBACK, FAILED, NONE, RUNNING, SKIPPED }, locked, lastBatchAt, nextBatchAt } | null
import { computed } from 'vue'
import { CircleCheckBig, CircleOff, ListChecks, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import CardHead from '@/components/CardHead.vue'
import { mdhm } from '@/lib/format.js'
import { QUESTION_RESULT, labelOf } from '@/lib/labels.js'

const props = defineProps({ summary: { type: Object, default: null } })
// 기록 상자: 결과마다 건수(지원자 × 면접 종류). 0건인 결과는 정상만 남기고 뺀다
const rows = computed(() => ['OK', 'SHORT', 'FALLBACK', 'FAILED', 'NONE', 'RUNNING', 'SKIPPED'].map((k) => ({ key: k, label: labelOf(QUESTION_RESULT, k), count: props.summary?.byStatus[k] || 0 })).filter((x) => x.key === 'OK' || x.count))
</script>

<template>
  <section class="card">
    <CardHead :icon="ListChecks" title="면접 질문"><span v-if="summary?.total" class="text-[0.86rem] tabular-nums text-faint">{{ summary.total }}명</span></CardHead>
    <div class="space-y-3 p-4">
      <p class="flex items-center gap-2 text-[0.95rem]">
        <template v-if="!summary?.total"><CircleOff :size="17" class="text-faint" />아직 지원자가 없습니다</template>
        <template v-else-if="summary.running"><RefreshCw :size="17" class="animate-spin text-brand" />{{ summary.running }}명의 질문을 다시 만드는 중입니다</template>
        <template v-else-if="summary.check"><TriangleAlert :size="17" class="text-bad" />확인이 필요한 지원자가 {{ summary.check }}명 있습니다</template>
        <template v-else><CircleCheckBig :size="17" class="text-ok" />모든 지원자의 질문이 정상입니다</template>
      </p>
      <p class="text-[0.86rem] leading-relaxed text-sub">면접 질문은 정해진 때에 시스템이 한꺼번에 만듭니다. 이 화면에서는 지원자마다 질문이 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만듭니다. 질문을 다시 만들면 사전 리포트도 함께 다시 만듭니다. 지원자를 누르면 사전 리포트와 만들어진 질문을 볼 수 있습니다.</p>
      <ul v-if="summary?.total" class="divide-y divide-line rounded-md bg-sunken text-[0.88rem]">
        <li v-for="x in rows" :key="x.key" class="flex items-center justify-between gap-3 px-3 py-2">
          <span class="font-semibold">{{ x.label }}</span><span class="tabular-nums text-sub">{{ x.count.toLocaleString() }}건</span>
        </li>
      </ul>
      <p v-if="summary?.total" class="text-[0.86rem] tabular-nums text-sub">지난 자동 생성 {{ mdhm(summary.lastBatchAt) }} · 다음 {{ mdhm(summary.nextBatchAt) }}</p>
      <p class="text-[0.78rem] leading-snug text-faint">건수는 지원자 한 명 × 면접 종류 하나를 1건으로 셉니다(면접 종류는 유형마다 에이전트 관리에서 정합니다). 개수 부족 · 대체 질문 · 실패 · 만들기 전을 묶어 ‘확인 필요’라고 부릅니다. 면접일부터는 질문이 잠겨 다시 만들 수 없습니다.</p>
    </div>
  </section>
</template>
