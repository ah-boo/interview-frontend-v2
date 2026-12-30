// 모의 Agent 소켓. 실제 WebSocket과 같은 이벤트(API 명세 18.6)를 대본대로 내보낸다.
// 마이크 오디오는 받기만 하고 버린다. "말하고 있다"는 것만 흉내 낸다.
//
// 가져온 곳: 개발팀 interview-frontend 의 mocks/socket.js.
// 바꾼 것:
//   - 대본을 정해 둔 글(주문 처리 시스템 이야기)이 아니라 그 면접의 준비된 질문과 지원자의 견본 값(회사 · 직무 · 연구 주제)으로 만든다(아래 buildScript).
//   - 답변이 끝나면 그 답변에서 만든 꼬리 질문을 한 번에 pick 개까지 추천한다. 미리 만든 예상 꼬리 질문은 서버와 화면이 올린다(room-state.js suggestPrepared).
//   - 시연용 설명 띠(멈춤 · 배속)를 가져오지 않아 자체 시계의 멈춤 · 배속이 없다.
import { mockStore } from './server.js'

const TICK = 50
const plain = (s) => s.replace(/[?.!,]/g, '').replace(/\s+/g, ' ').trim()

/**
 * 시연 대본. roots: 준비된 질문 [{ id, text }], who: 지원자의 견본 값 { place(회사 또는 연구 기관), duty(직무), topic(연구 주제), work(근무경력이 있는가) }
 * 줄: { speaker, raw(받아 적은 그대로), refined(다듬은 글), q(면접위원이 물은 준비된 질문의 순번), unsure(그 질문이 맞는지 화면에 묻는다), root(그 답변이 어느 질문의 답인가), made[답변에서 만든 꼬리 질문], speak(앞의 추천을 말로 묻는다) }
 * 지원자의 답은 질문과 꼭 맞지 않는다(어느 질문에도 쓸 수 있는 글을 돌려 쓴다).
 */
