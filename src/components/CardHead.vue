<script setup>
// 카드 머리: 아이콘 + 제목, 오른쪽에 배지나 작은 단추(기본 슬롯). 등록 · 수정 · 상세 화면의 카드가 같이 쓴다.
defineProps({ icon: { type: [Object, Function], required: true }, title: { type: String, required: true } })
</script>

<template>
  <header class="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
    <h2 class="h-sec flex items-center gap-2"><component :is="icon" :size="17" class="text-brand" />{{ title }}</h2>
    <slot />
  </header>
</template>
