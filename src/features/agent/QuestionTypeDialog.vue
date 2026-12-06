<script setup>
// 질문 유형 만들기 · 수정 팝업(4단계).
// 2026-12-02 사용자 결정("질문 유형 가져오기" → "권장대로"): 참고 목업(dsinterview_mockup.html 12/2판)의 질문 유형 팝업 기능을 그대로 가져오고 모양만 우리 것으로 그렸다.
//   11/27에 "수정 전 방식으로 돌리자"고 되돌렸던 두 가지(대상 조건을 글로 적기, 단계 팝업)를 이번 결정으로 다시 넣었다.
// 가져온 기능(참고 목업의 qtForm · descHtml · qtStep · qtSave · qtTestRun · qtIns · qtAsk):
//   ① 무엇을 물을까: 질문 유형 이름 · 설명 · 질문 생성 기준
//   ② 누구에게 물을까: 조건에 해당하는 지원자 / 모든 지원자. 대상 조건은 글 한 덩이에 「지원자 정보.항목」을 넣어 적는다(오른쪽 목록을 누르면 커서 자리에 들어간다).
//      쓸 수 없는 항목(빨간 세로선), 기준이 모호한 표현(주황 세로선 + 고르면 문장을 붙이는 단추), 날짜 계산은 시스템 계산 값을 쓰라는 안내. 판단이 애매하면: 질문 만들지 않음 / 질문 만들기
//   ③ 실제 지원자로 테스트: 이 유형의 지원자 6명을 뽑아 해당 · 해당 없음 · 판단 불가와 근거를 보여 준다. 다시 뽑기, 번호로 지원자 넣기. 건너뛸 수 있다(목록에 "테스트 안 함")
//   ④ 마무리: 질문 예시 · 대체 질문 · 금지 질문(모두 선택), 이 질문 유형 사용
//   새로 만들 때는 단계를 차례로 넘어간다. 고칠 때는 위의 단계를 눌러 바로 옮기고 어느 단계에서든 저장한다.
//   저장 전에 쓸 수 없는 항목이나 모호한 표현이 있으면 한 번 묻는다(ConfirmDialog).
// 2026-12-02 모양 점검(사용자 "7개 고쳐줘")으로 우리 팝업의 틀에 맞췄다(페르소나 편집 팝업과 같은 틀):
//   - ① · ④(그리고 ②의 "모든 지원자")는 왼쪽 입력 + 오른쪽 340px "질문 유형 요약"(세로선). 팝업 높이를 단계마다 같게 둔다(단계를 옮겨도 창이 움직이지 않게)
//   - 구역 제목은 밑줄 있는 h-sec, 칸 이름은 label 로 통일. 필수 표시(*)와 누른 뒤의 빨간 글 대신, 다 채우기 전에는 "다음" · "추가" · "저장"을 꺼 둔다(다른 팝업과 같은 방식)
//   - 파란 주 단추는 아래 줄 하나만("테스트 실행"은 보통 단추). 항목 목록은 테두리 상자 대신 위아래 선
// 바꾼 낱말: 유형명 → 질문 유형 이름, 이력서 항목 → 지원자 정보 항목, 기본 질문 → 대체 질문, LLM → AI, 수험번호 → 접수번호 · 지원자ID,
//   "채용을 골라 테스트" → 이 유형의 지원자에서 뽑는다(우리 목업에는 채용 회차를 고르는 곳이 없다. 새 문서 9절).
// 빠진 것: "항목 설명은 데이터 연결에서 관리"(DB 이름을 화면에 내지 않는다. CLAUDE.md 5장), 해당하는 예 · 해당하지 않는 예(참고 목업 화면에 칸이 없다).
// 2026-11-29 사용자 지시: 고친 값이 있을 때 창을 닫으려 하면(취소, X, Esc, 바깥 누르기) 먼저 묻는다(lib/unsaved.js).
import { computed, nextTick, ref, watch } from 'vue'
import { Check, CircleCheckBig, CircleOff, Plus, RefreshCw, Trash2 } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import SearchBox from '@/components/SearchBox.vue'
import { FIELD_TYPE, appendSentence, checkRule, ruleStatus, token } from './rule-text.js'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { APPLICANT_TYPE, QUESTION_TARGET, RULE_STATUS, RULE_TEST, RULE_UNSURE, agentLabel, codeOptions, labelOf, toneOf } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'

const props = defineProps({
  sources: { type: Array, default: () => [] }, // 대상 조건에서 고를 수 있는 지원자 정보와 항목(서버가 준다)
  agent: { type: Object, required: true },
  items: { type: Array, required: true }, // 지금 질문 유형 목록(우선순위 순)
  editId: { type: Number, default: null },
})
const emit = defineEmits(['close', 'saved'])

