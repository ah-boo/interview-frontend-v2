<script setup>
// 신입 > 면접 일정의 "카드" 보기 2안(지원자 명단을 접은 카드). 1안은 ScheduleCards.vue 다. 둘 가운데 무엇으로 할지 의견을 받으려고 나란히 둔다(2026-11-29 사용자 지시).
// 고른 면접일의 조를 카드로 늘어놓아 하루 전체를 한 화면에서 본다(2026-11-27 사용자 결정).
// 보기만 한다. 고치는 것은 "목록" 보기에서 한다. 펼친 카드의 "목록에서 열기"를 누르면 목록 보기에서 그 조가 열린다.
// 카드마다: 조 이름, 면접위원 이름들(같은 날 다른 조에도 든 사람은 주황), 확인이 필요하면 그 까닭. 누르면 지원자가 순번대로 펼쳐진다.
// [디자인 시안 2026-11-29] 지원자 명단을 접었다(조마다 전원을 늘어놓으면 1366x768 첫 화면에 조가 서너 개만 보였다). 확인이 필요한 카드는 테두리 전체의 색 대신 왼쪽 세로선과 까닭 글로 알린다.
//   인원은 보통과 다른 조에만 적는다. 동작과 데이터는 그대로다.
import { ref } from 'vue'
import { ArrowRight, ChevronDown, Lock, TriangleAlert } from 'lucide-vue-next'

defineProps({
  groups: { type: Array, required: true },
  check: { type: Function, required: true }, // (조) → { label, tone }
  dupCodes: { type: Function, required: true }, // (조, 면접위원) → 같은 날 그 사람이 들어 있는 다른 조들
  usual: { type: Number, default: 0 }, // 조의 보통 인원. 이것과 다른 조에만 인원을 적는다
})
const emit = defineEmits(['open'])
const opened = ref([]) // 펼친 조의 코드(여러 개를 함께 펼쳐 견줄 수 있다)
const toggle = (code) => (opened.value = opened.value.includes(code) ? opened.value.filter((x) => x !== code) : [...opened.value, code])
// 왼쪽 세로선과 까닭 글의 색(색 이름을 글자로 조립하면 Tailwind가 클래스를 만들지 못한다)
const LINE = { ok: 'border-l-transparent', warn: 'border-l-warn', bad: 'border-l-bad' }
const TEXT = { ok: 'text-faint', warn: 'text-warn', bad: 'text-bad' }
</script>

<template>
  <div class="grid items-start gap-2.5 p-4 md:grid-cols-2 xl:grid-cols-3">
    <article v-for="g in groups" :key="g.groupCode" class="overflow-hidden rounded-lg border border-line">
      <button type="button" class="flex w-full items-center gap-3 border-l-2 py-2.5 pl-3 pr-2.5 text-left hover:bg-sunken/70" :class="LINE[check(g).tone]" :aria-expanded="opened.includes(g.groupCode)" @click="toggle(g.groupCode)">
        <h3 class="w-[52px] shrink-0 text-[1.08rem] font-bold tabular-nums tracking-tight">{{ g.groupCode }} 조</h3>
        <span class="min-w-0 flex-1">
          <span v-if="check(g).tone !== 'ok'" class="block truncate text-[0.84rem] font-semibold" :class="TEXT[check(g).tone]">{{ check(g).label }}</span>
          <span v-if="g.interviewers.length" class="block truncate text-[0.86rem] text-sub">
            <template v-for="(m, i) in g.interviewers" :key="m.employeeNo"><span v-if="i">, </span><span :class="dupCodes(g, m).length ? 'font-semibold text-warn' : ''" :title="`${m.employeeNo} · ${m.department}${dupCodes(g, m).length ? ` · 같은 날 ${dupCodes(g, m).join(', ')} 조에도 있음` : ''}`">{{ m.name }}</span></template>
          </span>
        </span>
        <Lock v-if="g.locked" :size="13" class="shrink-0 text-faint" aria-label="면접일이 지난 조" />
        <span v-if="g.applicants.length !== usual" class="shrink-0 text-[0.84rem] font-semibold tabular-nums text-sub">{{ g.applicants.length }}명</span>
        <ChevronDown :size="16" class="shrink-0 text-faint transition-transform" :class="opened.includes(g.groupCode) ? 'rotate-180' : ''" />
      </button>
      <div v-if="opened.includes(g.groupCode)" class="border-t border-line px-3 py-2">
        <p v-if="g.interviewers.some((m) => dupCodes(g, m).length)" class="mb-1.5 flex items-center gap-1 text-[0.8rem] text-warn"><TriangleAlert :size="13" />주황 이름은 같은 날 다른 조에도 든 면접위원입니다</p>
        <ol v-if="g.applicants.length">
          <li v-for="a in g.applicants" :key="a.applicantNo" class="flex items-baseline gap-2 py-0.5 text-[0.9rem]">
            <span class="w-4 shrink-0 text-right text-[0.8rem] font-semibold tabular-nums text-faint">{{ a.order }}</span>
            <span class="shrink-0 font-semibold">{{ a.name }}</span>
            <span class="min-w-0 truncate text-[0.82rem] text-faint" :title="`${a.applicantNo} · ${a.jobCategory}`">{{ a.jobCategory }}</span>
          </li>
        </ol>
        <p v-else class="text-[0.88rem] text-warn">지원자가 없습니다</p>
        <button type="button" class="mt-1.5 flex items-center gap-1 text-[0.84rem] font-semibold text-brand hover:underline" :title="`목록 보기에서 ${g.groupCode} 조를 엽니다`" @click="emit('open', g.groupCode)">목록에서 열기<ArrowRight :size="14" /></button>
      </div>
    </article>
  </div>
  <p class="px-4 pb-3 text-[0.8rem] tabular-nums text-faint">조를 누르면 지원자가 순번대로 나옵니다. 조마다 지원자 {{ usual }}명이고, 다른 조에만 인원을 적습니다.</p>
</template>
