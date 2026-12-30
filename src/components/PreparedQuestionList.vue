<script setup>
// 만들어 둔 면접 질문의 목록(보기만): 번호, 질문 문장, 질문 유형 · 우선순위 · 참고한 지원자 정보, 대체 질문 배지, 예상 꼬리 질문.
// 면접위원의 경력 사전 리포트와 관리자의 지원자 팝업이 같이 쓴다(같은 내용을 같은 모양으로).
// 가져온 곳: 기존 목업 사전 리포트의 "준비된 질문".
// questions: [{ id, order, text, typeName, priority, basis[], fallback, followUps[], regenerated?, followRegenerated?[] }]
// 고른 질문만 다시 만들기(2026-12-06. API 명세 10.3 · 11.3 · 12.2): selectable 이면 질문마다 체크 칸을 둔다(v-model 은 고른 질문 id).
//   (2026-12-09 라 묶음 4번, 목업 6a205c7) 예상 꼬리 질문에도 체크 칸을 둔다. 고르는 값은 "질문 id#f순번"(0부터). 질문을 고르면 그 꼬리 질문은
//   함께 다시 만들어지므로 저절로 체크되고 끌 수 없다(따로 고른 것은 지운다). 새로 만든 꼬리 질문에는 "다시 만듦"(followRegenerated[]).
// 2026-12-10(목업 2026-12-09 "질문별로 적용된 질문 스타일을 표시". API 명세 12.1 의 persona · followPersonas[]): 면접위원이 질문 스타일을 골라 다시 만든 질문에는
//   "다시 만듦" 대신 그 질문 스타일의 배지가 질문 유형 배지 앞에, 예상 꼬리 질문에는 "예상 꼬리 n" 글자 뒤에 붙는다(관리자 화면의 질문에는 이 값이 없다).
// runningIds(2026-12-09): 고른 질문을 다시 만드는 동안 그 질문에 "다시 만드는 중"을 붙인다(서버는 어느 질문인지 주지 않아 팝업이 기억해 넘긴다).
// expandable(2026-12-15. 신입 질문 탭의 "질문 상세", v9 목업의 질문 카드 펼치기): 질문을 누르거나 오른쪽 화살표를 누르면 카드 아래에
//   질문 선정 근거(2026-12-24: 새 Agent 가 질문마다 쓴 글 rationale. 없으면 전처럼 바탕 확인할 점 checkPoint 의 제목 · 내용) · 질문 우선순위(n순위 · 유형) · 참고한 지원자 정보를 펼친다. 예상 꼬리 질문은 고를 수 있게 늘 보인다.
//   2026-12-15(2-B): 펼친 칸에 첫 질문 지수(막대) · 예상 답변 유형(배지) · 평가 가이드(체크 줄)도 보인다(API 명세 10.2 의 firstScore · answerTypes · guide).
//     값이 없는 질문(대체 질문 · 칸을 더하기 전에 만든 질문)은 그 줄을 그리지 않는다. 메타 줄에도 "첫 질문 지수 n".
// 2026-12-23(사용자 결정): 펼치지 않는 목록(면접위원의 경력 사전 리포트)은 질문에 마우스를 올리면 같은 내용이 팝업으로 뜬다(QuestionDetailPopup.vue).
import { ref } from 'vue'
import { Check, ChevronDown, CornerDownRight, RefreshCw } from 'lucide-vue-next'
import PersonaBadge from '@/components/PersonaBadge.vue'
import QuestionDetailPopup from '@/components/QuestionDetailPopup.vue'

