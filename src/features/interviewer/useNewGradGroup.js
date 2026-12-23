// 신입 조 화면(GroupRoomPage.vue)의 데이터: 조와 고른 지원자의 사전 리포트 · 질문을 읽고, 지원자를 넘긴다. 조 화면으로 들어가는 길(groupTo · enterGroup)도 여기에 둔다.
// 2026-12-03 에 조 준비 · 조 면접 두 화면으로 나누며 뺐고, 2026-12-20 에 두 화면을 다시 하나로 합쳤다(GroupRoomPage.vue 맨 위). 보고 있는 지원자는 주소의 ?applicant= 에 남긴다.
// 질문 스타일(2026-12-15 C-5. 12/14 설계 6-4): 고른 질문 스타일은 DB 에 두지 않고 이 브라우저(localStorage)에 기억한다. 모든 조 · 지원자에 같이 쓴다.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { myApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md } from '@/lib/format.js'
import { handFloat, openFloatWindow } from '@/lib/floatWindow.js'
import { APPLICANT_TYPE, labelOf } from '@/lib/labels.js'

/** 조 화면의 주소. g 는 내 조 목록의 한 줄({ seasonId, interviewType, groupCode }). 지원자를 주면 그 지원자부터 보인다 */
export const groupTo = (g, applicantNo) => ({ name: 'group-room', params: { season: String(g.seasonId), kind: g.interviewType, code: g.groupCode }, query: applicantNo ? { applicant: applicantNo } : {} })
/**
 * 조 면접 입장(면접 당일의 파란 단추. 2026-12-20): 누른 이 자리에서 질문 창을 띄워 조 화면에 넘긴다.
 * 창은 누른 자리에서 띄워야 브라우저가 막지 않는다(lib/floatWindow.js 의 handFloat → 조 화면의 takeFloat).
 * 팝업이 막혀 띄우지 못해도 조 화면으로는 간다(거기서 "질문 창 띄우기"를 다시 누를 수 있다).
 */
export async function enterGroup(router, ui, g) {
  const f = await openFloatWindow({ title: `${g.groupCode} 조 면접 질문` })
  if (f) handFloat(f)
  else ui.toast('질문 창을 띄우지 못했습니다. 주소창에서 팝업 차단을 풀고 조 면접 화면의 ‘질문 창 띄우기’를 눌러 주세요.', 'bad')
  router.push(groupTo(g))
}

/**
 * props: { season, kind, code } (주소의 값), routeName: 지원자를 넘길 때 쓰는 이 화면의 라우트 이름,
 * hooks: { onGroup(group) 조를 읽은 뒤, onSwitch(no) 다른 지원자로 넘어갈 때(내용을 읽기 전) }
 */
