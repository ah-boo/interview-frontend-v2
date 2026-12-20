<script setup>
// 알림. 2026-12-18 검토 ② ⑬: 오류(bad)는 저절로 사라지지 않고 닫기 단추로 닫는다(읽기 전에 사라지던 것을 막는다).
// 주의(warn) 색을 더했고, 사라질 때 짧게 흐려진다.
import { X } from 'lucide-vue-next'
import { useUi } from '@/stores/ui.js'
const ui = useUi()
const TONE = { bad: 'bg-bad text-on-tone', ok: 'bg-ok text-on-tone', warn: 'bg-warn text-on-tone' }
</script>

<template>
  <TransitionGroup tag="div" name="toast" class="pointer-events-none fixed bottom-5 left-1/2 z-[60] flex max-w-[min(92vw,40rem)] -translate-x-1/2 flex-col items-center gap-2">
    <div
      v-for="t in ui.toasts"
      :key="t.id"
      class="pointer-events-auto flex animate-toast items-start gap-2 rounded-md py-2.5 pl-4 text-[0.93rem] font-semibold shadow-pop"
      :class="[TONE[t.tone] || 'bg-ink text-surface', t.tone === 'bad' ? 'pr-2' : 'pr-4']"
      :role="t.tone === 'bad' ? 'alert' : 'status'"
    >
      <span class="min-w-0">{{ t.message }}</span>
      <button v-if="t.tone === 'bad'" type="button" class="toast-close -my-1 grid h-7 w-7 shrink-0 place-items-center rounded" aria-label="알림 닫기" @click="ui.dismiss(t.id)"><X :size="16" /></button>
    </div>
  </TransitionGroup>
</template>
