// 화상 면접에서 지원자 목소리를 받는다: 이 노트북에서 "나는" 소리(화상 회의 프로그램이 내는 소리)를 브라우저의 소리 공유로 받아 마이크와 같은 갈래에 섞는다.
// 지원자는 화상 회의만 쓰고 이 화면을 쓰지 않으므로, 지원자 목소리는 면접위원 노트북 안에서 받는다(세 레포 공통 문서 24-voice-capture).
// 화상 회의 프로그램의 API는 쓰지 않는다. 화면 그림도 쓰지 않는다(받기만 하고 어디에도 보내거나 그리지 않는다).
// Agent 로는 지금처럼 한 갈래(모노)로 간다. 섞는 일은 use-microphone.js 와 public/audio/pcm16-worklet.js 가 한다.
// 목업(가짜 데이터로 도는 빌드)은 공유 창을 띄우지 않고 소리 막대만 움직인다.
import { computed, onBeforeUnmount, ref } from 'vue'

const NO_SOUND = '소리가 함께 공유되지 않았습니다. 다시 눌러 공유 창에서 ‘전체 화면’을 고르고 소리 공유 스위치를 켜 주세요.'
const MESSAGES = {
  NotAllowedError: '소리 공유를 취소했거나 이 PC에서 화면 공유가 막혀 있습니다. 지원자 목소리를 받으려면 다시 눌러 공유 창에서 골라 주세요.',
  NotFoundError: '공유할 화면을 찾지 못했습니다.',
  NotReadableError: '이 PC의 소리를 읽지 못했습니다. 다시 시도해 주세요.',
}

/**
 * mic: useMicrophone 이 돌려준 것(mixIn, extraLevel 을 쓴다).
 * start()는 단추를 누른 바로 그 자리에서 불러야 한다(브라우저가 공유 창을 사용자의 누름에만 띄운다).
 */
export function usePcSound(mic, { simulate = false } = {}) {
  const supported = simulate || (typeof navigator !== 'undefined' && !!navigator.mediaDevices?.getDisplayMedia)
  const active = ref(false)
  const error = ref('')
  const fakeLevel = ref(0)
  const level = computed(() => (simulate ? fakeLevel.value : mic.extraLevel.value))
  let stream = null
  let track = null
  let fake = null
  let turn = 0 // 끌 때마다 오른다. 공유 창이 떠 있는 동안 껐으면(방을 나갔으면) 뒤늦게 받은 소리를 바로 놓는다

  async function start() {
    if (active.value) return true
    error.value = ''
    if (simulate) {
      fake = setInterval(() => (fakeLevel.value = 0.15 + Math.random() * 0.7), 220)
      active.value = true
      return true
    }
    const mine = turn
    let s = null
    try {
      s = await navigator.mediaDevices.getDisplayMedia({
        video: { frameRate: 1 }, // 그림 없이 소리만 요청할 수는 없다. 그림은 쓰지 않으므로 가장 느리게 받는다
        // 사람 목소리를 다듬는 처리를 끈다(이미 화상 회의 프로그램이 다듬은 소리다)
        audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
        systemAudio: 'include', // 전체 화면을 고르면 PC 소리 스위치가 나오게 한다
        monitorTypeSurfaces: 'include', // 공유 창에 "전체 화면"이 나오게 한다
        selfBrowserSurface: 'exclude', // 이 면접 화면의 탭은 고를 것에서 뺀다
      })
    } catch (e) {
      error.value = MESSAGES[e?.name] || '소리 공유를 시작하지 못했습니다.'
      return false
    }
    if (mine !== turn) {
      s.getTracks().forEach((t) => t.stop())
      return false
    }
    track = s.getAudioTracks()[0] || null
    if (!track) {
      // 공유 창에서 소리 스위치를 켜지 않았거나, 소리가 오지 않는 "창 하나"를 골랐다
      s.getTracks().forEach((t) => t.stop())
      error.value = NO_SOUND
      return false
    }
    stream = s
    // 그림은 끈 채로 둔다. 그림을 멈추면 소리까지 멈추는 브라우저가 있는지 확인하지 못해 멈추지는 않는다
    s.getVideoTracks().forEach((t) => (t.enabled = false))
    track.addEventListener('ended', onEnded)
    mic.mixIn(new MediaStream([track]))
    active.value = true
    return true
  }

  // 면접위원이 브라우저의 "공유 중지"를 눌렀거나 공유하던 탭을 닫았다
  function onEnded() {
    stop()
    error.value = '소리 공유가 꺼졌습니다. 지원자 목소리를 받으려면 다시 켜 주세요.'
  }

  function stop() {
    turn += 1
    clearInterval(fake)
    fake = null
    fakeLevel.value = 0
    track?.removeEventListener('ended', onEnded)
    stream?.getTracks().forEach((t) => t.stop())
    stream = track = null
    mic.mixIn(null)
    active.value = false
  }

  onBeforeUnmount(stop)
  return { supported, active, level, error, start, stop }
}
