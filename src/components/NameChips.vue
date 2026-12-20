<script setup>
// 여러 개인 이름을 작은 배지로. max 개까지 보여 주고 나머지는 "+n". 전체 이름은 title 에 넣는다.
// empty: 이름이 하나도 없을 때 적는 말(무엇이 없는지. "-"를 쓰지 않는다)
// attended(2026-12-18 사용자 지시 "어떤 면접위원이 참여했는지"): names 와 같은 차례의 참/거짓. 참이면 이름 앞에 조용한 체크(도움말 · 읽어 주는 글 "참석")를 붙인다.
//   면접일에 면접 방에 들어온 면접위원이다(API 명세 11.2 interviewers[].attended). 거짓은 "아직"이지 불참이 아니라 아무것도 붙이지 않는다
import { Check } from 'lucide-vue-next'

const props = defineProps({ names: { type: Array, required: true }, max: { type: Number, default: 2 }, empty: { type: String, default: '없음' }, attended: { type: Array, default: () => [] } })
const tip = () => props.names.map((n, i) => (props.attended[i] ? `${n}(참석)` : n)).join(', ')
</script>

<template>
  <span v-if="names.length" class="flex flex-wrap items-center gap-1" :title="tip()">
    <span v-for="(n, i) in names.slice(0, max)" :key="`${i}:${n}`" class="badge tone-neutral"><Check v-if="attended[i]" :size="12" class="-mx-0.5 shrink-0 text-ok" role="img" aria-label="참석" />{{ n }}</span>
    <span v-if="names.length > max" class="text-[0.82rem] tabular-nums text-faint">+{{ names.length - max }}</span>
  </span>
  <span v-else class="text-faint">{{ empty }}</span>
</template>
