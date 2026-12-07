<script setup>
// 목록 카드 도구 줄의 검색 칸. 값은 부모가 든다(v-model).
// 2026-12-07: 글자마다 부모에 알리지 않는다. 0.3초 동안 치지 않으면 알리고, 한글을 조합하는 동안(자모)은 알리지 않는다(조합이 끝난 값을 알린다).
// 부모가 값을 바꾸면(예: 검색 지우기) 칸도 그 값으로 바뀐다.
import { onBeforeUnmount, ref, watch } from 'vue'
import { Search } from 'lucide-vue-next'
const props = defineProps({ modelValue: { type: String, default: '' }, placeholder: { type: String, required: true } })
const emit = defineEmits(['update:modelValue'])

const WAIT = 300
const text = ref(props.modelValue)
let sent = props.modelValue // 마지막으로 부모에 알린 값
let timer = null
let composing = false

watch(() => props.modelValue, (v) => {
  if (v === sent) return // 알린 값이 돌아온 것. 그 사이 더 친 글자를 덮지 않는다
  sent = v
  clearTimeout(timer)
  text.value = v
})
function send() {
  clearTimeout(timer)
  if (text.value === sent) return
  sent = text.value
  emit('update:modelValue', text.value)
}
function later() {
  clearTimeout(timer)
  timer = setTimeout(send, WAIT)
}
function onInput(e) {
  text.value = e.target.value
  if (composing || e.isComposing) return
  later()
}
function onCompositionStart() {
  composing = true
  clearTimeout(timer)
}
function onCompositionEnd(e) {
  composing = false
  text.value = e.target.value
  later()
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div class="relative w-60">
    <Search :size="16" class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
    <input class="input pl-9" :placeholder="placeholder" :aria-label="placeholder" autocomplete="off" :value="text" @input="onInput" @compositionstart="onCompositionStart" @compositionend="onCompositionEnd" />
  </div>
</template>
