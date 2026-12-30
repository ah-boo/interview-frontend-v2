// 방의 화면 상태와, Agent 이벤트(API 명세 18.6)를 그 상태에 반영하는 순수 함수. 화면 · 소켓과 떨어져 있다.
// 가져온 곳: 개발팀 interview-frontend 의 features/room/room-state.js.
// 바꾼 것:
//   - 추천한 꼬리 질문에 출처(origin: PREPARED 미리 만든 질문 · ANSWER 답변에서 만듦)가 붙는다(기존 목업의 규칙. 제안 값).
//   - questionTree: 미리 만든 예상 꼬리 질문을 추천해서 채택하면 그 질문이 가지로 나타나므로, 그 추천을 한 번 더 그리지 않는다.
//     추천과 그 질문은 preparedQuestionId 로 잇는다(2026-12-24). 질문 스타일을 고르면 글이 서로 달라 글로는 못 찾는다.
//   - 같은 발화에 추천이 두 번 오면(자동 추천 뒤에 "꼬리 질문 지금 만들기") 앞의 추천을 지우지 않고 둘 다 둔다(기존 목업: 앞서 추천한 것은 숫자 없이 남는다).
//   - 안내 글의 낱말(꼬리 질문). 단위 테스트 파일(room-state.test.js)은 가져오지 않았다(목업에 테스트 도구가 없다).

export function createRoomState() {
  return {
    utterances: [], // seq 오름차순
    partial: null, // { seq, text }
    // [{ basedOnSeq, items: [{ id, text, rationale, origin, preparedQuestionId?, used, spoken }] }] 최신이 앞. spoken = 말로 물어 자동 채택됨
    followUps: [],
    questions: [],
    candidate: null, // { seq, questionId, text } 면접위원의 말이 이 질문 같은데 확실하지 않다(question.candidate). 마이크를 맡은 단말이 확인한다
    lastMatchedQuestionId: null,
    models: { stt: '', llm: '' },
    notices: [], // 화면에 띄울 오류 문장
  }
}

const MAX_FOLLOW_UP_GROUPS = 12

// 저장된 꼬리 질문을 추천한 묶음별로 되살린다(방에 다시 들어올 때. 한 번에 추천한 것이 한 묶음(저장한 때가 같다), 저장된 순서가 추천한 순서다). 최신 묶음이 앞이다
export function savedFollowUpGroups(saved, questions) {
  const groups = []
  saved.forEach((f) => {
    const id = String(f.clientId ?? f.id)
    // 미리 만든 추천(id 가 p-<예상 꼬리 질문 id>)은 같은 부모 질문의 것이 한 묶음이다(질문 하나가 물어질 때 함께 왔다).
    // 기준 발화로 묶으면 받아 적은 말 없이 연달아 누른 질문들의 추천이 한 묶음으로 합쳐진다
    const parent = questions.find((q) => String(q.id) === String(f.preparedQuestionId))?.parentQuestionId
    const batch = id.startsWith('p-') ? `p:${parent ?? f.basedOnSeq}` : `${f.basedOnSeq}:${f.createdAt}`
    let g = groups.find((x) => x.batch === batch)
    if (!g) groups.push((g = { batch, basedOnSeq: f.basedOnSeq, items: [] }))
    g.items.push({ id: f.clientId ?? f.id, text: f.text, rationale: f.rationale, origin: f.origin, preparedQuestionId: f.preparedQuestionId ?? null, used: !!f.used, spoken: f.usedMethod === 'SPOKEN' })
  })
  return groups.reverse().map(({ basedOnSeq, items }) => ({ basedOnSeq, items }))
}

export function upsertUtterance(state, u) {
  const i = state.utterances.findIndex((x) => x.seq === u.seq)
  if (i >= 0) state.utterances[i] = { ...state.utterances[i], ...u }
  else {
    state.utterances.push(u)
    if (state.utterances.length > 1 && state.utterances[state.utterances.length - 2].seq > u.seq) {
      state.utterances.sort((a, b) => a.seq - b.seq)
    }
  }
}

