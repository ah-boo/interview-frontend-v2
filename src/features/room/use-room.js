import { onBeforeUnmount, reactive, ref } from 'vue'
import { interviewApi, roomApi } from '@/api/index.js'
import { applyEvent, createRoomState, lastSeq, upsertUtterance } from './room-state.js'
import { FINAL_CLOSE_CODES, openRoomSocket } from './room-socket.js'

// 가져온 곳: 개발팀 interview-frontend 의 features/room/use-room.js.
// 바꾼 것: 추천한 꼬리 질문의 출처(origin)를 함께 읽는다 / 미리 만든 예상 꼬리 질문을 채택하면 숨겨 둔 그 질문을 보이게 바꾼다 /
//          "질문 직접 추가"를 뺐다(기존 목업에서 숨겨 둔 기능) / 낱말(면접위원, 꼬리 질문) /
//          물었음 · 채택한 꼬리 질문은 면접위원마다 따로이고, 받아 적은 대화로 저절로 붙는 것은 마이크를 맡은 면접위원(메인)만이다(2026-11-27 사용자 결정).
/**
 * 면접 방 하나의 데이터와 연결을 맡는다.
 * - 백엔드: 방 · 질문 · 받아 적은 말 · 꼬리 질문(새로 고침 · 재접속 복구)
 * - Agent 소켓: 실시간 이벤트. 끊기면 입장권을 새로 받아 다시 붙는다.
 * - 질문 스타일(2026-12-15. API 명세 17.1): personaId(ref)를 주면 질문의 글만 그 질문 스타일의 것으로 읽는다. id 는 기본 질문 그대로라
 *   물었음 · 채택 · Agent 의 질문 맞추기는 바뀌지 않는다. 서버가 돌려주는 질문 한 줄(물었음 · 채택)은 기본 글이라 고른 글을 다시 입힌다.
 */
