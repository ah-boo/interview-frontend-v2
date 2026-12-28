<script setup>
// 에이전트 관리 > 질문 유형 · 생성 설정(예전 "질문 준비" 탭을 둘로 나눴다. 같은 고치던 값을 들고 있어 두 탭을 오가도 남는다).
// 2026-12-14 사용자 결정("참고 목업이랑 에이전트 관리 부분에서 비교해보자" → "전체를 다 가져와서 수정해줘"): 참고 목업 v4의 질문 유형 화면을 가져왔다.
//   - 왼쪽 "질문 유형 우선순위": 순위 묶음 상자(“n순위”, 같은 순위 k개, 묶음 이름). 묶음마다 ▲▼로 순서를 바꾸고, 줄의 "위와 묶기"로 바로 위 순위와 같은 순위로 묶고,
//     묶음 안의 둘째 줄부터는 "떼기"로 떼어 바로 아래 순위로 둔다. 같은 순위 묶음 안의 질문 유형은 우선순위가 같다(묶음 안의 순서는 뜻이 없다).
//     줄마다 사용 스위치, "모자랄 때만" · "금지 질문 있음" · 대상 조건 상태 배지. 줄을 누르면 오른쪽에서 고친다(예전에는 4단계 팝업).
//     목록 아래에 "질문 유형 추가"와 "모든 질문 유형에 공통 적용"(시스템이 늘 지키는 규칙. 고치지 않는다). 머리의 (i)는 "질문을 만드는 규칙" 창.
//   - 오른쪽: 고른 질문 유형을 바로 고친다(QuestionTypeForm.vue). 넓은 화면에서는 그 오른쪽에 지원자 정보 항목 칸(참고 목업 v9)이 붙는다.
//   - 생성 설정 탭: 최대 질문 수 · 질문마다 예상 꼬리 질문 수 · 공통 금지 질문(예전에는 질문 준비 탭의 오른쪽 열).
//   - 저장(2026-12-15 사용자 결정: 탭마다 따로 저장): 질문 유형 탭의 저장 줄은 새 질문 유형 · 고친 질문 유형 · 순서 · 순위 묶음 · 사용 스위치만,
//     생성 설정 탭의 저장 줄은 생성 설정 · 공통 금지 질문만 저장한다(전에는 한 저장 줄이 보이지 않는 다른 탭의 고친 것까지 함께 저장했다).
//     화면(AgentPage)이 탭마다 이 컴포넌트를 따로 띄운다(view). 저장하지 않은 값이 있으면 다른 탭으로 가기 전에 묻는다(꼬리 질문 · 리포트 탭과 같다).
//     저장하기 전에 쓸 수 없는 항목이나 모호한 표현이 있는 질문 유형이 있으면 한 번 묻는다. 채우지 않은 칸이 있으면 저장을 꺼 두고 까닭을 적는다.
//     질문 유형 지우기는 한 번 묻고 바로 지운다(새로 추가하고 저장하지 않은 것은 묻지 않고 뺀다). 가져오기는 고른 것을 "새로 추가"로 붙이고 저장 줄로 만든다(2026-12-15. QuestionTypeAddDialog.vue).
//   - 참고 목업의 "첫 질문 추천은 적합도 상위 3개"는 가져오지 않았다(평가는 4차 미팅에서 뺐다).
import { computed, ref } from 'vue'
import { ChevronDown, ChevronUp, Info, Link2, ListChecks, Plus, Unlink } from 'lucide-vue-next'
import QuestionTypeForm from './QuestionTypeForm.vue'
import QuestionTypeAddDialog from './QuestionTypeAddDialog.vue'
import SaveBar from './SaveBar.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import Modal from '@/components/Modal.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import { checkRule, ruleStatus } from './rule-text.js'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { RULE_STATUS, agentLabel, labelOf, toneOf } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'

const props = defineProps({ agent: { type: Object, required: true }, view: { type: String, default: 'types' } })
const emit = defineEmits(['changed'])
const ui = useUi()

