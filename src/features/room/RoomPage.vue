<script setup>
// 면접위원 > 경력 > 면접 방(면접 중): 한 화면(스크롤 없음)에 사전 리포트 · 질문과 꼬리 질문 · 대화. 1366×768 노트북을 기준으로 잡았다.
// 가운데에 질문과 꼬리 질문 나무, 왼쪽에 사전 리포트, 대화는 접어 두고 필요할 때 펼친다.
// 2026-12-16 사용자 요청으로 왼쪽 아래의 내 메모를 없앴다(API · 표도 없앰). 사전 리포트가 왼쪽 칸을 다 쓴다.
// 왼쪽 위는 예전 "지원자 요약"(요약 · 확인할 점 · 이력 탭) 대신 면접 전 화면과 같은 사전 리포트(BriefCard)다(2026-11-27 사용자 요청).
// [디자인 시안 2026-11-29] 위쪽 줄의 "연결됨"을 흐린 글자로 낮추고(끊겼을 때만 주황), 마이크 단추에 이름(aria-label)을 붙였다. 동작과 데이터는 그대로다.
// 2026-11-29 사용자 지시: (1) 질문 창의 머리에서 말하는 사람을 손으로 바꾸면 배지에 밀려 지원자 이름이 거의 안 보였다. 이름 칸에 최소 폭을 주고 "…의 말로 기록 중"은 아래 줄로 내렸다.
//   (2) 마이크가 꺼졌을 때 위쪽 줄에 색만 있고 글자가 없었다. 꺼져 있으면 "마이크 꺼짐"이라고 적는다(받아 적기가 멈춘 것을 놓치지 않게).
// 2026-12-04 사용자 요청: 화상 면접에서 지원자 목소리를 이 노트북에서 나는 소리로 받는다(use-pc-sound.js). 시작 전 덮개의 "화상 면접입니다", 위쪽 줄의 "지원자 소리" 단추.
// 그 면접의 에이전트가 면접 AI를 쓰지 않으면(면접 AI 사용 여부 N) 마이크와 Agent 연결 없이 "질문 화면"으로만 쓴다(locked).
//
// 가져온 곳: 개발팀 interview-frontend 의 features/room/RoomPage.vue(11/18 회의를 반영한 배치)와 기존 목업(interview-mockup-2026-w53.html)의 면접 방.
// 기존 목업에서 더해진 것을 함께 가져왔다: 면접일에만 시작, 질문 창(항상 위 창)과 늦게 들어왔을 때의 안내, 다른 면접위원이 종료했을 때 넘어가기, 꼬리 질문 추천 규칙(한 번에 n개 · 질문 하나에 m번 · 출처 배지).
// 바꾼 것(4차 미팅과 새 목업의 구조):
//   - 평가 · 메모가 없다. 끝내면 "평가 화면"이 아니라 면접 후(AI 리포트) 화면으로 간다.
//   - 실시간 기능을 쓰는지는 신입 · 경력이 아니라 그 면접의 에이전트(면접 AI 사용 여부 · 사용 여부)로 정한다.
//   - 질문 스타일은 면접위원마다 따로다. 머리에 내 질문 스타일을 보여 주고, 질문은 내 질문 스타일의 표현으로 나온다.
//   - 대면 / 화상, "N차 면접 이름"이 없다(가져온 일정에 그 값이 없다). 장소를 보여 준다.
//   - 예전 세 칸 배치(왼쪽 질문 · 가운데 대화 · 오른쪽 꼬리 질문과 메모)와 시연용 설명 띠(멈춤 · 배속), "질문 직접 추가"는 가져오지 않았다.
//   - 질문 창 안에 탭(질문 / 사전 리포트)을 두었다(신입 조 면접의 질문 창과 같게).
// 2026-12-18 사용자 지시 "면접 전 안내사항부터 팝업이 뜨게끔"(주소로 바로 들어오는 사람이 많다): 별도 창이 먼저 뜨고, 시작 전 단계(안내 · 마이크 체크 · 화상 면접 체크 · 면접 시작)를 그 창 안에서 한다.
//   시작하면 같은 창이 질문과 꼬리 질문 창이 된다. 실시간 기능을 쓰지 않는 면접(locked)도 같은 흐름이다.
//   - 창은 사용자가 누른 자리에서만 뜬다. 앱 안의 "면접 방 입장"은 누른 자리에서 창을 띄워 넘겨준다(lib/floatWindow.js 의 openAndHandFloat → takeFloat).
//   - 넘겨받은 창이 없으면(주소로 바로 들어옴) 들어오면서 한 번만 띄워 본다. 막히면 본 화면에 "면접 준비 창 열기" 단추 하나를 보인다. 저절로 되풀이하지 않는다.
//   - 창이 떠 있는 동안 본 화면의 가운데는 자리 표시와 "이 화면으로 되돌리기"만 보인다. 본 창을 최소화하지 않는다(웹 페이지가 할 수 없다. blur · 크기 바꾸기 같은 꼼수를 쓰지 않는다).
//   - 시작 전에 창을 닫으면 본 화면에 "면접 준비 창 열기"가 다시 나온다. "이 화면으로 되돌리기"나 "창 없이 이 화면에서 준비하기"를 누르면 예전처럼 본 화면의 덮개에서 시작한다(그때는 시작하면서 질문 창을 띄운다).
//   - 지원자 소리 공유(화면 공유 창)는 본 화면에서 눌러야 뜨므로 "소리 공유 켜기"는 본 화면 위쪽 띠에 그대로 두고, 창에는 그 안내 한 줄만 둔다.
// 2026-12-18 사용자 지시 "면접방에서 어떤 면접위원이 참여했는지 … 접속중으로 하면 좋을 거 같아": 면접위원 칩(PresenceChips)을 왼쪽 칸 맨 위(사전 리포트 위)에 둔다.
//   접속 중 = 초록 점, 참석(자리 비움) = 체크, 미접속 = 흐리게. 방을 연 뒤(참석은 방 열기가 남긴다) 한 번, 그 뒤 20초마다 POST /me/experienced/interviews/{id}/presence 를 부른다(lib/presence.js. Agent 를 거치지 않아 실시간 기능을 쓰지 않는 면접도 같다).
//   위쪽 줄은 진행 중에 단추로 꽉 차서(1366) 칩을 넣지 않았다. 별도 창(면접 준비 창 · 질문 창)에도 같은 칩을 작게 둔다. 주 면접위원 값은 API 에 없다: 마이크 표시는 내가 마이크를 맡았을 때 내 칩에만 붙인다.
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, AudioLines, FileText, ListChecks, ListTree, Lock, MessageCircleQuestion, Mic, MicOff, MonitorSpeaker, PanelRightClose, PanelRightOpen, PictureInPicture2, Play, Square, TriangleAlert, Wifi, WifiOff, X } from 'lucide-vue-next'
// 창 안 알림의 색(components/Toasts.vue 와 같게. 2026-12-19 검토: 오류는 닫기 단추로 닫고 주의 색을 둔다)
const TOAST_TONE = { bad: 'bg-bad text-on-tone', ok: 'bg-ok text-on-tone', warn: 'bg-warn text-on-tone' }
import Modal from '@/components/Modal.vue'
import TranscriptPane from './TranscriptPane.vue'
import QuestionTreePane from './QuestionTreePane.vue'
import BriefCard from '@/components/BriefCard.vue'
import FloatModePick from '@/components/FloatModePick.vue'
import PresenceChips from '@/components/PresenceChips.vue'
import { useRoom } from './use-room.js'
import PersonaSelect from '@/features/interviewer/PersonaSelect.vue'
import { readExperiencedPersona, saveExperiencedPersona } from '@/features/interviewer/experiencedPersona.js'
import { useMicrophone } from './use-microphone.js'
import { usePcSound } from './use-pc-sound.js'
import { myApi, roomApi } from '@/api/index.js'
import { isMock } from '@/api/index.js'
import { expTo } from '@/lib/expRoute.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { usePresence } from '@/lib/presence.js'
import { floatMode, openFloatWindow, takeFloat } from '@/lib/floatWindow.js'
import { APPLICANT_TYPE, SPEAKER, kindName, labelOf, toneOf } from '@/lib/labels.js'
import { clock, isToday, md } from '@/lib/format.js'

