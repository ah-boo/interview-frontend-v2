<script setup>
// 사용 여부처럼 Y · N 으로 보여 주는 값의 배지. Y 는 초록 점, N 은 회색 점. 두 배지의 모양과 폭이 같다.
defineProps({ value: Boolean })
</script>

<template>
  <span class="badge w-9 justify-center" :class="value ? 'tone-ok' : 'text-faint'">{{ value ? 'Y' : 'N' }}</span>
</template>