function buildScript(roots, who) {
  const at = who.work ? `${who.place}에서 ${who.duty} 일을` : `${who.place}에서 ${who.topic} 연구를`
  const answers = [
    {
      raw: `네 저는 ${plain(at)} 했고요 그중에 불량이 반복되던 건이 제일 기억에 남습니다 처음에는 원인을 못 찾아서 한 달 정도 헤맸습니다 그래서 조건을 세 가지로 나눠서 하나씩 바꿔 보는 실험을 했고 두 번째 조건에서 차이가 나는 걸 확인했습니다`,
      refined: `저는 ${at} 했습니다. 그 가운데 불량이 반복되던 일이 가장 기억에 남습니다. 처음에는 원인을 찾지 못해 한 달쯤 헤맸습니다. 그래서 조건을 세 가지로 나눠 하나씩 바꿔 보는 실험을 했고, 두 번째 조건에서 차이가 나는 것을 확인했습니다.`,
      made: [{ text: '조건을 세 가지로 나눈 기준은 무엇이었나요?', rationale: '나눈 기준이 답변에 없음' }, { text: '차이가 난다는 것은 어떤 값으로 확인했나요?', rationale: '판단한 근거의 수치 확인' }],
    },
    {
      raw: '그때는 제가 담당자였고 일정이 두 주밖에 없어서 유관 부서 세 곳에 먼저 자료를 돌리고 회의를 잡았습니다 반대하는 쪽이 있었는데 측정한 데이터를 보여 드리고 설득했습니다',
      refined: '그때는 제가 담당자였습니다. 일정이 두 주밖에 없어 유관 부서 세 곳에 먼저 자료를 돌리고 회의를 잡았습니다. 반대하는 쪽이 있었지만 측정한 데이터를 보여 주고 설득했습니다.',
      made: [{ text: '반대한 쪽의 이유는 무엇이었나요?', rationale: '상대의 입장이 답변에 없음' }, { text: '설득에 쓴 데이터는 직접 측정한 것인가요?', rationale: '본인이 한 일인지 확인' }],
    },
    {
      raw: '결과는 불량률이 절반 정도로 줄었고요 그 뒤로는 같은 문제가 다시 나오지 않았습니다 다만 다른 라인에 적용하는 건 제가 자리를 옮긴 뒤에 진행됐습니다',
      refined: '결과로 불량률이 절반쯤으로 줄었고, 그 뒤로는 같은 문제가 다시 나오지 않았습니다. 다만 다른 라인에 적용하는 일은 제가 자리를 옮긴 뒤에 진행됐습니다.',
      made: [{ text: '불량률은 어떤 기준으로 쟀나요?', rationale: '수치의 근거 확인' }, { text: '다른 라인에 적용할 때 예상한 어려움은 무엇이었나요?', rationale: '적용 범위를 고려했는지' }],
    },
    {
      raw: '그 부분은 제가 혼자 정한 건 아니고 팀에서 같이 정했는데요 저는 두 가지 방법의 비교 자료를 만들었고 비용이 덜 드는 쪽을 제안했습니다',
      refined: '그 부분은 저 혼자 정한 것이 아니라 팀에서 함께 정했습니다. 저는 두 가지 방법의 비교 자료를 만들었고, 비용이 덜 드는 쪽을 제안했습니다.',
      made: [{ text: '본인이 제안한 근거를 조금 더 설명해 주시겠어요?', rationale: '본인의 판단이 드러나지 않음' }, { text: '고르지 않은 방법의 단점은 무엇이었나요?', rationale: '대안을 검토했는지' }],
    },
    {
      raw: '입사하게 되면 처음 석 달은 지금 쓰시는 방식부터 익히고 싶습니다 그다음에 제가 해 본 방법 중에 쓸 만한 걸 근거를 모아서 제안드리려고 합니다',
      refined: '입사하면 처음 석 달은 지금 쓰는 방식부터 익히고 싶습니다. 그다음에 제가 해 본 방법 가운데 쓸 만한 것을 근거를 모아 제안하려고 합니다.',
      made: [{ text: '지금 방식과 달라서 제안이 받아들여지지 않으면 어떻게 하시겠어요?', rationale: '조직 적응 방식 확인' }],
    },
  ]
  const ask = (i, lead = '네') => ({ speaker: 'INTERVIEWER', raw: `${lead} ${plain(roots[i].text)}`, refined: roots[i].text, q: i })
  const answer = (i, k) => ({ speaker: 'CANDIDATE', root: i, ...answers[k % answers.length] })
  const lines = []
  // 준비한 순서와 다르게 묻는 장면: 네 번째 질문을 세 번째보다 먼저 묻는다(질문은 내용으로 찾으므로 순서와 상관없이 표시된다)
  const order = roots.length >= 4 ? [0, 1, 3, 2, ...roots.slice(4).map((_, i) => i + 4)] : roots.map((_, i) => i)
  order.forEach((i, n) => {
    lines.push(n === 0 ? { ...ask(i, '네 안녕하세요 자리에 편하게 앉으시고요 먼저'), refined: `안녕하세요. 편하게 앉으세요. 먼저, ${roots[i].text}` } : { ...ask(i, n % 2 ? '네 알겠습니다 그러면' : '네 다음으로'), unsure: n === 2 })
    lines.push(answer(i, n))
    if (n === 1) {
      // 면접위원이 추천된 꼬리 질문을 누르지 않고 말로 묻는 장면 → 누르지 않아도 채택된다. 이어지는 답변에서 같은 질문의 두 번째 추천이 나온다
      lines.push({ speaker: 'INTERVIEWER', speak: true })
      lines.push({
        speaker: 'CANDIDATE', root: i,
        raw: '네 그건 제가 직접 측정한 값이고요 같은 조건으로 세 번 반복해서 평균을 냈습니다 편차는 오 퍼센트 안쪽이었습니다',
        refined: '그것은 제가 직접 측정한 값입니다. 같은 조건으로 세 번 반복해 평균을 냈고, 편차는 5% 안쪽이었습니다.',
        made: [{ text: '세 번으로 정한 이유가 있나요?', rationale: '반복 횟수의 근거' }, { text: '편차가 더 컸다면 어떻게 판단했을까요?', rationale: '기준을 스스로 세웠는지' }],
      })
    }
  })
  lines.push({ speaker: 'INTERVIEWER', raw: '네 준비한 질문은 여기까지입니다 마지막으로 하고 싶은 말씀 있으시면 해 주세요', refined: '준비한 질문은 여기까지입니다. 마지막으로 하고 싶은 말씀이 있으면 해 주세요.' })
  lines.push({ speaker: 'CANDIDATE', raw: '네 오늘 질문 주신 내용 중에 제가 수치를 정확히 못 드린 부분은 정리해서 다시 말씀드리고 싶습니다 감사합니다', refined: '오늘 질문 가운데 수치를 정확히 답하지 못한 부분은 정리해서 다시 말씀드리고 싶습니다. 감사합니다.' })
  return lines
}

