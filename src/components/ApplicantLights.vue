<script setup>
// 지원자 목록의 상태 칸 하나를 신호등으로 보인다(2026-12-30 사용자 결정): 면접 종류마다 동그라미 하나.
// 초록 = 정상, 빨강 = 이상(실패 · 개수 부족 · 대체 질문), 회색 = 아직 없음(만드는 중도). 마우스를 올리거나 초점이 가면 자세한 내용이 뜬다.
// 신입 · 경력의 지원자 탭이 같이 쓴다. of: brief(사전 리포트) · question(질문) · schedule(면접)
import { computed } from 'vue'
import { mdOf, mdhm } from '@/lib/format.js'
import { BRIEF_STATE, QUESTION_RESULT, kindName, labelOf, questionResultKey, sortKinds } from '@/lib/labels.js'

const props = defineProps({
  applicant: { type: Object, required: true }, // 목록의 한 줄(API 명세 10.2 · 11.2)
  of: { type: String, required: true },
  track: { type: String, default: 'NEW_GRAD' },
})
defineEmits(['pick']) // 누른 동그라미의 면접 종류

const TITLE = { brief: '사전 리포트', question: '질문', schedule: '일정' }
const BRIEF_NOTE = { RUNNING: '사전 리포트를 만드는 중입니다', FAILED: '사전 리포트를 만들지 못했습니다', NONE: '아직 만들지 않았습니다' }
const lightOf = (code) => (['OK', 'READY'].includes(code) ? 'ok' : ['FAILED', 'SHORT', 'FALLBACK'].includes(code) ? 'bad' : 'none')

const lights = computed(() => {
  const a = props.applicant
  // 만들지 않는 면접 종류(쓰다가 끈 것 · SKIPPED)는 세지 않는다. 다만 잡힌 일정은 보인다
  const used = sortKinds(a.questions).filter((x) => !x.kindOff && x.status !== 'SKIPPED')
  if (props.of === 'schedule') {
    return sortKinds(a.schedules).filter((x) => x.date || used.some((u) => u.interviewType === x.interviewType))
      .map((x) => ({ type: x.interviewType, name: x.name, light: x.date ? 'ok' : 'none', label: x.date ? '있음' : '없음', notes: x.date ? [mdOf(x.date)] : [] }))
  }
  return used.map((x) => {
    const base = { type: x.interviewType, name: kindName(x.interviewType, x.interviewTypeName, props.track) }
    if (props.of === 'brief') {
      const code = x.briefState || a.briefState
      return { ...base, light: lightOf(code), label: labelOf(BRIEF_STATE, code), notes: [code === 'NONE' && x.waitingFor === 'TECH' ? '기술면접이 끝나면 그 결과를 반영해 만듭니다' : BRIEF_NOTE[code]].filter(Boolean) }
    }
    return {
      ...base, light: lightOf(x.status), label: labelOf(QUESTION_RESULT, questionResultKey(x)),
      notes: [x.target ? `질문 ${x.count} / ${x.target}개` : '', x.reason, x.generatedAt ? `만든 때 ${mdhm(x.generatedAt)}` : ''].filter(Boolean),
    }
  })
})
const COLOR = { ok: 'bg-ok', bad: 'bg-bad', none: 'bg-faint/40' }
const TEXT = { ok: 'text-ok', bad: 'text-bad', none: 'text-faint' }
</script>

<template>
  <!-- 줄을 누르는 동작(지원자 상세)과 겹치지 않게 누름 · 키 입력을 여기서 멈춘다. title="" 은 줄의 도움말이 같이 뜨지 않게 한다 -->
  <span v-if="lights.length" class="inline-flex items-center rounded-full border align-middle border-line bg-line/60 px-1" title="" @click.stop @keydown.enter.stop @keydown.space.stop>
    <button v-for="l in lights" :key="l.type" type="button" class="group relative rounded-full p-1" :aria-label="[`${l.name} ${TITLE[of]}: ${l.label}`, ...l.notes].join(' · ')" @click="$emit('pick', l.type)">
      <span class="block h-3.5 w-3.5 rounded-full" :class="COLOR[l.light]" />
      <span class="pointer-events-none absolute left-0 top-full z-20 mt-1.5 hidden w-max max-w-[300px] rounded-lg border border-line bg-surface px-3 py-2 text-left text-[0.84rem] leading-normal text-sub shadow-pop group-hover:block group-focus-visible:block" aria-hidden="true">
        <b class="text-ink">{{ l.name }} {{ TITLE[of] }}</b><b class="ml-2" :class="TEXT[l.light]">{{ l.label }}</b>
        <span v-for="n in l.notes" :key="n" class="block">{{ n }}</span>
      </span>
    </button>
  </span>
  <span v-else class="text-faint">해당 없음</span>
</template>