const props = defineProps({ id: { type: String, required: true } })
const ui = useUi()
const router = useRouter()

// 면접 전 · 면접 후로 갈 주소: 면접 종류 코드 + 지원자 번호(2026-12-18). 면접을 읽기 전이면 옛 주소(면접 키)로 보내고 들머리가 바꿔 준다
const prepTo = () => (it.value ? expTo('prep', it.value) : { name: 'prep-id', params: { id: props.id } })
const reviewTo = () => (it.value ? expTo('review', it.value) : { name: 'review-id', params: { id: props.id } })
const it = ref(null) // 면접 하나(지원자, 일정, 에이전트, 사전 리포트, 내 질문 스타일, 꼬리 질문 추천 설정)
const phase = ref('loading') // loading | ready(시작 전) | live | ending
const role = ref('AUTO')
const confirmEnd = ref(false)
const startedAt = ref(null)
const now = ref(Date.now())
const requesting = ref(false)
const starting = ref(false) // "면접 시작"을 누른 뒤 연결이 끝날 때까지(두 번 누름 막기)
const confirmLeave = ref(false)
const talkOpen = ref(false)
// 면접 AI를 쓰지 않는 면접인가(녹음, 받아 적기, 실시간 꼬리 질문 추천, 면접 뒤 AI 리포트가 없다)
const locked = computed(() => !(it.value?.agent?.enabled && it.value?.agent?.liveEnabled))
// 면접은 면접일에만 시작할 수 있다(날짜만 본다). 방에 들어오는 것은 언제나 된다
// 날짜 규칙으로 지금 시작할 수 있는가: 서버가 알려 준다(startableToday. API 명세 12장). 서버의 설정과 화면이 어긋나지 않게 날짜를 따로 계산하지 않는다.
// 값을 주지 않는 서버(앞 판)에서만 면접일인지로 본다
const today = computed(() => it.value?.startableToday ?? isToday(it.value?.scheduledAt))
// Agent 의 audio.retention 을 KEEP 으로 바꾸면 이 값도 true 로 맞춘다(안내 문구가 달라진다)
const keepsAudio = import.meta.env.VITE_AUDIO_KEEP === 'true'
const canPip = typeof window !== 'undefined' && 'documentPictureInPicture' in window

// 질문 스타일(2026-12-15. API 명세 17.1. 2026-12-23 칩 → 선택 상자): 사전 리포트 화면에서 고른 것을 그대로 쓰고 여기서도 바꿀 수 있다. 질문의 글만 바뀐다(id · 물었음 · 채택은 그대로)
const personaId = ref(readExperiencedPersona())
const { state, room, connection, audioOwner, audioFree, takeOverAudio, load, restyle, connect, disconnect, sendAudio, send, setRole, fixSpeaker, toggleAsked, adoptFollowUp, answerCandidate } = useRoom(props.id, personaId)
const chips = computed(() => it.value?.personas || [])
// 이 면접 면접위원의 참석 · 접속 중(2026-12-18). 방을 연 뒤에 부르기 시작한다(아래 onMounted)
const { people: presence, stale: presenceStale, start: startPresence } = usePresence(() => myApi.experiencedPresence(props.id))
// 내가 마이크를 맡고 있는가(내 칩의 마이크 표시)
const holdsMic = computed(() => phase.value === 'live' && !locked.value && audioOwner.value)
const pickedPersona = computed(() => chips.value.find((c) => c.id === personaId.value) || null)
const restyling = ref(false)
async function pickPersona(id) {
  personaId.value = id || null
  saveExperiencedPersona(personaId.value)
  restyling.value = true
  try {
    await restyle()
  } catch (e) {
    ui.fail(e)
  } finally {
    restyling.value = false
  }
}
// 목업(가짜 데이터로 도는 빌드)은 마이크를 요청하지 않고 소리 막대만 움직인다
const mic = useMicrophone((pcm) => sendAudio(pcm), { simulate: isMock })
// 화상 면접: 지원자 목소리를 이 노트북에서 나는 소리(화상 회의 소리)로 받아 마이크와 같은 갈래에 섞는다
const pc = usePcSound(mic, { simulate: isMock })
const wantPc = ref(false) // 시작 전 덮개에서 "화상 면접입니다"를 골랐다: 시작한 뒤 소리 공유를 켜라고 알린다

// 접힌 대화 대신 가운데 아래에 한 줄로 보여 줄 "방금 들은 말"
const lastHeard = computed(() => {
  if (state.partial) return { speaker: null, text: state.partial.text, partial: true }
  const u = state.utterances[state.utterances.length - 1]
  return u ? { speaker: u.speaker, text: u.refinedText || u.rawText, partial: false } : null
})
const elapsed = computed(() => (startedAt.value ? now.value - new Date(startedAt.value).getTime() : 0))
const planned = computed(() => (it.value?.durationMinutes || 0) * 60000)
const overtime = computed(() => planned.value && elapsed.value > planned.value)
const live = computed(() => phase.value === 'live')
const roles = [
  { key: 'AUTO', label: '자동', hint: '말하는 사람을 자동으로 구분' },
  { key: 'INTERVIEWER', label: labelOf(SPEAKER, 'INTERVIEWER'), hint: '지금부터 면접위원의 말로 기록' },
  { key: 'CANDIDATE', label: labelOf(SPEAKER, 'CANDIDATE'), hint: '지금부터 지원자의 말로 기록' },
]
const sub = computed(() => (it.value ? [kindName(it.value.interviewType, it.value.interviewTypeName, 'EXPERIENCED'), pickedPersona.value ? `질문 스타일 ${pickedPersona.value.name}` : ''].filter(Boolean).join(' · ') : ''))