// 질문 유형 한 개에서 고치는 칸(이 칸들이 저장된 값과 다르면 "바뀜")
const FIELDS = ['name', 'group', 'description', 'criteria', 'purpose', 'target', 'rule', 'unsure', 'examples', 'fallback', 'ban', 'enabled', 'onlyFill']
const pick = (x) => Object.fromEntries(FIELDS.map((k) => [k, x[k] ?? (k === 'enabled' ? true : k === 'onlyFill' ? false : k === 'target' ? 'RULE' : k === 'unsure' ? 'SKIP' : '')]))
const blank = () => ({ ...pick({}), name: '', target: 'RULE' })

const data = ref(null) // 서버의 { ban, banAt, banBy, items, setting, limits }
const sources = ref([])
const failed = ref(false)
const rows = ref([]) // 고치는 중인 목록(순서대로): { id, rank, isNew, ...FIELDS, updatedAt, updatedBy }
const form = ref({ maxQuestions: 5, maxFollowUps: 2 })
const ban = ref('')
const selId = ref(null)
let newSeq = 0

const savedOf = (id) => (data.value?.items || []).find((x) => x.id === id)
function fillAll() {
  rows.value = (data.value.items || []).map((x, i) => ({ id: x.id, rank: x.rank || i + 1, isNew: false, ...pick(x), updatedAt: x.updatedAt, updatedBy: x.updatedBy }))
  form.value = { maxQuestions: data.value.setting.maxQuestions, maxFollowUps: data.value.setting.maxFollowUps }
  ban.value = data.value.ban || ''
  if (!rows.value.some((r) => r.id === selId.value)) selId.value = rows.value[0]?.id || null
}
// keep: 고치던 값을 남기고 목록만 다시 읽는다(가져오기 · 지우기 뒤, 저장 실패 뒤). 없어진 것은 빼고 새로 생긴 것은 맨 아래 새 순위로
async function load({ keep = false } = {}) {
  failed.value = false
  const old = keep ? { rows: rows.value, form: { ...form.value }, ban: ban.value } : null
  try {
    const [d, s] = await Promise.all([agentApi.questionTypes(props.agent.id), agentApi.applicantSources(props.agent.id)])
    data.value = d
    sources.value = s.items
    fillAll()
    if (old) {
      const ids = new Set(d.items.map((x) => x.id))
      const kept = old.rows.filter((r) => r.isNew || ids.has(r.id))
      const known = new Set(kept.map((r) => r.id))
      let top = Math.max(0, ...kept.map((r) => r.rank))
      rows.value = [...kept, ...d.items.filter((x) => !known.has(x.id)).map((x) => ({ id: x.id, rank: ++top, isNew: false, ...pick(x), updatedAt: x.updatedAt, updatedBy: x.updatedBy }))]
      renumber()
      form.value = old.form
      ban.value = old.ban
      if (!rows.value.some((r) => r.id === selId.value)) selId.value = rows.value[0]?.id || null
    }
  } catch (e) {
    failed.value = true
    ui.fail(e)
  }
}
load()

// ---- 순위 묶음 ----
// 순위를 1부터 빈틈없이 다시 매긴다(묶음의 차례는 그대로)
function renumber() {
  let n = 0
  let prev = null
  rows.value.forEach((r) => {
    if (r.rank !== prev) n++
    prev = r.rank
    r.rank = n
  })
}
const groups = computed(() => {
  const out = []
  rows.value.forEach((r) => {
    const g = out[out.length - 1]
    if (g && g.rank === r.rank) g.items.push(r)
    else out.push({ rank: r.rank, items: [r] })
  })
  return out.map((g) => ({ ...g, name: g.items.map((x) => x.group.trim()).find(Boolean) || '' }))
})
// 묶음을 위 · 아래로: 이웃 묶음과 자리를 바꾼다
function moveGroup(gi, dir) {
  const gs = groups.value.map((g) => g.items)
  const j = gi + dir
  if (j < 0 || j >= gs.length) return
  ;[gs[gi], gs[j]] = [gs[j], gs[gi]]
  rows.value = gs.flatMap((items, k) => items.map((r) => Object.assign(r, { rank: k + 1 })))
}
// 위와 묶기: 이 줄이 속한 묶음 전체를 바로 위 묶음과 같은 순위로
function joinUp(gi) {
  const up = groups.value[gi - 1]
  if (!up) return
  groups.value[gi].items.forEach((r) => (r.rank = up.rank))
  renumber()
}
// 떼기: 묶음에서 빼서 그 묶음 바로 아래의 새 순위로
function detach(gi, r) {
  const g = groups.value[gi]
  const last = g.items.filter((x) => x !== r).pop()
  const rest = rows.value.filter((x) => x !== r)
  rest.splice(rest.indexOf(last) + 1, 0, r)
  r.rank = g.rank + 0.5
  rows.value = rest
  renumber()
}

