<script setup>
// 에이전트 관리의 아래 저장 줄(2026-12-14 사용자 결정 "전체를 다 가져와서 수정해줘": 참고 목업 v4처럼 탭마다 화면 아래에 붙은 "되돌리기 · 저장").
// 질문 유형 · 생성 설정 · 꼬리 질문 추천 · 리포트 작성이 같이 쓴다. 바뀐 것이 없으면 "바뀐 것이 없습니다", 있으면 무엇을 바꿨는지(또는 저장할 수 없는 까닭)를 왼쪽에 적는다.
defineProps({
  dirty: Boolean,
  busy: Boolean,
  ok: { type: Boolean, default: true }, // 저장할 수 있는가(채우지 않은 칸이 있으면 false)
  note: { type: String, default: '' }, // 바뀐 것 · 저장할 수 없는 까닭
})
const emit = defineEmits(['reset', 'save'])
</script>

<template>
  <div class="sticky bottom-0 z-10 flex flex-wrap items-center gap-2 border-t border-line bg-surface px-4 py-2.5">
    <span class="min-w-0 flex-1 truncate text-[0.86rem]" :class="dirty ? (ok ? 'font-semibold text-warn' : 'font-semibold text-bad') : 'text-faint'" :title="note">{{ dirty ? note || '저장하지 않은 변경이 있습니다' : '바뀐 것이 없습니다' }}</span>
    <slot />
    <button class="btn" type="button" :disabled="!dirty || busy" @click="emit('reset')">되돌리기</button>
    <button class="btn btn-primary" type="button" :disabled="!dirty || !ok || busy" @click="emit('save')">{{ busy ? '저장하는 중…' : '저장' }}</button>
  </div>
</template>