export function useNewGradGroup(props, routeName, hooks = {}) {
  const route = useRoute()
  const router = useRouter()
  const ui = useUi()

  const group = ref(null)
  const personaId = ref(readPersona()) // 고른 질문 스타일(기본이면 null)
  const detail = ref(null) // 고른 지원자의 { applicant, brief, interviews }
  const loadingDetail = ref(false)
  const detailError = ref(false) // 고른 지원자의 사전 리포트와 질문을 읽지 못했다

  const dayLabel = (d) => (d ? md(`${d}T00:00:00`) : '날짜 없음')
  const params = () => ({ season: props.season, kind: props.kind, code: props.code })
  const applicants = computed(() => group.value?.applicants || [])
  // 보고 있는 지원자: 주소의 ?applicant=. 없거나 이 조의 사람이 아니면 첫 번째 지원자
  const currentNo = computed(() => {
    const q = String(route.query.applicant || '')
    return applicants.value.some((a) => a.applicantNo === q) ? q : applicants.value[0]?.applicantNo || ''
  })
  const index = computed(() => applicants.value.findIndex((a) => a.applicantNo === currentNo.value))
  const current = computed(() => applicants.value[index.value] || null)
  const last = computed(() => index.value === applicants.value.length - 1)
  // 지금 지원자의 유형 이름(읽어 온 내용이 지금 지원자의 것일 때만)
  const typeBadge = computed(() => (detail.value?.applicant.applicantNo === currentNo.value ? labelOf(APPLICANT_TYPE, detail.value.applicant.applicantType) : ''))
  // 그 조의 면접 종류의 질문(2026-12-03부터 조는 면접 종류마다 따로라 하나뿐이다)
  const interview = computed(() => detail.value?.interviews.find((x) => x.interviewType === props.kind) || detail.value?.interviews[0] || null)
  const questions = computed(() => interview.value?.questions || [])
  // 고를 수 있는 질문 스타일(기본 질문이 없으면 빈 배열). 다시 읽는 동안은 앞의 것을 두어 선택 상자가 사라졌다 나타나지 않게 한다
  const chips = ref([])
  watch(detail, (d) => d && (chips.value = interview.value?.personas || []))
  const closed = computed(() => !!group.value?.locked) // 면접일이 지난 조: 볼 수만 있다

  const pick = (no) => no !== currentNo.value && router.replace({ name: routeName, params: params(), query: { applicant: no } })
  const prev = () => index.value > 0 && pick(applicants.value[index.value - 1].applicantNo)
  // 마지막 지원자에서 누르면 첫 번째 지원자로 돌아간다(2026-11-27 사용자 지시)
  const next = () => applicants.value.length > 1 && pick(applicants.value[(index.value + 1) % applicants.value.length].applicantNo)

  // 지원자를 빠르게 넘기면 응답이 뒤바뀌어 올 수 있다. 마지막에 부른 요청의 답만 쓰고, 넘길 때 앞 지원자의 내용을 먼저 비운다
  let seq = 0
  async function loadDetail() {
    const no = currentNo.value
    if (!no) return
    const my = ++seq
    detail.value = null
    detailError.value = false
    loadingDetail.value = true
    try {
      const d = await myApi.newGradGroupApplicant(props.season, props.kind, props.code, no, personaId.value)
      if (my === seq) detail.value = d
    } catch (e) {
      if (my !== seq) return
      // 기억해 둔 질문 스타일을 그 사이 지웠거나 끄면 기본으로 돌아가 다시 읽는다
      if (personaId.value && ['PERSONA_NOT_FOUND', 'PERSONA_NOT_AVAILABLE'].includes(e?.code)) {
        pickPersona(null)
        return
      }
      detailError.value = true
      ui.fail(e)
    } finally {
      if (my === seq) loadingDetail.value = false
    }
  }
  /** 질문 스타일을 고른다: 기억해 두고 지금 지원자를 그 질문 스타일의 질문으로 다시 읽는다 */
  function pickPersona(id) {
    personaId.value = id || null
    savePersona(personaId.value)
    loadDetail()
  }
  async function init() {
    group.value = null
    detail.value = null
    try {
      group.value = await myApi.newGradGroup(props.season, props.kind, props.code)
      hooks.onGroup?.(group.value)
      await loadDetail()
    } catch (e) {
      // 내가 들어가는 조가 아니면 목록으로 돌아간다
      ui.fail(e)
      router.replace({ name: 'iv-newgrad' })
    }
  }
  onMounted(init)
  // 주소의 조가 바뀌면(같은 화면에서 다른 조로) 처음부터 다시 읽는다
  watch(() => `${props.season}:${props.kind}:${props.code}`, init)
  watch(currentNo, (no, old) => {
    if (group.value && no && no !== old) {
      hooks.onSwitch?.(no)
      loadDetail()
    }
  })

  return { group, detail, loadingDetail, detailError, applicants, currentNo, index, current, last, typeBadge, interview, questions, chips, personaId, closed, dayLabel, params, pick, prev, next, loadDetail, pickPersona }
}

const PERSONA_KEY = 'iv-new-grad-persona'
function readPersona() {
  try {
    return window.localStorage.getItem(PERSONA_KEY) || null
  } catch {
    return null
  }
}
function savePersona(id) {
  try {
    if (id) window.localStorage.setItem(PERSONA_KEY, id)
    else window.localStorage.removeItem(PERSONA_KEY)
  } catch {
    // 저장소를 쓸 수 없으면 이 화면에서만 기억한다
  }
}