// ---- 바뀐 것 ----
const rowDirty = (r) => r.isNew || JSON.stringify(pick(r)) !== JSON.stringify(pick(savedOf(r.id) || {}))
const orderDirty = computed(() => {
  const saved = data.value?.items || []
  const mine = rows.value.filter((r) => !r.isNew)
  return mine.length !== saved.length || mine.some((r, i) => r.id !== saved[i].id || r.rank !== (saved[i].rank || i + 1))
})
const newCount = computed(() => rows.value.filter((r) => r.isNew).length)
const editCount = computed(() => rows.value.filter((r) => !r.isNew && rowDirty(r)).length)
const setting = computed(() => data.value?.setting || null)
const limits = computed(() => data.value?.limits || { maxQuestions: { min: 1, max: 10 }, maxFollowUps: { min: 0, max: 4 } })
const settingDirty = computed(() => !!setting.value && (form.value.maxQuestions !== setting.value.maxQuestions || form.value.maxFollowUps !== setting.value.maxFollowUps))
const banDirty = computed(() => ban.value !== (data.value?.ban || ''))
const isTypes = computed(() => props.view === 'types')
const typesDirty = computed(() => newCount.value > 0 || editCount.value > 0 || orderDirty.value)
const dirty = computed(() => !!data.value && (isTypes.value ? typesDirty.value : settingDirty.value || banDirty.value))
// 채우지 않은 칸
const lack = (r) => (!r.name.trim() ? '질문 유형 이름을' : !r.description.trim() ? '설명을' : !r.criteria.trim() ? '질문 생성 기준을' : r.target !== 'ALL' && !r.rule.trim() ? '대상 조건을' : '')
const firstLack = computed(() => rows.value.filter(rowDirty).map((r) => [r, lack(r)]).find(([, l]) => l) || null)
const dupName = computed(() => {
  const seen = new Set()
  return rows.value.map((r) => r.name.trim()).find((n) => n && (seen.has(n) || !seen.add(n))) || ''
})
const ok = computed(() => !isTypes.value || (!firstLack.value && !dupName.value))
const note = computed(() => {
  if (!isTypes.value) return `저장하지 않은 변경: ${[settingDirty.value && '생성 설정', banDirty.value && '공통 금지 질문'].filter(Boolean).join(' · ')}`
  if (firstLack.value) return `‘${firstLack.value[0].name.trim() || '새 질문 유형'}’의 ${firstLack.value[1]} 채워 주세요`
  if (dupName.value) return `‘${dupName.value}’ 이름이 두 번 있습니다. 이름을 바꿔 주세요`
  const parts = [newCount.value && `새 질문 유형 ${newCount.value}개`, editCount.value && `고친 질문 유형 ${editCount.value}개`, orderDirty.value && '순서 · 순위 묶음'].filter(Boolean)
  return `저장하지 않은 변경: ${parts.join(' · ')}`
})
const enabledCount = computed(() => rows.value.filter((r) => r.enabled).length)

function resetAll() {
  rows.value = []
  fillAll()
}
// 다른 탭(질문 유형 ↔ 생성 설정 포함) · 면접 종류 · 유형 · 구분으로 가기 전에 묻는다(2026-12-15. 탭마다 따로 저장)
const guard = useUnsavedGuard(dirty, { reset: resetAll })