export function useRoom(interviewId, personaId = ref(null)) {
  const state = reactive(createRoomState())
  const styled = new Map() // 질문 id → 고른 질문 스타일의 글(기본이면 비어 있다)
  const styleOf = (q) => (q && styled.has(q.id) ? { ...q, text: styled.get(q.id) } : q)
  const room = ref(null)
  const connection = ref('idle') // idle | connecting | open | reconnecting | closed
  const audioOwner = ref(true) // 이 단말이 마이크를 보내는가
  // 마이크를 맡은 단말이 없다(맡은 면접위원의 연결이 끊겼다): 듣기 전용 단말이 이어 받을 수 있다(2026-11-27 사용자 결정)
  const audioFree = ref(false)
  let turn = 0 // 연결을 새로 맺거나 끊을 때마다 오른다. 앞 연결의 늦은 답 · 닫힘이 지금 연결을 건드리지 않게 버린다
  let socket = null
  let retry = 0
  let retryTimer = null
  let disposed = false
  let connecting = false // 연결을 맺는 중(겹쳐 부르면 소켓이 둘 생겨 앞의 것을 닫을 수 없다)

  async function load() {
    room.value = await roomApi.open(interviewId)
    const [qs, us, fs] = await Promise.all([
      interviewApi.questions(interviewId, personaId.value),
      roomApi.utterances(room.value.id, 0),
      roomApi.followUps(room.value.id).catch(() => ({ items: [] })),
    ])
    remember(qs.items)
    state.questions = qs.items
    us.items.forEach((u) => upsertUtterance(state, u))
    // 저장된 꼬리 질문을 추천한 묶음별로 되살린다(한 번에 추천한 것이 한 묶음. 저장된 순서가 추천한 순서다)
    const groups = []
    fs.items.forEach((f) => {
      const id = String(f.clientId ?? f.id)
      // 미리 만든 추천(id 가 p-<예상 꼬리 질문 id>)은 같은 발화의 것이 한 묶음이다
      const batch = `${f.basedOnSeq}:${id.startsWith('p-') ? 'p' : id.replace(/-\d+$/, '')}`
      let g = groups.find((x) => x.batch === batch)
      if (!g) groups.push((g = { batch, basedOnSeq: f.basedOnSeq, items: [] }))
      g.items.push({ id: f.clientId ?? f.id, text: f.text, rationale: f.rationale, origin: f.origin, preparedQuestionId: f.preparedQuestionId ?? null, used: !!f.used })
    })
    state.followUps = groups.reverse().map(({ basedOnSeq, items }) => ({ basedOnSeq, items }))
  }

  async function connect() {
    if (disposed || connecting) return
    connecting = true
    const mine = ++turn
    connection.value = retry ? 'reconnecting' : 'connecting'
    try {
      const t = await roomApi.ticket(room.value.id, audioOwner.value)
      if (mine !== turn) return // 입장권을 기다리는 동안 방을 나갔거나 마이크를 이어 받았다
      const opened = await openRoomSocket({
        url: t.agentWsUrl,
        ticket: t.ticket,
        roomId: room.value.id,
        onOpen: () => {
          connection.value = 'open'
          retry = 0
        },
        onEvent: (e) => {
          if (mine !== turn) return
          if (e.type === 'ready') fillGap(e.lastSeq)
          if (e.type === 'error' && e.code === 'AUDIO_ALREADY_CONNECTED') audioOwner.value = false
          // Agent 가 알려 주는 마이크 단말의 연결 상태. 듣기 전용인데 마이크 단말이 없으면 이어 받기를 보여 준다
          if (e.type === 'status' && typeof e.audioConnected === 'boolean') audioFree.value = !audioOwner.value && !e.audioConnected
          // 받아 적은 대화로 저절로 붙는 물었음 · 채택은 마이크를 맡은 면접위원(메인)의 질문 목록에만 붙는다(2026-11-27 사용자 결정).
          // 듣기 전용 단말은 이 두 이벤트를 쓰지 않는다. 자기 목록은 손으로 표시한다
          if (!audioOwner.value && (e.type === 'question.matched' || e.type === 'followup.matched')) return
          applyEvent(state, e)
          if (e.type === 'followup.matched') onFollowUpSpoken(e)
        },
        onClose: (code) => {
          if (mine !== turn) return
          socket = null
          if (code === 4409) {
            // 다른 단말이 마이크를 보내고 있다 → 듣기 전용으로 다시 붙는다
            audioOwner.value = false
            connect()
          } else if (FINAL_CLOSE_CODES.includes(code)) {
            connection.value = 'closed'
          } else {
            scheduleReconnect()
          }
        },
      })
      if (mine !== turn) return opened.close()
      socket = opened
    } catch (e) {
      if (mine !== turn) return
      // 다시 해도 같은 답이 오는 오류(권한 없음 403, 실시간 기능을 쓰지 않는 면접 · 끝난 방 409)면 다시 붙지 않고 알린다
      if (e?.status === 403 || e?.status === 409) {
        connection.value = 'closed'
        applyEvent(state, { type: 'error', code: e.code || 'TICKET_REFUSED', message: e.message || '면접 방에 연결할 수 없습니다.' })
      } else scheduleReconnect()
    } finally {
      if (mine === turn) connecting = false
    }
  }

  function scheduleReconnect() {
    if (disposed) return
    connection.value = 'reconnecting'
    retry += 1
    clearTimeout(retryTimer)
    retryTimer = setTimeout(connect, Math.min(8000, 800 * 2 ** Math.min(retry, 4)))
  }

  /** 끊긴 동안 놓친 말을 백엔드에서 채운다 */
  async function fillGap(serverLastSeq) {
    if (!serverLastSeq || serverLastSeq <= lastSeq(state)) return
    try {
      const us = await roomApi.utterances(room.value.id, lastSeq(state))
      us.items.forEach((u) => upsertUtterance(state, u))
    } catch {
      /* 다음 재접속 때 다시 */
    }
  }

  /** 지금 연결과 맺는 중인 연결, 다시 붙으려고 기다리는 것을 모두 버린다 */
  function drop() {
    turn += 1
    connecting = false
    clearTimeout(retryTimer)
    socket?.close()
    socket = null
  }
  function disconnect() {
    drop()
    connection.value = 'closed'
  }

  /** 마이크를 이어 받는다: 마이크를 보내는 단말로 다시 연결한다(마이크 단말이 끊겼을 때만 보인다) */
  async function takeOverAudio() {
    drop()
    audioOwner.value = true
    audioFree.value = false
    await connect()
  }

  const send = (msg) => socket?.send(msg)
  const sendAudio = (buf) => audioOwner.value && socket?.sendAudio(buf)

  function setRole(role) {
    send({ type: 'role', role })
  }
  function fixSpeaker(u, speaker) {
    upsertUtterance(state, { seq: u.seq, speaker, speakerMethod: 'MANUAL' })
    send({ type: 'utterance.fix', seq: u.seq, speaker })
  }
  async function toggleAsked(q) {
    const asked = !q.asked
    q.asked = asked
    // 손으로 표시한 질문도 "언제 물었는지"를 남긴다: 그 뒤에 나온 꼬리 질문이 이 질문 아래에 붙는다(room-state.js questionTree)
    // 아직 받아 적은 말이 없으면(실시간 기능을 쓰지 않는 면접 포함) 누른 순서가 남도록 지금까지의 가장 큰 값보다 하나 크게 둔다
    const latest = state.questions.reduce((m, x) => Math.max(m, x.askedAtSeq || 0), 0)
    q.askedAtSeq = asked ? lastSeq(state) || latest + 1 : null
    // Agent 에는 마이크 단말(= 메인 면접위원)만 알린다: Agent 가 알리는 물었음은 메인의 표시로 남는다(API 명세 17.3). 듣기만 하는 단말의 표시는 아래 PATCH 로 내 것만 남는다
    if (asked && audioOwner.value) send({ type: 'question.asked', questionId: q.id })
    await interviewApi.patchQuestion(q.id, { interviewId, asked, ...(asked ? { askedAtSeq: q.askedAtSeq } : {}) })
  }
  /** 추천된 꼬리 질문을 질문 목록에 올린다. method: CLICK(눌러서 · 숫자 키) | SPOKEN(말로 물어 저절로). 서버에 채택 방법을 함께 보낸다(API 명세 9.7) */
  async function adoptFollowUp(item, method = 'CLICK') {
    if (item.used) return
    item.used = true
    let q = null
    try {
      // 실시간 연결의 추천 id(clientId)로 서버에 저장된 추천(EFR…)을 찾아 채택한다
      const saved = (await roomApi.followUps(room.value.id)).items.find((f) => String(f.clientId ?? f.id) === String(item.id))
      if (!saved) throw new Error('저장된 꼬리 질문 추천을 찾지 못했습니다. 잠시 뒤에 다시 눌러 주세요.')
      q = await roomApi.useFollowUp(saved.id, method)
    } catch (e) {
      item.used = false // 올리지 못했으면 다시 누를 수 있게 되돌린다
      throw e
    }
    // 미리 만든 예상 꼬리 질문은 숨긴 채로 목록에 이미 있다. 그때는 보이게 바꾸고, 새 질문이면 목록에 더한다
    q = styleOf(q)
    const i = state.questions.findIndex((x) => x.id === q.id)
    if (i >= 0) state.questions[i] = { ...state.questions[i], ...q }
    else state.questions.push(q)
    send({ type: 'question.added', questionId: q.id }) // Agent 가 이 질문도 말로 알아듣도록 알린다
    return state.questions.find((x) => x.id === q.id)
  }
  /**
   * 면접위원이 추천된 꼬리 질문을 누르지 않고 말로 물었다(Agent 의 followup.matched).
   * 누른 것과 똑같이 질문 목록에 올리고 "물었음"으로 표시한다. 마이크를 맡은 단말(메인 면접위원)만 이 일을 하고, 그 사람의 목록에만 올라간다(위의 onEvent).
   */
  async function onFollowUpSpoken(e) {
    const item = state.followUps.flatMap((g) => g.items).find((f) => String(f.id) === String(e.id))
    if (!item || !audioOwner.value) return
    try {
      const q = (await adoptFollowUp(item, 'SPOKEN')) || state.questions.find((x) => (item.preparedQuestionId != null ? x.id === item.preparedQuestionId : x.text === item.text))
      if (q && !q.asked) await toggleAsked(q)
    } catch {
      /* 자동 채택이 실패해도 면접은 계속된다. 면접위원이 눌러서 올릴 수 있다 */
    }
  }

  onBeforeUnmount(() => {
    disposed = true
    disconnect()
  })

  function remember(items) {
    styled.clear()
    if (personaId.value) items.forEach((q) => styled.set(q.id, q.text))
  }

  /** 질문 스타일을 바꿨다: 질문의 글만 새로 읽어 바꾼다(물었음 · 숨김 · 채택은 지금 화면의 것 그대로) */
  async function restyle() {
    const qs = await interviewApi.questions(interviewId, personaId.value)
    remember(qs.items)
    const text = new Map(qs.items.map((q) => [q.id, q.text]))
    state.questions = state.questions.map((q) => (text.has(q.id) ? { ...q, text: text.get(q.id) } : q))
  }

  return { state, room, connection, audioOwner, audioFree, takeOverAudio, load, restyle, connect, disconnect, sendAudio, send, setRole, fixSpeaker, toggleAsked, adoptFollowUp }
}