const ui = useUi()
const track = props.agent.track
// 예시 글은 구분에 맞춘다(지원자 정보가 다르다)
const EX = {
  NEW_GRAD: {
    name: '예: 고학점', description: '예: 학점이 높은 사람', criteria: '예: 취업 외 진로 고민과 취업을 선택한 배경을 확인한다',
    rule: '예: 「학력사항.환산학점」이 4.3 이상인 지원자', examples: '예: 학업 성과가 좋은데 대학원 대신 취업을 선택한 이유는 무엇인가요?',
    fallback: '예: 대학원 진학을 고려해 본 적이 있나요?', ban: '예: 특정 교수나 수업에 대한 평가를 묻지 않는다', idName: '접수번호', idEx: '예: 0003',
  },
  EXPERIENCED: {
    name: '예: 잦은 이직', description: '예: 재직 기간이 짧은 회사가 여러 곳인 사람', criteria: '예: 이직을 결정한 기준과 다음 회사에서 기대한 것을 확인한다',
    rule: '예: 「근무경력.입사일」부터 「근무경력.퇴사일」까지 24개월 미만인 경력이 2건 이상인 지원자', examples: '예: 가장 최근에 회사를 옮길 때 무엇을 기준으로 결정했나요?',
    fallback: '예: 지금까지 회사를 옮긴 이유를 순서대로 말씀해 주세요.', ban: '예: 전 직장의 영업 비밀에 해당하는 내용은 묻지 않는다', idName: '지원자ID', idEx: '예: 0012',
  },
}[track]
const STEPS = ['무엇을 물을까', '누구에게 물을까', '실제 지원자로 테스트', '마무리']
const GUIDE = [
  '이 질문 유형으로 무엇을 확인하려는지 적습니다.',
  '이 질문을 누구에게 할지 AI에게 설명합니다. 이 기준으로 모든 지원자의 질문을 먼저 만들고, 면접위원이 나중에 페르소나로 질문을 바꿔도 이 기준은 그대로입니다. 지원자 정보 항목을 넣어 구체적으로 적을수록 판단이 정확해집니다.',
  '실제 지원자로 대상 조건이 뜻대로 동작하는지 확인합니다. 건너뛸 수도 있습니다.',
  '꼭 채우지 않아도 되는 설정입니다. 비워 두고 저장해도 됩니다.',
]

const isNew = !props.editId
const original = isNew ? null : props.items.find((x) => x.id === props.editId)
const order = original ? props.items.indexOf(original) + 1 : props.items.length + 1
const form = ref(
  original
    ? JSON.parse(JSON.stringify({
        name: original.name, description: original.description, criteria: original.criteria,
        target: original.target === 'ALL' ? 'ALL' : 'RULE', rule: original.rule || '', unsure: original.unsure === 'ASK' ? 'ASK' : 'SKIP', testedRule: original.testedRule || '',
        examples: original.examples || '', fallback: original.fallback || '', ban: original.ban || '', enabled: original.enabled !== false,
      }))
    : { name: '', description: '', criteria: '', target: 'RULE', rule: '', unsure: 'SKIP', testedRule: '', examples: '', fallback: '', ban: '', enabled: true },
)
const step = ref(1)
const busy = ref(false)
const confirm = ref(null) // { kind: 'BAD' | 'ASK' | 'DELETE' }

// 고친 값이 있으면 닫기 전에 묻는다(저장 · 삭제로 닫힐 때는 묻지 않는다)
const initial = JSON.stringify(form.value)
const guard = useUnsavedGuard(computed(() => JSON.stringify(form.value) !== initial))
const close = () => !busy.value && guard.ask(() => emit('close'))

// ---- 채운 칸 검사: 다 채우기 전에는 단추를 꺼 둔다 ----
const all = computed(() => form.value.target === 'ALL')
const ok1 = computed(() => ['name', 'description', 'criteria'].every((k) => form.value[k].trim()))
const ok2 = computed(() => all.value || !!form.value.rule.trim())
const okAll = computed(() => ok1.value && ok2.value)
const need = computed(() => {
  if (!ok1.value) return '질문 유형 이름, 설명, 질문 생성 기준을 채워 주세요.'
  if (!ok2.value) return '대상 조건을 적어 주세요.'
  return ''
})
// 지금 단계에서 "다음"을 누를 수 있는가(고칠 때는 언제나)
const canNext = computed(() => !isNew || (step.value === 1 ? ok1.value : step.value === 2 ? ok2.value : true))

