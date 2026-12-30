<script>
// 하나를 열면 앞에 열린 것을 닫는다(키보드 초점과 마우스가 서로 다른 질문에 있을 때)
let closeOpened = () => {}
</script>

<script setup>
// 면접위원 화면의 질문 상세 팝업: 메인 질문에 마우스를 잠깐 올리면 뜨고 벗어나면 사라진다(키보드로 초점을 옮겨도 같다). 안에 넣은 것(slot)이 그 질문의 줄이다.
// 2026-12-23 사용자 결정(2안 + 예상 꼬리 질문): 질문 왼쪽 옆에 띄워 질문을 가리지 않는다. 왼쪽이 좁으면(질문 창 · 좁은 화면) 질문의 아래나 위에 띄운다.
//   위아래 어디에도 다 들어가지 않으면(작은 질문 창) 질문을 덮게 되므로, 그때는 팝업 맨 위에 질문 문장도 적는다.
//   모양(같은 날 사용자 결정): 파란 테두리와 옅은 파란 제목 줄 = 고른 것 표시(docs/ui-guide.md). 신입 조 화면 · 경력 사전 리포트는 떠 있는 동안 그 질문 줄도 옅은 파랑이다.
//     면접 방은 옅은 파랑이 "지금 질문"이라 줄은 칠하지 않는다.
//   내용과 순서는 관리자 화면의 질문 상세(PreparedQuestionList 의 expandable)와 같은 값이다. 값이 없는 칸은 그리지 않고, 하나도 없으면 뜨지 않는다.
//   팝업은 마우스를 받지 않는다(pointer-events-none): 아래의 단추를 막지 않고, 질문을 누르면 그대로 물었음이 된다.
//   질문 창(다른 document)으로 옮겨 그려도 되게 크기와 스크롤은 그 줄이 놓인 창(defaultView)에서 읽는다.
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { Check, CornerDownRight } from 'lucide-vue-next'

const props = defineProps({
  // { order, text, typeName, priority?, rationale?(있으면 checkPoint 대신 보인다), checkPoint?, followUps[], guide?[], answerTypes?[], firstScore?, basis?[] }
  q: { type: Object, required: true },
  disabled: Boolean,
})
const DELAY = 300 // 스쳐 지나갈 때 깜빡이지 않게
const GAP = 12
const WIDTH = 372
const MIN_WIDTH = 300 // 왼쪽 칸이 좁으면(경력 면접 방) 여기까지 줄여 왼쪽에 띄운다
const row = ref(null)
const pop = ref(null)
const open = ref(false)
const place = ref({})
const covers = ref(false) // 질문을 덮는가
const tip = ref(null) // 왼쪽에 띄웠을 때 질문을 가리키는 꼭지의 높이
const has = computed(() => !!(props.q.rationale || props.q.checkPoint || props.q.followUps?.length || props.q.guide?.length || props.q.answerTypes?.length || props.q.firstScore != null || props.q.basis?.length))
let timer = 0
let win = null

function hide() {
  clearTimeout(timer)
  win?.removeEventListener('scroll', hide, true)
  open.value = false
}
function wait() {
  clearTimeout(timer)
  if (!props.disabled && has.value && !open.value) timer = setTimeout(show, DELAY)
}
async function show() {
  closeOpened()
  closeOpened = hide
  win = row.value.ownerDocument.defaultView
  const r = row.value.getBoundingClientRect()
  const edge = row.value.closest('li, article').getBoundingClientRect().left // 줄 전체의 왼쪽 끝: 번호까지 가리지 않게
  const side = Math.min(WIDTH, edge - GAP - 4)
  const left = side >= MIN_WIDTH
  const width = left ? side : Math.min(560, win.innerWidth - GAP * 2)
  place.value = { width: `${width}px`, left: `${left ? edge - GAP - width : Math.max(GAP, Math.min(r.left, win.innerWidth - GAP - width))}px`, visibility: 'hidden' }
  tip.value = null
  covers.value = false
  open.value = true
  await nextTick()
  if (!pop.value) return
  let h = pop.value.offsetHeight
  const below = win.innerHeight - r.bottom
  covers.value = !left && h + GAP + 6 > Math.max(below, r.top)
  if (covers.value) {
    await nextTick()
    if (!pop.value) return
    h = pop.value.offsetHeight
  }
  // 내용이 창보다 길면 잘리지 않게 창 높이에 맞춰 줄인다
  const fit = Math.min(1, (win.innerHeight - GAP * 2) / h)
  h *= fit
  const want = left ? r.top - 20 : covers.value ? r.top : below >= h + GAP + 6 ? r.bottom + 6 : r.top - h - 6
  const top = Math.max(GAP, Math.min(want, win.innerHeight - h - GAP))
  place.value = { ...place.value, top: `${top}px`, transform: `scale(${fit})`, visibility: 'visible' }
  if (left) tip.value = Math.max(12, Math.min(r.top - top + 8, h - 24))
  win.addEventListener('scroll', hide, true)
}
const onFocus = (e) => e.target.matches(':focus-visible') && wait()
onBeforeUnmount(hide)
</script>