// ---- 저장 ----
const saving = ref(false)
const askRule = ref(null) // { bad: [이름], asks: [이름] }
function save() {
  if (!ok.value || saving.value) return
  if (!isTypes.value) return void write()
  const ch = rows.value.filter((r) => rowDirty(r) && r.target !== 'ALL').map((r) => [r, checkRule(r.rule, sources.value)])
  const bad = ch.filter(([, c]) => c.bad.length).map(([r]) => r.name)
  const asks = ch.filter(([, c]) => c.asks.length).map(([r]) => r.name)
  if (bad.length || asks.length) return void (askRule.value = { bad, asks })
  write()
}
async function write() {
  askRule.value = null
  saving.value = true
  const id = props.agent.id
  // 새로 만들면 서버가 맨 아래 순위에 붙이므로, 새 것이 있거나 순서 · 묶음을 바꿨으면 마지막에 순서와 순위를 한 번 더 보낸다
  const sendOrder = orderDirty.value || newCount.value > 0
  try {
    if (!isTypes.value) {
      if (settingDirty.value) await agentApi.saveQuestionSetting(id, { ...form.value })
      if (banDirty.value) await agentApi.saveQuestionBan(id, ban.value)
      await load()
      emit('changed')
      ui.toast(`${agentLabel(props.agent)}의 생성 설정을 저장했습니다. 이제부터 만드는 질문에 적용됩니다.`, 'ok')
      return
    }
    const body = (r) => ({ ...pick(r), rule: r.target === 'ALL' ? '' : r.rule })
    for (const r of rows.value.filter((x) => !x.isNew && rowDirty(x))) await agentApi.saveQuestionType(id, r.id, body(r))
    for (const r of rows.value.filter((x) => x.isNew)) {
      const made = await agentApi.addQuestionType(id, body(r))
      if (selId.value === r.id) selId.value = made.id
      Object.assign(r, { id: made.id, isNew: false })
    }
    if (sendOrder) await agentApi.orderQuestionTypes(id, rows.value.map((r) => r.id), Object.fromEntries(rows.value.map((r) => [r.id, r.rank])))
    await load()
    emit('changed')
    ui.toast(`${agentLabel(props.agent)}의 질문 유형을 저장했습니다. 이제부터 만드는 질문에 적용됩니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
    load({ keep: true })
  } finally {
    saving.value = false
  }
}

// ---- 추가 · 지우기 ----
const adding = ref(false)
function startNew() {
  adding.value = false
  const r = { id: `new-${++newSeq}`, rank: Math.max(0, ...rows.value.map((x) => x.rank)) + 1, isNew: true, ...blank(), updatedAt: null, updatedBy: null }
  rows.value = [...rows.value, r]
  selId.value = r.id
}
// 다른 면접 종류에서 고른 것: 맨 아래에 하나씩 새 순위로 "새로 추가"(묶음 이름은 비운다). 같은 이름이 있으면 " (가져옴)", 그래도 있으면 " (가져옴 2)" …
const NAME_MAX = 100
function imported(items) {
  adding.value = false
  let top = Math.max(0, ...rows.value.map((x) => x.rank))
  const added = items.map((x) => {
    const base = x.name.replace(/( \(가져옴( \d+)?\))+$/, '')
    let name = base
    for (let n = 1; rows.value.some((r) => r.name.trim() === name); n++) {
      const tag = n === 1 ? ' (가져옴)' : ` (가져옴 ${n})`
      name = base.slice(0, NAME_MAX - tag.length) + tag
    }
    const r = { id: `new-${++newSeq}`, rank: ++top, isNew: true, ...pick(x), name, group: '', updatedAt: null, updatedBy: null }
    rows.value = [...rows.value, r]
    return r
  })
  if (added.length) {
    selId.value = added[0].id
    ui.toast(`질문 유형 ${added.length}개를 맨 아래 순위에 붙였습니다. ‘저장’을 눌러야 만들어집니다.`, 'ok')
  }
}
const removing = ref(null)
const removeBusy = ref(false)
function askRemove(r) {
  if (r.isNew) {
    rows.value = rows.value.filter((x) => x !== r)
    renumber()
    selId.value = rows.value[0]?.id || null
    return
  }
  removing.value = r
}
async function removeType() {
  removeBusy.value = true
  try {
    await agentApi.removeQuestionType(props.agent.id, removing.value.id)
    ui.toast(`‘${removing.value.name}’ 질문 유형을 지웠습니다. 이미 만든 질문은 그대로 남습니다.`, 'ok')
    removing.value = null
    await load({ keep: true })
    emit('changed')
  } catch (e) {
    ui.fail(e)
  } finally {
    removeBusy.value = false
  }
}

const sel = computed({ get: () => rows.value.find((r) => r.id === selId.value) || null, set: () => {} })
const rankOf = (r) => `${groups.value.findIndex((g) => g.items.includes(r)) + 1}순위`
const statusOf = (r) => ruleStatus(r, sources.value)
const showRules = ref(false)
// 신입은 사용 중인 질문 유형마다 설정의 질문 수만큼 만든다(2026-12-28. API 명세 7장 · 18.2). 경력은 면접 종류 하나의 전체 수다
const perType = computed(() => props.agent.track === 'NEW_GRAD')
// 신입은 유형을 고르지 않고 사용 중인 유형을 모두 만든다: 고르기 · 건너뛰기 · 확인할 점 하나에 질문 하나는 경력의 규칙이다(2026-12-29)
const NEW_GRAD_RULES = [
  '사용 중인 질문 유형을 우선순위대로 모두 봅니다. 앞 유형에서 질문을 만들었다고 뒤 유형을 줄이거나 건너뛰지 않습니다.',
  '사용 중인 질문 유형마다 생성 설정의 질문 수까지 만들고, 질문마다 정한 수까지 예상 꼬리 질문을 붙입니다. 지원자 자료가 모자라 그 수를 채우지 못한 유형은 AI가 적은 이유와 함께 ‘개수 부족’으로 보입니다.',
  '대상 조건이 있는 질문 유형과 ‘모자랄 때만’ 질문 유형도 사용 중이면 똑같이 수에 들어갑니다. 조건에 해당하지 않거나 자료가 없어 만들지 못한 유형은 개수 부족(확인 필요)으로 남습니다.',
  '같은 사실을 다시 묻는 질문은 만들지 않습니다. 유형이 달라도 같습니다.',
  '질문은 지원자 정보의 구체적인 사실을 짚어서 묻고, 질문마다 고른 근거와 평가 가이드를 함께 만듭니다.',
]
const EXPERIENCED_RULES = [
  '지원자마다 대상 조건에 해당하는 질문 유형을 우선순위대로 고릅니다. ‘모든 지원자’ 질문 유형은 늘 해당합니다.',
  '같은 순위 묶음 안에서는 지원서와 관련이 큰 질문 유형부터 고르고, 한 영역에 질문이 몰리지 않게 나눠 만듭니다.',
  '생성 설정의 최대 질문 수까지 만들고, 질문마다 정한 수까지 예상 꼬리 질문을 붙입니다.',
  '대상 조건에 해당하지 않으면 건너뛰고 다음 순위로 넘어갑니다. 판단이 애매할 때는 질문 유형마다 정한 대로 합니다.',
  '‘모자랄 때만’ 질문 유형은 위 순위로 질문 수를 채우지 못했을 때만 씁니다.',
  'AI가 질문을 만들지 못하면 그 질문 유형의 대체 질문을 넣습니다.',
  '그래도 모자라면 모자란 채로 둡니다(확인할 점 하나에 질문 하나).',
  '질문 유형마다 ‘확인하려는 것’으로 지원자의 확인할 점을 먼저 쓰고, 확인할 점 하나에 질문 하나를 만듭니다.',
]
const RULES = computed(() => (perType.value ? NEW_GRAD_RULES : EXPERIENCED_RULES))
const COMMON = ['같은 경험이나 영역에 질문이 몰리지 않게 한다.', '특이사항이 없는 지원자도 주요 활동과 경험으로 질문을 만든다.', '학교명 · 성별 · 나이 등 블라인드 정보는 질문과 근거에 넣지 않는다.']
</script>

<template>
  <section v-if="failed && !data" class="p-4"><LoadFailed title="질문 유형과 설정을 불러오지 못했습니다" @retry="load()" /></section>
  <div v-else-if="!data" class="space-y-2 p-4"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
  <template v-else>
    <!-- 질문 유형 -->
    <div v-if="view === 'types'" class="grid items-start gap-4 p-4 lg:grid-cols-[400px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
      <section class="min-w-0">
        <header class="flex items-center gap-2 pb-1">
          <h2 class="h-sec">질문 유형 우선순위</h2>
          <span class="text-[0.84rem] tabular-nums text-faint">사용 {{ enabledCount }} / {{ rows.length }}개</span>
          <button type="button" class="btn btn-ghost btn-icon btn-sm ml-auto" title="질문을 만드는 규칙 보기" aria-label="질문을 만드는 규칙 보기" @click="showRules = true"><Info :size="17" /></button>
        </header>
        <p class="help-note text-[0.84rem] leading-snug text-sub">위 순위부터 질문을 만듭니다. 같은 묶음 안의 질문 유형은 우선순위가 같고, 묶음 안의 순서는 뜻이 없습니다.</p>
        <div v-if="rows.length" class="mt-3 space-y-2">
          <div v-for="(g, gi) in groups" :key="g.items[0].id" class="overflow-hidden rounded-lg border" :class="g.items.length > 1 ? 'border-brand/40' : 'border-line'">
            <div class="flex items-center gap-2 border-b border-line bg-sunken/60 px-3 py-1.5">
              <span class="shrink-0 rounded px-1.5 py-0.5 text-[0.76rem] font-bold leading-none bg-ink text-surface">{{ gi + 1 }}순위</span>
              <span v-if="g.items.length > 1" class="flex items-center gap-1 text-[0.8rem] font-semibold text-brand"><Link2 :size="13" />같은 순위 {{ g.items.length }}개</span>
              <span v-if="g.name" class="truncate text-[0.82rem] font-semibold">{{ g.name }}</span>
              <span class="ml-auto flex shrink-0">
                <button type="button" class="btn btn-ghost btn-icon btn-sm" title="묶음을 위로" aria-label="묶음을 위로" :disabled="gi === 0 || saving" @click="moveGroup(gi, -1)"><ChevronUp :size="16" /></button>
                <button type="button" class="btn btn-ghost btn-icon btn-sm" title="묶음을 아래로" aria-label="묶음을 아래로" :disabled="gi === groups.length - 1 || saving" @click="moveGroup(gi, 1)"><ChevronDown :size="16" /></button>
              </span>
            </div>
            <div
              v-for="(r, ri) in g.items"
              :key="r.id"
              class="flex cursor-pointer items-center gap-2 border-b border-line px-3 py-2.5 last:border-b-0"
              :class="[selId === r.id ? 'bg-brand-soft/50' : 'hover:bg-sunken/60', g.items.length > 1 ? 'border-l-2 border-l-brand/50' : '']"
              tabindex="0"
              @click="selId = r.id"
              @keydown.enter.self="selId = r.id"
            >
              <span class="min-w-0 flex-1" :class="{ 'opacity-60': !r.enabled }">
                <span class="flex flex-wrap items-center gap-1.5">
                  <span class="font-semibold">{{ r.name.trim() || '새 질문 유형' }}</span>
                  <span v-if="r.isNew" class="badge tone-brand">새로 추가</span>
                  <span v-else-if="rowDirty(r)" class="badge tone-warn">고침</span>
                  <span v-if="r.onlyFill" class="badge tone-neutral">모자랄 때만</span>
                  <span v-if="r.ban" class="badge tone-warn">금지 질문 있음</span>
                  <span v-if="statusOf(r)" class="badge" :class="`tone-${toneOf(RULE_STATUS, statusOf(r))}`">{{ labelOf(RULE_STATUS, statusOf(r)) }}</span>
                </span>
                <span class="mt-0.5 block truncate text-[0.82rem] text-sub" :title="r.description">{{ r.description || '설명 없음' }}</span>
              </span>
              <span class="flex shrink-0 items-center gap-1" @click.stop>
                <button v-if="gi > 0 && ri === 0" type="button" class="btn btn-ghost btn-sm px-1.5 text-[0.8rem]" title="바로 위 순위와 같은 순위로 묶습니다" :disabled="saving" @click="joinUp(gi)"><Link2 :size="13" />위와 묶기</button>
                <button v-else-if="ri > 0" type="button" class="btn btn-ghost btn-sm px-1.5 text-[0.8rem]" title="묶음에서 떼어 바로 아래 순위로 둡니다" :disabled="saving" @click="detach(gi, r)"><Unlink :size="13" />떼기</button>
                <ToggleSwitch v-model="r.enabled" :label="`${r.name} 사용`" :disabled="saving" />
              </span>
            </div>
          </div>
        </div>
        <EmptyState v-else title="아직 질문 유형이 없습니다" hint="질문 유형 추가를 눌러 이 면접 종류의 첫 질문 유형을 만들어 주세요.">
          <template #icon><ListChecks :size="22" /></template>
        </EmptyState>
        <button type="button" class="btn mt-2 w-full border-dashed" :disabled="saving" @click="adding = true"><Plus :size="16" />질문 유형 추가</button>
        <!-- 시스템이 늘 지키는 규칙(고치지 않는다) -->
        <div class="mt-3 rounded-md bg-sunken p-3">
          <p class="text-[0.84rem] font-semibold">모든 질문 유형에 공통 적용</p>
          <ul class="mt-1 list-disc space-y-0.5 pl-4 text-[0.82rem] leading-snug text-sub">
            <li v-for="c in COMMON" :key="c">{{ c }}</li>
          </ul>
          <p class="mt-1.5 text-[0.78rem] leading-snug text-faint">이 면접 종류에서 따로 막을 질문은 ‘생성 설정’ 탭의 공통 금지 질문에 적습니다.</p>
        </div>
      </section>

      <QuestionTypeForm v-if="sel" :key="sel.id" v-model:item="sel" :agent="agent" :sources="sources" :rank-label="rankOf(sel)" :is-new="sel.isNew" @remove="askRemove(sel)" />
      <section v-else class="card"><EmptyState title="질문 유형을 고르세요" hint="왼쪽 목록에서 고르면 여기에서 고칩니다." /></section>
    </div>

    <!-- 생성 설정 -->
    <div v-else class="max-w-[760px] space-y-6 p-4">
      <!-- 이 탭의 저장 줄은 생성 설정 · 공통 금지 질문만 저장한다(2026-12-15) -->
      <p class="border-l-2 border-brand pl-3.5 text-[0.95rem] font-semibold leading-snug">지금 저장된 설정: {{ perType ? '질문 유형마다' : '지원자 한 명에게' }} 질문 최대 {{ setting.maxQuestions }}개, {{ setting.maxFollowUps ? `질문마다 예상 꼬리 질문 최대 ${setting.maxFollowUps}개` : '예상 꼬리 질문은 만들지 않음' }}</p>
      <div class="grid gap-6 sm:grid-cols-2">
        <div>
          <p class="label mb-1">{{ perType ? '질문 유형마다 만드는 최대 질문 수' : '지원자 한 명에게 만드는 최대 질문 수' }}</p>
          <div class="flex items-center gap-2"><NumberStepper v-model="form.maxQuestions" :min="limits.maxQuestions.min" :max="limits.maxQuestions.max" :disabled="saving" /><span class="text-[0.9rem] text-sub">개</span></div>
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">{{ perType ? '사용 중인 질문 유형 하나마다 만드는 질문의 최대 개수' : '면접 한 번에 만드는 질문의 최대 개수' }} ({{ limits.maxQuestions.min }}~{{ limits.maxQuestions.max }}){{ perType ? '. 유형이 3개이고 5개로 정하면 15개까지 만듭니다' : '' }}</p>
        </div>
        <div>
          <p class="label mb-1">질문마다 예상 꼬리 질문 수</p>
          <div class="flex items-center gap-2"><NumberStepper v-model="form.maxFollowUps" :min="limits.maxFollowUps.min" :max="limits.maxFollowUps.max" :disabled="saving" /><span class="text-[0.9rem] text-sub">개</span></div>
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">질문을 만들 때 미리 붙이는 꼬리 질문 수. 0이면 만들지 않습니다 ({{ limits.maxFollowUps.min }}~{{ limits.maxFollowUps.max }}). <template v-if="!agent.liveEnabled">이 면접 종류는 면접 AI를 쓰지 않아, 면접 중에는 이 예상 꼬리 질문을 씁니다.</template></p>
        </div>
      </div>
      <div>
        <label class="label mb-1 block" for="qs-ban">공통 금지 질문<span class="ml-1 font-normal text-faint">(선택) 이 면접 종류의 모든 질문 유형에 적용됩니다</span></label>
        <textarea id="qs-ban" v-model="ban" class="input" rows="5" maxlength="1000" :disabled="saving" placeholder="예: 출신 지역, 가족 관계, 혼인 여부를 묻는 질문은 하지 않는다" />
        <p class="mt-1 text-[0.78rem] leading-snug text-faint">{{ data.banAt ? `마지막 저장 ${ymd(data.banAt)} · ${data.banBy}` : '질문 유형마다 따로 둘 금지 질문은 그 질문 유형에 적습니다.' }}</p>
      </div>
      <p class="help-note text-[0.78rem] leading-snug text-faint">{{ setting.savedAt ? `생성 설정 마지막 저장 ${ymd(setting.savedAt)} · ${setting.savedBy}. ` : '' }}저장한 뒤에 만드는 질문부터 적용됩니다. 이미 만든 질문은 바뀌지 않고, 다시 만들 때 새 값이 쓰입니다.</p>
    </div>

    <SaveBar :dirty="dirty" :busy="saving" :ok="ok" :note="note" @reset="resetAll" @save="save" />
  </template>

  <Modal v-if="showRules" title="질문을 만드는 규칙" @close="showRules = false">
    <ol class="list-decimal space-y-1.5 pl-5 text-[0.9rem] leading-relaxed">
      <li v-for="r in RULES" :key="r">{{ r }}</li>
    </ol>
  </Modal>
  <QuestionTypeAddDialog v-if="adding" :agent="agent" :items="rows" @close="adding = false" @create="startNew" @imported="imported" />
  <ConfirmDialog v-if="removing" title="질문 유형 지우기" confirm-label="지우기" danger :busy="removeBusy" @cancel="removing = null" @confirm="removeType">
    <p>‘{{ removing.name }}’ 질문 유형을 {{ agentLabel(agent) }}에서 지웁니다. 이미 만든 질문은 그대로 남습니다. 되돌릴 수 없습니다.</p>
  </ConfirmDialog>
  <ConfirmDialog v-if="askRule" title="대상 조건에 확인할 곳이 있습니다" cancel-label="돌아가서 고치기" confirm-label="그대로 저장" :busy="saving" @cancel="askRule = null" @confirm="write">
    <p v-if="askRule.bad.length">쓸 수 없는 지원자 정보 항목이 들어 있습니다: {{ askRule.bad.join(', ') }}. 이대로 저장하면 목록에 ‘고칠 것 있음’으로 표시됩니다.</p>
    <p v-if="askRule.asks.length">기준이 모호한 표현이 있습니다: {{ askRule.asks.join(', ') }}. AI가 지원자마다 다르게 판단할 수 있습니다.</p>
  </ConfirmDialog>
  <UnsavedDialog :guard="guard" :message="isTypes ? '저장하지 않은 질문 유형 · 순서가 있습니다. 버리면 고치던 내용이 사라집니다.' : '저장하지 않은 생성 설정 · 공통 금지 질문이 있습니다. 버리면 고치던 내용이 사라집니다.'" />
</template>
