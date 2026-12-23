// 가져온 곳: 개발팀 interview-frontend 의 features/room/use-microphone.js.
// 바꾼 것(2026-12-04): 다른 소리(PC에서 나는 소리)를 같은 갈래에 섞어 보낼 수 있다(mixIn, extraLevel). 소리를 얻는 쪽은 use-pc-sound.js 다.
// 목업(가짜 데이터로 도는 빌드)은 마이크를 요청하지 않고 소리 막대만 움직인다(RoomPage 가 simulate 를 켠다).
import { onBeforeUnmount, ref } from 'vue'

const MESSAGES = {
  NotAllowedError: '마이크 권한이 꺼져 있습니다. 주소창의 자물쇠 아이콘에서 마이크를 허용해 주세요.',
  NotFoundError: '마이크를 찾을 수 없습니다. 마이크가 연결되어 있는지 확인해 주세요.',
  NotReadableError: '다른 프로그램이 마이크를 쓰고 있습니다. 화상 회의 프로그램을 닫고 다시 시도해 주세요.',
}

/**
 * 마이크 → 16kHz PCM16 프레임. onFrame(ArrayBuffer)로 100ms마다 넘긴다.
 * level은 0~1의 소리 크기(화면의 막대용).
 * simulate가 true면 마이크를 요청하지 않고 소리 막대만 움직인다(파일로 여는 시연용 빌드).
 * mixIn(stream)으로 다른 소리를 붙이면 마이크와 섞어 한 갈래로 넘긴다. extraLevel은 그 소리의 크기(0~1)다.
 */
export function useMicrophone(onFrame, { simulate = false } = {}) {
  const active = ref(false)
  const muted = ref(false)
  const level = ref(0)
  const error = ref('')
  const extraLevel = ref(0)
  let extraStream = null // 섞어 보낼 다른 소리. 마이크가 꺼졌다 켜져도 다시 붙도록 기억해 둔다
  let extraSource = null
  let stream = null
  let ctx = null
  let node = null
  let fake = null
  let starting = null // 켜는 중인 요청. 허용 창이 떠 있는 동안 또 눌러도 마이크를 하나만 켠다(2026-12-23)
  let turn = 0 // 끌 때마다 오른다. 켜는 중에 껐으면(방을 나갔으면) 뒤늦게 받은 마이크를 바로 놓는다
  let disposed = false

  async function start() {
    if (disposed) return false
    if (active.value) return true
    if (!starting) {
      const mine = open(turn).finally(() => {
        if (starting === mine) starting = null
      })
      starting = mine
    }
    return starting
  }

  async function open(mine) {
    error.value = ''
    if (simulate) {
      fake = setInterval(() => {
        level.value = muted.value ? 0 : 0.25 + Math.random() * 0.6
        if (!muted.value) onFrame(new ArrayBuffer(0))
      }, 180)
      active.value = true
      return true
    }
    try {
      const got = await navigator.mediaDevices.getUserMedia({
        audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      })
      if (mine !== turn) {
        got.getTracks().forEach((t) => t.stop())
        return false
      }
      stream = got
      // 면접 중에 마이크가 빠졌다(stop() 으로 끌 때는 오지 않는다)
      got.getAudioTracks()[0]?.addEventListener('ended', () => {
        if (stream !== got) return
        stop()
        error.value = '마이크 연결이 끊겼습니다. 마이크를 다시 연결한 뒤 마이크 단추를 눌러 주세요.'
      })
      ctx = new AudioContext()
      await ctx.audioWorklet.addModule('/audio/pcm16-worklet.js')
      if (mine !== turn) return false // 그 사이에 껐다: stop() 이 이미 정리했다
      // 입력 둘: 0번 마이크, 1번 섞어 보낼 다른 소리
      node = new AudioWorkletNode(ctx, 'pcm16-processor', { numberOfInputs: 2 })
      node.port.onmessage = (e) => {
        level.value = muted.value ? 0 : Math.min(1, e.data.level * 6)
        extraLevel.value = extraSource ? Math.min(1, (e.data.extraLevel || 0) * 6) : 0
        if (!muted.value) onFrame(e.data.pcm)
      }
      ctx.createMediaStreamSource(stream).connect(node, 0, 0)
      connectExtra()
      active.value = true
      return true
    } catch (e) {
      if (mine !== turn) return false
      error.value = MESSAGES[e?.name] || '마이크를 시작하지 못했습니다.'
      stop()
      return false
    }
  }

  function connectExtra() {
    if (!ctx || !node || !extraStream || extraSource) return
    extraSource = ctx.createMediaStreamSource(extraStream)
    extraSource.connect(node, 0, 1)
  }

  /** 다른 소리를 마이크와 같은 갈래에 섞어 보낸다. null 이면 뗀다 */
  function mixIn(s) {
    extraSource?.disconnect()
    extraSource = null
    extraStream = s
    extraLevel.value = 0
    connectExtra()
  }

  function stop() {
    turn += 1
    starting = null
    clearInterval(fake)
    fake = null
    extraSource?.disconnect()
    extraSource = null
    extraLevel.value = 0
    node?.disconnect()
    stream?.getTracks().forEach((t) => t.stop())
    ctx?.close().catch(() => {})
    node = stream = ctx = null
    active.value = false
    level.value = 0
  }

  function toggleMute() {
    muted.value = !muted.value
  }

  onBeforeUnmount(() => {
    disposed = true
    stop()
  })
  return { active, muted, level, extraLevel, error, start, stop, toggleMute, mixIn }
}