// ---- ② 대상 조건 ----
const check = computed(() => checkRule(form.value.rule, props.sources))
const used = computed(() => new Set(check.value.tokens.map((t) => `${t.L}.${t.c}`)))
const fq = ref('')
const groups = computed(() => {
  const q = fq.value.trim()
  // 목록은 서버가 준다(부모 AgentPrepTab 이 GET /agents/:id/applicant-sources 로 받아 넘긴다. 2026-12-04 DB 대조 점검 C-8)
  return props.sources
    .map((g) => ({ ...g, source: g.name, fields: g.fields.filter((f) => !q || f.name.includes(q) || g.name.includes(q)) }))
    .filter((g) => g.fields.length)
})
const ROWS = { one: '지원자당 1개', many: '여러 건', calc: '서버가 미리 계산' }
const ruleEl = ref(null)
const caret = ref(null) // 대상 조건 칸의 마지막 커서 자리 [시작, 끝]
const keepCaret = (e) => (caret.value = [e.target.selectionStart, e.target.selectionEnd])
// 항목을 누르면 커서 자리에 「지원자 정보.항목」을 넣는다(커서를 둔 적이 없으면 글 끝에 띄어 붙인다)
async function insertToken(source, field) {
  const r = form.value.rule
  const tk = token(source, field)
  let [s, e] = caret.value && caret.value[0] <= r.length ? caret.value : [r.length, r.length]
  e = Math.min(e, r.length)
  const pre = r.slice(0, s)
  const ins = (pre && !/\s$/.test(pre) && !caret.value ? ' ' : '') + tk
  form.value.rule = pre + ins + r.slice(e)
  const at = s + ins.length
  caret.value = [at, at]
  await nextTick()
  ruleEl.value?.focus({ preventScroll: true })
  ruleEl.value?.setSelectionRange(at, at)
}
// 모호한 표현의 단추: 고른 문장을 글 끝에 붙인다
const answer = (a, k) => (form.value.rule = appendSentence(form.value.rule, a.add[k]))

// ---- ③ 테스트 ----
const test = ref({ rows: null, total: 0, seed: 0, busy: false, add: '', extra: [] })
const tested = computed(() => !!form.value.rule.trim() && form.value.testedRule === form.value.rule)
// 대상 조건을 고치면 지난 결과는 지운다(그 글로 한 테스트가 아니다)
watch(() => form.value.rule, () => (test.value.rows = null))
const hits = computed(() => (test.value.rows || []).filter((r) => r.result === 'HIT').length)
const unknown = computed(() => (test.value.rows || []).filter((r) => r.result === 'UNKNOWN').length)
const pct = computed(() => (test.value.rows?.length ? Math.round((hits.value / test.value.rows.length) * 100) : 0))
async function runTest({ again = false, add = '' } = {}) {
  if (!form.value.rule.trim()) return
  const T = test.value
  const extra = add ? [add, ...T.extra.filter((x) => x !== add)] : T.extra
  T.busy = true
  try {
    const seed = again ? T.seed + 3 : T.seed || 1
    // 판단에 쓸 항목은 서버가 글에서 직접 읽는다(2026-12-04 DB 대조 점검 C-8)
    const res = await agentApi.testQuestionRule(props.agent.id, { rule: form.value.rule, seed, extra })
    Object.assign(T, { rows: res.rows, total: res.total, seed, extra })
    form.value.testedRule = res.testedRule
    if (add) {
      T.add = ''
      ui.toast(`${res.rows[0]?.name || '지원자'} 지원자를 넣었습니다.`, 'ok')
    }
  } catch (e) {
    ui.fail(e)
  } finally {
    T.busy = false
  }
}

// ---- 오른쪽 요약 ----
const status = computed(() => ruleStatus(form.value, props.sources))

// ---- 단계 옮기기 ----
function next() {
  if (!canNext.value) return
  if (step.value === 2 && all.value) step.value = 4
  else step.value = Math.min(4, step.value + 1)
}
const prev = () => (step.value = step.value === 4 && all.value ? 2 : Math.max(1, step.value - 1))
// 고칠 때만 위의 단계를 눌러 바로 옮긴다(모든 지원자이면 ③은 건너뛴다)
const go = (n) => {
  if (!isNew) step.value = all.value && n === 3 ? 4 : n
}

