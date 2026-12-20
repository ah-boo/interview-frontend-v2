<script setup>
// 빠른 이동 창과 단축키 (2026-12-07 사용자 요청. 공통 문서 레포 32번의 목업에서 옮김).
// - Ctrl+K(맥은 ⌘K): 창을 열고 닫는다. 메뉴, 지금 화면의 탭, "설명 보기"가 목록으로 나오고 글자를 치면 걸러진다. ↑ ↓ 로 고르고 Enter 로 간다.
// - ? : 화면의 긴 안내문(.help-note)을 펴고 접는다(stores/ui.js 의 help). 글을 치는 중에는 듣지 않는다.
// 단축키로 여는 창이라 나올 때 움직임을 두지 않는다(2026-12-18: 자주 쓰는 동작은 바로 떠야 한다).
// 로그인한 뒤에만 듣는다. 팝업(Modal)이 떠 있을 때는 창을 열지 않는다(팝업 아래 화면이 바뀌지 않게).
// App.vue 에 한 번만 둔다. 왼쪽 메뉴가 없는 화면(면접 방)에서도 단축키는 듣는다. 위쪽 줄의 단추는 QuickNavButtons.vue.
//
// shortcut: 목록은 화면에 그려진 것에서 읽는다(왼쪽 메뉴의 링크, 본문 <nav> 안의 탭 단추). 그래서 메뉴나 탭을 더해도 여기를 고치지 않는다.
// 대신 화면에 없는 것(왼쪽 메뉴가 없는 면접 방에서의 메뉴, 다른 화면의 탭)은 나오지 않는다. 그것까지 필요해지면 AppShell 의 allNav 와 화면마다의 탭 목록을 한 파일로 옮겨 여기서 읽는다.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { Search } from 'lucide-vue-next'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'

const ui = useUi()
const auth = useAuth()
const route = useRoute()

const query = ref('')
const all = ref([])
const at = ref(0)
const input = ref(null)

const textOf = (el) => el.textContent.replace(/\s+/g, ' ').trim()
// 창을 열 때 한 번 읽는다. 고르면 그 링크 · 단추를 눌러 준다(저장하지 않은 변경 묻기 같은 화면의 동작이 그대로 돈다)
function collect() {
  const out = []
  document.querySelectorAll('nav[aria-label="주 메뉴"] a').forEach((el) => out.push({ label: textOf(el), kind: '메뉴', on: el.getAttribute('aria-current') === 'page', go: () => el.click() }))
  document.querySelectorAll('main nav button:not(:disabled), main nav a').forEach((el) => {
    if (textOf(el)) out.push({ label: textOf(el), kind: '이 화면의 탭', on: el.classList.contains('tab-on'), go: () => el.click() })
  })
  out.push({ label: ui.help ? '설명 숨기기' : '설명 보기', kind: '화면', on: false, go: () => ui.toggleHelp() })
  return out
}
const items = computed(() => {
  const q = query.value.trim().toLowerCase()
  return q ? all.value.filter((i) => i.label.toLowerCase().includes(q)) : all.value
})
watch(query, () => (at.value = 0))
// 화살표로 고른 항목이 목록 밖으로 가려지지 않게 따라 내린다
watch(at, async (n) => {
  await nextTick()
  document.getElementById(`quick-nav-${n}`)?.scrollIntoView({ block: 'nearest' })
})

const close = () => (ui.quickNav = false)
// 닫으면 열기 전에 있던 자리로 초점을 돌려놓는다(2026-12-18 검토 ③). 고른 곳으로 갈 때는 그 화면이 알아서 한다
let opener = null
let went = false
watch(
  () => ui.quickNav,
  async (on) => {
    if (!on) {
      if (!went && opener?.isConnected) opener.focus({ preventScroll: true })
      opener = null
      return
    }
    went = false
    // 로그인 전이거나 팝업이 떠 있으면 열지 않는다
    if (!auth.isLoggedIn || document.querySelector('[role="dialog"][aria-modal="true"]')) return close()
    query.value = ''
    at.value = 0
    opener = document.activeElement
    all.value = collect()
    await nextTick()
    input.value?.focus()
  },
)
// 다른 화면으로 가면 닫는다(뒤로 가기 등)
watch(() => route.fullPath, close)

