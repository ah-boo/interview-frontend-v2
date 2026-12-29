// 모의 Agent 소켓. 실제 WebSocket과 같은 이벤트(API 명세 3장)를 대본대로 내보낸다.
// 마이크 오디오는 받기만 하고 버린다. "말하고 있다"는 것만 흉내 낸다.
//
// 가져온 곳: 개발팀 interview-frontend 의 mocks/socket.js.
// 바꾼 것:
//   - 대본을 정해 둔 글(주문 처리 시스템 이야기)이 아니라 그 면접의 준비된 질문과 지원자의 견본 값(회사 · 직무 · 연구 주제)으로 만든다(아래 buildScript).
//   - 꼬리 질문 추천을 기존 목업의 규칙대로 한다: 답변이 끝나면 그 질문의 예상 꼬리 질문 가운데 아직 묻지도 추천하지도 않은 것(미리 만든 질문)과
//     방금 답변에서 만든 것(답변에서 만듦)을 섞어 한 번에 pick 개까지, 같은 질문에는 자동으로 max 번까지 추천한다. "꼬리 질문 지금 만들기"는 max 와 상관없다.
//   - 시연용 설명 띠(멈춤 · 배속)를 가져오지 않아 자체 시계의 멈춤 · 배속이 없다.
import { mockStore } from './server.js'

const TICK = 50
const plain = (s) => s.replace(/[?.!,]/g, '').replace(/\s+/g, ' ').trim()

