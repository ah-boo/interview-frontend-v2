<script setup>
// 면접위원 화면의 질문 스타일 선택 상자: 신입 조 화면(API 명세 12.1 의 personas[])과 경력 사전 리포트 · 면접 방(API 명세 12.2 · 17.1)의 질문 제목 줄 오른쪽 끝.
// "기본"이나 질문 스타일을 고르면 그 말투로 바꾼 질문을 읽는다(useNewGradGroup.js · experiencedPersona.js).
// 2026-12-23 사용자 결정(2안): 제목 아래 한 줄을 차지하던 칩(PersonaChips.vue)을 선택 상자로 바꿨다(12/21 회의 D9).
//   기본 <select> 는 목록에 색 점과 "만드는 중"을 그릴 수 없어 직접 그린다. 초점은 늘 단추에 있고(방향키 · Enter · Esc), 초점이 떠나면 닫힌다.
//   그래서 document 에 이벤트를 걸지 않는다: 질문 창(다른 document)으로 옮겨 그려도 그대로 동작한다.
import { computed, ref } from 'vue'
import { Check, ChevronDown } from 'lucide-vue-next'
import { badgeStyle } from '@/lib/badge-colors.js'

const props = defineProps({
  chips: { type: Array, required: true }, // [{ id, name, tone, state }]
  modelValue: { type: String, default: null }, // 고른 질문 스타일 ID(기본이면 null)
  disabled: { type: Boolean, default: false },
})
const emit = defineEmits(['update:modelValue'])
const CHIP_STATE = { RUNNING: '만드는 중', FAILED: '실패', NONE: '없음' }

const options = computed(() => [{ id: null, name: '기본', state: 'READY' }, ...props.chips])
const pickedIndex = computed(() => Math.max(0, options.value.findIndex((o) => o.id === props.modelValue)))
const picked = computed(() => options.value[pickedIndex.value])
const open = ref(false)
const active = ref(0) // 방향키나 마우스로 가리키는 줄

function show() {
  if (props.disabled) return
  active.value = pickedIndex.value
  open.value = true
}
function choose(i) {
  open.value = false
  if (!props.disabled && i !== pickedIndex.value) emit('update:modelValue', options.value[i].id)
}
function onKey(e) {
  const last = options.value.length - 1
  const move = { ArrowDown: Math.min(active.value + 1, last), ArrowUp: Math.max(active.value - 1, 0), Home: 0, End: last }[e.key]
  if (!open.value) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return // Enter · Space 는 단추의 click 이 연다
    show()
  } else if (move !== undefined) active.value = move
  else if (e.key === 'Enter' || e.key === ' ') choose(active.value)
  else if (e.key === 'Escape') open.value = false
  else return
  e.preventDefault()
  e.stopPropagation()
}
</script>

<template>
  <span class="flex shrink-0 items-center gap-2">
    <!-- 질문 창(폭 440)에서는 이름을 숨긴다. 상태(만드는 중 등)가 붙으면 넓어져 그 창에서는 둘째 줄로 내려간다 -->
    <span class="hidden text-[0.84rem] text-faint sm:inline" aria-hidden="true">질문 스타일</span>
    <span class="relative">
      <!-- 읽는 동안에도 초점을 잃지 않게 disabled 대신 aria-disabled 로 막는다 -->
      <button
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-controls="persona-list"
        :aria-expanded="open"
        :aria-activedescendant="open ? `persona-option-${active}` : undefined"
        :aria-label="`질문 스타일: ${picked.name}${picked.state === 'READY' ? '' : `, ${CHIP_STATE[picked.state]}`}`"
        :aria-disabled="disabled"
        class="btn btn-sm justify-start px-2.5 font-medium"
        :class="[picked.state === 'READY' ? 'w-[132px] sm:w-[164px]' : 'w-[220px]', { 'border-brand': open, 'opacity-45': disabled }]"
        :title="picked.name"
        @click="open ? (open = false) : show()"
        @keydown="onKey"
        @blur="open = false"
      >
        <span class="tone-code h-2 w-2 shrink-0 rounded-full" :class="picked.id ? 'bg-[rgb(var(--tone))]' : 'border border-faint'" :style="badgeStyle(picked.tone)" aria-hidden="true" />
        <span class="min-w-0 flex-1 truncate text-left">{{ picked.name }}</span>
        <span v-if="picked.state !== 'READY'" class="shrink-0 text-[0.8rem] font-normal text-faint">{{ CHIP_STATE[picked.state] }}</span>
        <ChevronDown :size="15" class="shrink-0 text-faint" />
      </button>
      <!-- mousedown.prevent: 줄을 눌러도 초점이 단추에 남아 blur 로 먼저 닫히지 않는다 -->
      <ul v-if="open" id="persona-list" role="listbox" aria-label="질문 스타일" class="absolute right-0 top-full z-30 mt-1 max-h-[320px] w-max min-w-[200px] max-w-[280px] overflow-y-auto rounded-md border border-line bg-surface py-1 text-[0.9rem] shadow-pop" @mousedown.prevent>
        <li
          v-for="(o, i) in options"
          :id="`persona-option-${i}`"
          :key="o.id || 'default'"
          role="option"
          :aria-selected="i === pickedIndex"
          class="flex h-9 cursor-pointer items-center gap-2 px-3"
          :class="{ 'bg-sunken': i === active, 'font-semibold': i === pickedIndex }"
          @mousemove="active = i"
          @click="choose(i)"
        >
          <span class="tone-code h-2 w-2 shrink-0 rounded-full" :class="o.id ? 'bg-[rgb(var(--tone))]' : 'border border-faint'" :style="badgeStyle(o.tone)" aria-hidden="true" />
          <span class="min-w-0 flex-1 truncate" :title="o.name">{{ o.name }}</span>
          <span v-if="o.state !== 'READY'" class="shrink-0 text-[0.8rem] font-normal text-faint">{{ CHIP_STATE[o.state] }}</span>
          <Check v-if="i === pickedIndex" :size="15" class="shrink-0 text-brand" />
        </li>
      </ul>
    </span>
  </span>
</template>
