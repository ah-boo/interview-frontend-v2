import { onBeforeUnmount } from 'vue'

/**
 * 조건이 참인 동안 fn을 주기적으로 부른다. 컴포넌트가 사라지면 멈춘다.
 * AI 작업(브리핑, 보고서)이 끝나길 기다릴 때 쓴다.
 * pauseHidden: 참이면 브라우저 탭이 가려진 동안(document.hidden) 쉬고, 다시 보이면 바로 한 번 부른 뒤 이어 간다(2026-12-07)
 */
export function usePolling(fn, { interval = 2500, when = () => true, pauseHidden = false } = {}) {
  let timer = null
  let stopped = false
  let paused = false // 가려져서 다음 주기를 잡지 않은 상태
  const tick = async () => {
    if (stopped) return
    if (pauseHidden && document.hidden) {
      paused = true
      return
    }
    if (when()) {
      try {
        await fn()
      } catch {
        /* 다음 주기에 다시 */
      }
    }
    if (stopped) return
    timer = setTimeout(tick, interval)
  }
  timer = setTimeout(tick, interval)
  const onVisible = () => {
    if (!paused || document.hidden || stopped) return
    paused = false
    tick()
  }
  if (pauseHidden) document.addEventListener('visibilitychange', onVisible)
  const stop = () => {
    stopped = true
    clearTimeout(timer)
    if (pauseHidden) document.removeEventListener('visibilitychange', onVisible)
  }
  onBeforeUnmount(stop)
  return stop
}
