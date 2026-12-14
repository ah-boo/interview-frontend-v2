<script setup>
// 질문 유형 고치기(오른쪽 칸). 2026-12-14 사용자 결정("전체를 다 가져와서 수정해줘"): 참고 목업 v4처럼 왼쪽 우선순위 목록에서 고르면 오른쪽 칸에서 바로 고친다.
// 예전의 4단계 팝업(QuestionTypeDialog.vue: 무엇을 물을까 → 누구에게 물을까 → 실제 지원자로 테스트 → 마무리)을 한 칸에 위에서 아래로 펼쳤다.
//   단계 대신 구역: 질문 유형 정보(이름 · 묶음 이름 · 설명 · 질문 생성 기준 · 확인하려는 것) → 대상(모든 지원자 / 대상 조건에 맞는 지원자, 대상 조건 글, 지원자 정보 항목 넣기,
//   판단이 애매하면, 실제 지원자로 테스트) → 질문 예시 · 대체 질문 · 금지 질문 → 모자랄 때만.
//   참고 목업에서 더한 칸: 묶음 이름(같은 순위 묶음의 이름), 확인하려는 것(지원자 상세의 "확인할 점"을 이 글로 만든다), 모자랄 때만. 직무 지식 목록 사용은 2026-12-14 직무 지식 목록 탭과 함께 뺐다(사용자 지시 "직무 지식 목록 탭은 빼자").
//   우리 것에서 남긴 것: 「지원자 정보.항목」 검사(쓸 수 없는 항목 · 모호한 표현), 판단이 애매하면, 실제 지원자로 테스트(참고 목업에는 없다).
//   참고 목업 v9(2026-12-14 사용자 "이것도 수정에 참고하자"): 오른쪽 칸 "지원자 정보 항목"을 누르면 마지막으로 누른 글 칸(질문 생성 기준 · 대상 조건.
//   처음에는 질문 생성 기준)의 커서 자리에 「지원자 정보.항목」이 들어간다. 예전의 대상 조건 아래 "지원자 정보 항목 넣기" 펼침은 이 칸으로 바꿨다.
// 고친 값은 바로 저장하지 않는다. 부모(AgentQuestionTab)가 들고 있다가 아래 저장 줄의 "저장"으로 한꺼번에 저장한다.
import { computed, nextTick, ref, watch } from 'vue'
import { Check, Plus, RefreshCw, Trash2 } from 'lucide-vue-next'
import SearchBox from '@/components/SearchBox.vue'
import { FIELD_TYPE, appendSentence, checkRule, token } from './rule-text.js'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { APPLICANT_TYPE, QUESTION_TARGET, RULE_TEST, RULE_UNSURE, codeOptions, labelOf, toneOf } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'

const item = defineModel('item', { type: Object, required: true })
const props = defineProps({
  agent: { type: Object, required: true },
  sources: { type: Array, default: () => [] },
  rankLabel: { type: String, default: '' }, // 예: "2순위"
  isNew: Boolean,
})
const emit = defineEmits(['remove'])
const ui = useUi()

const EX = {
  NEW_GRAD: {
    name: '예: 고학점', group: '예: 경험 심층형', description: '예: 학점이 높은 사람', criteria: '예: 취업 외 진로 고민과 취업을 선택한 배경을 확인한다', purpose: '예: 개인 역할, 행동, 노력, 협업',
    rule: '예: 「학력사항.환산학점」이 4.3 이상인 지원자', examples: '예: 학업 성과가 좋은데 대학원 대신 취업을 선택한 이유는 무엇인가요?\n그때 가장 크게 고민한 것은 무엇이었나요?',
    fallback: '예: 대학원 진학을 고려해 본 적이 있나요?', ban: '예: 특정 교수나 수업에 대한 평가를 묻지 않는다', idName: '접수번호', idEx: '예: 0003',
  },
  EXPERIENCED: {
    name: '예: 잦은 이직', group: '예: 경험 심층형', description: '예: 재직 기간이 짧은 회사가 여러 곳인 사람', criteria: '예: 이직을 결정한 기준과 다음 회사에서 기대한 것을 확인한다', purpose: '예: 이직 기준, 선택 배경',
    rule: '예: 「근무경력.입사일」부터 「근무경력.퇴사일」까지 24개월 미만인 경력이 2건 이상인 지원자', examples: '예: 가장 최근에 회사를 옮길 때 무엇을 기준으로 결정했나요?\n그 기준은 지금도 같나요?',
    fallback: '예: 지금까지 회사를 옮긴 이유를 순서대로 말씀해 주세요.', ban: '예: 전 직장의 영업 비밀에 해당하는 내용은 묻지 않는다', idName: '지원자ID', idEx: '예: 0012',
  },
}[props.agent.track]
const all = computed(() => item.value.target === 'ALL')

