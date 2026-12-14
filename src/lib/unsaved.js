import { onBeforeUnmount, onMounted, ref } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'

/**
 * 저장하지 않은 변경을 지킨다(2026-11-29 사용자 지시: 탭을 바꾸거나 바깥을 누르면 묻지 않고 고치던 값이 사라졌다).
 * dirty(고친 값이 있는가. computed)가 참인 동안:
 *  - 앱 안에서 다른 화면 · 다른 탭(주소의 ?tab=)으로 가려 하면 멈추고 묻는다.
 *  - 브라우저 탭을 닫거나 새로 고치려 하면 브라우저가 한 번 묻는다.
 *  - ask(fn): 고친 값을 덮거나 버리는 일(창 닫기, 설정 가져오기)을 하기 전에 부른다. 고친 값이 없으면 바로 fn 을 부른다.
 * 묻는 창은 components/UnsavedDialog.vue 에 돌려준 값을 넘겨 그린다. "버리기"를 누르면 reset(있으면)을 부른 뒤 하려던 일을 한다.
 * allow(to): 묻지 않고 보내 줄 주소(예: 에이전트 관리에서 같은 면접 종류의 질문 유형 ↔ 생성 설정. 고치던 값이 그대로 남는 곳. 2026-12-14)
 * 라우트 화면(RouterView 가 그린 화면) 안에서만 쓴다.
 */
export function useUnsavedGuard(dirty, { reset, allow } = {}) {
  const router = useRouter()
  const asking = ref(false)
  let pending = null // "버리기"를 누르면 할 일
  let open = false // 버리기로 한 뒤 하려던 일을 하는 동안(다시 묻지 않는다)
  let released = false
  const blocked = () => !!dirty.value && !open

  function ask(fn) {
    if (!blocked()) return fn()
    pending = fn
    asking.value = true
  }
  async function discard() {
    const fn = pending
    pending = null
    asking.value = false
    reset?.()
    open = true
    try {
      await fn?.()
    } finally {
      open = released
    }
  }
  function keep() {
    pending = null
    asking.value = false
  }
  /** 이 화면이 곧 사라질 때(예: 보고 있던 면접 종류를 지웠다): 더는 묻지 않는다 */
  function release() {
    released = true
    open = true
  }

  // 로그인이 풀려 로그인 화면으로 보내는 것은 막지 않는다
  const onRoute = (to) => {
    if (!blocked() || to.name === 'login' || allow?.(to)) return true
    pending = () => router.push(to.fullPath)
    asking.value = true
    return false
  }
  onBeforeRouteLeave(onRoute)
  onBeforeRouteUpdate(onRoute)

  const onUnload = (e) => {
    if (!blocked()) return
    e.preventDefault()
    e.returnValue = ''
  }
  onMounted(() => window.addEventListener('beforeunload', onUnload))
  onBeforeUnmount(() => window.removeEventListener('beforeunload', onUnload))

  return { asking, ask, discard, keep, release }
}
