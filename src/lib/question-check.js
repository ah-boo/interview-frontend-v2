import { computed, ref } from 'vue'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { mdhm } from '@/lib/format.js'

/**
 * 지원자 · 질문 탭의 "질문 확인"에 드는 움직임을 한데 모은 것. 신입 · 경력 탭이 같이 쓴다(서로의 파일을 가져오지 않으려고 lib 에 둔다).
 * - 목록의 요약(정상 · 확인 필요 · 만드는 중), "확인 필요만" 거르기
 * - 줄의 다시 만들기, 확인 필요 모두 다시 만들기
 * - 지원자 팝업 열기 · 넘기기 · 팝업에서 다시 만들기
 * - 만드는 중인 것이 있으면 15초마다 다시 읽어 결과가 저절로 바뀌게 한다(2026-12-07: 1.5초 → 5초, 탭이 가려진 동안은 쉰다. 2026-12-16: 5초 → 15초. 사용자 결정 - 한 건을 만드는 데 수십 초가 걸리고 서버도 15초마다 접수한다)
 * - 경력만: 첨부파일의 글자 추출 확인(요약, 다시 추출, 추출 중이면 다시 읽기). api 에 reextract · reextractCheck 를 넘긴 탭에서만 쓴다
 *
 * - 2026-12-18 사용자 지시 "직무/인성 따로따로 다시 만들기": "모두 다시 만들기"는 면접 종류 하나를 골라 부른다(regenerateCheck 의 kind).
 *   그 면접 종류의 리포트를 먼저 다시 만들고 그 면접 종류의 질문을 만든다. 다른 면접 종류는 건드리지 않는다. 알림에 면접 종류 이름을 적는다
 *
 * list: 목록 응답 ref({ items, total, questionSummary }), loadList: 목록을 다시 읽는 함수, idOf: 줄 → 지원자 번호,
 * api: { detail(id), regenerate(id, interviewType?), regenerateBrief(id), regenerateCheck(startAt, interviewType), reextract?(id, seq?), reextractCheck?() } — 탭이 api/index.js 의 함수를 넘긴다
 */
/** 이 지원자는 확인이 필요한 면접 종류가 모두 "만들기 전"이다(한 번도 만든 적이 없다). 그때는 "다시 만들기"가 아니라 "질문 만들기"라고 적는다 */
export const neverMade = (a) => a.questions.filter((x) => x.check).every((x) => x.status === 'NONE')
/** 요약에서: 확인이 필요한 것이 모두 "만들기 전"이다(개수 부족 · 대체 질문 · 실패가 없다) */
export const allNeverMade = (summary) => !!summary?.byStatus?.NONE && !['SHORT', 'FALLBACK', 'FAILED'].some((k) => summary.byStatus[k])

