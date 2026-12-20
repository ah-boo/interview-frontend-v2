<script>
// 겹쳐 뜬 창의 순서(맨 뒤가 맨 위). 창 위에 확인 창이 떴을 때 Esc 는 맨 위 창만 닫는다(2026-11-29 사용자 지시: 둘이 함께 닫히던 것을 막는다)
const stack = []
</script>

<script setup>
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { X } from 'lucide-vue-next'
// maxWidth: 넓은 팝업이 필요할 때 폭을 직접 준다(예: "1080px"). 개발팀 원본에 보탠 속성이다.
defineProps({ title: { type: String, required: true }, wide: Boolean, maxWidth: { type: String, default: '' } })
const emit = defineEmits(['close'])
const id = Symbol('modal')
const overlay = ref(null)
const dialog = ref(null)
// 초점(2026-12-18 검토 ①): 열리면 창 안으로 옮기고, Tab 은 창 안에서만 돌며, 닫히면 창을 연 단추로 돌려놓는다.
// 처음 초점은 [autofocus] → 본문의 첫 입력 칸 → 창 자체 순이다(확인 창에서 Enter 가 바로 "지우기"를 누르지 않게 단추에는 두지 않는다).
const FOCUSABLE = 'a[href], button:not(:disabled), input:not(:disabled):not([type="hidden"]), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])'
const visible = (el) => el.getClientRects().length > 0
let opener = null
function onKey(e) {
  if (stack[stack.length - 1] !== id) return
  if (e.key === 'Escape') return emit('close')
  if (e.key !== 'Tab' || !dialog.value) return
  const list = [...dialog.value.querySelectorAll(FOCUSABLE)].filter(visible)
  if (!list.length) return e.preventDefault()
  const first = list[0]
  const last = list[list.length - 1]
  const now = document.activeElement
  if (!dialog.value.contains(now) || now === dialog.value) {
    e.preventDefault()
    ;(e.shiftKey ? last : first).focus()
  } else if (e.shiftKey && now === first) {
    e.preventDefault()
    last.focus()
  } else if (!e.shiftKey && now === last) {
    e.preventDefault()
    first.focus()
  }
}
onMounted(() => {
  stack.push(id)
  window.addEventListener('keydown', onKey)
  opener = document.activeElement
  const el = dialog.value
  if (el && !el.contains(document.activeElement)) {
    const target = el.querySelector('[autofocus]') || [...el.querySelectorAll('[data-modal-body] input:not(:disabled):not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]), [data-modal-body] textarea:not(:disabled)')].filter(visible)[0] || el
    target.focus({ preventScroll: true })
  }
})
onBeforeUnmount(() => {
  const at = stack.indexOf(id)
  if (at >= 0) stack.splice(at, 1)
  window.removeEventListener('keydown', onKey)
  // 사라질 때(검토 ⑬): 툭 끊기지 않게 복사본을 짧게 흐려 보낸다(나올 때보다 빠르게). "움직임 줄이기"에서는 하지 않는다
  const el = overlay.value
  if (el && el.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const ghost = el.cloneNode(true)
    ghost.setAttribute('aria-hidden', 'true')
    ghost.setAttribute('inert', '')
    ghost.style.pointerEvents = 'none'
    ghost.classList.remove('animate-fade')
    ghost.querySelectorAll('[role="dialog"]').forEach((d) => {
      d.removeAttribute('role')
      d.removeAttribute('aria-modal')
      d.classList.remove('animate-pop')
    })
    el.parentNode?.appendChild(ghost)
    const done = () => ghost.remove()
    const a = ghost.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 130, easing: 'ease-out', fill: 'forwards' })
    a.onfinish = done
    a.oncancel = done
  }
  if (opener && opener.isConnected && typeof opener.focus === 'function') opener.focus({ preventScroll: true })
})
</script>

<template>
  <Teleport to="body">
    <div ref="overlay" class="fixed inset-0 z-50 flex animate-fade items-center justify-center bg-scrim/40 p-4 backdrop-blur-[2px]" @mousedown.self="emit('close')">
      <div ref="dialog" tabindex="-1" class="card flex max-h-[calc(88*var(--vh))] w-full animate-pop flex-col shadow-pop focus:outline-none focus-visible:ring-0" :class="maxWidth ? '' : wide ? 'max-w-3xl' : 'max-w-lg'" :style="maxWidth ? { maxWidth } : null" role="dialog" aria-modal="true" :aria-label="title">
        <header class="flex items-center justify-between border-b border-line px-5 py-3.5">
          <h2 class="h-sec">{{ title }}</h2>
          <button class="btn btn-ghost btn-icon btn-sm" aria-label="닫기" @click="emit('close')"><X :size="18" /></button>
        </header>
        <div data-modal-body class="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"><slot /></div>
        <footer v-if="$slots.footer" class="flex justify-end gap-2 border-t border-line px-5 py-3"><slot name="footer" /></footer>
      </div>
    </div>
  </Teleport>
</template>
