<script setup>
// 2026-12-18 사용자 지시 "면접방에서 어떤 면접위원이 참여했는지": 고른 조의 면접위원 이름 옆에 참석 표시(체크. 도움말 "참석")를 붙인다. 열을 더하지 않는다.
//   값은 조 응답의 interviewers[].attended(API 명세 10.2. 면접일에 그 조의 면접 화면에 들어왔는가). 거짓은 "아직"이라 아무것도 붙이지 않는다. 고칠 수 있는 조는 GroupEditor 가 같은 표시를 그린다.
// 신입 > 면접 일정: 엑셀 파일 2개(지원자 일정, 면접위원)를 올리고, 두 파일을 평가위원조로 이어 본다.
//  - 지원자 일정 파일: 번호, 이름, 접수번호, 부문, 직군, 전공계열, 평가위원조, 평가조(그 조 안의 순번), 면접일자, 시간(오전/오후)
//    (시간 = 오전 · 오후는 조가 아니라 지원자마다의 값이다. 저장하고 엑셀로 돌려주기만 하고 화면에는 내지 않는다. 2026-11-27 사용자 지시)
//  - 면접위원 파일: 번호, 평가위원조, 평가위원번호, 평가위원아이디, 구분, 사번, 이름, 생년월일, 회사명, 부서명, 직급명, 최종로그아웃, 마감여부, 녹스아이디
//    (직급명 칸은 읽지 않고 화면에도 내지 않는다. 2026-11-27 사용자 지시)
// 보기는 넷이다(2026-11-27 사용자 결정으로 셋, 2026-12-03 사용자 지시로 "달력"을 현황판 옆에 더함). 고른 보기는 주소의 ?view= 에 남긴다(없으면 목록).
//   - 목록(메일함 형태. 2026-11-26 사용자 결정. idea 브랜치의 배치판 A안에서 형태만 가져옴): 맨 위 날짜 띠 → 왼쪽 조 목록 → 오른쪽에 고른 조(면접위원이 위, 지원자가 아래).
//     **여기서 바로 고친다**(GroupEditor.vue. "고치기"로 들어가는 단계가 없다). 면접 당일의 조도 고칠 수 있고, 면접일이 지난 조는 보기만 한다.
//   - 카드(ScheduleCards.vue): 고른 날의 조를 카드로. 보기만 한다.
//   - 현황판(ScheduleBoard.vue): 면접일 × 조 번호의 표로 전체를. 보기만 한다.
//   - 달력(ScheduleCalendar.vue): 월 달력에 날마다 지원자 수 · 조 수, 오른쪽에 고른 날의 조. 보기만 한다. 비교용 "이전 · 달력" 화면의 모양을 가져왔다.
// 2026-12-03 사용자 지시: 머리의 "현재 · 이전 · 방 배치 · 이전 · 달력" 고르기와 비교용 이전 화면 둘(legacy/)을 지웠다.
// 조가 없는 지원자(지원자 목록에는 있는데 어느 조에도 없다)는 날짜 띠 끝의 "조 없음"에서 따로 보고, 거기서 조에 넣을 수 있다.
// 전체 또는 하루를 올리는 양식과 같은 엑셀로 내려받을 수 있다(ScheduleExportDialog.vue).
// [디자인 시안 2026-11-29] 위쪽 숫자에서 확인이 필요한 두 가지(확인 필요한 조, 조가 없는 지원자)만 크게 두고 나머지는 작은 한 줄로 낮췄다. 조 목록의 확인 필요한 조에는 까닭을 글로 적고, 고른 조는 왼쪽 세로선으로 표시한다. 날짜 띠에 오늘을 적었다. 동작과 데이터는 그대로다.
// 끌어다 놓아 고치기, 조의 날짜 바꾸기, 조 만들기 · 지우기, "다음 문제로"는 넣지 않았다.
// 2026-11-29 사용자 지시: 일정을 읽지 못했으면 "등록된 면접 일정이 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
// 2026-12-03 사용자 결정 "1번으로 수정하자": 일정 파일을 면접 종류(임원면접 · 기술면접, 둘로 고정)마다 두 개씩, 모두 넷으로 올린다(ScheduleUploadDialog.vue).
//   면접 종류는 파일을 넣은 칸이 정하고, 조는 면접 종류마다 따로다(인성 A1과 직무 A1은 다른 조). 맨 위의 "면접 종류"에서 하나를 고르면
//   아래의 숫자 · 파일 줄 · 날짜 띠 · 조 · 보기 넷 · 엑셀 내려받기가 모두 그 면접 종류의 것이 된다. 고른 면접 종류는 주소의 ?kind= 에 남긴다.
// 2026-12-03 사용자 요청 "면접 종류도 전체, 인성, 직무로 나눠서 전체로 볼 수 있게도 하자": 면접 종류 고르기에 "전체"를 맨 앞에 두고 처음에 고른다(?kind= 가 없으면 전체).
//   전체에서는 두 면접 종류의 조가 함께 나오고 조 이름 앞에 면접 종류를 짧게 붙인다(인성 A1 · 직무 A1). 조는 "면접 종류 + 평가위원조"의 열쇠로 고른다(schedule-kind.js).
//   목록 보기에서 고치는 것도 그대로 된다. 조가 없는 지원자는 면접 종류마다 따져 "조가 없는 면접"을 함께 보여 주고, 넣을 조는 그 면접 종류의 조에서 고른다.
// 2026-12-03 사용자 지시: 일정 파일 올리기에서도 "올릴 범위"를 뺐다. 서버가 파일에 든 지원자의 유형(접수번호로 지원자 목록에서 읽는다. 면접위원 파일은 그 조에 든 지원자의 유형)의 줄만 바꾼다.
//   범위 "전체"로 다시 올리기 전에 묻던 창(지원자 목록의 유형별 수를 넘겼다)도 없앴다.
// 2026-12-03 사용자 결정(채용 시즌): 이 탭은 고른 시즌의 면접 일정을 본다. 마감한 시즌이면 "일정 파일 올리기"가 꺼지고, 조는 면접일이 지난 조처럼 보기만 하며, 조가 없는 지원자를 조에 넣을 수 없다.
import { computed, inject, onMounted, ref, shallowRef, watch } from 'vue'
import { INTERVIEW_TYPE, KIND_ORDER, labelOf, sortKinds } from '@/lib/labels.js'
import { useRoute, useRouter } from 'vue-router'
import { CalendarDays, Check, Download, LayoutGrid, List, Lock, Table2, TriangleAlert, Upload, UserCheck, UserX, Users } from 'lucide-vue-next'
import NewGradHead from './NewGradHead.vue'
import ScheduleUploadDialog from './ScheduleUploadDialog.vue'
import GroupEditor from './GroupEditor.vue'
import ScheduleCards from './ScheduleCards.vue'
import ScheduleCardsFolded from './ScheduleCardsFolded.vue'
import ScheduleBoard from './ScheduleBoard.vue'
import ScheduleExportDialog from './ScheduleExportDialog.vue'
import ScheduleCalendar from './ScheduleCalendar.vue'
import EmptyState from '@/components/EmptyState.vue'
import Pager from '@/components/Pager.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import SearchBox from '@/components/SearchBox.vue'
import { newGradApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm, todayYmd } from '@/lib/format.js'
import { groupKey, groupLabel, kindShort } from './schedule-kind.js'

