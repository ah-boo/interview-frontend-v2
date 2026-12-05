// 신입 조 준비(GroupPrepPage.vue)와 조 면접(GroupRoomPage.vue)이 같이 쓰는 것: 조와 고른 지원자의 사전 리포트 · 질문을 읽고, 지원자를 넘긴다.
// 2026-12-03 사용자 지시("준비 화면과 면접 화면의 분리")로 한 화면을 둘로 나누며 뺐다. 보고 있는 지원자는 두 화면 모두 주소의 ?applicant= 에 남긴다.
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { myApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md } from '@/lib/format.js'
import { APPLICANT_TYPE, labelOf } from '@/lib/labels.js'

/**
 * props: { season, kind, code } (주소의 값), routeName: 지원자를 넘길 때 쓰는 이 화면의 라우트 이름,
 * hooks: { onGroup(group) 조를 읽은 뒤, onSwitch(no) 다른 지원자로 넘어갈 때(내용을 읽기 전) }
 */
export function useNewGradGroup(props, routeName, hooks = {}) {
  const route = useRoute()
  const router = useRouter()
  const ui = useUi()

  const group = ref(null)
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
      const d = await myApi.newGradGroupApplicant(props.season, props.kind, props.code, no)
      if (my === seq) detail.value = d
    } catch (e) {
      if (my !== seq) return
      detailError.value = true
      ui.fail(e)
    } finally {
      if (my === seq) loadingDetail.value = false
    }
  }
  /** 다시 만들기 · 처음 질문으로의 답으로 지금 내용을 바꾼다(앞서 보낸 읽기의 답은 버린다) */
  function setDetail(d) {
    seq += 1
    detail.value = d
    loadingDetail.value = false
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

  return { group, detail, loadingDetail, detailError, applicants, currentNo, index, current, last, typeBadge, interview, questions, closed, dayLabel, params, pick, prev, next, loadDetail, setDetail }
}