export class MockRoomSocket {
  constructor(roomId, url = '') {
    this.roomId = roomId // 받은 모양 그대로(면접 방 ID. 글자 ERM… 설계 sequences.sql)
    this.wantsAudio = /[?&]audio=1/.test(url) // 이 단말이 마이크를 보내려 하는가(입장권을 받을 때 정했다)
    this.onmessage = () => {}
    this.onclose = () => {}
    this.queue = []
    this.vt = 0
    this.last = Date.now()
    this.running = false
    this.manualRole = 'AUTO'
    const ctx = mockStore.context(this.roomId)
    this.pick = Math.max(1, ctx.pick || 1)
    this.roots = ctx.questions.filter((q) => !q.parentQuestionId && q.source !== 'FOLLOW_UP').map((q) => ({ id: q.id, text: q.text }))
    this.script = buildScript(this.roots, ctx.applicant)
    // 방을 나갔다 다시 들어와도 대본이 처음부터 다시 나오지 않게, 어디까지 틀었는지를 방에 적어 둔다(목업 전용 값)
    this.memo = ctx.room.mock || (ctx.room.mock = { index: 0 })
    // 마이크는 한 사람만(2026-11-27 사용자 결정). 다른 면접위원이 맡고 있으면 4409 로 닫는다(화면이 듣기 전용으로 다시 붙는다)
    const taken = this.wantsAudio && mockStore.audioTaken(this.roomId)
    // 목업에는 화면이 하나뿐이라 붙을 때마다 Agent 의 방이 새로 열린다: 말의 번호는 1부터, 앞의 번호는 0 이하로 밀린다
    if (!taken) mockStore.reopen(this.roomId)
    this.seq = 0
    this.answerSeq = 0 // 지금 질문에 대한 마지막 답변(없으면 0). "지금 만들기"는 답변이 있어야 된다
    this.lastOffer = [] // 가장 최근에 추천한 것(말로 묻는 장면에서 쓴다)
    this.listenOnly = !this.wantsAudio
    this.ticker = setInterval(() => this.tick(), TICK)
    this.later(() => {
      if (taken) {
        this.emit({ type: 'error', code: 'AUDIO_ALREADY_CONNECTED', message: '이미 음성을 보내는 단말이 있습니다' })
        this.listenOnly = true // 맡은 사람의 자리를 비우지 않는다
        return this.close(4409)
      }
      this.emit({ type: 'ready', sttModel: 'mock-whisper', llmModel: 'mock-llm', lastSeq: this.seq, audio: !this.listenOnly })
    }, 200)
  }

  /** 흐른 시간만큼 자체 시계를 돌리고, 때가 된 일을 순서대로 한다 */
  tick() {
    const now = Date.now()
    this.vt += now - this.last
    this.last = now
    const due = this.queue.filter((j) => j.at <= this.vt).sort((a, b) => a.at - b.at)
    this.queue = this.queue.filter((j) => j.at > this.vt)
    due.forEach((j) => j.fn())
  }
  later(fn, ms) {
    this.queue.push({ at: this.vt + ms, fn })
  }
  emit(event) {
    this.onmessage(event)
  }

  /** 마이크가 켜지면(첫 오디오 프레임) 대본을 시작한다 */
  sendAudio() {
    if (this.running || this.listenOnly) return
    this.running = true
    this.next()
  }