export function lastSeq(state) {
  return state.utterances.length ? state.utterances[state.utterances.length - 1].seq : 0
}

export function applyEvent(state, e) {
  switch (e.type) {
    case 'ready':
      state.models = { stt: e.sttModel || '', llm: e.llmModel || '' }
      break
    case 'transcript.partial':
      state.partial = { seq: e.seq, text: e.text }
      break
    case 'transcript.final': {
      const { type: _t, ...u } = e
      upsertUtterance(state, u)
      if (state.partial && state.partial.seq <= e.seq) state.partial = null
      break
    }
    case 'transcript.updated': {
      const { type: _t, ...patch } = e
      if (state.utterances.some((x) => x.seq === e.seq)) upsertUtterance(state, patch)
      break
    }
    case 'question.matched': {
      const q = state.questions.find((x) => x.id === e.questionId)
      if (q) Object.assign(q, { asked: true, askedAtSeq: e.seq })
      const u = state.utterances.find((x) => x.seq === e.seq)
      if (u) u.matchedQuestionId = e.questionId
      state.lastMatchedQuestionId = e.questionId
      state.candidate = null
      break
    }
    case 'question.candidate': {
      const text = state.questions.find((x) => x.id === e.questionId)?.text ?? state.followUps.flatMap((g) => g.items).find((x) => String(x.id) === String(e.questionId))?.text
      state.candidate = text ? { seq: e.seq, questionId: e.questionId, text } : null
      break
    }
    case 'question.impromptu': // 준비하지 않은 질문을 물었다. 대화에는 그대로 남으므로 앞의 확인만 치운다
      state.candidate = null
      break
    case 'followup.suggested': {
      // 같은 묶음이 다시 오면(재접속) 바꿔 끼우고, 같은 발화의 다른 묶음은 그대로 둔다
      const ids = new Set(e.items.map((x) => String(x.id)))
      // 오래된 묶음은 버리되 미리 만든 추천(PREPARED)은 세지 않고 남긴다: 숨겨 둔 예상 꼬리 질문은 그 추천으로만 채택할 수 있다
      let answers = 0
      state.followUps = [
        { basedOnSeq: e.basedOnSeq, items: e.items.map((x) => ({ ...x, origin: x.origin === 'LIVE' ? 'ANSWER' : x.origin, used: false })) },
        ...state.followUps.filter((g) => !g.items.some((x) => ids.has(String(x.id)))),
      ].filter((g) => g.items[0]?.origin === 'PREPARED' || ++answers <= MAX_FOLLOW_UP_GROUPS)
      break
    }
    case 'followup.matched': {
      // 면접위원이 추천된 꼬리 질문을 말로 물었다. 표시만 남기고, 질문 목록에 올리는 일은 use-room.js 가 한다.
      const item = state.followUps.flatMap((g) => g.items).find((x) => String(x.id) === String(e.id))
      if (item) Object.assign(item, { spoken: true, spokenAtSeq: e.seq })
      state.candidate = null
      break
    }
    case 'error':
      state.notices = [...state.notices.slice(-2), { code: e.code, message: e.message, at: Date.now() }]
      break
    default:
      break
  }
  return state
}

/**
 * 준비된 질문을 물었다: 그 질문에 숨겨 둔 예상 꼬리 질문을 미리 만든 추천으로 올린다(2026-12-30). Agent 는 답변에서 만든 것만 추천한다.
 * 서버도 물었음을 받을 때 같은 id(p-<예상 꼬리 질문 id>)로 저장하므로, 채택할 때 그 id 로 찾는다(use-room.js adoptFollowUp).
 */