const ui = useUi()
const { closed } = inject('ngSeason') // 마감한 채용 시즌이면 보기만 한다
const route = useRoute()
const router = useRouter()
const files = ref(null) // { items[칸 넷: { interviewType, interviewTypeName, kind, name, upload }] }
// 2026-12-07: 응답이 커서(조 수백 개) 깊은 반응형으로 감싸지 않는다(shallowRef). 고치지 않고 다시 읽을 때 통째로 바꾼다
const data = shallowRef({ items: [], unassigned: [], summary: null })
const loaded = ref(false)
const failed = ref(false) // 일정을 읽지 못했다
const q = ref('')
let wanted = String(route.query.applicant || '') // 지원자 탭의 "상세 보기"가 넘긴 접수번호(2026-12-17: 이름 대신). 처음 읽었을 때 한 번 쓴다
// 읽은 뒤 주소에서 지운다(새로 고침 · 뒤로 가기에 남지 않게)
if (route.query.applicant) {
  const rest = { ...route.query }
  delete rest.applicant
  router.replace({ query: rest })
}
const date = ref(null) // 고른 면접일('' = 면접일 없음)
const code = ref('') // 고른 조의 열쇠(면접 종류:평가위원조. schedule-kind.js 의 groupKey)
const noGroup = ref(false) // 날짜 띠에서 "조 없음"(조가 없는 지원자)을 골랐는가
const dialog = ref(false)
const openUpload = () => (dialog.value = true)
const exporting = ref(false) // 엑셀 내려받기 팝업
const assigning = ref(false) // 조가 없는 지원자를 조에 넣는 중

// 보기: 목록 / 카드 / 현황판 / 달력
const VIEWS = [{ key: 'list', label: '목록', icon: List }, { key: 'cards', label: '카드', icon: LayoutGrid }, { key: 'board', label: '현황판', icon: Table2 }, { key: 'calendar', label: '달력', icon: CalendarDays }]
const view = computed(() => (VIEWS.some((v) => v.key === route.query.view) ? String(route.query.view) : 'list'))
// [시안] 카드 보기의 두 안: 1안은 조마다 지원자 명단을 펼쳐 둔다, 2안은 명단을 접어 조가 한 화면에 다 들어오게 한다.
// 의견을 받으려고 둘 다 두었다(2026-11-29 사용자 지시). 주소의 card 값으로 고르므로 주소를 그대로 보내면 같은 안이 열린다. 정해지면 하나만 남긴다
const CARD_PLANS = [
  { key: '1', label: '1안', hint: '조마다 지원자 명단을 펼쳐 둡니다' },
  { key: '2', label: '2안', hint: '명단을 접어 하루의 조가 한 화면에 들어옵니다. 조를 누르면 명단이 펼쳐집니다' },
]
const cardPlan = computed(() => (route.query.card === '2' ? '2' : '1'))
const setCardPlan = (k) => router.replace({ query: { ...route.query, card: k === '1' ? undefined : k } })
const setView = (v) => router.replace({ query: { ...route.query, view: v === 'list' ? undefined : v } })

