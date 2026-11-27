<script setup>
// 지원자 한 명의 첨부파일 추출 결과를 배지 하나로 보여 준다(경력 지원자 · 질문 탭의 "첨부파일" 칸). 예: "3개" "확인 1" "추출 중"
// 색은 lib/labels.js 의 EXTRACT_RESULT 를 따른다. 같은 표의 "질문" 칸 배지와 같이 점이 있는 배지다.
// info: { total, ok, low, failed, running, check(확인이 필요한 파일 수), state(NONE · RUNNING · CHECK · OK), reason, locked(면접일이 지나 다시 추출할 수 없다), issues(잘못 추출된 파일 수) } | null
// 면접일이 지난 지원자는 잘못 추출된 파일이 있어도 "확인"으로 세지 않는다. 그때는 회색 배지로 파일 수만 보이고 도움말에 까닭을 적는다.
import { computed } from 'vue'
import { EXTRACT_RESULT, labelOf, toneOf } from '@/lib/labels.js'

const props = defineProps({ info: { type: Object, default: null } })

const view = computed(() => {
  const a = props.info
  if (!a?.total) return null
  if (a.state === 'RUNNING') return { tone: toneOf(EXTRACT_RESULT, 'RUNNING'), text: labelOf(EXTRACT_RESULT, 'RUNNING') }
  // 확인이 필요한 파일이 있으면 그 수. 실패가 섞여 있으면 빨강, 글자 적음뿐이면 주황
  if (a.check) return { tone: toneOf(EXTRACT_RESULT, a.failed ? 'FAILED' : 'LOW'), text: `확인 ${a.check}` }
  if (a.locked && a.issues) return { tone: 'idle', text: `${a.total}개` }
  return { tone: toneOf(EXTRACT_RESULT, 'OK'), text: `${a.total}개` }
})
const tip = computed(() => {
  const a = props.info
  if (!a?.total) return ''
  const parts = [['OK', a.ok], ['LOW', a.low], ['FAILED', a.failed], ['RUNNING', a.running]].filter((x) => x[1]).map((x) => `${labelOf(EXTRACT_RESULT, x[0])} ${x[1]}`)
  return [`첨부파일 ${a.total}개: ${parts.join(' · ')}`, a.reason, a.locked ? '면접일이 지나 다시 추출할 수 없습니다(잠김).' : ''].filter(Boolean).join(' · ')
})
</script>

<template>
  <span v-if="view" class="badge" :class="`tone-${view.tone}`" :title="tip">{{ view.text }}</span>
  <span v-else class="text-[0.84rem] text-faint">첨부 없음</span>
</template>