export function suggestPrepared(state, questionId, seq) {
  const offered = new Set(state.followUps.flatMap((g) => g.items.map((x) => x.preparedQuestionId)))
  const items = state.questions
    .filter((q) => q.hidden && q.parentQuestionId === questionId && !offered.has(q.id))
    .map((q) => ({ id: `p-${q.id}`, text: q.text, rationale: '', origin: 'PREPARED', preparedQuestionId: q.id }))
  if (items.length) applyEvent(state, { type: 'followup.suggested', basedOnSeq: seq, items })
}

/** 연속된 같은 화자의 발화를 한 덩어리로 묶는다(화면 표시용). */
export function groupTurns(utterances) {
  const turns = []
  for (const u of utterances) {
    const last = turns[turns.length - 1]
    if (last && last.speaker === u.speaker && !u.matchedQuestionId) last.items.push(u)
    else turns.push({ key: u.seq, speaker: u.speaker, items: [u] })
  }
  return turns
}

/**
 * 질문과 꼬리 질문을 나무 모양으로 묶는다(면접 방 가운데 칸). 꼬리 질문은 그것이 나온 질문 아래에 가지로 붙는다.
 *
 * - 줄기: 부모가 없는 질문(준비된 질문, 직접 추가한 질문).
 * - 가지 ①: parentQuestionId 가 다른 질문을 가리키는 질문(면접 전에 만든 예상 꼬리 질문).
 * - 가지 ②: 면접 중 제안된 꼬리 질문. 제안의 근거가 된 발화(basedOnSeq) 바로 전에 물은 질문 아래에 붙인다.
 *   그 질문이 채택한 꼬리 질문이면 그 아래에 한 단계 더 들어간다(꼬리의 꼬리).
 *   채택해서 질문 목록에 올라간 것(같은 글의 FOLLOW_UP 질문)은 제안 대신 그 질문을 보여 준다.
 * - 어디에도 붙지 못한 것은 loose 로 돌려준다.
 *
 * "언제 어느 질문을 물었는지"는 세 군데에서 모은다: 발화에 남은 질문 일치 기록(utterances 의 matchedQuestionId),
 * 질문의 askedAtSeq(손으로 표시한 것 포함), 말로 물어 채택된 제안의 spokenAtSeq.
 * 발화 기록을 같이 보기 때문에 같은 질문을 나중에 다시 물어도 앞서 붙은 가지의 자리는 바뀌지 않는다.
 *
 * 가지는 { key, kind: 'question'|'suggestion', q?, f?, text?, spoken?, children } 이고 children 에 다시 가지가 들어간다.
 * text 는 미리 만든 추천을 그릴 글이다(없으면 f.text).
 * @returns {{ nodes: Array<{ q, children: Array }>, loose: Array, currentId: string|null }} currentId 는 방금 물은 질문이 있는 줄기
 */