let ticker = null
let handed = null // "면접 방 입장"을 누른 자리에서 띄워 맡긴 창(없으면 주소로 바로 들어온 것)
let gone = false // 방을 나갔다. 기다리던 답이 뒤늦게 와도 화면을 옮기거나 창을 띄우지 않는다
onMounted(async () => {
  // 맡긴 화면이 닫기 전에 먼저 받아 둔다
  handed = takeFloat()
  if (handed?.win.closed) handed = null
  try {
    it.value = await myApi.experiencedInterview(props.id)
    if (gone) return // 나간 뒤에 방을 열면 참석으로 남는다
    // 고른 질문 스타일을 지웠거나 껐으면 기본으로(칩에 없는 질문 스타일)
    if (personaId.value && !chips.value.some((c) => c.id === personaId.value)) {
      personaId.value = null
      saveExperiencedPersona(null)
    }
    await load()
    if (gone) return
    if (room.value.status === 'ENDED') {
      handed?.win.close()
      return router.replace(reviewTo())
    }
    startPresence() // 방을 열었다(면접일이면 서버가 내 참석을 남겼다): "지금 있다"를 알리기 시작한다
    if (room.value.status === 'LIVE') {
      // 진행 중인 방에 늦게 들어왔다: 넘겨받은 창이 있으면 질문 창으로 쓰고, 없으면 저절로 띄우지 않고 물어본다(브라우저가 스스로 뜨는 창을 막는다)
      startedAt.value = room.value.startedAt || new Date().toISOString()
      if (handed) attachFloat(handed)
      else lateHint.value = true
      // 마이크는 한 사람만 쓴다. 늦게 들어온 사람은 듣기 전용이고, 마이크를 맡은 사람의 연결이 끊겼을 때만 이어 받을 수 있다(2026-11-27 사용자 결정)
      audioOwner.value = false
      await goLive()
    } else {
      phase.value = 'ready'
      // 시작 전: 별도 창이 먼저다. 넘겨받은 창이 없으면 한 번만 띄워 본다(사용자가 누른 직후가 아니면 브라우저가 막는다). 막히면 본 화면의 단추로 연다
      if (handed) attachFloat(handed)
      else if (!(await openFloat({ quiet: true }))) autoBlocked.value = true
    }
  } catch (e) {
    if (gone) return
    handed?.win.close()
    // 내가 면접위원인 면접이 아니면 목록으로 돌아간다(로그인 시간이 지났으면 로그인 화면으로 가는 중이라 돌아올 주소를 지우지 않는다)
    if (e?.status === 401) return
    ui.fail(e)
    return router.replace({ name: 'iv-experienced' })
  }
  if (gone) return
  ticker = setInterval(() => (now.value = Date.now()), 1000)
  window.addEventListener('keydown', onKey)
  window.addEventListener('beforeunload', onUnload)
})
onBeforeUnmount(() => {
  gone = true
  clearInterval(ticker)
  window.removeEventListener('keydown', onKey)
  window.removeEventListener('beforeunload', onUnload)
  float.value?.win.close()
  handed?.win.close() // 아직 쓰지 못한 창
})

async function goLive() {
  phase.value = 'live'
  if (locked.value) return // 면접 AI를 쓰지 않는 면접은 마이크도 Agent 연결도 쓰지 않는다
  await connect()
  if (audioOwner.value) {
    const ok = await mic.start()
    // 모의 모드에서 마이크가 없으면 대본만 흘려보낸다
    if (!ok && isMock) sendAudio(new ArrayBuffer(0))
  }
}

/** 마이크를 맡은 면접위원이 없는 것 같을 때: 이 노트북의 마이크로 이어 받는다 */
async function takeOver() {
  try {
    const mine = await takeOverAudio()
    if (gone) return
    if (!mine) return ui.toast('다른 면접위원의 노트북이 마이크를 맡고 있어 듣기 전용으로 이어 갑니다.')
    const ok = await mic.start()
    if (!ok && isMock) sendAudio(new ArrayBuffer(0))
    if (gone || !(ok || isMock)) return // 마이크를 켜지 못한 까닭은 화면 위에 나온다(mic.error)
    ui.toast('마이크를 이어 받았습니다. 이제 이 노트북으로 대화를 받아 적고, 말로 물은 질문은 내 목록에 표시됩니다.', 'ok')
  } catch (e) {
    ui.fail(e)
  }
}

/** 지원자 소리(이 노트북에서 나는 소리)를 켜거나 끈다. 공유 창은 누른 바로 그 자리에서만 뜨므로 단추에서 바로 부른다 */
async function togglePc() {
  if (pc.active.value) return pc.stop()
  if (await pc.start()) ui.toast('지원자 소리를 받기 시작했습니다. 화상 회의에서 소리가 나면 막대가 움직입니다.', 'ok')
}

async function start() {
  if (starting.value) return
  starting.value = true
  try {
    const r = await roomApi.start(room.value.id)
    if (gone) return
    room.value = r
    startedAt.value = r.startedAt || new Date().toISOString()
    // 창은 단추를 누른 직후에만 띄울 수 있으므로 연결보다 먼저 띄운다. 면접 준비 창에서 시작했으면 그 창을 그대로 질문 창으로 쓴다
    if (!float.value) await openFloat()
    await goLive()
  } catch (e) {
    if (gone) return
    if (e?.code !== 'ROOM_ALREADY_LIVE' && e?.code !== 'ROOM_ALREADY_ENDED') return ui.fail(e)
    await joinStarted().catch((x) => ui.fail(x))
  } finally {
    starting.value = false
  }
}

/** 시작 전 화면에 있는 사이 다른 면접위원이 먼저 시작했거나 끝냈다: 늦게 들어온 사람처럼 듣기 전용으로 들어가거나 면접 후 화면으로 간다 */
async function joinStarted() {
  const r = await roomApi.get(room.value.id)
  if (gone) return
  room.value = r
  if (r.status === 'ENDED') {
    ui.toast('이미 끝난 면접입니다. 면접 후 화면으로 넘어갑니다.')
    await closeFloat()
    return router.replace(reviewTo())
  }
  startedAt.value = r.startedAt || new Date().toISOString()
  if (!float.value) lateHint.value = true
  audioOwner.value = false
  ui.toast('다른 면접위원이 먼저 시작했습니다. 진행 중인 면접으로 들어갑니다.')
  await goLive()
}

// 나가기: 진행 중에 마이크를 맡은 사람이 나가면 받아 적기가 멈추므로 먼저 묻는다
const leaveStopsTalk = computed(() => live.value && !locked.value && audioOwner.value)
function askLeave() {
  if (leaveStopsTalk.value) confirmLeave.value = true
  else leave()
}
async function leave() {
  confirmLeave.value = false
  router.push(prepTo())
}
// 진행 중에 탭을 닫거나 새로 고치려 하면 브라우저가 한 번 묻게 한다
function onUnload(e) {
  if (!live.value) return
  e.preventDefault()
  e.returnValue = ''
}

async function end() {
  confirmEnd.value = false
  phase.value = 'ending'
  mic.stop()
  pc.stop()
  await closeFloat()
  try {
    await roomApi.end(room.value.id)
    if (gone) return
    disconnect()
    router.replace(reviewTo())
  } catch (e) {
    ui.fail(e)
    phase.value = 'live'
  }
}
// 같은 방의 다른 면접위원이 종료했는지 5초마다 본다(실제로는 서버가 방에 연결된 모두에게 바로 알린다)
usePolling(async () => {
  const r = await roomApi.get(room.value.id)
  if (gone || r.status !== 'ENDED' || phase.value !== 'live') return
  phase.value = 'ending'
  ui.toast(r.endedBy ? `${r.endedBy} 면접위원이 면접을 종료했습니다. 면접 후 화면으로 넘어갑니다.` : '면접이 종료됐습니다. 면접 후 화면으로 넘어갑니다.')
  mic.stop()
  pc.stop()
  await closeFloat()
  disconnect()
  router.replace(reviewTo())
}, { interval: 5000, when: () => phase.value === 'live' && !!room.value })

function chooseRole(key) {
  role.value = key
  setRole(key)
}

async function adopt(item) {
  try {
    await adoptFollowUp(item)
    ui.toast('질문 목록에 올렸습니다.')
  } catch (e) {
    item.used = false
    ui.fail(e)
  }
}
const confirmCandidate = (yes) => answerCandidate(yes).catch((e) => ui.fail(e))
function requestFollowUp() {
  requesting.value = true
  send({ type: 'followup.request' })
  setTimeout(() => (requesting.value = false), 4000)
}
watch(() => state.followUps[0]?.basedOnSeq, () => (requesting.value = false))