/**
 * 시연 대본. roots: 준비된 질문 [{ id, text }], who: 지원자의 견본 값 { place(회사 또는 연구 기관), duty(직무), topic(연구 주제), work(근무경력이 있는가) }
 * 줄: { speaker, raw(받아 적은 그대로), refined(다듬은 글), q(면접위원이 물은 준비된 질문의 순번), root(그 답변이 어느 질문의 답인가), made[답변에서 만든 꼬리 질문], speak(앞의 추천을 말로 묻는다) }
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
    lines.push(n === 0 ? { ...ask(i, '네 안녕하세요 자리에 편하게 앉으시고요 먼저'), refined: `안녕하세요. 편하게 앉으세요. 먼저, ${roots[i].text}` } : ask(i, n % 2 ? '네 알겠습니다 그러면' : '네 다음으로'))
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
    this.max = ctx.max
    // 준비된 질문과 그 예상 꼬리 질문
    this.roots = ctx.questions.filter((q) => !q.parentQuestionId && q.source !== 'FOLLOW_UP').map((q) => ({ id: q.id, text: q.text, expected: ctx.questions.filter((x) => x.parentQuestionId === q.id).map((x) => ({ id: x.id, text: x.text })) }))
    this.script = buildScript(this.roots, ctx.applicant)
    // 방을 나갔다 다시 들어와도 대본이 처음부터 다시 나오지 않게, 어디까지 틀었는지를 방에 적어 둔다(목업 전용 값)
    this.memo = ctx.room.mock || (ctx.room.mock = { index: 0, autoCount: new Map() })
    this.seq = mockStore.lastSeq(this.roomId)
    this.offered = new Set(ctx.room.followUps.map((f) => f.preparedQuestionId).filter(Boolean)) // 이미 추천한 예상 꼬리 질문
    this.currentRoot = null
    this.lastOffer = [] // 가장 최근에 추천한 것(말로 묻는 장면에서 쓴다)
    // 마이크는 한 사람만(2026-11-27 사용자 결정). 마이크를 보내지 않는 단말이거나 다른 면접위원이 맡고 있으면 듣기 전용이다: 오디오를 받지 않는다(대본을 틀지 않는다)
    const taken = mockStore.audioTaken(this.roomId)
    this.listenOnly = !this.wantsAudio || taken
    this.ticker = setInterval(() => this.tick(), TICK)
    this.later(() => {
      this.emit({ type: 'ready', roomId: this.roomId, audio: !this.listenOnly, sttModel: 'mock-whisper', llmModel: 'mock-llm', lastSeq: this.seq })
      this.emit({ type: 'status', stt: 'OK', llm: 'OK', queueDepth: 0, audioConnected: this.audioOn() })
      if (this.wantsAudio && taken) this.emit({ type: 'error', code: 'AUDIO_ALREADY_CONNECTED', message: '다른 단말이 마이크를 보내고 있습니다.' })
    }, 200)
    // 듣기 전용 단말: 마이크 단말의 연결이 끊기거나 다시 붙으면 알린다(실제 Agent 의 status.audioConnected)
    this.lastAudioOn = null
    this.watcher = setInterval(() => {
      if (!this.listenOnly) return
      const on = this.audioOn()
      if (on !== this.lastAudioOn) this.emit({ type: 'status', audioConnected: on })
      this.lastAudioOn = on
    }, 1000)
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
    if (msg.type === 'role') this.manualRole = msg.role
    if (msg.type === 'ping') this.emit({ type: 'pong' })
    if (msg.type === 'question.asked' && !this.listenOnly) {
      const root = this.roots.find((x) => x.id === msg.questionId)
      if (root) {
        this.currentRoot = root
        this.suggestPrepared(this.seq, root)
      }
    }
    if (msg.type === 'utterance.fix') {
      mockStore.saveUtterance(this.roomId, { seq: msg.seq, speaker: msg.speaker, speakerMethod: 'MANUAL' })
      this.emit({ type: 'transcript.updated', seq: msg.seq, speaker: msg.speaker, speakerMethod: 'MANUAL' })
    }
    // "꼬리 질문 지금 만들기": 자동 추천 횟수와 상관없이 지금 질문에 대해 바로 추천한다
    if (msg.type === 'followup.request') {
      this.later(() => this.suggest(this.seq, this.currentRoot, [{ text: '방금 답변에서 본인이 직접 결정한 부분은 무엇인가요?', rationale: '요청으로 만듦' }], false), 900)
    }
  }

  /**
   * 준비된 질문이 물어졌다(말로 맞았거나 화면에서 눌렀다): 그 질문의 예상 꼬리 질문 가운데 아직 묻지도 추천하지도 않은 것을
   * 미리 만든 추천으로 한꺼번에 보낸다(API 명세 3.2. id 는 p-<예상 꼬리 질문 id>, 한 방에서 한 번만, 추천 수는 걸지 않는다).
   */
  suggestPrepared(basedOnSeq, root) {
    const asked = new Set(mockStore.context(this.roomId).questions.filter((q) => q.asked).map((q) => q.id))
    const items = root.expected.filter((x) => !this.offered.has(x.id) && !asked.has(x.id))
      .map((x) => ({ id: `p-${x.id}`, text: x.text, rationale: '', origin: 'PREPARED', preparedQuestionId: x.id }))
    if (!items.length) return
    items.forEach((x) => this.offered.add(x.preparedQuestionId))
    mockStore.saveFollowUps(this.roomId, basedOnSeq, items)
    this.lastOffer = items
    this.emit({ type: 'followup.suggested', basedOnSeq, items })
  }

  /** 답변에서 만든 꼬리 질문을 추천한다. 한 번에 pick 개까지. auto 면 같은 질문에 max 번까지만 한다. */
  suggest(basedOnSeq, root, made, auto = true) {
    if (auto && root) {
      const done = this.memo.autoCount.get(root.id) || 0
      if (done >= this.max) return
      this.memo.autoCount.set(root.id, done + 1)
    }
    const list = made.map((x) => ({ ...x, origin: 'ANSWER' })).slice(0, this.pick)
    if (!list.length) return
    // id 는 Agent 와 같은 꼴 f-<기준 발화>-<번호>. 같은 발화에서 두 번 추천하면(지금 만들기) 번호를 이어 매긴다
    const counts = this.memo.followCount || (this.memo.followCount = new Map())
    const from = counts.get(basedOnSeq) || 0
    counts.set(basedOnSeq, from + list.length)
    const items = list.map((x, i) => ({ id: `f-${basedOnSeq}-${from + i + 1}`, ...x }))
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
    const words = line.raw.split(' ')
    const step = 150
    // 부분 전사: 낱말이 조금씩 늘어난다
    words.forEach((_, i) => {
      if (i % 3 === 2 || i === words.length - 1) {
        this.later(() => this.emit({ type: 'transcript.partial', seq, text: words.slice(0, i + 1).join(' ') }), step * (i + 1))
      }
    })
    const talk = step * words.length
    let t = talk + 900
    const root = line.q !== undefined ? this.roots[line.q] : null
    this.later(() => {
      const speaker = this.manualRole !== 'AUTO' ? this.manualRole : line.speaker
      const method = this.manualRole !== 'AUTO' ? 'MANUAL' : root ? 'QUESTION_MATCH' : 'LLM'
      const u = { seq, speaker, speakerMethod: method, rawText: line.raw, refinedText: line.refined, startMs: seq * 20000, endMs: seq * 20000 + talk, matchedQuestionId: null, source: 'LIVE' }
      if (root) {
        u.matchedQuestionId = root.id
        mockStore.markAsked(this.roomId, root.id, seq)
        this.currentRoot = root
      }
      mockStore.saveUtterance(this.roomId, u)
      this.emit({ type: 'transcript.final', ...u })
    }, t)
    if (root) {
      t += 700
      this.later(() => {
        this.emit({ type: 'question.matched', seq, questionId: root.id, similarity: 0.86 })
        this.suggestPrepared(seq, root)
      }, t)
    }
    if (spoken) {
      // 추천된 꼬리 질문을 말로 물었다 → 누르지 않아도 채택된다
      t += 700
      this.later(() => this.emit({ type: 'followup.matched', seq, id: spoken.id, similarity: 0.81 }), t)
    }
    if (line.made) {
      t += 1500
      this.later(() => this.suggest(seq, line.root !== undefined ? this.roots[line.root] : this.currentRoot, line.made), t)
    }
    this.later(() => this.next(), t + 1500)
  }

  /** 마이크를 맡은 단말이 있는가(이 단말이 마이크를 보내면 늘 있다) */
  audioOn() {
    return !this.listenOnly || mockStore.audioOn(this.roomId)
  }

  close() {
    // 마이크를 맡은 단말이 나가면 다른 면접위원이 이어 받을 수 있게 비운다
    if (!this.listenOnly) mockStore.releaseAudio(this.roomId)
    this.running = false
    clearInterval(this.ticker)
    clearInterval(this.watcher)
    this.queue = []
    this.onclose({ code: 1000 })
  }
}
