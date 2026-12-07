<script setup>
// 지원자 · 질문 탭의 오른쪽 카드 "면접 질문": 질문이 정상적으로 만들어졌는지의 요약과 설명. 신입 · 경력이 같이 쓴다.
// 질문은 정해진 때에 도는 자동 작업이 한꺼번에 만든다(2026-11-27 사용자 결정). 이 화면에서는 결과를 보고 필요한 지원자만 다시 만든다.
// summary: { total, ok, check, running, byStatus{ OK, SHORT, FALLBACK, FAILED, NONE, RUNNING, RETRY(신입), SKIPPED }, locked } | null (lastBatchAt · nextBatchAt 는 서버가 늘 null 로 준다. 쓰지 않는다)
import { computed } from 'vue'
import { CircleCheckBig, CircleOff, ListChecks, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import CardHead from '@/components/CardHead.vue'
import { mdhm } from '@/lib/format.js'
import { QUESTION_RESULT, codeOrder, labelOf } from '@/lib/labels.js'

// night: 저녁 자동 생성의 상태(GET /admin/night-batch). 신입만 준다(경력은 가져올 때 바로 만들어 저녁 자동 생성이 없다). 주지 않으면 그 줄을 그리지 않는다
const props = defineProps({ summary: { type: Object, default: null }, night: { type: Object, default: null }, nightFailed: { type: Boolean, default: false } })
/** 저녁 자동 생성의 세 줄: 도는 시간, 지난번, 다음 */
const nightRows = computed(() => {
  const n = props.night
  if (!n) return null
  if (!n.enabled) return [{ label: '밤 자동 생성', text: '꺼져 있습니다. 질문은 이 화면에서 직접 만들어야 합니다.' }]
  const w = n.window || {}
  const made = `${(w.succeeded || 0).toLocaleString()}건${w.failed ? ` · 실패 ${w.failed.toLocaleString()}건` : ''}`
  const last = w.lastSucceededAt ? `${mdhm(w.lastSucceededAt)}에 마지막으로 만듦 · ${made}` : w.failed ? `만든 것이 없습니다 · 실패 ${w.failed.toLocaleString()}건` : '만든 것이 없습니다'
  const todo = n.pending ? `만들 것 ${n.pending.toLocaleString()}건` : '만들 것이 없습니다'
  const next = n.inWindow ? (n.pausedAfterFailure ? `방금 실패해 잠깐 쉬는 중 · ${todo}` : `지금 만드는 중 · ${todo}`) : `${mdhm(n.nextStart)}부터 · ${todo}`
  return [
    { label: '밤 자동 생성', text: `매일 ${n.start} ~ ${n.end}, 면접일이 가까운 지원자부터${n.parallel > 1 ? ` ${n.parallel}개씩` : ' 하나씩'}` },
    { label: n.inWindow ? '오늘 밤' : '지난밤', text: last },
    { label: n.inWindow ? '지금' : '다음', text: next },
  ]
})
// 기록 상자: 결과마다 건수(지원자 × 면접 종류). 0건인 결과는 정상만 남기고 뺀다
// 순서는 코드 표의 순서(2026-12-06)
const rows = computed(() => codeOrder(QUESTION_RESULT, ['OK', 'SHORT', 'FALLBACK', 'FAILED', 'NONE', 'RUNNING', 'RETRY', 'SKIPPED']).map((k) => ({ key: k, label: labelOf(QUESTION_RESULT, k), count: props.summary?.byStatus[k] || 0 })).filter((x) => x.key === 'OK' || x.count))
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
      <p class="help-note text-[0.86rem] leading-relaxed text-sub">면접 질문은 정해진 때에 시스템이 한꺼번에 만듭니다. 이 화면에서는 지원자마다 질문이 제대로 만들어졌는지 보고, 필요한 지원자만 다시 만듭니다. 질문을 다시 만들면 사전 리포트도 함께 다시 만듭니다. 지원자를 누르면 사전 리포트와 만들어진 질문을 볼 수 있습니다.</p>
      <ul v-if="summary?.total" class="divide-y divide-line rounded-md bg-sunken text-[0.88rem]">
        <li v-for="x in rows" :key="x.key" class="flex items-center justify-between gap-3 px-3 py-2">
          <span class="font-semibold">{{ x.label }}</span><span class="tabular-nums text-sub">{{ x.count.toLocaleString() }}건</span>
        </li>
      </ul>
      <dl v-if="summary?.total && nightRows" class="space-y-1 text-[0.86rem]">
        <div v-for="x in nightRows" :key="x.label" class="flex gap-3">
          <dt class="w-[5.5rem] shrink-0 text-faint">{{ x.label }}</dt>
          <dd class="min-w-0 tabular-nums leading-snug text-sub">{{ x.text }}</dd>
        </div>
      </dl>
      <p v-else-if="summary?.total && nightFailed" class="text-[0.86rem] text-sub" role="alert">밤 자동 생성의 상태를 읽지 못했습니다.</p>
      <p class="help-note text-[0.78rem] leading-snug text-faint">건수는 지원자 한 명 × 면접 종류 하나를 1건으로 셉니다(면접 종류는 유형마다 에이전트 관리에서 정합니다). 개수 부족 · 대체 질문 · 실패 · 만들기 전을 묶어 ‘확인 필요’라고 부릅니다. 면접일부터는 질문이 잠겨 다시 만들 수 없습니다.</p>
    </div>
  </section>
</template>
