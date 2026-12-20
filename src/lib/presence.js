import { onBeforeUnmount, ref } from 'vue'

/**
 * 면접 방의 "접속 중"(2026-12-18 사용자 지시 "면접방에서 어떤 면접위원이 참여했는지 … 접속중으로 하면 좋을 거 같아". API 명세 12.1).
 * call 을 들어올 때 한 번, 그 뒤 20초마다 부른다. 그 호출 하나가 "내가 지금 있다"를 남기고 그 방 면접위원 모두의 참석 · 접속 중을 돌려준다.
 * 신입 조 면접(features/interviewer/useGroupEnter.js)과 경력 면접 방(features/room/RoomPage.vue)이 같이 쓴다.
 * - 화면이 가려져 있어도 부른다(면접 중에는 질문 창이나 화상 회의가 앞에 있다). 화면을 나가면(컴포넌트가 사라지면) 멈춘다.
 * - 실패해도 알리지 않는다. 마지막으로 받은 목록을 그대로 두고 다음 차례에 다시 부른다.
 *   다만 마지막으로 받은 지 onlineSeconds(서버가 "접속 중"으로 보는 시간)가 넘으면 stale 이 참이 된다: 화면이 "접속 중"을 믿지 않고 낮춰 보인다.
 * - 다시 불러도 같은 답이 오는 오류(403 · 404: 내 면접이 아니다 · 마감한 시즌, 401: 로그인이 끝났다)면 멈춘다. start() 를 다시 부르면 이어 간다.
 * - when: 거짓이면 그 차례는 부르지 않는다(신입: 밤새 켜 둔 화면이 다음 날 참석이 되지 않게 막는 데 쓴다).
 * 돌려주는 것: people(ref. interviewers[{ employeeNo, name, attended, online, me }]), stale(ref), start(), ping()(지금 한 번), reset()(목록을 비운다), stop()
 */
export function usePresence(call, { interval = 20000, when = () => true } = {}) {
  const people = ref([])
  const stale = ref(false)
  let onlineMs = 60000
  let lastOk = 0
  let timer = null
  let busy = false
  let halted = false
  let disposed = false

  const check = () => (stale.value = !!lastOk && Date.now() - lastOk > onlineMs)
  async function ping() {
    if (disposed || halted || busy) return check()
    if (!when()) return check()
    busy = true
    try {
      const r = await call()
      if (disposed) return
      people.value = r?.interviewers || []
      if (r?.onlineSeconds > 0) onlineMs = r.onlineSeconds * 1000
      lastOk = Date.now()
    } catch (e) {
      if (e?.status >= 400 && e.status < 500) halted = true
    } finally {
      busy = false
      check()
    }
  }
  function start() {
    if (disposed) return
    halted = false
    if (!timer) timer = setInterval(ping, interval)
    ping()
  }
  function reset() {
    people.value = []
    stale.value = false
    lastOk = 0
  }
  function stop() {
    clearInterval(timer)
    timer = null
  }
  onBeforeUnmount(() => {
    disposed = true
    stop()
  })
  return { people, stale, start, ping, reset, stop }
}