function onKey(e) {
  if (!live.value || e.ctrlKey || e.metaKey) return
  const typing = ['INPUT', 'TEXTAREA'].includes(e.target.tagName)
  if (locked.value) return
  if (e.altKey && ['1', '2', '3'].includes(e.key)) {
    e.preventDefault()
    return chooseRole(roles[Number(e.key) - 1].key)
  }
  if (typing || e.altKey) return
  const item = ['1', '2', '3'].includes(e.key) ? state.followUps[0]?.items[Number(e.key) - 1] : null
  if (item && !item.used) adopt(item)
  if (e.key.toLowerCase() === 'm' && audioOwner.value) mic.toggleMute()
}

const notice = computed(() => {
  if (locked.value) return ''
  if (mic.error.value) return mic.error.value
  if (pc.error.value) return pc.error.value
  if (connection.value === 'reconnecting') return '서버와 연결이 끊겼습니다. 다시 연결하는 중입니다. 준비된 질문은 계속 볼 수 있습니다.'
  const last = state.notices[state.notices.length - 1]
  return last && now.value - last.at < 8000 ? last.message : ''
})

// ---- 질문 창(항상 위 창): 질문과 꼬리 질문 칸만 다른 화면 위에 늘 떠 있는 작은 창으로 옮겨 그린다 ----
const float = shallowRef(null) // { win, root, alwaysOnTop }. 없으면 질문을 본문에 그린다
const floatTab = ref('questions')
const FLOAT_TABS = [{ key: 'questions', label: '질문', icon: ListChecks }, { key: 'brief', label: '사전 리포트', icon: FileText }]
const lateHint = ref(false) // 진행 중인 방에 늦게 들어왔을 때의 안내 줄
// 시작 전 단계(2026-12-18): 창이 떠 있으면 그 창 안에, inlinePrep 이면 본 화면의 덮개에 그린다. 둘 다 아니면 본 화면에 "면접 준비 창 열기"만 보인다
const inlinePrep = ref(false)
const autoBlocked = ref(false) // 들어오면서 저절로 띄우려던 창을 브라우저가 막았다(안내 한 줄)
// 질문과 꼬리 질문을 옮겨 그릴 창. 시작 전에는 창에 시작 전 단계만 그리므로 질문은 옮기지 않는다
const qFloat = computed(() => (phase.value === 'ready' ? null : float.value))
const floatTitle = computed(() => (it.value ? `${it.value.applicant.name} ${phase.value === 'ready' ? '면접 준비' : '면접 질문'}` : ''))
watch([float, floatTitle], () => float.value && (float.value.win.document.title = floatTitle.value))
/** 창을 띄운다. 띄웠으면 true. quiet: 들어오면서 저절로 띄워 볼 때(막혀도 알림을 띄우지 않는다) */
async function openFloat({ quiet = false } = {}) {
  lateHint.value = false
  const f = await openFloatWindow({ title: floatTitle.value })
  if (!f) {
    if (!quiet) ui.toast(phase.value === 'ready' ? '면접 준비 창을 띄우지 못했습니다. 주소창에서 팝업 차단을 풀고 다시 눌러 주세요.' : '질문 창을 띄우지 못했습니다. 주소창에서 팝업 차단을 풀고 ‘질문 창 띄우기’를 눌러 주세요.', 'bad')
    return false
  }
  if (gone) {
    f.win.close()
    return false
  }
  attachFloat(f)
  return true
}
/** 띄운 창(또는 입장 단추가 띄워 넘겨준 창)을 이 방의 창으로 쓴다 */
function attachFloat(f) {
  f.root.textContent = '' // 넘겨받은 창의 "여는 중" 글을 지운다
  lateHint.value = false
  inlinePrep.value = false
  autoBlocked.value = false
  floatTab.value = 'questions'
  float.value = f
  // 창에서도 숫자 키로 채택할 수 있게 한다
  f.win.addEventListener('keydown', onKey)
  // 사용자가 창을 직접 닫으면 질문을 본문으로 되돌린다
  // 시작 전에 닫으면 본 화면에 "면접 준비 창 열기"가 다시 나온다
  f.win.addEventListener('pagehide', () => {
    if (float.value?.win === f.win) float.value = null
  })
}
/** 시작 전 단계를 창에서 본 화면으로 되돌린다(창을 닫는다) */
async function prepHere() {
  inlinePrep.value = true
  await closeFloat()
}
async function closeFloat() {
  const f = float.value
  if (!f) return
  float.value = null
  await nextTick() // 질문을 본문으로 옮긴 뒤에 창을 닫는다
  f.win.close()
}
</script>