export function questionTree(questions, followUps, utterances = []) {
  const visible = questions.filter((q) => !q.hidden)
  const byId = new Map() // 질문 id → { node, rootId }
  const nodes = visible
    .filter((q) => !q.parentQuestionId && q.source !== 'FOLLOW_UP')
    .map((q) => {
      const node = { q, children: [] }
      byId.set(q.id, { node, rootId: q.id })
      return node
    })
  const loose = []

  const attach = (parent, child) => {
    const node = { key: `q${child.q.id}`, kind: 'question', children: [], ...child }
    parent.node.children.push(node)
    byId.set(child.q.id, { node, rootId: parent.rootId })
  }
  // 면접 전에 만든 가지(부모가 먼저 자리를 잡아야 하므로 붙일 것이 없어질 때까지 돈다)
  let waiting = visible.filter((q) => q.parentQuestionId)
  for (let moved = true; moved && waiting.length; ) {
    moved = false
    waiting = waiting.filter((q) => {
      const parent = byId.get(q.parentQuestionId)
      if (!parent) return true
      attach(parent, { q })
      moved = true
      return false
    })
  }

  // 언제(seq) 어느 질문을 물었는지
  const asks = []
  utterances.forEach((u) => u.matchedQuestionId && asks.push({ seq: u.seq, id: u.matchedQuestionId }))
  visible.forEach((q) => q.askedAtSeq != null && asks.push({ seq: q.askedAtSeq, id: q.id }))
  const adopted = visible.filter((q) => q.source === 'FOLLOW_UP' && !byId.has(q.id))
  followUps.forEach((g) => g.items.forEach((f) => {
    if (f.spokenAtSeq == null) return
    // 미리 만든 추천은 그 예상 꼬리 질문, 답변에서 만든 추천은 글이 같은 채택 질문
    const id = byId.has(f.preparedQuestionId) ? f.preparedQuestionId : adopted.find((x) => x.text === f.text)?.id
    if (id != null) asks.push({ seq: f.spokenAtSeq, id })
  }))
  // 그 발화 전에 가장 늦게 물은 질문(이미 나무에 자리 잡은 것 가운데)
  const askedBefore = (seq) => {
    let best = null
    for (const a of asks) if (a.seq <= seq && byId.has(a.id) && (!best || a.seq >= best.seq)) best = a
    return best ? byId.get(best.id) : null
  }

  // 오래된 제안부터 붙여야 화면에서 시간 순서가 되고, 채택한 꼬리 질문이 그 뒤의 제안보다 먼저 자리를 잡는다(followUps 는 최신이 앞)
  ;[...followUps].reverse().forEach((g) => {
    const parent = askedBefore(g.basedOnSeq)
    g.items.forEach((f) => {
      // 미리 만든 예상 꼬리 질문의 추천이면 그 질문을 id 로 찾는다(숨겨 둔 것도 목록에 있다). id 가 없는 옛 추천은 글로 찾는다
      const own = f.preparedQuestionId != null ? questions.find((x) => x.id === f.preparedQuestionId) : null
      // 채택해서 보이게 된 예상 꼬리 질문은 이미 가지로 자리 잡았다. 추천을 한 번 더 그리지 않는다
      const placed = own ? !own.hidden && own : f.used && visible.find((x) => x.parentQuestionId && x.text === f.text && byId.has(x.id))
      if (placed) {
        if (f.spoken && byId.has(placed.id)) byId.get(placed.id).node.spoken = true
        return
      }
      if (own) {
        // 아직 숨겨 둔 것: 언제 왔든 그 질문의 부모 아래에, 면접위원이 고른 질문 스타일의 글(text)로 그린다
        const home = byId.get(own.parentQuestionId) || parent
        ;(home ? home.node.children : loose).push({ key: `f${f.id}`, kind: 'suggestion', f, text: own.text, children: [] })
        return
      }
      const q = adopted.find((x) => x.text === f.text && !byId.has(x.id))
      if (q && parent) attach(parent, { q, spoken: !!f.spoken })
      else if (q) {
        loose.push({ key: `q${q.id}`, kind: 'question', q, spoken: !!f.spoken, children: [] })
        byId.set(q.id, { node: loose[loose.length - 1], rootId: null })
      } else (parent ? parent.node.children : loose).push({ key: `f${f.id}`, kind: 'suggestion', f, children: [] })
    })
  })
  adopted.filter((q) => !byId.has(q.id)).forEach((q) => loose.push({ key: `q${q.id}`, kind: 'question', q, children: [] }))

  const last = asks.reduce((best, a) => (byId.get(a.id)?.rootId != null && (!best || a.seq >= best.seq) ? a : best), null)
  return { nodes, loose, currentId: last ? byId.get(last.id).rootId : null }
}

/** 가지를 화면에 그릴 순서대로 한 줄로 편다. depth 는 들여 쓸 단계(0부터) */
export function flattenBranches(children, depth = 0) {
  return children.flatMap((c) => [{ ...c, depth }, ...flattenBranches(c.children || [], depth + 1)])
}