// ---- 대상 조건 ----
const check = computed(() => checkRule(item.value.rule || '', props.sources))

// ---- 지원자 정보 항목(오른쪽 칸. 참고 목업 v9) ----
// 넣을 곳: 마지막으로 누른 글 칸. criteria(질문 생성 기준) · rule(대상 조건). 대상이 모든 지원자면 질문 생성 기준
const into = ref('criteria')
const target = computed(() => (into.value === 'rule' && !all.value ? 'rule' : 'criteria'))
const TARGET_NAME = { criteria: '질문 생성 기준', rule: '대상 조건' }
const used = computed(() => new Set(checkRule(item.value[target.value] || '', props.sources).tokens.map((t) => `${t.L}.${t.c}`)))
const fq = ref('')
const groups = computed(() => {
  const q = fq.value.trim()
  return props.sources.map((g) => ({ ...g, source: g.name, fields: g.fields.filter((f) => !q || f.name.includes(q) || g.name.includes(q)) })).filter((g) => g.fields.length)
})
const ROWS = { one: '지원자당 1개', many: '여러 건', calc: '서버가 미리 계산' }
const els = { criteria: ref(null), rule: ref(null) }
const criteriaEl = els.criteria
const ruleEl = els.rule
const carets = { criteria: null, rule: null }
const keepCaret = (key) => (e) => {
  into.value = key
  carets[key] = [e.target.selectionStart, e.target.selectionEnd]
}
const keepCriteria = keepCaret('criteria')
const keepRule = keepCaret('rule')
async function insertToken(source, field) {
  const key = target.value
  const r = item.value[key] || ''
  const tk = token(source, field)
  const c = carets[key]
  let [s, e] = c && c[0] <= r.length ? c : [r.length, r.length]
  e = Math.min(e, r.length)
  const pre = r.slice(0, s)
  const ins = (pre && !/\s$/.test(pre) && !c ? ' ' : '') + tk
  item.value[key] = pre + ins + r.slice(e)
  const at = s + ins.length
  carets[key] = [at, at]
  await nextTick()
  els[key].value?.focus({ preventScroll: true })
  els[key].value?.setSelectionRange(at, at)
}
const answer = (a, k) => (item.value.rule = appendSentence(item.value.rule, a.add[k]))