<template>
  <span ref="row" class="block" @pointerenter="$event.pointerType !== 'touch' && wait()" @pointerleave="hide" @focusin="onFocus" @focusout="hide" @keydown.esc="hide">
    <slot />
    <span v-if="open" id="question-detail" ref="pop" role="tooltip" class="card pointer-events-none fixed z-40 block origin-top cursor-default animate-fade border-brand text-left text-[0.88rem] font-normal text-ink shadow-pop" :style="place">
      <span v-if="tip != null" class="absolute -right-[7px] h-3 w-3 rotate-45 border-r border-t border-brand" :class="tip < 36 ? 'bg-brand-soft' : 'bg-surface'" :style="{ top: `${tip}px` }" aria-hidden="true" />
      <span class="flex items-center gap-2 rounded-t-[0.7rem] border-b border-brand/20 bg-brand-soft px-4 py-2.5">
        <span class="flex h-6 min-w-6 shrink-0 items-center justify-center rounded-md bg-brand px-1 text-[0.8rem] font-bold tabular-nums text-on-tone">{{ q.order }}<span class="sr-only">번</span></span>
        <b class="shrink-0 text-[0.93rem]">질문 상세</b>
        <span class="min-w-0 truncate text-[0.82rem] text-faint">{{ [q.priority && `${q.priority}순위`, q.typeName].filter(Boolean).join(' · ') }}</span>
      </span>
      <span class="block divide-y divide-line px-4 py-0.5">
        <span v-if="covers" class="block py-2.5 text-[1rem] font-semibold leading-snug">{{ q.text }}</span>
        <span v-if="q.rationale || q.checkPoint" class="block py-2.5">
          <span class="label block">질문 선정 근거</span>
          <span v-if="q.rationale" class="mt-0.5 block leading-snug">{{ q.rationale }}</span>
          <template v-else>
            <span class="mt-0.5 block text-[0.95rem] font-semibold leading-snug">{{ q.checkPoint.title }}</span>
            <span v-if="q.checkPoint.detail" class="mt-0.5 block leading-snug text-sub">{{ q.checkPoint.detail }}</span>
          </template>
        </span>
        <span v-if="q.followUps?.length" class="block py-2.5">
          <span class="label block">예상 꼬리 질문</span>
          <span v-for="(f, i) in q.followUps" :key="i" class="mt-1 flex items-start gap-1.5 leading-snug"><CornerDownRight :size="14" class="mt-0.5 shrink-0 text-faint" />{{ f }}</span>
        </span>
        <span v-if="q.guide?.length" class="block py-2.5">
          <span class="label block">평가 가이드</span>
          <span v-for="g in q.guide" :key="g" class="mt-1 flex items-start gap-1.5 leading-snug"><Check :size="14" class="mt-0.5 shrink-0 text-ok" />{{ g }}</span>
        </span>
        <span v-if="q.answerTypes?.length" class="block py-2.5">
          <span class="label block">예상 답변 유형</span>
          <span class="mt-1 flex flex-wrap gap-1.5"><span v-for="a in q.answerTypes" :key="a" class="badge tone-neutral h-auto max-w-full whitespace-normal py-0.5 leading-snug">{{ a }}</span></span>
        </span>
        <span v-if="q.firstScore != null || q.basis?.length" class="flex flex-wrap gap-x-8 gap-y-2 py-2.5">
          <span v-if="q.firstScore != null" class="block">
            <span class="label block">첫 질문 지수</span>
            <span class="mt-1 flex items-center gap-2"><span class="h-1.5 w-24 overflow-hidden rounded-full bg-line"><span class="block h-full rounded-full bg-brand" :style="{ width: `${q.firstScore}%` }" /></span><b class="font-semibold tabular-nums">{{ q.firstScore }}</b></span>
          </span>
          <span v-if="q.basis?.length" class="block min-w-0"><span class="label block">참고한 지원자 정보</span><span class="mt-0.5 block leading-snug text-sub">{{ q.basis.join(', ') }}</span></span>
        </span>
      </span>
    </span>
  </span>
</template>
