<script setup>
// 질문 유형 추가 · 수정 팝업. 기존 목업의 팝업을 같은 모양으로 옮겼다(면접자 → 지원자).
// editId 가 없으면 추가(우선순위 맨 아래), 있으면 수정 · 지우기.
// 2026-11-29 사용자 지시: 고친 값이 있을 때 창을 닫으려 하면(취소, X, Esc, 바깥 누르기) 먼저 묻는다(lib/unsaved.js).
// [디자인 시안 2026-11-29] 창 안의 카드 둘을 없애고 입력(왼쪽)과 요약(오른쪽, 세로선)으로 나눴다. 요약은 긴 입력을 내려도 위에 붙어 있다. 조건 방식 단추는 채운 단추 대신 켜진 표시(테두리 + 눌린 면)로 바꿨다. 동작과 데이터는 그대로다.
import { computed, ref } from 'vue'
import { CircleCheckBig, CircleOff, Plus, Trash2, X } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { fieldName, sourceFields, sourceName, sourcesFor } from './applicant-sources.js'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { CONDITION_MODE, agentLabel, labelOf } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'

const props = defineProps({
  agent: { type: Object, required: true },
  items: { type: Array, required: true }, // 지금 질문 유형 목록(우선순위 순)
  editId: { type: Number, default: null },
})
const emit = defineEmits(['close', 'saved'])

const ui = useUi()
// 지원자 정보는 에이전트의 구분에 따라 다르다(신입 · 경력의 DB 구조가 다르다)
const SOURCES = sourcesFor(props.agent.track)
// 예시 글도 구분에 맞춘다
const EX = {
  NEW_GRAD: {
    name: '예: 고학점', description: '예: 학력사항의 환산학점을 기준으로 학점이 높은 사람', criteria: '예: 취업 외 진로 고민 및 취업 선택 배경 확인',
    condition: '예: 환산학점 >= 4.3', examples: '예: 학업 성과가 좋은데 왜 석사나 박사 학위를 따는 것을 고려하지 않고 취업을 선택했나요?',
    fallback: '예: 성적이 좋은데 석사 학위나 박사 학위를 취득하는 것은 고려해 본 적이 있나요?', ban: '예: 출신 학교의 서열이나 평판을 비교하는 질문은 하지 않는다',
  },
  EXPERIENCED: {
    name: '예: 잦은 이직', description: '예: 근무경력에 재직 기간이 짧은 회사가 여러 곳인 사람', criteria: '예: 이직을 결정한 기준과 다음 회사에서 기대한 것 확인',
    condition: '예: 입사일부터 퇴사일까지 24개월 미만인 경력이 2건 이상', examples: '예: 가장 최근에 회사를 옮길 때 무엇을 기준으로 결정했나요?',
    fallback: '예: 지금까지의 경력에서 회사를 옮긴 이유를 순서대로 말씀해 주세요.', ban: '예: 전 직장의 영업 비밀에 해당하는 내용은 묻지 않는다',
  },
}[props.agent.track]
const busy = ref(false)
const confirmDelete = ref(false)

const emptyCondition = () => ({ source: '', fields: [], condition: '' })
const original = props.editId ? props.items.find((x) => x.id === props.editId) : null
const order = original ? props.items.indexOf(original) + 1 : props.items.length + 1
const form = ref(
  original
    ? JSON.parse(JSON.stringify({
        name: original.name, description: original.description, criteria: original.criteria,
        conditionMode: original.conditionMode || 'AND',
        conditions: original.conditions?.length ? original.conditions : [emptyCondition()],
        examples: original.examples || '', fallback: original.fallback || '', ban: original.ban || '', enabled: original.enabled !== false,
      }))
    : { name: '', description: '', criteria: '', conditionMode: 'AND', conditions: [emptyCondition()], examples: '', fallback: '', ban: '', enabled: true },
)