  send(msg) {
    if (msg.type === 'role') this.manualRole = msg.value
    if (msg.type === 'ping') this.emit({ type: 'pong' })
    if (msg.type === 'question.asked') this.answerSeq = 0
    if (msg.type === 'utterance.fix') {
      mockStore.saveUtterance(this.roomId, { seq: msg.seq, speaker: msg.speaker, speakerMethod: 'MANUAL' })
      this.emit({ type: 'transcript.updated', seq: msg.seq, speaker: msg.speaker, speakerMethod: 'MANUAL' })
    }
    // "꼬리 질문 지금 만들기": 지금까지의 답변으로 바로 추천한다
    if (msg.type === 'followup.request') {
      if (!this.answerSeq) return this.emit({ type: 'error', code: 'NO_CONTEXT', message: '현재 질문이나 답변이 아직 없습니다' })
      this.later(() => this.suggest(this.answerSeq, [{ text: '방금 답변에서 본인이 직접 결정한 부분은 무엇인가요?', rationale: '요청으로 만듦' }]), 900)
    }
  }

  /** 답변에서 만든 꼬리 질문을 추천한다. 한 번에 pick 개까지 */
  suggest(basedOnSeq, made) {
    const items = made.slice(0, this.pick).map((x) => ({ id: `F-${Math.random().toString(16).slice(2, 14)}`, ...x, origin: 'LIVE', questionId: null }))
    mockStore.saveFollowUps(this.roomId, basedOnSeq, items)
    this.lastOffer = items
    this.emit({ type: 'followup.suggested', basedOnSeq, items })
  }

  /** 대본 한 문장: 받아 적기 → 다듬기 · 화자 구분 → (면접위원이면) 질문 찾기 → (지원자면) 꼬리 질문 */
  next() {
    if (!this.running) return
    if (this.memo.index >= this.script.length) return
    let line = this.script[this.memo.index++]
    let spoken = null
    if (line.speak) {
      // 가장 최근 추천 가운데 마지막 것을 말로 묻는다. 추천이 없었으면 이 줄을 건너뛴다
      spoken = this.lastOffer[this.lastOffer.length - 1] || null
      if (!spoken) return this.next()
      line = { speaker: 'INTERVIEWER', raw: `아 그리고 방금 말씀하신 것 중에 ${plain(spoken.text)}`, refined: spoken.text }
    }
    const seq = ++this.seq
    const talk = 150 * line.raw.split(' ').length
    const root = line.q !== undefined ? this.roots[line.q] : null
    const speaker = () => (this.manualRole !== 'AUTO' ? this.manualRole : line.speaker)
    // 말이 끝나면 받아 적은 그대로를 먼저 보내고, 다듬기 · 화자 구분 · 질문 찾기가 끝나면 한꺼번에 알린다
    this.later(() => this.emit({ type: 'transcript.partial', seq, text: line.raw }), talk)
    let t = talk + 1600
    this.later(() => {
      const matched = root && !line.unsure ? root.id : null
      const u = { seq, speaker: speaker(), speakerMethod: this.manualRole !== 'AUTO' ? 'FIXED_ROLE' : 'LLM', rawText: line.raw, refinedText: line.refined, startMs: seq * 20000, endMs: seq * 20000 + talk, matchedQuestionId: matched, source: 'LIVE' }
      if (matched) this.emit({ type: 'question.matched', seq, questionId: matched, similarity: 0.86 })
      else if (root) this.emit({ type: 'question.candidate', seq, questionId: root.id, similarity: 0.64 })
      else if (spoken) this.emit({ type: 'followup.matched', seq, id: spoken.id, similarity: 0.81 }) // 추천된 꼬리 질문을 말로 물었다 → 누르지 않아도 채택된다
      else if (u.speaker === 'INTERVIEWER') this.emit({ type: 'question.impromptu', seq, text: line.refined })
      this.answerSeq = u.speaker === 'INTERVIEWER' ? 0 : seq
      this.emit({ type: 'transcript.final', ...u })
      mockStore.saveUtterance(this.roomId, { ...u, speakerMethod: u.speakerMethod === 'FIXED_ROLE' ? 'CHANNEL' : u.speakerMethod })
      if (matched) mockStore.markAsked(this.roomId, matched, seq)
    }, t)
    if (line.made) {
      t += 1500
      this.later(() => this.suggest(seq, line.made), t)
    }
    this.later(() => this.next(), t + 1500)
  }

  close(code = 1000) {
    // 마이크를 맡은 단말이 나가면 다른 면접위원이 이어 받을 수 있게 비운다
    if (!this.listenOnly) mockStore.releaseAudio(this.roomId)
    this.running = false
    clearInterval(this.ticker)
    this.queue = []
    this.onclose({ code })
  }
}