// ---- 실제 지원자로 테스트 ----
const test = ref({ rows: null, total: 0, seed: 0, busy: false, add: '', extra: [] })
const tested = computed(() => !!(item.value.rule || '').trim() && item.value.testedRule === item.value.rule)
watch(() => item.value.rule, () => (test.value.rows = null))
const hits = computed(() => (test.value.rows || []).filter((r) => r.result === 'HIT').length)
const unknown = computed(() => (test.value.rows || []).filter((r) => r.result === 'UNKNOWN').length)
const pct = computed(() => (test.value.rows?.length ? Math.round((hits.value / test.value.rows.length) * 100) : 0))
async function runTest({ again = false, add = '' } = {}) {
  if (!(item.value.rule || '').trim()) return
  const T = test.value
  const extra = add ? [add, ...T.extra.filter((x) => x !== add)] : T.extra
  T.busy = true
  try {
    const seed = again ? T.seed + 3 : T.seed || 1
    const res = await agentApi.testQuestionRule(props.agent.id, { rule: item.value.rule, seed, extra })
    Object.assign(T, { rows: res.rows, total: res.total, seed, extra })
    item.value.testedRule = res.testedRule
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
</script>

<template>
  <div class="grid min-w-0 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_250px]">
  <section class="card min-w-0">
    <header class="flex items-center gap-2 border-b border-line px-4 py-3">
      <span v-if="rankLabel" class="shrink-0 rounded px-1.5 py-0.5 text-[0.76rem] font-bold leading-none bg-ink text-surface">{{ rankLabel }}</span>
      <h2 class="h-sec min-w-0 flex-1 truncate">{{ item.name.trim() || '새 질문 유형' }}</h2>
      <span v-if="isNew" class="badge tone-brand">새로 추가</span>
      <button type="button" class="btn btn-sm" @click="emit('remove')"><Trash2 :size="14" />지우기</button>
    </header>
    <div class="space-y-4 p-4">
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="label mb-1 block" for="qf-name">질문 유형 이름</label>
          <input id="qf-name" v-model="item.name" class="input" maxlength="100" autocomplete="off" :placeholder="EX.name" />
        </div>
        <div>
          <label class="label mb-1 block" for="qf-group">묶음 이름<span class="ml-1 font-normal text-faint">(선택) 같은 순위 묶음의 이름</span></label>
          <input id="qf-group" v-model="item.group" class="input" maxlength="50" autocomplete="off" :placeholder="EX.group" />
        </div>
      </div>
      <div>
        <label class="label mb-1 block" for="qf-desc">설명 (누구에게)</label>
        <input id="qf-desc" v-model="item.description" class="input" maxlength="500" autocomplete="off" :placeholder="EX.description" />
      </div>
      <div>
        <label class="label mb-1 block" for="qf-criteria">질문 생성 기준 (무엇을 보고 어떻게 묻나)<span class="ml-1 font-normal text-faint">오른쪽 지원자 정보 항목을 누르면 커서 자리에 들어갑니다</span></label>
        <textarea id="qf-criteria" ref="criteriaEl" v-model="item.criteria" class="input" rows="4" :placeholder="EX.criteria" @focus="into = 'criteria'" @select="keepCriteria" @keyup="keepCriteria" @click="keepCriteria" @input="keepCriteria" />
      </div>
      <div>
        <label class="label mb-1 block" for="qf-purpose">확인하려는 것</label>
        <input id="qf-purpose" v-model="item.purpose" class="input" maxlength="200" autocomplete="off" :placeholder="EX.purpose" />
        <p class="help-note mt-1 text-[0.82rem] leading-snug text-faint">AI가 이 글을 보고 지원자마다 확인할 점을 쓰고, 확인할 점 하나에 질문 하나를 만듭니다(신입 지원자 상세의 ‘확인할 점과 질문’).</p>
      </div>

      <!-- 대상 -->
      <div>
        <p class="label mb-1">대상</p>
        <div class="flex gap-2" role="group" aria-label="질문 대상">
          <button v-for="{ value: v } in codeOptions(QUESTION_TARGET, { keys: ['ALL', 'RULE'], keep: item.target })" :key="v" type="button" class="h-9 rounded-full border px-4 text-[0.88rem] font-semibold" :class="item.target === v ? 'border-brand bg-brand-soft text-brand' : 'border-line text-sub hover:text-ink'" :aria-pressed="item.target === v" @click="item.target = v">{{ labelOf(QUESTION_TARGET, v) }}</button>
        </div>
        <p v-if="all" class="mt-2 text-[0.86rem] leading-snug text-sub">대상 조건 없이 모든 지원자에게 이 질문 유형의 질문을 만듭니다.</p>
        <template v-else>
          <textarea ref="ruleEl" v-model="item.rule" class="input mt-2" rows="3" maxlength="1000" :placeholder="EX.rule" aria-label="대상 조건" @focus="into = 'rule'" @select="keepRule" @keyup="keepRule" @click="keepRule" @input="keepRule" />
          <div v-if="check.tokens.length" class="mt-1.5 flex flex-wrap items-center gap-1.5">
            <span v-for="t in check.tokens" :key="`${t.L}.${t.c}`" class="badge" :class="t.ok ? 'tone-neutral' : 'tone-bad'" :title="t.ok ? t.hint || `${t.L}의 ${t.c}` : t.why">{{ t.L }} › {{ t.c }}</span>
          </div>
          <div v-if="check.bad.length || check.asks.length || check.notes.length" class="mt-2 space-y-2">
            <p v-for="t in check.bad" :key="`b-${t.L}.${t.c}`" class="border-l-2 border-bad pl-3 text-[0.86rem] leading-snug text-bad">{{ token(t.L, t.c) }} {{ t.why }}</p>
            <div v-for="(a, i) in check.asks" :key="`a-${i}`" class="border-l-2 border-warn pl-3 text-[0.86rem] leading-snug">
              <p class="text-warn">{{ a.q }}</p>
              <div v-if="a.opts.length" class="mt-1.5 flex flex-wrap gap-1.5"><button v-for="(o, k) in a.opts" :key="o" type="button" class="btn btn-sm" @click="answer(a, k)">{{ o }}</button></div>
            </div>
            <p v-for="(n, i) in check.notes" :key="`n-${i}`" class="border-l-2 border-line pl-3 text-[0.86rem] leading-snug text-sub">{{ n }}</p>
          </div>
          <div class="mt-3 flex flex-wrap items-center gap-2">
            <span class="text-[0.86rem] text-faint">판단이 애매하면</span>
            <button v-for="{ value: v } in codeOptions(RULE_UNSURE, { keys: ['SKIP', 'ASK'], keep: item.unsure })" :key="v" type="button" class="btn btn-sm" :class="item.unsure === v ? 'border-ink bg-sunken' : 'text-sub'" :aria-pressed="item.unsure === v" @click="item.unsure = v">{{ labelOf(RULE_UNSURE, v) }}</button>
          </div>
          <!-- 실제 지원자로 테스트(우리 것. 참고 목업에는 없다) -->
          <div class="mt-3 rounded-md bg-sunken p-3">
            <div class="flex flex-wrap items-center gap-2">
              <p class="min-w-0 flex-1 text-[0.86rem] font-semibold">실제 지원자로 테스트<span class="ml-2 font-normal" :class="tested ? 'text-ok' : 'text-faint'">{{ tested ? '지금 대상 조건으로 테스트함' : '테스트 안 함' }}</span></p>
              <button type="button" class="btn btn-sm" :disabled="test.busy || !test.rows" @click="runTest({ again: true })"><RefreshCw :size="14" />다시 뽑기</button>
              <button type="button" class="btn btn-sm" :disabled="test.busy || !(item.rule || '').trim()" @click="runTest()">{{ test.busy ? '판단하는 중…' : '테스트 실행' }}</button>
            </div>
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">{{ labelOf(APPLICANT_TYPE, agent.applicantType) }} 지원자 6명을 골라 대상 조건에 해당하는지 판단합니다.</p>
            <template v-if="test.rows">
              <form class="mt-2 flex max-w-md gap-2" @submit.prevent="test.add.trim() && runTest({ add: test.add.trim() })">
                <input v-model="test.add" class="input h-8" autocomplete="off" :aria-label="`${EX.idName}로 지원자 넣기`" :placeholder="`${EX.idName}로 지원자 넣기 (${EX.idEx})`" />
                <button type="submit" class="btn btn-sm shrink-0" :disabled="test.busy || !test.add.trim()">넣기</button>
              </form>
              <p class="mt-2 text-[0.9rem] font-semibold">{{ test.rows.length }}명 중 {{ hits }}명 해당 <span :class="pct >= 75 || pct === 0 ? 'text-warn' : 'text-ok'">({{ pct }}%)</span><span class="ml-2 text-[0.82rem] font-normal text-faint">판단 불가 {{ unknown }}명 · 이 유형의 지원자 {{ test.total }}명</span></p>
              <p v-if="pct >= 75" class="mt-1 border-l-2 border-warn pl-3 text-[0.84rem] leading-snug text-warn">대부분의 지원자가 해당합니다. 대상 조건이 너무 넓지 않은지 확인해 주세요.</p>
              <p v-else-if="pct === 0" class="mt-1 border-l-2 border-warn pl-3 text-[0.84rem] leading-snug text-warn">해당하는 지원자가 없습니다. 대상 조건이 너무 좁을 수 있습니다.</p>
              <ul class="mt-2 divide-y divide-line rounded-md bg-surface">
                <li v-for="r in test.rows" :key="r.id" class="flex gap-3 px-3 py-2 text-[0.86rem]">
                  <span class="w-[120px] shrink-0"><span class="font-semibold">{{ r.name }}</span><span class="block text-[0.78rem] tabular-nums text-faint">{{ r.id }}</span></span>
                  <span class="w-[76px] shrink-0"><span class="badge" :class="`tone-${toneOf(RULE_TEST, r.result)}`">{{ labelOf(RULE_TEST, r.result) }}</span></span>
                  <span class="min-w-0 leading-snug text-sub">{{ r.reason }}</span>
                </li>
              </ul>
            </template>
          </div>
        </template>
      </div>

      <div>
        <label class="label mb-1 block" for="qf-examples">질문 예시<span class="ml-1 font-normal text-faint">첫 줄은 질문, 다음 줄부터는 예상 꼬리 질문</span></label>
        <textarea id="qf-examples" v-model="item.examples" class="input" rows="4" maxlength="1000" :placeholder="EX.examples" />
      </div>
      <div class="grid gap-3 sm:grid-cols-2">
        <div>
          <label class="label mb-1 block" for="qf-fallback">대체 질문<span class="ml-1 font-normal text-faint">AI가 못 만들 때 넣는 질문</span></label>
          <textarea id="qf-fallback" v-model="item.fallback" class="input" rows="3" maxlength="500" :placeholder="EX.fallback" />
        </div>
        <div>
          <label class="label mb-1 block" for="qf-ban">금지 질문<span class="ml-1 font-normal text-faint">(선택) 이 유형에서 묻지 않을 것</span></label>
          <textarea id="qf-ban" v-model="item.ban" class="input" rows="3" maxlength="1000" :placeholder="EX.ban" />
        </div>
      </div>
      <div class="space-y-2 border-t border-line pt-3">
        <label class="flex items-start gap-2 text-[0.9rem]"><input v-model="item.onlyFill" type="checkbox" class="mt-1" /><span>위 순위로 질문 수를 채우지 못할 때만 사용<span class="block text-[0.82rem] leading-snug text-faint">목록에 ‘모자랄 때만’으로 보입니다. 우선순위대로 만든 질문이 최대 질문 수보다 적을 때만 이 유형으로 만듭니다.</span></span></label>
      </div>
      <p v-if="!isNew && item.updatedAt" class="text-[0.78rem] text-faint">마지막 저장 {{ ymd(item.updatedAt) }} · {{ item.updatedBy }}</p>
    </div>
  </section>

  <!-- 지원자 정보 항목(참고 목업 v9): 누르면 마지막으로 누른 글 칸의 커서 자리에 「지원자 정보.항목」 -->
  <aside class="card min-w-0 p-3 xl:sticky xl:top-4" aria-label="지원자 정보 항목">
    <h3 class="text-[0.92rem] font-semibold">지원자 정보 항목</h3>
    <p class="mt-0.5 text-[0.8rem] text-faint"><span class="font-semibold text-brand">{{ TARGET_NAME[target] }}</span>에 넣습니다</p>
    <div class="mt-2"><SearchBox v-model="fq" placeholder="항목 이름으로 찾기" /></div>
    <div class="mt-2 max-h-[560px] space-y-3 overflow-y-auto pr-1">
      <div v-for="g in groups" :key="g.source">
        <p class="flex items-center justify-between gap-2 pb-1 text-[0.8rem] font-semibold text-sub"><span>{{ g.source }}</span><span class="font-normal text-faint">{{ ROWS[g.rows] }}</span></p>
        <div class="flex flex-wrap gap-1">
          <button
            v-for="f in g.fields"
            :key="f.name"
            type="button"
            class="inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[0.8rem] leading-snug"
            :class="used.has(`${g.source}.${f.name}`) ? 'border-brand bg-brand-soft font-semibold text-brand' : 'border-line text-sub hover:border-ink/30 hover:text-ink'"
            :title="`${f.hint ? `${f.hint} · ` : ''}${FIELD_TYPE[f.type] || ''} · 커서 자리에 ${token(g.source, f.name)} 넣기`"
            @mousedown.prevent
            @click="insertToken(g.source, f.name)"
          >
            <Check v-if="used.has(`${g.source}.${f.name}`)" :size="12" /><Plus v-else :size="12" class="text-faint" />{{ f.name }}
          </button>
        </div>
      </div>
      <p v-if="!groups.length" class="py-3 text-[0.86rem] text-faint">‘{{ fq }}’에 맞는 항목이 없습니다.</p>
    </div>
  </aside>
  </div>
</template>