// 창을 연 때의 값과 다르면 고친 것이다. 고친 값이 있으면 닫기 전에 묻는다(저장 · 지우기로 닫힐 때는 묻지 않는다)
const initial = JSON.stringify(form.value)
const guard = useUnsavedGuard(computed(() => JSON.stringify(form.value) !== initial))
const close = () => !busy.value && guard.ask(() => emit('close'))

const MODES = Object.keys(CONDITION_MODE).map((value) => ({ value, label: labelOf(CONDITION_MODE, value) }))
const conditionOk = (c) => !!c.source && c.fields.length > 0 && !!c.condition.trim()
const ok = computed(() => ['name', 'description', 'criteria'].every((k) => form.value[k].trim()) && form.value.conditions.length > 0 && form.value.conditions.every(conditionOk))

function setSource(c, key) {
  c.source = key
  c.fields = [] // 지원자 정보를 바꾸면 고른 항목을 지운다
}
function addField(c, event) {
  const v = event.target.value
  if (v && !c.fields.includes(v)) c.fields.push(v)
  event.target.value = ''
}

async function save() {
  if (!ok.value || busy.value) return
  busy.value = true
  try {
    if (props.editId) await agentApi.saveQuestionType(props.agent.id, props.editId, form.value)
    else await agentApi.addQuestionType(props.agent.id, form.value)
    ui.toast(props.editId ? '질문 유형을 저장했습니다.' : '질문 유형을 추가했습니다. 우선순위 맨 아래에 들어갔습니다.', 'ok')
    guard.release()
    emit('saved')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
async function remove() {
  busy.value = true
  try {
    await agentApi.removeQuestionType(props.agent.id, props.editId)
    ui.toast(`‘${original.name}’ 질문 유형을 지웠습니다.`, 'ok')
    confirmDelete.value = false
    guard.release()
    emit('saved')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal :title="`${editId ? '질문 유형 수정' : '질문 유형 추가'} · ${agentLabel(agent)}`" max-width="1080px" @close="close">
    <p class="mb-3 text-[0.86rem] text-sub">조건을 만족하는 지원자에게 이 질문 유형으로 질문을 만듭니다.</p>
    <!-- 창 안에 카드를 또 두지 않는다: 왼쪽은 입력, 오른쪽은 세로선으로 나눈 요약 -->
    <div class="grid items-start gap-x-6 gap-y-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section class="min-w-0">
        <h3 class="h-sec border-b border-line pb-2.5">질문 유형 정보</h3>
        <div class="space-y-4 pt-3">
          <div>
            <label class="label mb-1 block" for="qt-name">질문 유형 이름</label>
            <input id="qt-name" v-model="form.name" class="input" autocomplete="off" :placeholder="EX.name" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">목록에 이 이름으로 나옵니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-desc">설명</label>
            <input id="qt-desc" v-model="form.description" class="input" autocomplete="off" :placeholder="EX.description" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">어떤 지원자에게 쓰는 질문 유형인지 한 줄로 적습니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-criteria">질문 생성 기준</label>
            <textarea id="qt-criteria" v-model="form.criteria" class="input" rows="4" :placeholder="EX.criteria" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 질문을 만들 때 따르는 기준입니다. 무엇을 확인할지 구체적으로 적습니다.</p>
          </div>

          <div class="space-y-2">
            <p class="label">대상 조건</p>
            <p class="text-[0.82rem] leading-snug text-faint">어떤 지원자 정보가 어떤 조건을 넘으면 이 질문 유형으로 질문을 만들지 정합니다.</p>
            <div class="flex flex-wrap items-center gap-2">
              <button v-for="m in MODES" :key="m.value" type="button" class="btn btn-sm" :class="form.conditionMode === m.value ? 'border-ink bg-sunken' : 'text-sub'" :aria-pressed="form.conditionMode === m.value" @click="form.conditionMode = m.value">{{ m.label }}</button>
            </div>
            <p class="text-[0.82rem] leading-snug text-sub">{{ form.conditionMode === 'OR' ? '대상 조건 가운데 하나라도 만족하면 질문을 만듭니다.' : '모든 대상 조건을 만족하는 지원자에게만 질문을 만듭니다.' }}</p>
            <div class="space-y-2">
              <div v-for="(c, i) in form.conditions" :key="i" class="space-y-2">
                <div v-if="i > 0" class="flex items-center gap-2">
                  <span class="h-px flex-1 bg-line" /><span class="badge tone-brand">{{ CONDITION_MODE[form.conditionMode]?.join }}</span><span class="h-px flex-1 bg-line" />
                </div>
                <div class="rounded-md border border-line p-3">
                  <div class="flex items-center justify-between gap-2">
                    <span class="text-[0.82rem] font-semibold text-sub">대상 조건 {{ i + 1 }}</span>
                    <button type="button" class="btn btn-ghost btn-icon btn-sm" title="이 대상 조건 빼기" :aria-label="`대상 조건 ${i + 1} 빼기`" :disabled="form.conditions.length <= 1" @click="form.conditions.splice(i, 1)"><Trash2 :size="15" /></button>
                  </div>
                  <div class="mt-2 grid gap-3 sm:grid-cols-3">
                    <div>
                      <label class="label mb-1 block">지원자 정보</label>
                      <select class="input" :aria-label="`대상 조건 ${i + 1} 지원자 정보`" :value="c.source" @change="setSource(c, $event.target.value)">
                        <option value="">지원자 정보 고르기</option>
                        <option v-for="s in SOURCES" :key="s.key" :value="s.key">{{ s.name }}</option>
                      </select>
                    </div>
                    <div>
                      <label class="label mb-1 block">항목 (여러 개)</label>
                      <select class="input" :aria-label="`대상 조건 ${i + 1} 항목`" :disabled="!c.source" value="" @change="addField(c, $event)">
                        <option value="">{{ c.source ? '항목 더하기' : '지원자 정보를 먼저 고르세요' }}</option>
                        <option v-for="f in sourceFields(c.source).filter((x) => !c.fields.includes(x.key))" :key="f.key" :value="f.key">{{ f.name }}</option>
                      </select>
                      <div v-if="c.fields.length" class="mt-2 flex flex-wrap gap-1">
                        <span v-for="f in c.fields" :key="f" class="badge tone-neutral gap-1">
                          {{ fieldName(c.source, f) }}<button type="button" class="text-faint" :aria-label="`${fieldName(c.source, f)} 빼기`" @click="c.fields = c.fields.filter((x) => x !== f)"><X :size="12" /></button>
                        </span>
                      </div>
                    </div>
                    <div>
                      <label class="label mb-1 block">조건</label>
                      <input v-model="c.condition" class="input" autocomplete="off" :aria-label="`대상 조건 ${i + 1} 조건`" :placeholder="EX.condition" />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            <button type="button" class="btn btn-sm" @click="form.conditions.push(emptyCondition())"><Plus :size="15" />대상 조건 추가</button>
          </div>

          <div>
            <label class="label mb-1 block" for="qt-examples">질문 예시<span class="ml-1 font-normal text-faint">(선택)</span></label>
            <textarea id="qt-examples" v-model="form.examples" class="input" rows="3" :placeholder="EX.examples" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 질문의 모양을 참고합니다. 한 줄에 하나씩 적습니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-fallback">대체 질문<span class="ml-1 font-normal text-faint">(선택)</span></label>
            <textarea id="qt-fallback" v-model="form.fallback" class="input" rows="2" :placeholder="EX.fallback" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 질문을 만들지 못했을 때 대신 넣는 질문입니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="qt-ban">금지 질문<span class="ml-1 font-normal text-faint">(선택)</span></label>
            <textarea id="qt-ban" v-model="form.ban" class="input" rows="2" :placeholder="EX.ban" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">이 질문 유형으로 질문을 만들 때 하지 말아야 할 질문입니다. 공통 금지 질문과 함께 적용됩니다.</p>
          </div>
          <div class="flex items-start justify-between gap-3 border-t border-line pt-4">
            <div>
              <p class="label">이 질문 유형 사용</p>
              <p class="mt-1 text-[0.82rem] leading-snug text-faint">끄면 질문을 만들 때 이 질문 유형을 건너뜁니다.</p>
            </div>
            <ToggleSwitch v-model="form.enabled" label="이 질문 유형 사용" />
          </div>
        </div>
      </section>

      <section class="lg:sticky lg:top-0 lg:border-l lg:border-line lg:pl-6">
        <h3 class="h-sec border-b border-line pb-2.5">질문을 만드는 조건</h3>
        <div class="space-y-3 pt-3">
          <div class="flex items-center gap-2 text-[0.95rem] font-semibold">
            <CircleCheckBig v-if="form.enabled" :size="17" class="text-ok" /><CircleOff v-else :size="17" class="text-faint" />{{ form.enabled ? '사용 중' : '사용 안 함' }}
          </div>
          <p class="text-[0.86rem] leading-relaxed text-sub">다음 조건을 {{ form.conditionMode === 'OR' ? '하나 이상' : '모두' }} 만족하는 지원자에게 이 질문 유형으로 질문을 만듭니다.</p>
          <div class="space-y-1 border-l-2 border-brand pl-3.5 text-[0.88rem]">
            <p v-for="(c, i) in form.conditions" :key="i" class="leading-relaxed">
              <span class="font-semibold">{{ c.source ? sourceName(c.source) : '지원자 정보 미정' }}</span>{{ c.fields.length ? ` · ${c.fields.map((x) => fieldName(c.source, x)).join(', ')}` : '' }}{{ c.condition.trim() ? ` · ${c.condition}` : '' }}
            </p>
          </div>
          <p class="text-[0.86rem] text-sub">우선순위: {{ order }}번째{{ editId ? '' : ' (추가하면 맨 아래)' }}</p>
          <p v-if="original" class="text-[0.78rem] leading-snug text-faint">마지막 저장 {{ ymd(original.updatedAt) }} · {{ original.updatedBy }}</p>
          <p v-else class="text-[0.78rem] leading-snug text-faint">질문 유형 이름, 설명, 질문 생성 기준과 대상 조건(지원자 정보, 항목, 조건)을 채우면 추가할 수 있습니다.</p>
        </div>
      </section>
    </div>

    <template #footer>
      <button v-if="editId" type="button" class="btn btn-ghost mr-auto text-bad" :disabled="busy" @click="confirmDelete = true"><Trash2 :size="15" />지우기</button>
      <button type="button" class="btn" :disabled="busy" @click="close">취소</button>
      <button type="button" class="btn btn-primary" :disabled="!ok || busy" @click="save">{{ busy ? '저장하는 중…' : editId ? '저장' : '추가' }}</button>
    </template>
  </Modal>

  <Modal v-if="confirmDelete" title="질문 유형 지우기" @close="confirmDelete = false">
    <p class="text-[0.95rem]">‘{{ original.name }}’ 질문 유형을 지울까요?</p>
    <p class="mt-2 text-[0.86rem] leading-relaxed text-sub">{{ agentLabel(agent) }}의 질문 유형 목록에서 빠지고 되돌릴 수 없습니다.</p>
    <template #footer>
      <button type="button" class="btn" @click="confirmDelete = false">취소</button>
      <button type="button" class="btn btn-danger" :disabled="busy" @click="remove">지우기</button>
    </template>
  </Modal>

  <UnsavedDialog :guard="guard" :message="`${editId ? '고치던' : '적던'} 질문 유형을 저장하지 않았습니다. 버리면 내용이 사라집니다.`" />
</template>