export function useQuestionCheck({ list, loadList, idOf, api }) {
  const ui = useUi()
  const summary = computed(() => list.value.questionSummary || null)
  const attachmentSummary = computed(() => list.value.attachmentSummary || null) // 경력만. 없으면 null
  const onlyCheck = ref(false) // 확인이 필요한 지원자만 보기
  const busy = ref(false)
  const openId = ref('') // 팝업에 띄운 지원자
  const detail = ref(null)

  const fail = (e) => ui.fail(e)
  // 2026-12-07: 목록과 열린 지원자를 차례로가 아니라 함께 읽는다
  async function refresh() {
    const id = openId.value
    const [, d] = await Promise.all([loadList(), id ? api.detail(id) : null])
    // 기다리는 동안 다른 지원자로 넘겼으면 늦게 온 답으로 덮지 않는다
    if (id && openId.value === id) detail.value = d
  }

  // 고른 것을 "질문 n개 · 꼬리 질문 m개"로(꼬리 질문은 "질문 id#f순번". 질문을 함께 고른 꼬리 질문은 세지 않는다)
  const splitPicks = (ids) => {
    const mains = ids.filter((k) => !k.includes('#f'))
    return { mains, follows: ids.filter((k) => k.includes('#f') && !mains.includes(k.split('#f')[0])) }
  }
  const pickedWhat = (ids) => {
    const { mains, follows } = splitPicks(ids)
    return [mains.length ? `질문 ${mains.length}개` : '', follows.length ? `꼬리 질문 ${follows.length}개` : ''].filter(Boolean).join(' · ')
  }
  // 마지막으로 건 고른 질문 다시 만들기(끝났을 때 무엇을 골랐는지 알리려고. 2026-12-10 점검 L1 · L5). 팝업을 다시 열면 지운다
  let lastPicks = null
  /** 고른 질문 다시 만들기가 끝났을 때: 고른 것 가운데 새로 만들지 못한 것(Agent 가 모자라게 준 것)이 있으면 함께 알린다 */
  function partialDoneToast() {
    const s = lastPicks?.id === openId.value ? detail.value.interviews.find((x) => x.interviewType === lastPicks.interviewType) : null
    if (!s) return ui.toast('고른 질문을 다시 만들었습니다. 고르지 않은 질문과 사전 리포트는 그대로입니다.', 'ok')
    const { mains, follows } = splitPicks(lastPicks.questionIds)
    const missedMains = Math.max(0, mains.length - s.questions.filter((q) => q.regenerated).length)
    const missedFollows = follows.filter((k) => {
      const [qid, i] = k.split('#f')
      const q = s.questions.find((x) => String(x.id) === qid)
      return !q || !q.followRegenerated?.[Number(i)]
    }).length
    const what = pickedWhat(lastPicks.questionIds)
    lastPicks = null
    const missed = [missedMains ? `질문 ${missedMains}개` : '', missedFollows ? `꼬리 질문 ${missedFollows}개` : ''].filter(Boolean).join(' · ')
    if (missed) ui.toast(`고른 ${what}를 다시 만들었지만 ${missed}는 만들지 못해 그대로 둡니다. 다시 골라 만들어 주세요.`, 'bad')
    else ui.toast(`고른 ${what}를 다시 만들었습니다. 고르지 않은 것과 사전 리포트는 그대로입니다.`, 'ok')
  }

  // 만드는 중 · 추출 중이 끝나면 한 번씩 알린다
  const was = { question: false, extract: false, brief: false, partial: false }
  // 고른 질문만 다시 만드는 중(2026-12-09. 서버가 기다리지 않는다): 열린 지원자의 면접 종류 가운데 하나라도
  const partialRunning = () => !!detail.value?.interviews.some((x) => x.partialRunning)
  // 마지막으로 건 질문 만들기가 사전 리포트도 함께 만드는가(줄 · 한꺼번에는 그렇다고 알리고, 팝업의 "질문 만들기" · "질문 다시 만들기"는 질문만. 2026-12-09)
  let questionWithBrief = true
  // 마지막으로 건 "모두 다시 만들기"의 면접 종류 이름(끝났을 때 알림에 적는다. 2026-12-18). 다른 만들기를 걸면 지운다
  let bulkKindName = ''
  // 열린 지원자의 질문을 만드는 중(고른 질문만 다시 만들기는 빼다)
  const detailQuestionRunning = () => !!detail.value?.interviews.some((x) => x.status === 'RUNNING' || x.status === 'RETRY')
  // 사전 리포트만 다시 만드는 중: 열린 지원자의 질문을 만드는 중이 아닐 때(2026-12-09). 시즌의 다른 지원자가 질문을 만드는 것과는 상관없다(2026-12-10. 점검 M2)
  const briefRunning = () => ['RUNNING', 'PENDING', 'RETRY'].includes(detail.value?.briefInfo?.status) && !detailQuestionRunning()
  // 목록의 "만드는 중" 수는 고른 질문만 다시 만드는 지원자도 센다(서버). 열린 지원자가 그것뿐이면 빼다: 끝날 때 "질문과 사전 리포트를 만들었습니다"가 겹쳐 뜨지 않게(점검 M2)
  const ownPartialOnly = () => partialRunning() && !detailQuestionRunning()
  // 신입의 "사전 리포트 · 질문 n명 만들기"는 한 명씩 차례로 접수해, 앞 사람이 끝나고 다음 사람을 접수하기 전에는 만드는 중이 0명일 수 있다.
  // 차례로 만드는 중(briefSummary.filling)이면 계속 읽고, 다 끝났을 때 한 번만 알린다(2026-12-16 점검)
  const filling = () => !!list.value?.briefSummary?.filling
  const questionRunning = () => (summary.value?.running || 0) - (ownPartialOnly() ? 1 : 0) > 0 || detailQuestionRunning() || filling()
  const extractRunning = () => (attachmentSummary.value?.running || 0) > 0 || !!detail.value?.attachments?.some((x) => x.status === 'RUNNING')
  usePolling(async () => {
    await refresh()
    const q = questionRunning()
    const x = extractRunning()
    const pr = partialRunning()
    if (was.partial && !pr && detail.value) {
      if (detail.value.interviews.some((x) => x.status === 'FAILED' && x.showingPrevious)) ui.toast('고른 질문을 다시 만들지 못했습니다. 앞의 질문을 그대로 둡니다. 잠시 뒤에 다시 해 주세요.', 'bad')
      else partialDoneToast()
    }
    was.partial = pr
    const br = briefRunning()
    if (was.brief && !br) {
      if (detail.value?.briefInfo?.status === 'FAILED') ui.toast('사전 리포트를 다시 만들지 못했습니다. 잠시 뒤에 다시 해 주세요.', 'bad')
      else ui.toast('사전 리포트를 다시 만들었습니다. 질문은 그대로입니다.', 'ok')
    }
    was.brief = br
    const made = bulkKindName ? `${bulkKindName} 리포트와 질문을` : questionWithBrief ? '질문과 사전 리포트를' : '질문을'
    if (was.question && !q) bulkKindName = ''
    if (was.question && !q) ui.toast(summary.value?.check ? `${made} 만들었습니다. 확인이 필요한 지원자가 ${summary.value.check}명 남았습니다.` : `${made} 만들었습니다. 모든 지원자의 질문이 정상입니다.`, 'ok')
    if (was.extract && !x) ui.toast(attachmentSummary.value?.check ? `첨부파일을 다시 추출했습니다. 확인이 필요한 지원자가 ${attachmentSummary.value.check}명 남았습니다.` : '첨부파일을 다시 추출했습니다. 모든 첨부파일이 정상입니다.', 'ok')
    was.question = q
    was.extract = x
  }, { interval: 15000, pauseHidden: true, when: () => was.question || was.extract || was.brief || was.partial || questionRunning() || extractRunning() || briefRunning() || partialRunning() })

  // kind: 끝났을 때 "다 만들었습니다"를 알릴 것('question' | 'extract'). 접수만 하고 돌지 않는 일(예약)은 'none'.
  // rethrow: 실패를 알린 뒤 부른 쪽에도 던진다(창을 닫지 않게)
  async function run(fn, kind = 'question', rethrow = false) {
    if (busy.value) return
    busy.value = true
    try {
      await fn()
      was[kind] = true
      await refresh()
    } catch (e) {
      fail(e)
      if (rethrow) throw e
    } finally {
      busy.value = false
    }
  }
  /** 줄의 "다시 만들기": 그 지원자의 확인이 필요한 면접 종류 모두 */
  const regenerateRow = (a) => run(async () => {
    questionWithBrief = true
    bulkKindName = ''
    await api.regenerate(idOf(a))
    ui.toast(`${a.name} 지원자의 질문과 사전 리포트를 ${neverMade(a) ? '' : '다시 '}만들기 시작했습니다.`)
  })
  /** 팝업의 "질문 만들기" · "질문 다시 만들기": 보고 있는 면접 종류. 배열로 주면 그 면접 종류들을 차례로 접수한다(처음 만들 때 질문이 없는 다른 면접 종류도 같이). 사전 리포트는 그대로다 */
  const regenerateOne = (interviewType) => run(async () => {
    questionWithBrief = false
    bulkKindName = ''
    const id = openId.value
    for (const t of Array.isArray(interviewType) ? interviewType : [interviewType]) {
      const d = await api.regenerate(id, t)
      if (openId.value === id) detail.value = d
    }
  })
  /** 팝업의 "고른 질문 다시 만들기": 보고 있는 면접 종류에서 고른 질문만(API 명세 10.3 · 11.3). 2026-12-09: 서버가 접수만 하고 돌려준다(partialRunning). 끝나면 위의 다시 읽기가 알린다 */
  const regeneratePicked = ({ interviewType, questionIds }) => run(async () => {
    const id = openId.value
    try {
      const d = await api.regenerate(id, interviewType, questionIds)
      if (openId.value === id) detail.value = d
      lastPicks = { id, interviewType, questionIds: [...questionIds] }
      ui.toast(`고른 ${pickedWhat(questionIds)}를 다시 만들기 시작했습니다. 끝나면 저절로 바뀝니다.`)
    } catch (e) {
      // 그 사이 질문이 바뀌었으면 새로 읽는다
      if (e?.code === 'QUESTION_CHANGED') await refresh()
      throw e
    }
  }, 'partial')
  /** 팝업의 "사전 리포트 다시 만들기": 사전 리포트만 새로 만든다. 질문은 그대로다(API 명세 10.3 · 11.3. 2026-12-09) */
  const regenerateBrief = () => run(async () => {
    const id = openId.value
    const d = await api.regenerateBrief(id)
    if (openId.value === id) detail.value = d
  }, 'brief')
  /** 제목 줄의 "질문 n명 다시 만들기"(확인이 필요한 지원자 모두) */
  // startAt("HH:mm". 신입만): 주면 지금 만들지 않고 그 시각으로 예약한다. 실패하면 던진다(창이 닫히지 않게)
  // kind({ interviewType, name, byStatus }. 2026-12-18): 그 면접 종류만. 그 면접 종류의 리포트를 먼저 다시 만들고 질문을 만든다(다른 면접 종류는 그대로). 주지 않으면 앞과 같이 모든 면접 종류
  const regenerateCheck = (startAt, kind = null) => run(async () => {
    const again = allNeverMade(kind || summary.value) ? '' : '다시 '
    const at = typeof startAt === 'string' ? startAt : ''
    questionWithBrief = true
    const r = await api.regenerateCheck(at, kind?.interviewType || '')
    if (!kind) {
      bulkKindName = ''
      if (r.startAt) ui.toast(`확인이 필요한 지원자 ${r.applicants}명의 질문 ${r.sets}건을 ${mdhm(r.startAt)}부터 ${again}만들도록 예약했습니다.`, 'ok')
      else ui.toast(`확인이 필요한 지원자 ${r.applicants}명의 질문 ${r.sets}건과 사전 리포트를 차례로 ${again}만들기 시작했습니다.`)
      return
    }
    if (r.startAt) ui.toast(`${kind.name}: 지원자 ${r.applicants}명의 리포트와 질문을 ${mdhm(r.startAt)}부터 ${again}만들도록 예약했습니다. 다른 면접 종류는 그대로 둡니다.`, 'ok')
    else {
      bulkKindName = kind.name
      ui.toast(`${kind.name}: 지원자 ${r.applicants}명의 리포트와 질문을 차례로 ${again}만들기 시작했습니다. 다른 면접 종류는 그대로 둡니다.`)
    }
  }, typeof startAt === 'string' && startAt ? 'none' : 'question', true)

  /** 팝업의 "다시 추출": 그 파일 하나(정상이어도) */
  const reextractOne = (seq) => run(async () => {
    const id = openId.value
    const d = await api.reextract(id, seq)
    if (openId.value === id) detail.value = d
  }, 'extract')
  /** 제목 줄의 "첨부파일 n명 다시 추출" */
  const reextractCheck = () => run(async () => {
    const r = await api.reextractCheck()
    ui.toast(`확인이 필요한 지원자 ${r.applicants}명의 첨부파일 ${r.files}개를 다시 추출하기 시작했습니다.`)
  }, 'extract')

  // ---- 지원자 팝업 ----
  const openIndex = computed(() => list.value.items.findIndex((a) => idOf(a) === openId.value))
  async function open(a) {
    const id = idOf(a)
    openId.value = id
    detail.value = null
    was.partial = false // 다른 지원자의 끝남을 알리지 않는다
    lastPicks = null
    try {
      const d = await api.detail(id)
      if (openId.value === id) detail.value = d
    } catch (e) {
      // 늦게 실패한 앞 요청이 지금 보고 있는 팝업을 닫지 않게 한다
      if (openId.value !== id) return
      // 로그인 시간이 지났으면 로그인 화면으로 가는 중이다(stores/auth.js). 여기서 창을 닫아 주소를 바꾸면 돌아올 주소를 잃는다
      if (e?.status === 401) return
      fail(e)
      openId.value = ''
    }
  }
  const close = () => {
    openId.value = ''
    detail.value = null
  }
  const step = (d) => {
    const next = list.value.items[openIndex.value + d]
    if (next) open(next)
  }

  return { summary, attachmentSummary, onlyCheck, busy, openId, detail, openIndex, open, close, prev: () => step(-1), next: () => step(1), regenerateRow, regenerateOne, regeneratePicked, regenerateBrief, regenerateCheck, reextractOne, reextractCheck }
}