<template>
  <div class="flex h-screen flex-col overflow-hidden bg-bg">
    <!-- 위쪽 줄 -->
    <header class="flex h-[52px] shrink-0 items-center gap-3 border-b border-line bg-surface px-3">
      <button type="button" class="btn btn-ghost btn-icon btn-sm" aria-label="나가기" title="나가기 (면접은 계속됩니다)" @click="askLeave"><ArrowLeft :size="18" /></button>
      <div v-if="it" class="min-w-0 shrink leading-tight">
        <p class="truncate font-bold">{{ it.applicant.name }} <span class="font-medium text-sub">· {{ labelOf(APPLICANT_TYPE, it.applicant.applicantType, '유형 없음') }} · {{ it.applicant.applyDeptName }}</span></p>
        <p class="truncate text-[0.78rem] text-faint">{{ sub }}</p>
      </div>

      <div class="mx-auto flex shrink-0 items-center gap-3 whitespace-nowrap">
        <template v-if="live">
          <span class="badge tone-live">진행 중</span>
          <span class="text-[1.25rem] font-bold tabular-nums tracking-tight" :class="overtime ? 'text-bad' : ''" :title="`예정 ${it?.durationMinutes}분`">{{ clock(elapsed) }}</span>
          <span class="text-[0.8rem] text-faint">/ {{ it?.durationMinutes }}분</span>

          <div v-if="!locked" class="ml-3 flex items-center gap-0.5 rounded-md bg-sunken p-1" role="radiogroup" aria-label="지금 말하는 사람">
            <button
              v-for="(r, i) in roles"
              :key="r.key"
              type="button"
              class="flex h-7 items-center gap-1.5 rounded px-2.5 text-[0.86rem] font-semibold transition"
              :class="role === r.key ? 'bg-surface text-ink shadow-card' : 'text-sub hover:text-ink'"
              role="radio"
              :aria-checked="role === r.key"
              :title="`${r.hint} (Alt+${i + 1})`"
              @click="chooseRole(r.key)"
            >
              {{ r.label }}
            </button>
          </div>
        </template>
        <span v-else-if="phase === 'ready'" class="badge tone-brand">시작 전</span>
      </div>

      <div class="flex shrink-0 items-center gap-2 whitespace-nowrap">
        <template v-if="live">
          <FloatModePick :disabled="!!float" />
          <button type="button" class="btn btn-sm" :aria-pressed="!!float" @click="float ? closeFloat() : openFloat()"><PictureInPicture2 :size="15" />{{ float ? '질문 창 닫기' : '질문 창 띄우기' }}</button>
          <template v-if="locked">
            <span class="badge tone-neutral gap-1" title="이 면접은 녹음과 실시간 꼬리 질문 추천을 쓰지 않습니다"><Lock :size="12" />실시간 기록 잠김</span>
          </template>
          <template v-else>
            <button type="button" class="btn btn-sm" :aria-pressed="talkOpen" @click="talkOpen = !talkOpen">
              <PanelRightClose v-if="talkOpen" :size="15" /><PanelRightOpen v-else :size="15" />{{ talkOpen ? '대화 접기' : '대화 펼치기' }}
            </button>
            <span class="flex items-center gap-1 text-[0.8rem]" :class="connection === 'open' ? 'text-faint' : 'font-semibold text-warn'">
              <Wifi v-if="connection === 'open'" :size="15" /><WifiOff v-else :size="15" />{{ connection === 'open' ? '연결됨' : '연결 중' }}
            </span>
            <!-- 화상 면접: 지원자 목소리를 이 노트북에서 나는 소리로 받는다. 켜져 있으면 그 소리의 크기를 막대로 보여 준다 -->
            <button
              v-if="audioOwner && pc.supported"
              type="button"
              class="btn btn-sm gap-2"
              :aria-pressed="pc.active.value"
              :aria-label="pc.active.value ? '지원자 소리 받는 중. 누르면 끕니다' : '지원자 소리 꺼짐. 화상 면접이면 눌러서 켭니다'"
              :title="pc.active.value ? '이 노트북에서 나는 소리(화상 회의)를 지원자 목소리로 받는 중입니다. 누르면 끕니다' : '화상 면접: 이 노트북에서 나는 소리(화상 회의)를 지원자 목소리로 받습니다'"
              @click="togglePc"
            >
              <MonitorSpeaker :size="15" />
              <span v-if="pc.active.value" class="flex h-3.5 w-8 items-end gap-[2px]" aria-hidden="true">
                <span v-for="n in 6" :key="n" class="w-1 rounded-sm transition-colors" :class="pc.level.value * 6 >= n ? 'bg-ok' : 'bg-line'" :style="{ height: `${30 + n * 11}%` }" />
              </span>
              <span v-else class="font-semibold">지원자 소리 켜기</span>
            </button>
            <button
              v-if="audioOwner"
              type="button"
              class="btn btn-sm gap-2"
              :class="mic.muted.value || !mic.active.value ? 'tone-bad border-transparent' : ''"
              :aria-label="mic.muted.value || !mic.active.value ? '마이크 꺼짐. 누르면 켭니다' : '마이크 켜짐. 누르면 끕니다'"
              :title="mic.muted.value ? '마이크 켜기 (M)' : '마이크 끄기 (M)'"
              @click="mic.active.value ? mic.toggleMute() : mic.start()"
            >
              <MicOff v-if="mic.muted.value || !mic.active.value" :size="15" /><Mic v-else :size="15" />
              <!-- 꺼져 있으면 소리 막대 대신 글자로 적는다(색만으로 알리지 않는다) -->
              <span v-if="mic.muted.value || !mic.active.value" class="font-semibold">마이크 꺼짐</span>
              <span v-else class="flex h-3.5 w-14 items-end gap-[2px]" aria-hidden="true">
                <span v-for="n in 10" :key="n" class="w-1 rounded-sm transition-colors" :class="mic.level.value * 10 >= n ? 'bg-ok' : 'bg-line'" :style="{ height: `${30 + n * 7}%` }" />
              </span>
            </button>
            <span v-else class="badge tone-neutral" :title="audioFree ? '1분 넘게 받아 적은 말이 없습니다' : '다른 면접위원의 노트북이 마이크를 맡고 있습니다'">듣기 전용</span>
          </template>
          <button type="button" class="btn btn-danger btn-sm" @click="confirmEnd = true"><Square :size="13" fill="currentColor" />면접 종료</button>
        </template>
      </div>
    </header>

    <p v-if="notice" class="flex shrink-0 items-center gap-2 bg-warn-soft px-4 py-1.5 text-[0.88rem] font-medium text-warn" role="status"><TriangleAlert :size="15" />{{ notice }}</p>
    <!-- 받아 적은 말이 한동안 없을 때(마이크를 맡은 면접위원의 연결이 끊겼을 수 있다): 듣기 전용 단말 가운데 한 사람이 이어 받는다 -->
    <p v-if="live && !locked && audioFree" class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-warn-soft px-4 py-1.5 text-[0.88rem] font-medium text-warn" role="status">
      <MicOff :size="15" />1분 넘게 받아 적은 말이 없습니다. 마이크를 맡은 면접위원이 없으면 한 사람이 이어 받아 주세요.
      <button type="button" class="btn btn-sm ml-2" @click="takeOver"><Mic :size="14" />이 노트북의 마이크로 이어 받기</button>
    </p>
    <!-- 말로 물은 것이 이 질문인지 확실하지 않을 때: 마이크를 맡은 면접위원이 확인한다 -->
    <p v-if="live && !locked && state.candidate" class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-brand-soft/60 px-4 py-1.5 text-[0.88rem] font-medium text-brand-ink" role="status">
      <MessageCircleQuestion :size="15" />이 질문을 하셨나요? ‘{{ state.candidate.text }}’
      <button type="button" class="btn btn-sm ml-2" @click="confirmCandidate(true)">네</button>
      <button type="button" class="btn btn-ghost btn-sm" @click="confirmCandidate(false)">아니요</button>
    </p>
    <!-- 화상 면접이라고 골랐는데 지원자 소리가 아직 꺼져 있다 -->
    <p v-if="live && !locked && audioOwner && wantPc && !pc.active.value" class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-brand-soft/60 px-4 py-1.5 text-[0.88rem] font-medium text-brand-ink" role="status">
      <MonitorSpeaker :size="15" />지원자 목소리를 받으려면 소리 공유를 켜 주세요. 공유 창에서 ‘전체 화면’을 고르고 소리 공유 스위치를 켭니다.
      <button type="button" class="btn btn-sm ml-2" @click="togglePc">소리 공유 켜기</button>
      <button type="button" class="btn btn-ghost btn-sm" @click="wantPc = false">쓰지 않기</button>
    </p>
    <!-- 진행 중인 방에 늦게 들어왔을 때 -->
    <p v-if="live && lateHint && !float" class="flex shrink-0 flex-wrap items-center gap-2 border-b border-line bg-brand-soft/60 px-4 py-1.5 text-[0.88rem] font-medium text-brand-ink" role="status">
      <PictureInPicture2 :size="15" />면접이 진행 중입니다. 질문 창을 띄울까요?
      <button type="button" class="btn btn-sm ml-2" @click="openFloat()">질문 창 띄우기</button>
      <button type="button" class="btn btn-ghost btn-sm" @click="lateHint = false">이 화면에서 보기</button>
    </p>

    <!-- 왼쪽 사전 리포트 / 가운데 질문과 꼬리 질문 / (펼쳤을 때) 오른쪽 대화 -->
    <div
      v-if="phase !== 'loading'"
      class="grid min-h-0 flex-1 gap-px bg-line"
      :class="talkOpen && !locked ? 'grid-cols-[minmax(230px,20%)_minmax(0,1fr)_minmax(300px,30%)]' : 'grid-cols-[minmax(260px,24%)_minmax(0,1fr)]'"
    >
      <div class="flex min-h-0 flex-col bg-surface">
        <!-- 면접위원 칩(2026-12-18): 접속 중 · 참석(자리 비움) · 미접속. 별도 창이 떠 있어도 여기에 늘 보인다 -->
        <PresenceChips v-if="presence.length" class="shrink-0 border-b border-line px-3 py-2" :people="presence" :stale="presenceStale" :mic="holdsMic" />
        <!-- 사전 리포트(면접 전 화면과 같은 부품). 칸을 다 쓰고 넘치면 스크롤 -->
        <div class="min-h-0 flex-1 overflow-y-auto">
          <BriefCard flat person="none" :name="it.applicant.name" :brief="it.brief" :kind="it.kindSummary || null" :interview-type="it.interviewType || ''" :kind-label="it.interviewTypeName || ''" :previous="it.previousInterview || null" :waiting-for="it.waitingFor || ''" compact ready />
        </div>
      </div>

      <div class="relative flex min-h-0 flex-col bg-surface">
        <!-- 질문 창이 떠 있는 동안 본문의 질문 자리에 두는 안내 -->
        <div v-if="float" class="flex min-h-0 flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
          <!-- 시작 전: 안내 · 체크 · 면접 시작이 창 안에 있다(2026-12-18) -->
          <div v-if="phase === 'ready'" class="flex w-full max-w-lg flex-col items-center gap-2 rounded-lg border border-dashed border-line px-6 py-10">
            <PictureInPicture2 :size="24" class="text-faint" />
            <p class="font-semibold">면접 준비가 {{ float.alwaysOnTop ? '항상 위 창' : '별도 창' }}에서 진행 중입니다</p>
            <p class="text-[0.9rem] leading-snug text-sub">그 창에서 안내를 확인하고 ‘면접 시작’을 눌러 주세요. 시작하면 같은 창에 질문과 꼬리 질문이 나옵니다.{{ float.alwaysOnTop ? '' : ' 창이 다른 화면 뒤에 가려졌으면 작업 표시줄에서 골라 주세요.' }} 창을 닫으면 여기서 다시 열 수 있습니다.</p>
            <button type="button" class="btn mt-1" @click="prepHere">이 화면으로 되돌리기</button>
          </div>
          <div v-else class="flex w-full max-w-lg flex-col items-center gap-2 rounded-lg border border-dashed border-line px-6 py-10">
            <PictureInPicture2 :size="24" class="text-faint" />
            <p class="font-semibold">질문과 꼬리 질문이 {{ float.alwaysOnTop ? '항상 위 창' : '별도 창' }}에 떠 있습니다</p>
            <p class="text-[0.9rem] leading-snug text-sub">{{ float.alwaysOnTop ? '다른 화면을 봐도 가려지지 않습니다.' : float.plain ? '세로를 꽉 채운 일반 창입니다(시안). 다른 화면을 누르면 그 뒤로 가려집니다.' : '이 브라우저는 항상 위 창을 지원하지 않아 일반 창으로 띄웠습니다(크롬, 엣지 권장).' }} 그 창에서 사전 리포트도 탭으로 볼 수 있습니다. 창을 닫으면 질문이 여기로 돌아옵니다.</p>
            <button type="button" class="btn mt-1" @click="closeFloat">이 화면으로 되돌리기</button>
          </div>
        </div>

        <!-- 질문과 꼬리 질문: 질문 창이 떠 있으면 그 창(qFloat.root)으로 옮겨 그린다. 떠 있지 않으면 이 자리에 그린다.
             시작 전에는 창에 시작 전 단계만 그리므로(qFloat 가 없다) 질문은 본 화면에 두고, 창이 떠 있는 동안은 자리 표시에 가려 숨긴다 -->
        <Teleport :to="qFloat?.root || 'body'" :disabled="!qFloat">
          <div v-show="!(float && phase === 'ready')" :class="qFloat ? 'flex h-[calc(100vh-24px)] flex-col gap-2' : 'flex min-h-0 flex-1 flex-col'">
            <!-- 창의 머리(창에만 나온다) -->
            <template v-if="qFloat">
              <!-- 이름 칸은 줄어들지 않게 최소 폭을 준다. 창이 좁으면 배지가 아래 줄로 내려간다 -->
              <div class="flex shrink-0 flex-wrap items-center gap-x-2.5 gap-y-1">
                <span class="min-w-[160px] flex-1 leading-tight">
                  <b class="block truncate text-[1.02rem]">{{ it.applicant.name }} <span class="font-medium text-sub">· {{ it.applicant.applyDeptName }}</span></b>
                  <span class="block truncate text-[0.8rem] text-faint">{{ sub }}</span>
                </span>
                <span class="shrink-0 text-[1.05rem] font-bold tabular-nums" :class="overtime ? 'text-bad' : ''">{{ clock(elapsed) }}</span>
                <!-- 창에서도 M, Alt+1~3 이 먹으므로 마이크와 말하는 사람을 창에도 보여 준다 -->
                <template v-if="live && !locked">
                  <button
                    v-if="audioOwner"
                    type="button"
                    class="badge shrink-0 gap-1"
                    :class="mic.muted.value || !mic.active.value ? 'tone-bad' : 'tone-ok'"
                    :title="mic.muted.value ? '마이크 켜기 (M)' : '마이크 끄기 (M)'"
                    @click="mic.active.value ? mic.toggleMute() : mic.start()"
                  >
                    <MicOff v-if="mic.muted.value || !mic.active.value" :size="12" /><Mic v-else :size="12" />{{ mic.muted.value || !mic.active.value ? '마이크 꺼짐' : '마이크 켜짐' }}
                  </button>
                  <span v-else class="badge tone-neutral shrink-0">듣기 전용</span>
                </template>
                <span class="badge shrink-0" :class="qFloat.alwaysOnTop ? 'tone-brand' : ''">{{ qFloat.alwaysOnTop ? '항상 위' : '일반 창' }}</span>
              </div>
              <PresenceChips v-if="presence.length" class="shrink-0" compact :people="presence" :stale="presenceStale" :mic="holdsMic" />
              <!-- 말하는 사람을 손으로 바꿨을 때: 이름을 밀어내지 않게 아래 줄에 따로 적는다 -->
              <p v-if="live && !locked && role !== 'AUTO'" class="flex shrink-0 items-center gap-2 text-[0.8rem] text-sub">
                <span class="badge tone-warn shrink-0">{{ labelOf(SPEAKER, role) }}의 말로 기록 중</span>
                <span class="min-w-0 truncate">자동으로 돌리려면 Alt+1</span>
              </p>
              <p v-if="notice" class="flex shrink-0 items-start gap-2 rounded-md bg-warn-soft px-3 py-1.5 text-[0.84rem] font-medium leading-snug text-warn" role="status"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />{{ notice }}</p>
              <p v-if="live && !locked && audioFree" class="flex shrink-0 flex-wrap items-center gap-2 rounded-md bg-warn-soft px-3 py-1.5 text-[0.84rem] font-medium leading-snug text-warn" role="status">
                <MicOff :size="15" class="shrink-0" />1분 넘게 받아 적은 말이 없습니다.
                <button type="button" class="btn btn-sm" @click="takeOver"><Mic :size="14" />이 노트북의 마이크로 이어 받기</button>
              </p>
              <p v-if="live && !locked && state.candidate" class="flex shrink-0 flex-wrap items-center gap-2 rounded-md bg-brand-soft/60 px-3 py-1.5 text-[0.84rem] font-medium leading-snug text-brand-ink" role="status">
                <MessageCircleQuestion :size="15" class="shrink-0" />이 질문을 하셨나요? ‘{{ state.candidate.text }}’
                <button type="button" class="btn btn-sm" @click="confirmCandidate(true)">네</button>
                <button type="button" class="btn btn-ghost btn-sm" @click="confirmCandidate(false)">아니요</button>
              </p>
              <!-- 화상 면접: 소리 공유 창은 본 화면에서 눌러야 뜬다. 창에는 안내만 둔다 -->
              <p v-if="live && !locked && audioOwner && wantPc && !pc.active.value" class="flex shrink-0 items-start gap-2 rounded-md bg-brand-soft/60 px-3 py-1.5 text-[0.84rem] font-medium leading-snug text-brand-ink" role="status"><MonitorSpeaker :size="15" class="mt-0.5 shrink-0" />지원자 목소리를 받으려면 본 화면 위쪽의 ‘소리 공유 켜기’를 눌러 주세요.</p>
              <div class="flex shrink-0 border-b border-line" role="tablist" aria-label="창에서 볼 것">
                <button v-for="x in FLOAT_TABS" :key="x.key" type="button" role="tab" class="tab flex-1 justify-center" :class="{ 'tab-on': floatTab === x.key }" :aria-selected="floatTab === x.key" @click="floatTab = x.key"><component :is="x.icon" :size="15" />{{ x.label }}</button>
              </div>
              <div v-if="floatTab === 'brief'" class="min-h-0 flex-1 overflow-y-auto">
                <BriefCard person="none" :name="it.applicant.name" :brief="it.brief" :kind="it.kindSummary || null" :interview-type="it.interviewType || ''" :kind-label="it.interviewTypeName || ''" :previous="it.previousInterview || null" :waiting-for="it.waitingFor || ''" compact ready />
              </div>
            </template>
            <QuestionTreePane
              v-show="!qFloat || floatTab === 'questions'"
              class="min-h-0 flex-1"
              :class="qFloat ? 'card' : ''"
              :questions="state.questions"
              :follow-ups="state.followUps"
              :details="it.questions"
              :utterances="state.utterances"
              :busy="requesting"
              :locked="locked"
              :readonly="phase === 'ending'"
              :float="!!qFloat"
              :pick="it.followUp.pick"
              :audio-owner="audioOwner"
              :empty-title="it.kindMissing ? '맞는 면접 종류가 없습니다' : undefined"
              :empty-hint="it.kindMissing ? '이 면접에 맞는 면접 종류가 없습니다. 관리자에게 알려 주세요.' : ''"
              @toggle="(q) => toggleAsked(q).catch((e) => ui.fail(e))"
              @adopt="adopt"
              @request="requestFollowUp"
            >
              <template v-if="chips.length" #persona><PersonaSelect :chips="chips" :model-value="personaId" :disabled="restyling" @update:model-value="pickPersona" /></template>
            </QuestionTreePane>
            <!-- 창 안의 알림: 본문의 알림은 창에 가려 보이지 않을 수 있다 -->
            <div v-if="qFloat && ui.toasts.length" class="pointer-events-none fixed inset-x-3 bottom-3 z-10 flex flex-col items-center gap-1.5">
              <p v-for="t in ui.toasts" :key="t.id" class="pointer-events-auto flex animate-rise items-start gap-1.5 rounded-md py-2 pl-3 text-[0.86rem] font-semibold shadow-pop" :class="[TOAST_TONE[t.tone] || 'bg-ink text-surface', t.tone === 'bad' ? 'pr-1.5' : 'pr-3']" :role="t.tone === 'bad' ? 'alert' : 'status'"><span class="min-w-0">{{ t.message }}</span><button v-if="t.tone === 'bad'" type="button" class="toast-close -my-0.5 grid h-6 w-6 shrink-0 place-items-center rounded" aria-label="알림 닫기" @click="ui.dismiss(t.id)"><X :size="14" /></button></p>
            </div>
          </div>
        </Teleport>

        <!-- 대화를 접어 둔 동안: 방금 들은 말 한 줄 -->
        <button v-if="live && !locked && !talkOpen" type="button" class="flex h-10 shrink-0 items-center gap-2.5 border-t border-line bg-sunken/60 px-4 text-left hover:bg-sunken" title="대화 펼치기" @click="talkOpen = true">
          <AudioLines :size="15" class="shrink-0 text-faint" />
          <template v-if="lastHeard">
            <span v-if="lastHeard.partial" class="flex shrink-0 gap-0.5"><span v-for="n in 3" :key="n" class="h-1.5 w-1.5 animate-dot rounded-full bg-brand" :style="{ animationDelay: `${n * 0.18}s` }" /></span>
            <span v-else class="badge h-[20px] shrink-0 px-2 text-[0.76rem]" :class="`tone-${toneOf(SPEAKER, lastHeard.speaker || 'UNKNOWN')}`">{{ labelOf(SPEAKER, lastHeard.speaker, labelOf(SPEAKER, 'UNKNOWN')) }}</span>
            <span class="min-w-0 flex-1 truncate text-[0.9rem]" :class="lastHeard.partial ? 'text-faint' : 'text-sub'">{{ lastHeard.text }}</span>
          </template>
          <span v-else class="min-w-0 flex-1 truncate text-[0.88rem] text-faint">말을 시작하면 여기에 방금 들은 말이 한 줄로 나옵니다</span>
          <span class="shrink-0 text-[0.78rem] font-semibold text-sub">대화 펼치기</span>
        </button>

        <!-- 시작 전, 창이 없을 때: 면접 준비 창을 여는 단추 하나(주소로 바로 들어왔거나 브라우저가 창을 막았거나 창을 닫았다) -->
        <div v-if="phase === 'ready' && !float && !inlinePrep" class="absolute inset-0 flex items-center justify-center bg-surface/85 px-6 backdrop-blur-sm">
          <div class="w-full max-w-md space-y-4 text-center">
            <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-brand-soft text-brand"><PictureInPicture2 :size="26" /></span>
            <div>
              <h2 class="text-xl font-bold tracking-tight">면접 준비 창을 열어 주세요</h2>
              <p class="mt-1 text-[0.93rem] leading-relaxed text-sub">면접 전 안내와 ‘면접 시작’은 별도 창에서 합니다.<br />시작하면 그 창에 질문과 꼬리 질문이 나옵니다.</p>
            </div>
            <p class="rounded-md bg-sunken px-3 py-2 text-[0.84rem] leading-snug text-sub">
              <template v-if="floatMode === 'plain'">화면 오른쪽에 세로를 꽉 채운 일반 창으로 뜹니다(시안). 다른 화면을 누르면 그 뒤로 가려집니다.</template>
              <template v-else-if="canPip">항상 위 창으로 뜹니다. 다른 화면을 봐도 가려지지 않습니다.</template>
              <template v-else>별도 창으로 뜹니다. 이 브라우저는 항상 위 창을 지원하지 않습니다(크롬, 엣지 권장).</template>
              <template v-if="autoBlocked"> 브라우저가 저절로 뜨는 창을 막아, 아래 단추를 눌러야 열립니다.</template>
            </p>
            <!-- [시안] 창을 어떤 창으로 띄울지 고른다(목업에서만 보인다) -->
            <FloatModePick class="mx-auto" />
            <div class="flex flex-col items-center gap-2">
              <button type="button" class="btn btn-primary btn-lg" @click="openFloat()"><PictureInPicture2 :size="18" />면접 준비 창 열기</button>
              <button type="button" class="btn btn-ghost btn-sm" @click="inlinePrep = true">창 없이 이 화면에서 준비하기</button>
            </div>
          </div>
        </div>
        <!-- 시작 전 단계(안내 · 체크 · 면접 시작): 창이 떠 있으면 그 창(float.root)에, 아니면 본 화면의 덮개에 그린다 -->
        <Teleport v-if="phase === 'ready' && (float || inlinePrep)" :to="float?.root || 'body'" :disabled="!float">
        <div :class="float ? 'flex min-h-[calc(100vh-24px)] items-center justify-center px-1' : 'absolute inset-0 flex items-center justify-center bg-surface/85 px-6 backdrop-blur-sm'">
          <div class="w-full max-w-md space-y-4 text-center">
            <p v-if="float" class="truncate text-[0.9rem] font-semibold text-sub">{{ it.applicant.name }} · {{ sub }}</p>
            <PresenceChips v-if="float && presence.length" class="justify-center" compact :people="presence" :stale="presenceStale" />
            <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-lg bg-brand-soft text-brand"><ListTree v-if="locked" :size="26" /><Mic v-else :size="26" /></span>
            <div>
              <h2 class="text-xl font-bold tracking-tight">면접을 시작할 준비가 됐나요?</h2>
              <p v-if="locked" class="mt-1 text-[0.93rem] leading-relaxed text-sub">이 면접은 녹음과 실시간 꼬리 질문 추천을 쓰지 않습니다.<br />준비된 질문을 보면서 진행하고, 물은 질문은 눌러서 표시합니다.</p>
              <p v-else class="mt-1 text-[0.93rem] leading-relaxed text-sub">시작하면 이 노트북의 마이크로 대화를 받아 적고, 답변이 끝날 때마다 꼬리 질문을 추천합니다.<br />{{ keepsAudio ? '녹음은 정해진 기간 동안 보관한 뒤 삭제합니다.' : '녹음 파일은 저장하지 않으며, 대화 내용만 글로 남깁니다.' }}</p>
            </div>
            <template v-if="!locked">
              <label class="mx-auto flex w-fit cursor-pointer items-center gap-2 text-[0.9rem] font-medium">
                <input v-model="audioOwner" type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" />이 노트북의 마이크를 사용
              </label>
              <label v-if="audioOwner && pc.supported" class="mx-auto flex w-fit cursor-pointer items-center gap-2 text-[0.9rem] font-medium">
                <input v-model="wantPc" type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" />화상 면접입니다 (지원자 목소리를 이 노트북에서 나는 소리로 받기)
              </label>
              <p v-if="audioOwner && wantPc" class="text-[0.84rem] leading-snug text-faint">시작한 뒤 {{ float ? '본 화면 위쪽' : '위쪽' }}의 ‘소리 공유 켜기’를 눌러 공유 창에서 ‘전체 화면’을 고르고 소리 공유 스위치를 켭니다. 화면 그림은 쓰지 않으며 지원자에게 보이지 않습니다.</p>
              <p v-if="!audioOwner" class="text-[0.84rem] text-faint">다른 면접위원의 노트북이 마이크를 맡습니다. 이 화면에서는 대화와 꼬리 질문 추천을 함께 보고, 내 질문의 물었음은 눌러서 표시합니다(말로 물어 저절로 표시되는 것은 마이크를 맡은 면접위원의 목록뿐입니다).</p>
            </template>
            <p v-if="float" class="rounded-md bg-sunken px-3 py-2 text-[0.84rem] leading-snug text-sub">시작하면 이 창에 질문과 꼬리 질문이 나옵니다. {{ float.alwaysOnTop ? '항상 위 창이라 다른 화면을 봐도 가려지지 않습니다.' : float.plain ? '세로를 꽉 채운 일반 창입니다(시안). 다른 화면을 누르면 그 뒤로 가려집니다.' : '이 브라우저는 항상 위 창을 지원하지 않아 일반 창으로 띄웠습니다(크롬, 엣지 권장).' }}</p>
            <p v-else class="rounded-md bg-sunken px-3 py-2 text-[0.84rem] leading-snug text-sub">
              <template v-if="floatMode === 'plain'">시작하면 질문과 꼬리 질문이 화면 오른쪽에 세로를 꽉 채운 일반 창으로 뜹니다(시안). 다른 화면을 누르면 그 뒤로 가려집니다.</template>
              <template v-else-if="canPip">시작하면 질문과 꼬리 질문이 항상 위 창으로 뜹니다. 다른 화면을 봐도 가려지지 않습니다.</template>
              <template v-else>시작하면 질문과 꼬리 질문이 별도 창으로 뜹니다. 이 브라우저는 항상 위 창을 지원하지 않습니다(크롬, 엣지 권장).</template>
            </p>
            <!-- [시안] 시작하기 전에 질문 창을 어떤 창으로 띄울지 고른다(목업에서만 보인다. 창이 이미 떠 있으면 고르지 않는다) -->
            <FloatModePick v-if="!float" class="mx-auto" />
            <button type="button" class="btn btn-primary btn-lg mx-auto" :disabled="!today || starting" @click="start"><Play :size="18" fill="currentColor" />면접 시작</button>
            <p v-if="!today" class="text-[0.84rem] text-faint">면접일인 {{ md(it.scheduledAt) }}에만 시작할 수 있습니다. 그 전에는 사전 리포트와 질문만 볼 수 있습니다.</p>
            <div v-if="!float" class="flex justify-center"><button type="button" class="btn btn-ghost btn-sm" @click="openFloat()"><PictureInPicture2 :size="15" />면접 준비 창에서 하기</button></div>
          </div>
          <!-- 창 안의 알림(시작하지 못했을 때 등): 본 화면의 알림은 창에 가려 보이지 않을 수 있다 -->
          <div v-if="float && ui.toasts.length" class="pointer-events-none fixed inset-x-3 bottom-3 z-10 flex flex-col items-center gap-1.5">
            <p v-for="t in ui.toasts" :key="t.id" class="pointer-events-auto flex animate-rise items-start gap-1.5 rounded-md py-2 pl-3 text-[0.86rem] font-semibold shadow-pop" :class="[TOAST_TONE[t.tone] || 'bg-ink text-surface', t.tone === 'bad' ? 'pr-1.5' : 'pr-3']" :role="t.tone === 'bad' ? 'alert' : 'status'"><span class="min-w-0">{{ t.message }}</span><button v-if="t.tone === 'bad'" type="button" class="toast-close -my-0.5 grid h-6 w-6 shrink-0 place-items-center rounded" aria-label="알림 닫기" @click="ui.dismiss(t.id)"><X :size="14" /></button></p>
          </div>
        </div>
        </Teleport>
        <div v-if="phase === 'ending'" class="absolute inset-0 flex items-center justify-center bg-surface/85 backdrop-blur-sm">
          <p class="font-semibold text-sub">면접을 마무리하는 중입니다…</p>
        </div>
      </div>

      <div v-if="talkOpen && !locked" class="flex min-h-0 flex-col bg-surface">
        <TranscriptPane :utterances="state.utterances" :partial="state.partial" :questions="state.questions" :live="live" :readonly="phase === 'ending'" @fix-speaker="fixSpeaker" />
      </div>
    </div>
    <div v-else class="flex flex-1 items-center justify-center text-sub">면접 방을 여는 중입니다…</div>

    <Modal v-if="confirmLeave" title="면접 방에서 나갈까요?" @close="confirmLeave = false">
      <p class="leading-relaxed text-sub">이 노트북이 마이크를 맡고 있습니다. 나가면 <b class="text-ink">대화 받아 적기가 멈춥니다.</b> 면접은 끝나지 않으며, 다시 들어오거나 다른 면접위원이 마이크를 이어 받을 수 있습니다.</p>
      <template #footer>
        <button type="button" class="btn" @click="confirmLeave = false">계속 진행</button>
        <button type="button" class="btn btn-danger" @click="leave">나가기</button>
      </template>
    </Modal>

    <Modal v-if="confirmEnd" title="면접을 종료할까요?" @close="confirmEnd = false">
      <p v-if="locked" class="leading-relaxed text-sub">종료하면 면접 후 화면으로 넘어갑니다. 실시간 기록이 없는 면접이라 AI 리포트는 만들지 않습니다.</p>
      <p v-else class="leading-relaxed text-sub">종료하면 마이크가 꺼지고, 지금까지의 대화로 <b class="text-ink">AI 리포트</b>를 만들어 면접위원에게 메일로 보냅니다. 종료한 뒤에는 이 방에서 다시 받아 적을 수 없습니다.</p>
      <template #footer>
        <button type="button" class="btn" @click="confirmEnd = false">계속 진행</button>
        <button type="button" class="btn btn-danger" @click="end">면접 종료</button>
      </template>
    </Modal>
  </div>
</template>
