<script setup>
// 신입 > 면접 일정의 "카드" 보기: 고른 면접일의 조를 카드로 늘어놓아 하루 전체를 한 화면에서 본다(2026-11-27 사용자 결정).
// 보기만 한다. 고치는 것은 "목록" 보기에서 한다. 카드의 "목록에서 열기"를 누르면 목록 보기에서 그 조가 열린다.
// 카드마다: 조 이름, 확인 배지, 면접위원 이름들(같은 날 다른 조에도 든 사람은 주황), 지원자(순번 · 이름 · 직군).
// [디자인 시안 2026-11-29] 면접위원 이름을 배지 묶음에서 쉼표로 이은 글로 바꿨다(같은 날 다른 조에도 든 사람만 주황 글자). 동작과 데이터는 그대로다.
import { ArrowRight, Lock, TriangleAlert, UserCheck, Users } from 'lucide-vue-next'

defineProps({
  groups: { type: Array, required: true },
  check: { type: Function, required: true }, // (조) → { label, tone }
  dupCodes: { type: Function, required: true }, // (조, 면접위원) → 같은 날 그 사람이 들어 있는 다른 조들
})
const emit = defineEmits(['open'])
const BORDER = { ok: 'border-line', warn: 'border-warn/50', bad: 'border-bad/50' }
</script>

<template>
  <div class="grid gap-3 p-4 md:grid-cols-2 xl:grid-cols-3">
    <article v-for="g in groups" :key="g.groupCode" class="flex flex-col rounded-lg border" :class="BORDER[check(g).tone]">
      <header class="flex items-center gap-2 border-b border-line px-3 py-2.5">
        <h3 class="text-[1.08rem] font-bold tabular-nums">{{ g.groupCode }} 조</h3>
        <span class="badge" :class="`tone-${check(g).tone}`">{{ check(g).label }}</span>
        <Lock v-if="g.locked" :size="13" class="text-faint" aria-label="면접일이 지난 조" />
        <button type="button" class="ml-auto flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline" :title="`목록 보기에서 ${g.groupCode} 조를 엽니다`" @click="emit('open', g.groupCode)">목록에서 열기<ArrowRight :size="14" /></button>
      </header>
      <div class="flex-1 space-y-2.5 px-3 py-2.5">
        <div>
          <p class="mb-1 flex items-center gap-1.5 text-[0.8rem] font-semibold text-faint"><UserCheck :size="14" />면접위원 {{ g.interviewers.length }}명</p>
          <p v-if="g.interviewers.length" class="text-[0.9rem] leading-snug">
            <template v-for="(m, i) in g.interviewers" :key="m.employeeNo"><span v-if="i" class="text-faint">, </span><span class="whitespace-nowrap" :class="dupCodes(g, m).length ? 'font-semibold text-warn' : ''" :title="`${m.employeeNo} · ${m.department}${dupCodes(g, m).length ? ` · 같은 날 ${dupCodes(g, m).join(', ')} 조에도 있음` : ''}`">{{ m.name }}</span></template>
          </p>
          <p v-else class="text-[0.88rem] text-bad">면접위원이 없습니다</p>
          <p v-if="g.interviewers.some((m) => dupCodes(g, m).length)" class="mt-1 flex items-center gap-1 text-[0.8rem] text-warn"><TriangleAlert :size="13" />같은 날 다른 조에도 든 면접위원이 있습니다</p>
        </div>
        <div>
          <p class="mb-1 flex items-center gap-1.5 text-[0.8rem] font-semibold text-faint"><Users :size="14" />지원자 {{ g.applicants.length }}명</p>
          <ol v-if="g.applicants.length" class="space-y-0.5">
            <li v-for="a in g.applicants" :key="a.applicantNo" class="flex items-baseline gap-2 text-[0.9rem]">
              <span class="w-4 shrink-0 text-right text-[0.8rem] font-semibold tabular-nums text-faint">{{ a.order }}</span>
              <span class="shrink-0 font-semibold">{{ a.name }}</span>
              <span class="min-w-0 truncate text-[0.82rem] text-faint" :title="`${a.applicantNo} · ${a.jobCategory}`">{{ a.jobCategory }}</span>
            </li>
          </ol>
          <p v-else class="text-[0.88rem] text-warn">지원자가 없습니다</p>
        </div>
      </div>
    </article>
  </div>
</template>
