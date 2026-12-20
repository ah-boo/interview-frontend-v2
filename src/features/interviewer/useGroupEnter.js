import { onBeforeUnmount, onMounted } from 'vue'
import { myApi } from '@/api/index.js'
import { todayYmd } from '@/lib/format.js'
import { usePresence } from '@/lib/presence.js'

/**
 * 조 면접 화면에 들어왔음과 "지금 있다"를 서버에 알리고, 그 조 면접위원의 참석 · 접속 중을 받는다(API 명세 12.1 …/presence).
 * 2026-12-18 사용자 지시("면접방에서 어떤 면접위원이 참여했는지 … 접속중으로 하면 좋을 거 같아")로 …/enter(2026-12-17) 대신 …/presence 를 부른다:
 *   presence 가 면접일이면 내 참석도 남기므로 enter 를 따로 부르지 않는다(두 번 부르지 않는다). 받은 목록은 화면의 면접위원 칩(PresenceChips)이 쓴다.
 * - 조를 읽으면 한 번, 그 뒤 20초마다 부른다(lib/presence.js. 화면이 가려져 있어도 부른다: 면접 중에는 질문 창이 앞에 있다). 화면을 나가면 멈춘다.
 * - 통신이 끊기거나 서버가 답하지 못해도 알리지 않는다. 다음 차례(20초 뒤)에 다시 부른다. 내 조가 아님 · 마감한 시즌(4xx)이면 멈춘다.
 * - 열어 둔 사이에 관리자가 면접 날짜를 바로잡아도 다음 차례의 호출이 참석을 남긴다(앞 판의 "10분에 한 번 다시 알리기"가 하던 일).
 * - 밤새 켜 둔 화면이 다음 날 참석이 되면 안 된다(2026-12-17 규칙 그대로): 사람이 마지막으로 화면을 쓴 날에만 부른다.
 *   날짜가 바뀌면 멈춰 있다가, 사람이 화면으로 돌아오거나 누르면 그날부터 다시 부른다.
 * 돌려주는 것: entered(조를 읽은 뒤 부른다), present(사람이 무언가를 눌렀다. 질문 창처럼 이 문서 밖의 화면에서 부른다), people · stale(면접위원 칩)
 */
export function useGroupEnter(props) {
  const groupKey = () => `${props.season}:${props.kind}:${props.code}`
  const dayKey = () => `${todayYmd()}:${groupKey()}`
  let ready = '' // 읽은 조
  let activeDay = '' // 사람이 마지막으로 화면을 쓴 날 · 조
  const { people, stale, start, ping, reset } = usePresence(() => myApi.newGradGroupPresence(props.season, props.kind, props.code), {
    when: () => ready === groupKey() && activeDay === dayKey(),
  })

  function entered() {
    if (ready && ready !== groupKey()) reset() // 다른 조로 바뀌었다: 앞 조의 칩을 남기지 않는다
    ready = groupKey()
    activeDay = dayKey()
    start()
  }
  function present() {
    if (ready !== groupKey() || activeDay === dayKey()) return
    activeDay = dayKey()
    ping()
  }
  function onVisible() {
    if (!document.hidden) present()
  }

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
  return { entered, present, people, stale }
}
