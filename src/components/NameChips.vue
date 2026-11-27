<script setup>
// 여러 개인 이름을 작은 배지로. max 개까지 보여 주고 나머지는 "+n". 전체 이름은 title 에 넣는다.
// empty: 이름이 하나도 없을 때 적는 말(무엇이 없는지. "-"를 쓰지 않는다)
defineProps({ names: { type: Array, required: true }, max: { type: Number, default: 2 }, empty: { type: String, default: '없음' } })
</script>

<template>
  <span v-if="names.length" class="flex flex-wrap items-center gap-1" :title="names.join(', ')">
    <span v-for="n in names.slice(0, max)" :key="n" class="badge tone-neutral">{{ n }}</span>
    <span v-if="names.length > max" class="text-[0.82rem] tabular-nums text-faint">+{{ names.length - max }}</span>
  </span>
  <span v-else class="text-faint">{{ empty }}</span>
</template>