// 면접 종류: 임원면접 · 기술면접(2026-12-03 사용자 결정. 둘로 고정). 조는 면접 종류마다 따로다
// 고르기는 전체 · 기술면접 · 임원면접(같은 날 사용자 요청. 순서는 2026-12-18 사용자 지시). 전체는 두 면접 종류를 함께 본다
// 일정 파일의 두 칸(직무 · 인성. 값은 고정). 이름은 lib/labels.js 의 INTERVIEW_TYPE
// 순서는 직무 → 인성이다(2026-12-18 사용자 지시. lib/labels.js 의 KIND_ORDER · sortKinds): 고르기 · 파일 칸 · 내려받기 창 · 하루 안의 조 목록이 모두 따른다
const KINDS = computed(() => KIND_ORDER.map((code) => ({ code, name: labelOf(INTERVIEW_TYPE, code) })))
const TABS = computed(() => [{ code: 'ALL', name: '전체' }, ...KINDS.value])
const kind = computed(() => (TABS.value.some((k) => k.code === route.query.kind) ? String(route.query.kind) : 'ALL'))
const all = computed(() => kind.value === 'ALL')
const kindName = computed(() => (all.value ? '기술 · 임원' : KINDS.value.find((k) => k.code === kind.value).name))
const kindText = computed(() => (all.value ? '면접' : kindName.value)) // 글 안에 넣는 이름: "임원면접 일정", 전체는 "면접 일정"
const setKind = (k) => router.replace({ query: { ...route.query, kind: k === 'ALL' ? undefined : k } })
const groupCountOf = (k) => (data.value.kinds || []).filter((x) => k === 'ALL' || x.interviewType === k).reduce((n, x) => n + x.groups, 0)
// 고른 면접 종류의 두 파일(전체면 네 파일)
const kindFiles = computed(() => sortKinds(files.value?.items).filter((t) => all.value || t.interviewType === kind.value))
// 파일 둘 가운데 하나만 올린 면접 종류
const halfKinds = computed(() => KINDS.value.filter((k) => kindFiles.value.filter((t) => t.interviewType === k.code && t.upload).length === 1))
// 단추에 마우스를 올리면 보이는 글: 파일 넷을 올린 때 · 올린 사람(마감한 시즌은 창을 열 수 없어 여기서 본다)
const fileTip = computed(() => sortKinds(files.value?.items).map((t) => `${t.interviewTypeName} ${t.name} 파일: ${t.upload ? [mdhm(t.upload.uploadedAt), t.upload.uploadedBy].filter(Boolean).join(' · ') : '올리지 않음'}`).join('\n'))
// 올리기 팝업이 쓰는 칸 넷(면접 종류 × 파일). 2026-12-21 부터 팝업은 지원자 일정 · 면접위원 두 부분으로 그리고, 칸은 올린 기록과 올릴 곳을 찾는 데 쓴다
const slots = computed(() => sortKinds(files.value?.items).map((t) => ({ key: `${t.interviewType}:${t.kind}`, interviewType: t.interviewType, kindName: t.interviewTypeName, fileName: t.name, file: t.kind, existing: t.upload })))

// 2026-12-03 현업 요청: 한 면접위원이 여러 조에 들어가도 된다. 그래서 "같은 날 다른 조에도 든 면접위원"을 알리지 않는다(경고 · 주황 이름 · 확인 필요에서 모두 뺐다).

// 조마다 확인할 것. 가장 급한 것 하나만 보여 준다
function checkOne(g) {
  if (!g.applicants.length) return { label: '지원자 없음', tone: 'warn' }
  if (!g.interviewers.length) return { label: '면접위원 없음', tone: 'bad' }
  const unknown = g.applicants.filter((a) => !a.known).length
  if (unknown) return { label: `목록에 없는 지원자 ${unknown}명`, tone: 'warn' }
  return { label: '준비됨', tone: 'ok' }
}
// 2026-12-07: 화면 곳곳에서 조마다 여러 번 부르므로 다시 읽을 때 한 번만 계산해 둔다(조 → 확인)
const checks = computed(() => new Map(data.value.items.map((g) => [g, checkOne(g)])))
const checkOf = (g) => checks.value.get(g) || checkOne(g)
const isOk = (g) => checkOf(g).tone === 'ok'

