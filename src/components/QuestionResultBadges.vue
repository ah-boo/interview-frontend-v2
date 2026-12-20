<script setup>
// 지원자 한 명의 질문 생성 결과를 면접 종류마다 배지 하나로 보여 준다(목록의 "질문" 칸). 예: "임원면접 5개" "기술면접 실패"
// 면접 종류는 유형마다 수와 이름이 다르다(2026-11-27). 이름을 그대로 쓰고 길면 말줄임한다(짧은 이름 칸은 두지 않는다)
// 신입 · 경력의 지원자 · 질문 탭이 같이 쓴다. 색은 lib/labels.js 의 QUESTION_RESULT 를 따른다(모두 점이 있는 배지).
// items: [{ interviewType, interviewTypeName, status, count, target, reason, locked, kindOff }]
import { Lock } from 'lucide-vue-next'
import { computed } from 'vue'
import { QUESTION_RESULT, kindName, labelOf, sortKinds, toneOf } from '@/lib/labels.js'

const props = defineProps({ items: { type: Array, required: true } })
// 배지는 직무 → 인성 순서다(2026-12-18 사용자 지시)
const rows = computed(() => sortKinds(props.items))

const name = (q) => kindName(q.interviewType, q.interviewTypeName)
// 배지의 글: 정상은 개수, 개수 부족은 "3/5", 그 밖은 결과 이름
const text = (q) => (q.status === 'OK' ? `${q.count}개` : q.status === 'SHORT' ? `${q.count}/${q.target}` : labelOf(QUESTION_RESULT, q.status))
const tip = (q) => [`${name(q)}: ${labelOf(QUESTION_RESULT, q.status)}${q.count ? ` ${q.count}개` : ''}`, q.reason, q.locked ? '면접일이 지나 질문을 다시 만들 수 없습니다(잠김).' : '', q.kindOff ? '사용하지 않는 면접 종류입니다. 이미 만든 질문만 남아 있습니다.' : ''].filter(Boolean).join(' · ')
</script>

<template>
  <span class="flex flex-wrap items-center gap-1.5">
    <!-- 자물쇠가 혼자 다음 줄로 떨어지지 않게 마지막 배지와 묶는다 -->
    <span v-for="(q, i) in rows" :key="q.interviewType" class="inline-flex items-center gap-1.5"><span class="badge max-w-[13em]" :class="[`tone-${toneOf(QUESTION_RESULT, q.status)}`, q.kindOff ? 'opacity-60' : '']" :title="tip(q)"><span class="min-w-0 truncate">{{ name(q) }}</span><span class="-ml-1 shrink-0">{{ text(q) }}</span></span><Lock v-if="i === items.length - 1 && items.some((x) => x.locked)" :size="13" class="shrink-0 text-faint" aria-label="잠김" /></span>
  </span>
</template>