function run(i) {
  went = !!i
  close()
  i?.go()
}
function onInputKey(e) {
  if (e.isComposing) return // 한글을 조합하는 중의 Enter · 화살표는 넘긴다
  if (e.key === 'ArrowDown') at.value = Math.min(at.value + 1, items.value.length - 1)
  else if (e.key === 'ArrowUp') at.value = Math.max(at.value - 1, 0)
  else if (e.key === 'Enter') run(items.value[at.value])
  else if (e.key === 'Escape') close()
  else if (e.key === 'Tab') {
    /* 창 안에는 입력 칸 하나뿐이라 Tab 은 아무 데도 가지 않는다(2026-12-19 검토: 뒤 화면으로 초점이 나갔다) */
  } else return
  e.preventDefault()
  e.stopPropagation()
}

const typing = (el) => !!el && (/^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) || el.isContentEditable)
function onKey(e) {
  if (!auth.isLoggedIn) return
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    ui.quickNav = !ui.quickNav
  } else if (e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey && !typing(e.target) && !ui.quickNav) {
    ui.toggleHelp()
  }
}
onMounted(() => window.addEventListener('keydown', onKey))
onBeforeUnmount(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <Teleport to="body">
    <div v-if="ui.quickNav" class="fixed inset-0 z-[70] flex items-start justify-center bg-scrim/40 px-4 pt-[calc(14*var(--vh))] backdrop-blur-[2px]" @mousedown.self="close">
      <div class="card flex max-h-[calc(60*var(--vh))] w-full max-w-lg flex-col shadow-pop" role="dialog" aria-modal="true" aria-label="빠른 이동">
        <label class="flex items-center gap-2 border-b border-line px-4">
          <Search :size="16" class="shrink-0 text-faint" />
          <input
            ref="input"
            v-model="query"
            type="text"
            class="h-12 min-w-0 flex-1 bg-transparent text-[0.97rem] outline-none placeholder:text-faint focus-visible:ring-0 focus-visible:ring-offset-0"
            placeholder="어디로 갈까요"
            role="combobox"
            aria-label="갈 곳 찾기"
            aria-expanded="true"
            aria-controls="quick-nav-list"
            :aria-activedescendant="items.length ? `quick-nav-${at}` : undefined"
            autocomplete="off"
            @keydown="onInputKey"
          />
        </label>
        <ul v-if="items.length" id="quick-nav-list" class="min-h-0 flex-1 overflow-y-auto overscroll-contain p-1.5" role="listbox" aria-label="갈 곳">
          <li
            v-for="(i, n) in items"
            :id="`quick-nav-${n}`"
            :key="`${i.kind}-${i.label}-${n}`"
            class="flex cursor-pointer items-center justify-between gap-3 rounded-md px-3 py-2 text-[0.93rem]"
            :class="n === at ? 'bg-sunken text-ink' : 'text-sub'"
            role="option"
            :aria-selected="n === at"
            @mousemove="at = n"
            @click="run(i)"
          >
            <span class="min-w-0 truncate font-semibold">{{ i.label }}<span v-if="i.on" class="ml-2 text-[0.78rem] font-normal text-faint">지금 화면</span></span>
            <span class="shrink-0 text-[0.78rem] text-faint">{{ i.kind }}</span>
          </li>
        </ul>
        <p v-else class="px-4 py-8 text-center text-[0.9rem] text-sub">찾는 곳이 없습니다</p>
        <footer class="flex items-center gap-4 border-t border-line px-4 py-2 text-[0.78rem] text-faint">
          <span><kbd class="kbd">↑</kbd> <kbd class="kbd">↓</kbd> 고르기</span>
          <span><kbd class="kbd">Enter</kbd> 이동</span>
          <span><kbd class="kbd">Esc</kbd> 닫기</span>
        </footer>
      </div>
    </div>
  </Teleport>
</template>