async function reload() {
  try {
    const [f, s] = await Promise.all([newGradApi.scheduleFiles(), newGradApi.schedule(kind.value)])
    files.value = f
    data.value = s
    failed.value = false
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
onMounted(reload)
// 조만 고쳤을 때는 일정만 다시 읽는다(일정 파일은 그대로다. 2026-12-07)
async function reloadSchedule() {
  try {
    data.value = await newGradApi.schedule(kind.value)
    failed.value = false
  } catch (e) {
    failed.value = true
    ui.fail(e)
  }
}
// 면접 종류를 바꾸면 그 면접 종류의 조를 읽는다(고른 날 · 조는 같은 것이 있으면 그대로, 없으면 다시 고른다)
watch(kind, () => {
  noGroup.value = false
  reload()
})

// 네 칸 가운데 하나라도 올렸는가(올리기 단추를 강조할지)
const uploadedAny = computed(() => (files.value?.items || []).some((t) => t.upload))
// 올린 뒤 화면에서 고친 기록(고른 면접 종류의 두 파일 가운데 나중 것)
// 면접일이 지난 조는 세지 않는다(고칠 수 없다. 현황판의 "확인할 것"과 같은 기준)
const problems = computed(() => data.value.items.filter((g) => !g.locked && !isOk(g)).length)
const unassigned = computed(() => data.value.unassigned || [])
// 그 면접 종류에서 조가 없는 지원자(조 고치기의 "조가 없는 지원자"에 쓴다)
const unassignedOf = (type) => unassigned.value.filter((a) => (a.missingKinds || []).some((k) => k.interviewType === type))
const stats = computed(() => {
  const s = data.value.summary
  if (!s?.groups) return []
  return [
    { label: '면접일', value: s.days, unit: '일' },
    { label: '조', value: s.groups, unit: '개' },
    { label: '지원자', value: s.applicants, unit: '명' },
    { label: '면접위원', value: s.interviewers, unit: '명' },
  ]
})
// 숫자 줄에서 크게 보이는 것: 확인이 필요한 두 가지. 0이면 흐리게 보인다
const alerts = computed(() => [
  { label: '확인 필요', value: problems.value, unit: '개 조', line: 'border-bad', text: 'text-bad' },
  { label: '조가 없는 지원자', value: unassigned.value.length, unit: '명', line: 'border-warn', text: 'text-warn' },
])
const today = todayYmd()
// 조의 보통 인원(가장 흔한 지원자 수). 이것과 다른 조에만 인원을 적는다(거의 모든 조가 같아 숫자가 정보가 되지 못한다)
const usual = computed(() => {
  const count = new Map()
  days.value.forEach((d) => d.groups.forEach((g) => count.set(g.applicants.length, (count.get(g.applicants.length) || 0) + 1)))
  return [...count.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0
})

// 날짜 띠: 면접일마다 하나. 평가위원조의 글자(A, B …)와 그날 확인할 조의 수를 함께 보여 준다
const days = computed(() => {
  const map = new Map()
  data.value.items.forEach((g) => {
    const key = g.date || ''
    if (!map.has(key)) map.set(key, [])
    map.get(key).push(g)
  })
  // 전체 보기에서는 하루 안의 조를 직무 → 인성 순서로 늘어놓는다(한 면접 종류 안의 순서는 받은 그대로)
  return [...map.entries()].map(([d, list]) => [d, sortKinds(list)]).map(([d, groups]) => ({
    date: d, groups,
    letters: [...new Set(groups.map((g) => g.groupCode.replace(/[0-9]+$/, '')))].join(' · '),
    problems: groups.filter((g) => !isOk(g)).length,
  }))
})
const day = computed(() => days.value.find((d) => d.date === date.value) || null)

// 왼쪽 조 목록: 고른 날의 조를 확인 필요 → 준비됨 순서로. 검색은 조 이름 · 지원자 이름 · 접수번호 · 면접위원 이름
const textOf = (g) => [g.groupCode, `${kindShort(g)} ${g.groupCode}`, ...g.applicants.map((a) => `${a.name} ${a.applicantNo}`), ...g.interviewers.map((m) => m.name)].join(' ').toLowerCase()
const shown = computed(() => {
  const k = q.value.trim().toLowerCase()
  return (day.value?.groups || []).filter((g) => !k || textOf(g).includes(k))
})
const sections = computed(() => [
  { title: '확인 필요', groups: shown.value.filter((g) => !isOk(g)) },
  { title: '준비됨', groups: shown.value.filter(isOk) },
].filter((s) => s.groups.length))
const group = computed(() => (day.value?.groups || []).find((g) => groupKey(g) === code.value) || null)

// 날을 고르면 그날에서 먼저 볼 조를 고른다: 확인할 조가 있으면 그 첫 조, 없으면 첫 조
function pickDay(d) {
  noGroup.value = false
  date.value = d
  q.value = '' // 날을 바꾸면 검색을 지운다(앞의 날에서 찾던 말이 남아 조가 안 보이는 일을 막는다)
  const groups = days.value.find((x) => x.date === d)?.groups || []
  const first = groups.find((g) => !isOk(g)) || groups[0]
  code.value = first ? groupKey(first) : ''
}
// 처음 읽었거나 다시 올린 뒤: 고른 날 · 조가 없어졌으면 다시 고른다
watch(days, (list) => {
  if (!list.length) {
    date.value = null
    code.value = ''
  } else if (wanted && list.some((d) => d.groups.some((g) => textOf(g).includes(wanted.toLowerCase())))) {
    // 지원자 탭의 "상세 보기"로 왔다(?applicant=접수번호): 그 지원자가 있는 날과 조를 고르고 검색 칸에 접수번호를 넣는다. 한 번만 한다
    const d = list.find((x) => x.groups.some((g) => textOf(g).includes(wanted.toLowerCase())))
    const name = wanted
    wanted = ''
    pickDay(d.date)
    code.value = groupKey(d.groups.find((g) => textOf(g).includes(name.toLowerCase())))
    q.value = name
  } else if (!list.some((d) => d.date === date.value)) pickDay((list.find((d) => !d.groups[0]?.locked) || list[list.length - 1]).date) // 처음에는 오늘이나 가장 가까운 앞날(지난 날이 아닌 첫 면접일)을 고른다
  else if (!list.find((d) => d.date === date.value).groups.some((g) => groupKey(g) === code.value)) pickDay(date.value)
})
// 조가 없는 지원자가 모두 없어지면 "조 없음"에서 나온다
watch(unassigned, (list) => !list.length && (noGroup.value = false))

/** 카드 · 현황판 · 달력에서 조를 누르면 목록 보기에서 그 조를 연다. c = 조의 열쇠 */
function openGroup(d, c) {
  if (d !== date.value || noGroup.value) pickDay(d)
  code.value = c
  setView('list')
}
function showNoGroup() {
  noGroup.value = true
  if (view.value === 'board' || view.value === 'calendar') setView('list')
}

/** 조를 고친 뒤(GroupEditor 가 바로 저장한다): 다시 읽고 알린다 */
async function saved(message) {
  await reloadSchedule()
  ui.toast(message, 'ok')
}

// 조가 없는 지원자를 조에 넣는다(그 조의 맨 아래 순번). 넣을 수 있는 조: 면접일이 지나지 않은 조 가운데 그 지원자가 조가 없는 면접 종류의 조
const openGroups = computed(() => days.value.filter((d) => !d.groups[0]?.locked).map((d) => ({ date: d.date, groups: d.groups })))
// 2026-12-07: 줄마다 다시 거르지 않고 면접 종류(묶음)마다 한 번 만든 고르기 목록을 같이 쓴다(면접 종류 → 목록)
const openOptions = computed(() => {
  const cache = new Map()
  const groups = openGroups.value
  return (types) => {
    const key = types.join(',')
    if (!cache.has(key)) cache.set(key, groups.map((d) => ({ ...d, groups: d.groups.filter((g) => types.includes(g.interviewType)) })).filter((d) => d.groups.length))
    return cache.get(key)
  }
})
const openGroupsFor = (a) => openOptions.value((a.missingKinds || []).map((k) => k.interviewType).sort())
// 조 없음 표는 50명씩 나눠 그린다(줄마다 조 고르기가 있어 한 번에 다 그리면 느리다. 2026-12-07)
const NO_GROUP_SIZE = 50
const noGroupPage = ref(0)
const unassignedShown = computed(() => unassigned.value.slice(noGroupPage.value * NO_GROUP_SIZE, (noGroupPage.value + 1) * NO_GROUP_SIZE))
// 넣어서 줄이 줄면 마지막 쪽을 넘지 않게 한다
watch(() => unassigned.value.length, (n) => {
  const last = Math.max(0, Math.ceil(n / NO_GROUP_SIZE) - 1)
  if (noGroupPage.value > last) noGroupPage.value = last
})
async function assign(a, key, el) {
  const g = data.value.items.find((x) => groupKey(x) === key)
  if (!g || assigning.value) return
  const groupCode = g.groupCode
  assigning.value = true
  try {
    await newGradApi.saveScheduleGroup(g.interviewType, groupCode, { updatedAt: g.updatedAt, interviewers: g.interviewers.map((m) => ({ employeeNo: m.employeeNo })), applicants: [...g.applicants.map((x) => x.applicantNo), a.applicantNo] })
    await reloadSchedule()
    ui.toast(`${a.name} 지원자를 ${g.interviewTypeName} ${groupCode} 조에 넣었습니다(${g.applicants.length + 1}번).`, 'ok')
  } catch (e) {
    ui.fail(e)
    if (el) el.value = '' // 넣지 못했으면 고른 조를 되돌린다
    if (e.code === 'SCHEDULE_CHANGED') await reloadSchedule() // 다른 사람이 먼저 고쳤다: 지금 내용을 다시 읽는다
  } finally {
    assigning.value = false
  }
}

// 범위를 고르지 않는다(2026-12-03). 2026-12-21 사용자 결정: 파일마다 면접 종류를 고르고, 같은 면접 종류 · 같은 파일 종류의 파일들을 함께 보낸다.
// 다시 올리면 파일에 든 조만 바뀌고 파일에 없는 조는 그대로다
const upload = (slot, files) => newGradApi.uploadScheduleFile(slot.interviewType, slot.file, files)
function uploaded({ ok = 1, failed = 0 } = {}) {
  reload()
  // 2026-12-21 부터 (부분, 면접 종류)마다 한 번에 올리므로 수는 파일이 아니라 "곳"이다
  if (failed && !ok) ui.toast('일정 파일을 올리지 못했습니다. 팝업의 오류를 보고 다시 올려 주세요.')
  else if (failed) ui.toast(`일정 파일 ${ok}곳은 올렸고 ${failed}곳은 올리지 못했습니다. 팝업에서 다시 올릴 수 있습니다. 목록을 새로 읽었습니다.`)
  else ui.toast('일정 파일을 올렸습니다. 목록을 새로 읽었습니다.', 'ok')
}
</script>

<template>
  <div class="space-y-4">
    <NewGradHead tab="schedule">
      <template #actions>
        <div class="flex flex-wrap items-center justify-end gap-2">
          <button class="btn" :disabled="!days.length" :title="`${kindName}의 전체 또는 하루의 면접 일정을 올리는 양식과 같은 엑셀로 받습니다`" @click="exporting = true"><Download :size="16" />엑셀 내려받기</button>
          <button class="btn" :class="{ 'btn-primary': loaded && !failed && !uploadedAny && !closed }" :disabled="!files || closed" :title="[closed ? '마감한 채용 시즌입니다. 보기만 할 수 있습니다' : '', fileTip].filter(Boolean).join('\n')" @click="openUpload"><Upload :size="16" />일정 파일 올리기</button>
        </div>
      </template>
    </NewGradHead>

    <!-- 면접 종류 고르기(2026-12-03): 전체 · 기술면접 · 임원면접(순서는 2026-12-18). 아래 모두가 고른 면접 종류의 것이다(전체는 둘 다) -->
    <!-- 2026-12-03 디자인 점검: 고르는 것은 채운 버튼 묶음이 아니라 밑줄 탭(규칙). 면접 종류마다 조 수를 흐리게 붙인다 -->
    <div class="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-line">
      <nav class="flex" role="tablist" aria-label="면접 종류">
        <button v-for="k in TABS" :key="k.code" type="button" role="tab" :aria-selected="kind === k.code" class="tab tab-sub" :class="{ 'tab-on': kind === k.code }" @click="setKind(k.code)">
          {{ k.name }}<span class="text-[0.82rem] font-medium tabular-nums text-faint">{{ groupCountOf(k.code) ? `조 ${groupCountOf(k.code)}개` : '일정 없음' }}</span>
        </button>
      </nav>
      <span class="ml-auto text-[0.82rem] text-faint">임원면접과 기술면접은 조를 따로 짭니다. 같은 조 이름이라도 다른 조입니다.<template v-if="all"> 전체에서는 조 이름 앞에 면접 종류를 붙입니다.</template></span>
    </div>

    <!-- 숫자 줄: 먼저 알아야 하는 것은 "확인할 곳이 있는가"다. 확인할 것이 있을 때만 그것을 크게 그리고, 0 이면 작은 한 줄에 적는다 -->
    <div v-if="stats.length" class="flex flex-wrap items-end gap-x-8 gap-y-2">
      <div v-for="x in alerts.filter((a) => a.value)" :key="x.label" class="border-l-2 pl-3.5" :class="x.value ? x.line : 'border-line'">
        <p class="text-[0.86rem] font-semibold" :class="x.value ? x.text : 'text-sub'">{{ x.label }}</p>
        <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]" :class="x.value ? '' : 'text-faint'">{{ x.value }}<span class="text-[1.05rem]">{{ x.unit }}</span></p>
      </div>
      <dl class="flex flex-wrap gap-y-1 pb-1">
        <div v-for="s in [...stats, ...alerts.filter((a) => !a.value)]" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0">
          <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums">{{ s.value }}{{ s.unit }}</dd>
        </div>
      </dl>
    </div>

    <section class="card min-w-0">
      <!-- 알림 + 보기 바꾸기. 파일마다 올린 때 · 올린 사람과 면접위원 권한 안내는 "일정 파일 올리기" 창에서 본다(2026-12-16 사용자 결정. 단추에 마우스를 올려도 보인다) -->
      <!-- 알림도 없고 보기 고르기도 없으면(일정이 없는 시즌) 빈 띠를 그리지 않는다(2026-12-16 점검) -->
      <div v-if="files && (halfKinds.length || data.summary?.unknownApplicants || days.length)" class="flex flex-wrap items-center gap-x-5 gap-y-1.5 border-b border-line px-4 py-2.5 text-[0.86rem]">
        <span v-for="k in halfKinds" :key="k.code" class="flex items-center gap-1.5 text-warn"><TriangleAlert :size="15" />{{ k.name }} 파일 1개를 아직 올리지 않았습니다</span>
        <span v-if="data.summary?.unknownApplicants" class="flex items-center gap-1.5 text-warn"><TriangleAlert :size="15" />지원자 목록에 없는 접수번호 {{ data.summary.unknownApplicants }}명</span>
        <!-- 보기 고르기는 묶음 단추(2026-12-18 검토 ⑤: 밑줄 탭이 세 줄 겹쳐 무엇이 무엇의 아래인지 읽기 어려웠다. 내용을 고르는 것이 아니라 보는 방식을 바꾸는 것이라 모양을 달리한다. docs/ui-guide.md) -->
        <nav v-if="days.length" class="seg ml-auto" role="tablist" aria-label="보기">
          <button v-for="v in VIEWS" :key="v.key" type="button" role="tab" :aria-selected="view === v.key" class="seg-item" :class="{ 'seg-on': view === v.key }" @click="setView(v.key)"><component :is="v.icon" :size="14" />{{ v.label }}</button>
        </nav>
      </div>

      <template v-if="days.length">
        <!-- 현황판: 전체를 표로 본다(보기만) -->
        <ScheduleBoard v-if="view === 'board'" :show-kind="all" :days="days" :check="checkOf" :unassigned="unassigned" @open="openGroup" @unassigned="showNoGroup" />
        <!-- 달력: 월 달력으로 본다(보기만. 2026-12-03) -->
        <ScheduleCalendar v-else-if="view === 'calendar'" :show-kind="all" :days="days" :date="date || ''" :check="checkOf" :unassigned="unassigned" @open="openGroup" @unassigned="showNoGroup" />

        <template v-else>
          <!-- 날짜 띠. 끝에 "조 없음"(조가 없는 지원자가 있을 때) -->
          <div class="flex items-center overflow-x-auto border-b border-line px-1 pb-px" role="tablist" aria-label="면접일">
            <button
              v-for="d in days"
              :key="d.date || 'none'"
              type="button"
              class="tab h-9 shrink-0 whitespace-nowrap"
              :class="{ 'tab-on': !noGroup && d.date === date }"
              role="tab"
              :aria-selected="!noGroup && d.date === date"
              :title="d.groups[0]?.locked ? '면접일이 지나 고칠 수 없습니다' : ''"
              @click="pickDay(d.date)"
            >
              <Lock v-if="d.groups[0]?.locked" :size="13" class="text-faint" aria-label="지난 면접일" />
              <span class="tabular-nums">{{ d.date ? md(d.date) : '면접일 없음' }}</span>
              <span v-if="d.date === today" class="text-[0.8rem] font-bold">오늘</span>
              <span class="font-normal">· {{ d.letters }}조</span>
              <span v-if="d.problems" class="badge tone-warn">확인 {{ d.problems }}</span>
            </button>
            <button v-if="unassigned.length" type="button" class="tab h-9 shrink-0 whitespace-nowrap" :class="{ 'tab-on': noGroup }" role="tab" :aria-selected="noGroup" title="지원자 목록에는 있는데 어느 조에도 들어 있지 않은 지원자" @click="noGroup = true">
              <UserX :size="14" class="text-warn" />조 없음<span class="badge tone-warn tabular-nums">{{ unassigned.length }}명</span>
            </button>
          </div>

          <!-- 조가 없는 지원자 -->
          <div v-if="noGroup">
            <div class="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
              <h2 class="flex items-center gap-2 text-[1.15rem] font-bold"><UserX :size="18" class="text-warn" />조가 없는 지원자</h2>
              <span class="badge tone-warn tabular-nums">{{ unassigned.length }}명</span>
              <span class="text-[0.88rem] text-sub"><template v-if="all">면접 종류마다 봅니다. 지원자 목록에는 있는데 임원면접이나 기술면접의 조에 들어 있지 않습니다. 줄 끝에서 그 면접 종류의 조를 고르면 맨 아래 순번에 들어갑니다.</template><template v-else>지원자 목록에는 있는데 어느 조에도 들어 있지 않습니다. 줄 끝에서 조를 고르면 그 조의 맨 아래 순번에 들어갑니다.</template></span>
            </div>
            <table class="w-full">
              <thead>
                <tr class="border-b border-line">
                  <th class="th w-[190px] whitespace-nowrap">지원자</th>
                  <th v-if="all" class="th w-[150px] whitespace-nowrap">조가 없는 면접</th>
                  <th class="th w-[200px] whitespace-nowrap">지원 직군</th>
                  <th class="th whitespace-nowrap">전공계열 · 부문</th>
                  <th class="th w-[220px] whitespace-nowrap">넣을 조</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in unassignedShown" :key="a.applicantNo" class="row-line">
                  <td class="td"><span class="block whitespace-nowrap font-semibold">{{ a.name }}</span><span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span></td>
                  <td v-if="all" class="td font-semibold text-warn">{{ sortKinds(a.missingKinds).map((k) => k.name).join(' · ') }}</td>
                  <td class="td">{{ a.jobCategory }}</td>
                  <td class="td text-sub">{{ a.majorField }} · {{ a.applyDivision }}</td>
                  <td class="td">
                    <select class="input h-8 text-[0.88rem]" :aria-label="`${a.name} 지원자를 넣을 조`" :disabled="assigning || closed" @change="assign(a, $event.target.value, $event.target)">
                      <option value="" selected>조 고르기</option>
                      <optgroup v-for="d in openGroupsFor(a)" :key="d.date || 'none'" :label="d.date ? md(d.date) : '면접일 없음'">
                        <option v-for="g in d.groups" :key="groupKey(g)" :value="groupKey(g)">{{ groupLabel(g, all) }} 조 · 지원자 {{ g.applicants.length }}명</option>
                      </optgroup>
                    </select>
                  </td>
                </tr>
              </tbody>
            </table>
            <Pager v-model:page="noGroupPage" :size="NO_GROUP_SIZE" :total="unassigned.length" unit="명" />
          </div>

          <!-- 카드: 고른 날의 조를 카드로(보기만) -->
          <template v-else-if="view === 'cards'">
            <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 border-b border-line px-4 py-2 text-[0.86rem]">
              <span class="font-semibold text-faint">카드 시안</span>
              <span class="flex overflow-hidden rounded-md border border-line" role="radiogroup" aria-label="카드 시안">
                <button v-for="p in CARD_PLANS" :key="p.key" type="button" role="radio" :aria-checked="cardPlan === p.key" class="h-8 px-3 font-semibold transition-colors" :class="cardPlan === p.key ? 'bg-brand-soft text-brand-ink' : 'text-sub hover:bg-sunken'" :title="p.hint" @click="setCardPlan(p.key)">{{ p.label }}</button>
              </span>
              <span class="text-sub">{{ CARD_PLANS.find((p) => p.key === cardPlan).hint }}</span>
            </div>
            <ScheduleCards v-if="cardPlan === '1'" :show-kind="all" :groups="day?.groups || []" :check="checkOf" @open="(c) => openGroup(date, c)" />
            <ScheduleCardsFolded v-else :show-kind="all" :usual="usual" :groups="day?.groups || []" :check="checkOf" @open="(c) => openGroup(date, c)" />
          </template>

          <!-- 목록: 왼쪽 조 목록 → 오른쪽 고른 조. 여기서 바로 고친다 -->
          <div v-else class="grid lg:grid-cols-[290px_minmax(0,1fr)]">
            <div class="border-b border-line lg:border-b-0 lg:border-r">
              <div class="border-b border-line px-3 py-2.5"><SearchBox v-model="q" placeholder="조, 지원자, 면접위원" style="width: 100%" /></div>
              <template v-if="sections.length">
                <div v-for="s in sections" :key="s.title">
                  <p class="px-3 pb-1 pt-3 text-[0.78rem] font-semibold text-faint">{{ s.title }} {{ s.groups.length }}조</p>
                  <ul>
                    <li v-for="g in s.groups" :key="groupKey(g)">
                      <button
                        type="button"
                        class="flex w-full items-center gap-2.5 border-l-2 py-2 pl-2.5 pr-3 text-left"
                        :class="groupKey(g) === code ? 'border-l-brand bg-brand-soft/40' : 'border-l-transparent hover:bg-sunken/70'"
                        :aria-current="groupKey(g) === code ? 'true' : undefined"
                        :title="`${groupLabel(g, all)} 조 · ${checkOf(g).label} · 지원자 ${g.applicants.length}명 · 면접위원 ${g.interviewers.length}명`"
                        @click="code = groupKey(g)"
                      >
                        <span class="shrink-0 whitespace-nowrap font-bold tabular-nums" :class="all ? 'w-[68px]' : 'w-10'"><span v-if="all" class="mr-1 text-[0.82rem] font-semibold text-sub">{{ kindShort(g) }}</span>{{ g.groupCode }}</span>
                        <!-- 준비된 조는 면접위원 이름만 조용히(인원은 보통과 다를 때만), 확인이 필요한 조는 그 까닭을 글로 -->
                        <span v-if="isOk(g)" class="min-w-0 flex-1 truncate text-[0.86rem] text-sub">{{ g.interviewers.map((m) => m.name).join(', ') }}</span>
                        <span v-else class="min-w-0 flex-1 truncate text-[0.86rem] font-semibold tabular-nums" :class="checkOf(g).tone === 'bad' ? 'text-bad' : 'text-warn'">{{ checkOf(g).label }}</span>
                        <span v-if="g.applicants.length !== usual" class="shrink-0 text-[0.82rem] font-semibold tabular-nums text-sub">{{ g.applicants.length }}명</span>
                      </button>
                    </li>
                  </ul>
                </div>
              </template>
              <p v-else class="px-3 py-6 text-center text-[0.9rem] text-sub">찾는 조가 없습니다.</p>
            </div>

            <!-- 오른쪽: 고른 조 -->
            <div v-if="group" class="min-w-0">
              <div class="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
                <h2 class="text-[1.15rem] font-bold tabular-nums"><span v-if="all" class="mr-1.5 text-[0.95rem] font-semibold text-sub">{{ group.interviewTypeName }}</span>{{ group.groupCode }} 조</h2>
                <span class="badge" :class="`tone-${checkOf(group).tone}`">{{ checkOf(group).label }}</span>
                <span class="text-[0.9rem] tabular-nums text-sub">{{ group.date ? md(group.date) : '면접일 없음' }}</span>
                <span v-if="closed" class="ml-auto flex items-center gap-1.5 text-[0.86rem] font-semibold text-faint"><Lock :size="14" />마감한 채용 시즌이라 고칠 수 없습니다</span>
                <span v-else-if="group.locked" class="ml-auto flex items-center gap-1.5 text-[0.86rem] font-semibold text-faint"><Lock :size="14" />면접일이 지나 고칠 수 없습니다</span>
                <span v-else class="ml-auto text-[0.84rem] text-faint">누르면 바로 저장됩니다</span>
              </div>

              <!-- 고칠 수 있는 조: 그 자리에서 바로 고친다 -->
              <GroupEditor v-if="!group.locked && !closed" :interview-type="group.interviewType" :group="group" :unassigned="unassignedOf(group.interviewType)" :after-save="saved" :groups="(data.items || []).filter((x) => x.interviewType === group.interviewType)" :refresh="reloadSchedule" />

              <!-- 면접일이 지난 조: 보기만 -->
              <template v-else>
                <div class="border-b border-line px-4 py-3">
                  <p class="mb-1 flex items-center gap-2 text-[0.86rem] font-semibold text-sub"><UserCheck :size="15" />면접위원 {{ group.interviewers.length }}명</p>
                  <ul v-if="group.interviewers.length">
                    <li v-for="m in group.interviewers" :key="m.employeeNo" class="row-line flex items-center gap-3 py-2">
                      <span class="min-w-0 flex-1">
                        <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ m.name }}</span><span v-if="m.attended" class="inline-flex shrink-0 self-center text-ok" role="img" aria-label="참석" title="참석: 면접일에 이 조의 면접 화면에 들어왔습니다"><Check :size="14" /></span><span class="text-[0.84rem] tabular-nums text-faint">{{ m.employeeNo }}</span></span>
                        <span class="block truncate text-[0.84rem] text-sub">{{ m.department }}</span>
                      </span>
                    </li>
                  </ul>
                  <p v-else class="py-3 text-[0.9rem] text-faint">이 조에 면접위원이 없습니다.</p>
                </div>
                <div class="px-4 py-3">
                  <p class="mb-1 flex items-center gap-2 text-[0.86rem] font-semibold text-sub"><Users :size="15" />지원자 {{ group.applicants.length }}명 <span class="font-normal text-faint">순번대로</span></p>
                  <ol v-if="group.applicants.length">
                    <li v-for="a in group.applicants" :key="a.applicantNo" class="row-line flex items-center gap-3 py-2">
                      <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-sunken text-[0.86rem] font-semibold tabular-nums text-sub">{{ a.order }}</span>
                      <span class="min-w-0 flex-1">
                        <span class="flex flex-wrap items-baseline gap-2"><span class="font-semibold">{{ a.name }}</span><span class="text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span></span>
                        <span class="block truncate text-[0.84rem] text-sub">{{ a.jobCategory }} · {{ a.majorField }} · {{ a.applyDivision }}</span>
                      </span>
                      <span v-if="!a.known" class="badge tone-warn shrink-0">지원자 목록에 없음</span>
                    </li>
                  </ol>
                  <p v-else class="py-3 text-[0.9rem] text-faint">이 조에 지원자가 없습니다.</p>
                </div>
              </template>
            </div>
            <EmptyState v-else title="조를 골라 주세요" hint="왼쪽에서 조를 누르면 지원자와 면접위원이 보입니다.">
              <template #icon><CalendarDays :size="22" /></template>
            </EmptyState>
          </div>
        </template>

        <p class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint"><template v-if="all">면접 종류마다 두 파일에서 평가위원조가 같은 줄을 한 조로 묶었습니다. 임원면접과 기술면접은 조가 따로이고, 전체에서는 조 이름 앞에 면접 종류를 붙였습니다.</template><template v-else>{{ kindName }}의 두 파일에서 평가위원조가 같은 줄을 한 조로 묶었습니다. 임원면접과 기술면접은 조가 따로입니다.</template> 평가위원조의 글자는 면접일마다 다릅니다(첫날 A, 다음 날 B …). ‘목록’ 보기에서 조를 고르면 면접위원과 지원자를 바로 고칠 수 있고, 누를 때마다 저장됩니다. 면접 당일의 조도 고칠 수 있고, 면접일이 지난 조는 고칠 수 없습니다. ‘카드’ · ‘현황판’ · ‘달력’은 보기만 합니다. 일정 파일을 다시 올리면 화면에서 고친 내용이 새 파일의 내용으로 바뀌니, 먼저 엑셀로 내려받아 두세요.</p>
      </template>

      <!-- 읽지 못했으면 "없습니다"가 아니라 읽지 못했다고 적는다 -->
      <LoadFailed v-else-if="failed" title="면접 일정을 불러오지 못했습니다" @retry="reload" />
      <EmptyState v-else-if="loaded" :title="`등록된 ${kindText} 일정이 없습니다`" :hint="`일정 파일 올리기에서 지원자 일정 파일과 면접위원 파일을 넣고 파일마다 면접 종류(${all ? '기술면접 · 임원면접' : kindName})를 골라 올려 주세요.`">
        <template #icon><CalendarDays :size="22" /></template>
        <button type="button" class="btn" :disabled="closed" @click="openUpload"><Upload :size="16" />일정 파일 올리기</button>
      </EmptyState>
    </section>

    <ScheduleUploadDialog v-if="dialog" :slots="slots" :upload="upload" :granted="data?.grantedInterviewers || 0" @uploaded="uploaded" @close="dialog = false" />
    <ScheduleExportDialog v-if="exporting" :days="days" :date="date || ''" :files="kindFiles" :interview-type="kind" :kind-name="kindName" @close="exporting = false" />
  </div>
</template>