const props = defineProps({
  questions: { type: Array, required: true },
  selectable: Boolean,
  modelValue: { type: Array, default: () => [] },
  disabled: Boolean,
  runningIds: { type: Array, default: () => [] },
  expandable: Boolean,
})
const emit = defineEmits(['update:modelValue'])
const fKey = (q, i) => `${q.id}#f${i}`
const has = (k) => props.modelValue.includes(k)
function toggle(q) {
  // 질문을 고르면 그 꼬리 질문을 따로 고른 것은 지운다(질문과 함께 다시 만든다)
  const keys = q.followUps.map((_, i) => fKey(q, i))
  const rest = props.modelValue.filter((k) => k !== q.id && !keys.includes(k))
  emit('update:modelValue', has(q.id) ? rest : [...rest, q.id])
}
const toggleFollow = (q, i) => emit('update:modelValue', has(fKey(q, i)) ? props.modelValue.filter((k) => k !== fKey(q, i)) : [...props.modelValue, fKey(q, i)])
// 다시 만드는 중인가: 질문을 고른 것이면 그 꼬리 질문도
// 펼친 질문 id
const opened = ref([])
const isOpen = (q) => opened.value.includes(q.id)
const toggleOpen = (q) => (opened.value = isOpen(q) ? opened.value.filter((x) => x !== q.id) : [...opened.value, q.id])
const followRunning = (q, i) => props.runningIds.includes(q.id) || props.runningIds.includes(fKey(q, i))
</script>

