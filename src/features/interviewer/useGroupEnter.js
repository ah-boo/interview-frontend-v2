import { onBeforeUnmount, onMounted } from 'vue'
import { myApi } from '@/api/index.js'
import { todayYmd } from '@/lib/format.js'
import { usePolling } from '@/lib/poll.js'

const RETRY = 30000
const AGAIN = 10 * 60000

/**
 * 조 면접 화면에 들어왔음을 서버에 알린다(API 명세 12.1 …/enter. 2026-12-17). 면접일이면 서버가 내 참석을 남긴다. 화면에는 아무것도 내지 않는다.
 * - 통신이 끊기거나 서버가 답하지 못하면 30초마다 조용히 다시 보낸다.
 * - 서버의 답(204)만으로는 기록됐는지 알 수 없다(면접일이 아니어도 204). 열어 둔 사이에 관리자가 면접 날짜를 바로잡을 수 있어,
 *   사람이 화면을 쓰는 동안 10분에 한 번까지 다시 알린다. 여러 번 알려도 서버는 처음 한 번만 적는다.
 * - 전날 열어 둔 화면을 면접일에 이어 쓰면, 사람이 화면으로 돌아오거나 누를 때 다시 알린다.
 *   날짜가 바뀐 것만으로는 알리지 않는다: 밤새 켜 둔 화면이 참석이 되면 안 된다.
 * 돌려주는 것: entered(조를 읽은 뒤 부른다), present(사람이 무언가를 눌렀다. 질문 창처럼 이 문서 밖의 화면에서 부른다)
 */
export function useGroupEnter(props) {
  const groupKey = () => `${props.season}:${props.kind}:${props.code}`
  const dayKey = () => `${todayYmd()}:${groupKey()}`
  let ready = '' // 읽은 조
  let sending = ''
  let failed = '' // 다시 보낼 날 · 조
  let last = '' // 마지막으로 알린 날 · 조와, 사람이 눌러도 다시 알리지 않는 시각
  let quietUntil = 0

  async function send() {
    const key = dayKey()
    if (sending === key) return
    sending = key
    let retry = false
    try {
      await myApi.enterNewGradGroup(props.season, props.kind, props.code)
    } catch (e) {
      retry = !(e?.status >= 400 && e.status < 500) // 4xx(내 조가 아님 · 마감한 시즌 · 로그인이 끝남)는 곧바로 다시 보내도 같다
    } finally {
      if (sending === key) sending = ''
    }
    if (key !== dayKey()) return // 그 사이에 조나 날짜가 바뀌었다
    failed = retry ? key : ''
    last = key
    quietUntil = Date.now() + (retry ? RETRY : AGAIN)
  }
  function entered() {
    ready = groupKey()
    send()
  }
  function present() {
    if (ready === groupKey() && (last !== dayKey() || Date.now() >= quietUntil)) send()
  }
  function onVisible() {
    if (!document.hidden) present()
  }

  usePolling(send, { interval: RETRY, when: () => failed === dayKey() && ready === groupKey() })
  onMounted(() => {
    document.addEventListener('pointerdown', present, true)
    document.addEventListener('keydown', present, true)
    document.addEventListener('visibilitychange', onVisible)
  })
  onBeforeUnmount(() => {
    document.removeEventListener('pointerdown', present, true)
    document.removeEventListener('keydown', present, true)
    document.removeEventListener('visibilitychange', onVisible)
  })
  return { entered, present }
}
