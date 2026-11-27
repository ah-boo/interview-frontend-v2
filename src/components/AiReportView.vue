<script setup>
// AI 리포트 한 건의 본문: 작업 상태에 따른 안내(만드는 중 · 다시 시도 예정 · 실패)와, 만들어진 뒤의 내용(한 줄 요약, 전체 의견, 리포트 항목별 정리).
// 관리자의 경력 > 면접 평가 상세 팝업과 면접위원의 면접 후 화면이 같이 쓴다(같은 리포트를 두 곳에서 같은 모양으로 보여 준다).
// report: { status, attempts, maxAttempts, doneAt, error, nextRetryAt, skipReason, model, content: { headline, overall, items[], basis? } | null }
// basis: { interviewers, questions, asked } — 리포트가 참고한 모든 면접위원의 질문(2026-11-27 사용자 결정). 있으면 각주에 한 줄로 적는다
// 점수나 등급은 없다(4차 미팅: 평가 기능 제외).
import { computed } from 'vue'
import { Info, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import { hm, mdhm } from '@/lib/format.js'
import { REPORT_SKIP, labelOf } from '@/lib/labels.js'
import { useAuth } from '@/stores/auth.js'

const props = defineProps({ report: { type: Object, required: true }, agentName: { type: String, default: '' } })
const r = computed(() => props.report)
const c = computed(() => props.report.content)
const auth = useAuth()
const failText = computed(() => `${r.value.attempts}번 시도했지만 리포트를 만들지 못했습니다: ${r.value.error}`)
</script>

<template>
  <div class="space-y-3">
    <p v-if="r.status === 'SKIPPED'" class="rounded-md bg-sunken p-3 text-[0.9rem] leading-snug text-sub">이 면접은 AI 리포트를 만들지 않습니다. {{ labelOf(REPORT_SKIP, r.skipReason, '') }}</p>
    <p v-else-if="r.status === 'PENDING'" class="text-[0.9rem] text-sub">아직 만들기 시작하지 않았습니다.</p>
    <p v-else-if="r.status === 'RUNNING'" class="flex items-center gap-2 text-[0.93rem]"><RefreshCw :size="16" class="animate-spin text-brand" />리포트를 만드는 중입니다{{ r.attempts > 1 ? ` (${r.attempts}번째 시도)` : '' }}. 끝나면 이 화면이 저절로 바뀝니다.</p>
    <div v-else-if="r.status === 'RETRY'" class="flex items-start gap-2 rounded-md border border-warn bg-warn-soft p-3 text-[0.88rem] text-warn">
      <TriangleAlert :size="16" class="mt-0.5 shrink-0" />
      <span>{{ failText }} {{ hm(r.nextRetryAt) }}에 다시 시도합니다({{ r.attempts + 1 }} / {{ r.maxAttempts }}번째).</span>
    </div>
    <div v-else-if="r.status === 'FAILED'" class="flex items-start gap-2 rounded-md border border-bad bg-bad-soft p-3 text-[0.88rem] text-bad">
      <TriangleAlert :size="16" class="mt-0.5 shrink-0" />
      <span>{{ failText }} 더 시도하지 않습니다. 관리자에게 알려 주세요.</span>
    </div>

    <template v-if="c">
      <p class="text-[0.82rem] tabular-nums text-faint">{{ mdhm(r.doneAt) }}에 만듦<template v-if="auth.isAdmin"> · {{ r.model }}</template><template v-if="r.attempts > 1"> · {{ r.attempts }}번째 시도에 만들어짐</template></p>
      <p class="text-[1.02rem] font-bold leading-snug">{{ c.headline }}</p>
      <div>
        <p class="label mb-1">전체 의견</p>
        <p class="text-[0.93rem] leading-relaxed">{{ c.overall }}</p>
      </div>
      <div>
        <p class="label mb-1">리포트 항목별 정리</p>
        <p class="mb-2 text-[0.82rem] text-faint">리포트 기준 · {{ agentName }}의 리포트 작성 · 리포트 항목 {{ c.items.length }}개</p>
        <ul class="divide-y divide-line rounded-md border border-line">
          <li v-for="it in c.items" :key="it.name" class="space-y-1 px-3 py-2.5">
            <p><b class="font-semibold">{{ it.name }}</b><span v-if="it.description" class="ml-2 text-[0.82rem] text-faint">{{ it.description }}</span></p>
            <p v-if="it.good" class="flex gap-2 text-[0.9rem] leading-snug"><span class="w-[76px] shrink-0 font-semibold text-ok">잘 드러남</span><span>{{ it.good }}</span></p>
            <p v-if="it.weak" class="flex gap-2 text-[0.9rem] leading-snug"><span class="w-[76px] shrink-0 font-semibold text-warn">미흡</span><span>{{ it.weak }}</span></p>
            <p v-if="it.unknown" class="flex gap-2 text-[0.9rem] leading-snug"><span class="w-[76px] shrink-0 font-semibold text-faint">확인 안 됨</span><span>{{ it.unknown }}</span></p>
            <p v-if="it.quote" class="flex gap-2 text-[0.86rem] leading-snug text-sub"><span class="w-[76px] shrink-0 font-semibold text-faint">근거</span><span>“{{ it.quote }}”</span></p>
          </li>
        </ul>
      </div>
      <p class="flex gap-2 text-[0.78rem] leading-snug text-faint"><Info :size="14" class="mt-0.5 shrink-0" /><span><template v-if="c.basis">받아 적은 대화와 면접위원 {{ c.basis.interviewers }}명의 질문(서로 다른 질문 {{ c.basis.questions }}개)과 물었음 표시를 참고해 만들었습니다. </template>AI가 만든 참고 자료입니다. 점수나 등급은 매기지 않고, 합격 여부는 면접위원이 판단합니다.</span></p>
    </template>
  </div>
</template>