<template>
  <ol>
    <li v-for="q in questions" :key="q.id" class="row-line flex items-start gap-3 px-4 py-3 has-[#question-detail]:bg-brand-soft/50" :class="{ 'bg-brand-soft/40': selectable && has(q.id) }">
      <input v-if="selectable" type="checkbox" class="mt-1.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" :checked="has(q.id)" :disabled="disabled" :aria-label="`${q.order}번 질문 고르기`" @change="toggle(q)" />
      <span class="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sunken text-[0.86rem] font-bold tabular-nums text-sub">{{ q.order }}</span>
      <span class="min-w-0 flex-1">
        <QuestionDetailPopup :q="q" :disabled="expandable" :tabindex="expandable ? undefined : 0" :aria-describedby="expandable ? undefined : 'question-detail'">
        <button v-if="expandable" type="button" class="block w-full text-left text-[1rem] font-semibold leading-snug hover:text-brand" :aria-expanded="isOpen(q)" :title="isOpen(q) ? '선정 근거 접기' : '눌러서 질문 선정 근거 보기'" @click="toggleOpen(q)">{{ q.text }}</button>
        <span v-else class="block text-[1rem] font-semibold leading-snug">{{ q.text }}</span>
        <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.82rem] text-faint">
          <PersonaBadge v-if="q.persona && !runningIds.includes(q.id)" :persona="q.persona" />
          <span class="badge tone-neutral">{{ q.typeName }}</span>
          <span v-if="q.priority">우선순위 {{ q.priority }}</span>
          <span v-if="expandable && q.firstScore != null">· 첫 질문 지수 <b class="font-semibold tabular-nums text-sub">{{ q.firstScore }}</b></span>
          <span v-if="q.basis.length && !expandable">· 참고한 지원자 정보: {{ q.basis.join(', ') }}</span>
          <span v-if="q.fallback" class="badge tone-warn">대체 질문</span>
          <span v-if="runningIds.includes(q.id)" class="badge tone-brand">다시 만드는 중</span>
          <span v-else-if="q.regenerated && !q.persona" class="badge tone-brand">다시 만듦</span>
        </span>
        </QuestionDetailPopup>
        <!-- 펼친 내용(expandable): 질문 선정 근거 · 질문 우선순위 · 참고한 지원자 정보 -->
        <span v-if="expandable && isOpen(q)" class="mt-2 block space-y-2 rounded-md bg-sunken px-3 py-2.5 text-[0.88rem]">
          <span class="block">
            <span class="label block">질문 선정 근거</span>
            <span v-if="q.rationale" class="mt-0.5 block leading-snug">{{ q.rationale }}</span>
            <template v-else-if="q.checkPoint"><span class="mt-0.5 block font-semibold leading-snug">{{ q.checkPoint.title }}</span><span v-if="q.checkPoint.detail" class="mt-0.5 block leading-snug text-sub">{{ q.checkPoint.detail }}</span></template>
            <span v-else class="mt-0.5 block text-faint">{{ q.fallback ? '대체 질문이라 바탕이 된 확인할 점이 없습니다.' : '확인할 점 없이 만든 질문입니다.' }}</span>
          </span>
          <span class="flex flex-wrap gap-x-8 gap-y-2">
            <span class="block"><span class="label block">질문 우선순위</span><span class="mt-0.5 block"><b class="font-semibold">{{ q.priority }}순위</b> · {{ q.typeName }}</span></span>
            <span v-if="q.firstScore != null" class="block min-w-[180px]"><span class="label block">첫 질문 지수</span>
              <span class="mt-1 flex items-center gap-2"><span class="h-1.5 w-28 overflow-hidden rounded-full bg-line" role="img" :aria-label="`첫 질문 지수 ${q.firstScore}`"><span class="block h-full rounded-full bg-brand" :style="{ width: `${q.firstScore}%` }" /></span><b class="font-semibold tabular-nums">{{ q.firstScore }}</b></span>
            </span>
            <span v-if="q.basis.length" class="block"><span class="label block">참고한 지원자 정보</span><span class="mt-0.5 block text-sub">{{ q.basis.join(', ') }}</span></span>
          </span>
          <span v-if="q.answerTypes?.length" class="block"><span class="label block">예상 답변 유형</span>
            <span class="mt-1 flex flex-wrap gap-1.5"><span v-for="a in q.answerTypes" :key="a" class="badge tone-neutral">{{ a }}</span></span>
          </span>
          <span v-if="q.guide?.length" class="block"><span class="label block">평가 가이드</span>
            <span v-for="g in q.guide" :key="g" class="mt-0.5 flex items-start gap-1.5 leading-snug"><Check :size="14" class="mt-0.5 shrink-0 text-ok" />{{ g }}</span>
          </span>
        </span>
        <span v-for="(f, i) in q.followUps" :key="i" class="mt-1.5 flex items-start gap-1.5 text-[0.9rem] leading-snug text-sub">
          <input v-if="selectable" type="checkbox" class="mt-0.5 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" :checked="has(q.id) || has(fKey(q, i))" :disabled="disabled || has(q.id)" :title="has(q.id) ? '질문을 다시 만들면 꼬리 질문도 함께 다시 만듭니다' : undefined" :aria-label="`${q.order}번 질문의 예상 꼬리 ${i + 1} 고르기`" @change="toggleFollow(q, i)" />
          <CornerDownRight v-else :size="15" class="mt-0.5 shrink-0 text-faint" />
          <span v-if="followRunning(q, i)" class="flex items-center gap-1.5 text-faint"><RefreshCw :size="13" class="animate-spin text-brand" />예상 꼬리 {{ i + 1 }}을 다시 만드는 중입니다</span>
          <span v-else><span class="mr-1.5 text-[0.8rem] font-semibold text-faint">예상 꼬리 {{ i + 1 }}</span><PersonaBadge v-if="q.followPersonas?.[i]" :persona="q.followPersonas[i]" class="mr-1.5 align-middle" />{{ f }}<span v-if="q.followRegenerated?.[i] && !q.followPersonas?.[i]" class="badge tone-brand ml-1.5 align-middle">다시 만듦</span></span>
        </span>
      </span>
      <button v-if="expandable" type="button" class="btn btn-ghost btn-sm h-8 shrink-0 px-2 text-faint" :aria-expanded="isOpen(q)" :aria-label="`${q.order}번 질문의 선정 근거 ${isOpen(q) ? '접기' : '펼치기'}`" @click="toggleOpen(q)"><ChevronDown :size="17" class="transition-transform" :class="{ 'rotate-180': isOpen(q) }" /></button>
    </li>
  </ol>
</template>