// ---- 저장 ----
function save() {
  if (!okAll.value || busy.value) return
  if (!all.value && check.value.bad.length) return void (confirm.value = { kind: 'BAD' })
  if (!all.value && check.value.asks.length) return void (confirm.value = { kind: 'ASK' })
  write()
}
async function write() {
  busy.value = true
  try {
    const body = { ...form.value, rule: all.value ? '' : form.value.rule, testedRule: all.value ? '' : form.value.testedRule }
    if (isNew) await agentApi.addQuestionType(props.agent.id, body)
    else await agentApi.saveQuestionType(props.agent.id, props.editId, body)
    ui.toast(isNew ? '질문 유형을 추가했습니다. 우선순위 맨 아래에 들어갔습니다.' : '질문 유형을 저장했습니다.', 'ok')
    confirm.value = null
    guard.release()
    emit('saved')
  } catch (e) {
    confirm.value = null
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
// 확인 창에서 "돌아가서 수정"
function backToRule() {
  confirm.value = null
  step.value = 2
}
async function remove() {
  busy.value = true
  try {
    await agentApi.removeQuestionType(props.agent.id, props.editId)
    ui.toast(`‘${original.name}’ 질문 유형을 삭제했습니다.`, 'ok')
    confirm.value = null
    guard.release()
    emit('saved')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
const nextLabel = computed(() => (step.value === 3 && !tested.value ? '건너뛰고 다음' : '다음'))
// 요약 칸을 함께 두는 단계: ①, ④, 그리고 ②의 "모든 지원자"
const withSummary = computed(() => step.value === 1 || step.value === 4 || (step.value === 2 && all.value))
</script>

<template>
  <Modal :title="`${isNew ? '질문 유형 만들기' : '질문 유형 수정'} · ${agentLabel(agent)}`" max-width="1080px" @close="close">
    <!-- 단계 줄: 새로 만들 때는 보기만, 고칠 때는 눌러서 옮긴다 -->
    <ol class="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-line pb-3">
      <template v-for="(l, k) in STEPS" :key="l">
        <li v-if="k" class="h-px w-6 bg-line" aria-hidden="true" />
        <li>
          <component
            :is="isNew ? 'span' : 'button'"
            :type="isNew ? undefined : 'button'"
            class="flex items-center gap-2 rounded-md px-1.5 py-1 text-[0.88rem]"
            :class="[k + 1 === step ? 'font-semibold text-ink' : 'text-sub', !isNew && 'hover:bg-sunken disabled:opacity-50', all && k === 2 && 'opacity-60']"
            :disabled="!isNew && all && k === 2 ? true : undefined"
            :aria-current="k + 1 === step ? 'step' : undefined"
            @click="go(k + 1)"
          >
            <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[0.78rem] font-semibold tabular-nums" :class="k + 1 === step ? 'bg-ink text-surface' : 'bg-sunken text-sub'">
              <Check v-if="isNew && k + 1 < step && !(all && k === 2)" :size="13" /><template v-else>{{ k + 1 }}</template>
            </span>
            {{ l }}<span v-if="all && k === 2" class="text-[0.78rem] font-normal text-faint">(건너뜀)</span>
          </component>
        </li>
      </template>
    </ol>
    <p class="mb-4 mt-3 text-[0.86rem] leading-snug text-sub">
      {{ GUIDE[step - 1] }}<template v-if="!isNew"> 위의 단계를 눌러 바로 옮길 수 있고, 어느 단계에서든 저장할 수 있습니다.</template>
    </p>

    <!-- 단계마다 높이를 같게 둔다: 단계를 옮겨도 창이 위아래로 움직이지 않는다 -->
    <div class="grid min-h-[calc(88vh-225px)] items-start gap-x-6 gap-y-5" :class="withSummary || step === 2 ? 'lg:grid-cols-[minmax(0,1fr)_340px]' : ''">
      <!-- ① 무엇을 물을까 -->
      <section v-if="step === 1" class="min-w-0">
        <h3 class="h-sec border-b border-line pb-2.5">질문 유형 정보</h3>
        <div class="space-y-4 pt-3">
          <div>
            <label class="label mb-1 block" for="qt-name">질문 유형 이름</label>
            <input id="qt-name" v-model="form.name" class="input" maxlength="100" autocomplete="off" :placeholder="EX.name" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">질문 준비 목록에 이 이름으로 나옵니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-desc">설명</label>
            <input id="qt-desc" v-model="form.description" class="input" maxlength="500" autocomplete="off" :placeholder="EX.description" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">어떤 지원자에게 쓰는 질문 유형인지 한 줄로 적습니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-criteria">질문 생성 기준</label>
            <textarea id="qt-criteria" v-model="form.criteria" class="input" rows="5" :placeholder="EX.criteria" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 질문을 만들 때 따르는 기준입니다. 무엇을 확인할지 구체적으로 적습니다.</p>
          </div>
        </div>
      </section>

      <!-- ② 누구에게 물을까 -->
      <section v-else-if="step === 2" class="min-w-0">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
          <h3 class="h-sec">질문 대상</h3>
          <div class="flex gap-2" role="group" aria-label="질문 대상">
            <button v-for="{ value: v } in codeOptions(QUESTION_TARGET, { keys: ['RULE', 'ALL'], keep: form.target })" :key="v" type="button" class="btn btn-sm" :class="form.target === v ? 'border-ink bg-sunken' : 'text-sub'" :aria-pressed="form.target === v" @click="form.target = v">{{ labelOf(QUESTION_TARGET, v) }}</button>
          </div>
        </header>
        <div class="space-y-4 pt-3">
          <p v-if="all" class="rounded-md bg-sunken p-3 text-[0.88rem] leading-relaxed">대상 조건 없이 <b>모든 지원자</b>에게 이 질문 유형의 질문을 만듭니다. 지원 동기처럼 누구에게나 묻는 질문에 씁니다. 실제 지원자로 테스트하는 단계는 건너뜁니다.</p>
          <template v-else>
            <div>
              <div class="mb-1 flex items-center justify-between gap-2">
                <label class="label block" for="qt-rule">대상 조건</label>
                <span class="text-[0.78rem] text-faint">AI에게 이 글이 그대로 전달됩니다</span>
              </div>
              <textarea id="qt-rule" ref="ruleEl" v-model="form.rule" class="input" rows="5" maxlength="1000" :placeholder="EX.rule" @select="keepCaret" @keyup="keepCaret" @click="keepCaret" @input="keepCaret" />
              <!-- 글에 넣은 항목 -->
              <div class="mt-1.5 flex flex-wrap items-center gap-1.5">
                <template v-if="check.tokens.length">
                  <span class="text-[0.82rem] text-faint">판단에 쓸 항목 {{ check.tokens.length }}개</span>
                  <span v-for="t in check.tokens" :key="`${t.L}.${t.c}`" class="badge" :class="t.ok ? 'tone-neutral' : 'tone-bad'" :title="t.ok ? t.hint || `${t.L}의 ${t.c}` : t.why">{{ t.L }} › {{ t.c }}</span>
                </template>
                <span v-else class="text-[0.82rem] leading-snug text-faint">오른쪽 목록에서 항목을 누르면 커서 자리에 「지원자 정보.항목」이 들어갑니다.</span>
              </div>
              <!-- 검사 결과: 경고는 색 면 대신 왼쪽 세로선 -->
              <div v-if="check.bad.length || check.asks.length || check.notes.length" class="mt-3 space-y-2">
                <p v-for="t in check.bad" :key="`b-${t.L}.${t.c}`" class="border-l-2 border-bad pl-3 text-[0.86rem] leading-snug text-bad">{{ token(t.L, t.c) }} {{ t.why }}</p>
                <div v-for="(a, i) in check.asks" :key="`a-${i}`" class="border-l-2 border-warn pl-3 text-[0.86rem] leading-snug">
                  <p class="text-warn">{{ a.q }}</p>
                  <div v-if="a.opts.length" class="mt-1.5 flex flex-wrap gap-1.5">
                    <button v-for="(o, k) in a.opts" :key="o" type="button" class="btn btn-sm" :title="`글 끝에 ‘${a.add[k]}’를 붙입니다`" @click="answer(a, k)">{{ o }}</button>
                  </div>
                </div>
                <p v-for="(n, i) in check.notes" :key="`n-${i}`" class="border-l-2 border-line pl-3 text-[0.86rem] leading-snug text-sub">{{ n }}</p>
              </div>
            </div>
            <div>
              <p class="label mb-1">판단이 애매하면</p>
              <div class="flex gap-2" role="group" aria-label="판단이 애매하면">
                <button v-for="{ value: v } in codeOptions(RULE_UNSURE, { keys: ['SKIP', 'ASK'], keep: form.unsure })" :key="v" type="button" class="btn btn-sm" :class="form.unsure === v ? 'border-ink bg-sunken' : 'text-sub'" :aria-pressed="form.unsure === v" @click="form.unsure = v">{{ labelOf(RULE_UNSURE, v) }}</button>
              </div>
              <p class="mt-1 text-[0.82rem] leading-snug text-faint">지원자 정보가 비어 있거나 기준에 걸칠 때 AI가 어떻게 할지 정합니다.</p>
            </div>
          </template>
        </div>
      </section>

      <!-- ③ 실제 지원자로 테스트 -->
      <section v-else-if="step === 3" class="min-w-0">
        <header class="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
          <h3 class="h-sec">테스트</h3>
          <span class="flex items-center gap-2">
            <button type="button" class="btn btn-sm" :disabled="test.busy || !test.rows" @click="runTest({ again: true })"><RefreshCw :size="14" />다시 뽑기</button>
            <button type="button" class="btn btn-sm" :class="test.rows ? '' : 'border-ink'" :disabled="test.busy || !form.rule.trim()" @click="runTest()">{{ test.busy ? '판단하는 중…' : '테스트 실행' }}</button>
          </span>
        </header>
        <div class="space-y-3 pt-3">
          <div class="rounded-md bg-sunken p-3 text-[0.88rem]">
            <p class="text-[0.78rem] font-semibold text-faint">대상 조건</p>
            <p class="mt-0.5 leading-relaxed">{{ form.rule || '대상 조건이 비어 있습니다. 이전 단계에서 적어 주세요.' }}</p>
          </div>
          <div class="flex flex-wrap items-center justify-between gap-3">
            <p class="text-[0.86rem] text-sub">{{ labelOf(APPLICANT_TYPE, agent.applicantType) }} 지원자 가운데 6명을 골라 대상 조건에 해당하는지 판단합니다.</p>
            <form class="flex w-full max-w-md gap-2" @submit.prevent="test.add.trim() && runTest({ add: test.add.trim() })">
              <input v-model="test.add" class="input" autocomplete="off" :aria-label="`${EX.idName}로 지원자 넣기`" :placeholder="`${EX.idName}로 지원자 넣기 (${EX.idEx})`" />
              <button type="submit" class="btn shrink-0" :disabled="!test.rows || test.busy || !test.add.trim()">넣기</button>
            </form>
          </div>

          <template v-if="test.rows">
            <div class="flex flex-wrap items-baseline justify-between gap-2 pt-1">
              <p class="text-[0.95rem] font-semibold">예시 지원자 {{ test.rows.length }}명 중 {{ hits }}명 해당 <span :class="pct >= 75 || pct === 0 ? 'text-warn' : 'text-ok'">({{ pct }}%)</span></p>
              <span class="text-[0.82rem] text-faint">판단 불가 {{ unknown }}명 · 이 유형의 지원자 {{ test.total }}명</span>
            </div>
            <p v-if="pct >= 75" class="border-l-2 border-warn pl-3 text-[0.86rem] leading-snug text-warn">대부분의 지원자가 해당합니다. 대상 조건이 너무 넓지 않은지 확인해 주세요. 기준이 되는 숫자나 구체적인 조건을 넣으면 좁혀집니다.</p>
            <p v-else-if="pct === 0" class="border-l-2 border-warn pl-3 text-[0.86rem] leading-snug text-warn">해당하는 지원자가 없습니다. 대상 조건이 너무 좁거나 이 유형의 지원자 정보에 맞는 값이 없을 수 있습니다.</p>
            <table class="w-full">
              <thead>
                <tr class="border-b border-line">
                  <th class="th w-[180px] whitespace-nowrap">지원자</th>
                  <th class="th w-[100px] whitespace-nowrap">결과</th>
                  <th class="th">근거</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="r in test.rows" :key="r.id" class="row-line">
                  <td class="td py-2.5 align-top"><span class="font-semibold">{{ r.name }}</span><span class="block text-[0.8rem] tabular-nums text-faint">{{ r.id }}</span></td>
                  <td class="td py-2.5 align-top"><span class="badge" :class="`tone-${toneOf(RULE_TEST, r.result)}`">{{ labelOf(RULE_TEST, r.result) }}</span></td>
                  <td class="td py-2.5 align-top text-[0.86rem] leading-snug text-sub">{{ r.reason }}</td>
                </tr>
              </tbody>
            </table>
            <p class="text-[0.78rem] leading-snug text-faint">실제로 질문을 만들 때는 이 유형의 모든 지원자를 판단하고, 근거를 질문에 함께 씁니다.</p>
          </template>
          <p v-else-if="tested" class="text-[0.86rem] text-sub">지금 대상 조건은 테스트를 마쳤습니다. 다시 확인하려면 ‘테스트 실행’을 누르세요.</p>
          <p v-else class="text-[0.86rem] text-faint">테스트를 실행하면 해당하는 지원자의 비율과 이유를 보여 줍니다. 대상 조건이 너무 넓거나 좁지 않은지 여기서 확인합니다. 건너뛰면 목록에 ‘테스트 안 함’으로 표시됩니다.</p>
        </div>
      </section>

      <!-- ④ 마무리 -->
      <section v-else class="min-w-0">
        <h3 class="h-sec border-b border-line pb-2.5">질문 예시와 금지 질문</h3>
        <div class="space-y-4 pt-3">
          <div>
            <label class="label mb-1 block" for="qt-examples">질문 예시<span class="ml-1 font-normal text-faint">(선택)</span></label>
            <textarea id="qt-examples" v-model="form.examples" class="input" rows="3" maxlength="1000" :placeholder="EX.examples" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 질문의 모양을 참고합니다. 한 줄에 하나씩 적습니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-fallback">대체 질문<span class="ml-1 font-normal text-faint">(선택)</span></label>
            <textarea id="qt-fallback" v-model="form.fallback" class="input" rows="2" maxlength="500" :placeholder="EX.fallback" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 질문을 만들지 못했을 때 대신 넣는 질문입니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-ban">금지 질문<span class="ml-1 font-normal text-faint">(선택)</span></label>
            <textarea id="qt-ban" v-model="form.ban" class="input" rows="2" maxlength="1000" :placeholder="EX.ban" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">이 질문 유형으로 질문을 만들 때 하지 말아야 할 질문입니다. 공통 금지 질문과 함께 적용됩니다.</p>
          </div>
          <div class="flex items-start justify-between gap-3 border-t border-line pt-4">
            <div>
              <p class="label">이 질문 유형 사용</p>
              <p class="mt-1 text-[0.82rem] leading-snug text-faint">끄면 질문을 만들 때 이 질문 유형을 건너뜁니다. 목록의 스위치로도 켜고 끕니다.</p>
            </div>
            <ToggleSwitch v-model="form.enabled" label="이 질문 유형 사용" />
          </div>
        </div>
      </section>

      <!-- 오른쪽: ②(조건)는 지원자 정보 항목, ① · ④ · ②(모든 지원자)는 질문 유형 요약 -->
      <aside v-if="step === 2 && !all" class="lg:sticky lg:top-0 lg:border-l lg:border-line lg:pl-6">
        <header class="flex items-center justify-between gap-2 border-b border-line pb-2.5">
          <h3 class="h-sec">지원자 정보 항목</h3>
          <span class="text-[0.78rem] text-faint">누르면 커서 자리에 들어갑니다</span>
        </header>
        <div class="pt-3">
          <SearchBox v-model="fq" placeholder="항목 검색" />
          <div class="mt-2 max-h-[340px] overflow-y-auto border-y border-line">
            <template v-for="g in groups" :key="g.source">
              <p class="sticky top-0 flex items-center justify-between gap-2 border-b border-line bg-surface px-1 pb-1.5 pt-2.5 text-[0.8rem] font-semibold text-sub">
                <span>{{ g.source }}</span><span class="font-normal text-faint">{{ ROWS[g.rows] }}</span>
              </p>
              <button
                v-for="f in g.fields"
                :key="f.name"
                type="button"
                class="row-line flex w-full items-start gap-2 px-1 py-2 text-left text-[0.86rem]"
                :title="`대상 조건의 커서 자리에 ${token(g.source, f.name)} 넣기`"
                @click="insertToken(g.source, f.name)"
              >
                <span class="badge tone-neutral shrink-0 text-[0.76rem]">{{ FIELD_TYPE[f.type] }}</span>
                <span class="min-w-0 flex-1">
                  <span :class="used.has(`${g.source}.${f.name}`) ? 'font-semibold' : ''">{{ f.name }}</span>
                  <span v-if="f.hint" class="block text-[0.78rem] leading-snug text-faint">{{ f.hint }}</span>
                </span>
                <Check v-if="used.has(`${g.source}.${f.name}`)" :size="15" class="mt-0.5 shrink-0 text-ok" /><Plus v-else :size="15" class="mt-0.5 shrink-0 text-faint" />
              </button>
            </template>
            <p v-if="!groups.length" class="py-3 text-[0.86rem] text-faint">‘{{ fq }}’에 맞는 항목이 없습니다.</p>
          </div>
        </div>
      </aside>
      <aside v-else-if="withSummary" class="lg:sticky lg:top-0 lg:border-l lg:border-line lg:pl-6">
        <h3 class="h-sec border-b border-line pb-2.5">질문 유형 요약</h3>
        <div class="space-y-3 pt-3">
          <div class="flex items-center gap-2 text-[0.95rem] font-semibold">
            <CircleCheckBig v-if="form.enabled" :size="17" class="text-ok" /><CircleOff v-else :size="17" class="text-faint" />{{ form.enabled ? '사용 중' : '사용 안 함' }}
          </div>
          <div>
            <p class="font-semibold" :class="form.name.trim() ? '' : 'text-faint'">{{ form.name.trim() || '이름을 아직 적지 않았습니다' }}</p>
            <p class="text-[0.86rem] leading-snug text-sub">{{ form.description.trim() || '설명 없음' }}</p>
          </div>
          <div>
            <p class="flex items-center gap-2 text-[0.78rem] font-semibold text-faint">
              {{ all ? '질문 대상' : '대상 조건' }}<span v-if="status" class="badge font-normal" :class="`tone-${toneOf(RULE_STATUS, status)}`">{{ labelOf(RULE_STATUS, status) }}</span>
            </p>
            <p v-if="all" class="mt-1 text-[0.88rem]">모든 지원자</p>
            <p v-else-if="form.rule.trim()" class="mt-1 border-l-2 border-brand pl-3 text-[0.88rem] leading-relaxed">{{ form.rule }}</p>
            <p v-else class="mt-1 text-[0.86rem] text-faint">아직 적지 않았습니다(②에서 적습니다)</p>
            <p v-if="!all" class="mt-1 text-[0.82rem] text-sub">판단이 애매하면: {{ labelOf(RULE_UNSURE, form.unsure) }}</p>
          </div>
          <p class="text-[0.86rem] text-sub">우선순위: {{ order }}번째{{ isNew ? ' (추가하면 맨 아래)' : '' }}</p>
          <p v-if="need" class="text-[0.78rem] leading-snug text-faint">{{ need }} 다 채우면 {{ isNew ? '다음으로 넘어가고 추가할' : '저장할' }} 수 있습니다.</p>
          <p v-else-if="original" class="text-[0.78rem] leading-snug text-faint">마지막 저장 {{ ymd(original.updatedAt) }} · {{ original.updatedBy }}</p>
        </div>
      </aside>
    </div>

    <template #footer>
      <button v-if="!isNew" type="button" class="btn btn-ghost mr-auto text-bad" :disabled="busy" @click="confirm = { kind: 'DELETE' }"><Trash2 :size="15" />삭제</button>
      <span v-if="isNew" class="mr-auto self-center text-[0.82rem] tabular-nums text-faint">{{ step }} / 4 단계</span>
      <button type="button" class="btn" :disabled="busy" @click="close">취소</button>
      <button v-if="step > 1" type="button" class="btn" :disabled="busy" @click="prev">이전</button>
      <button v-if="step < 4" type="button" class="btn" :class="isNew ? 'btn-primary' : ''" :disabled="busy || !canNext" :title="canNext ? '' : need" @click="next">{{ nextLabel }}</button>
      <button v-if="!isNew || step === 4" type="button" class="btn btn-primary" :disabled="busy || !okAll" :title="okAll ? '' : need" @click="save">{{ busy ? '저장하는 중…' : isNew ? '추가' : '저장' }}</button>
    </template>
  </Modal>

  <ConfirmDialog v-if="confirm?.kind === 'BAD'" title="수정이 필요한 부분이 있습니다" cancel-label="돌아가서 수정" confirm-label="그대로 저장" danger :busy="busy" @cancel="backToRule" @confirm="write">
    <p>이 구분에서 쓸 수 없는 지원자 정보 항목이 대상 조건에 들어 있습니다({{ check.bad.map((t) => token(t.L, t.c)).join(', ') }}).</p>
    <p>이대로 저장하면 AI가 그 값을 찾지 못하고, 목록에 ‘수정 필요’로 표시됩니다.</p>
  </ConfirmDialog>
  <ConfirmDialog v-if="confirm?.kind === 'ASK'" title="기준이 모호한 표현이 있습니다" cancel-label="돌아가서 수정" confirm-label="그대로 저장" :busy="busy" @cancel="backToRule" @confirm="write">
    <p>기준이 정해지지 않은 표현이 {{ check.asks.length }}개 있습니다. AI가 지원자마다 다르게 판단할 수 있습니다.</p>
    <p>이대로 저장하면 목록에 ‘기준 확인 필요’로 표시됩니다. 이대로 저장할까요?</p>
  </ConfirmDialog>
  <ConfirmDialog v-if="confirm?.kind === 'DELETE'" title="질문 유형 삭제" confirm-label="삭제" danger :busy="busy" @cancel="confirm = null" @confirm="remove">
    <p>‘{{ original.name }}’ 질문 유형을 {{ agentLabel(agent) }}에서 삭제합니다. 삭제한 뒤에는 되돌릴 수 없습니다.</p>
  </ConfirmDialog>

  <UnsavedDialog :guard="guard" :message="`${isNew ? '적던' : '고치던'} 질문 유형을 저장하지 않았습니다. 버리면 내용이 사라집니다.`" />
</template>
