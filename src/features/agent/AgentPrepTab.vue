<script setup>
// 에이전트 상세 > 질문 준비: 질문 유형의 우선순위, 공통 금지 질문, 질문을 만드는 규칙.
// [디자인 시안 2026-11-29] 카드 셋을 선과 여백으로 나눈 구역으로 바꿨다. 지금 저장된 설정 한 문장을 왼쪽 세로선으로 먼저 읽히게 하고, 오른쪽의 작은 저장 단추 둘은 주 단추에서 내렸다(화면의 주 단추는 "질문 유형 추가" 하나. 고친 값이 있으면 "저장 안 됨" 배지). 동작과 데이터는 그대로다.
// 기존 목업의 질문 준비 탭을 같은 모양으로 옮겼다. 바꾼 것: 면접자 → 지원자, 질문 수 · 예상 꼬리 질문 수는 이 탭의 질문 생성 설정에서 정한다(2026-11-27).
// 질문 생성 설정(2026-11-27 사용자 요청): 이 에이전트로 지원자 한 명에게 만드는 질문의 최대 수(1~10), 질문마다 붙이는 예상 꼬리 질문의 최대 수(0~4).
//   오른쪽 열 맨 위의 카드에서 정하고 제목 줄의 "저장"으로 저장한다. 저장한 뒤에 만드는 질문부터 쓰인다.
//   기본 페르소나는 2026-12-03 사용자 지시("기본페르소나 지정 부분을 삭제")로 뺐다. 면접위원 화면의 질문은 면접위원이 다시 만들며 고르기 전까지 페르소나 없이 보인다.
//   면접 중 실시간 꼬리 질문의 개수는 꼬리 질문 추천 탭에서 정한다(여기는 미리 붙이는 예상 꼬리 질문이다).
// 2026-11-29 사용자 지시: 저장하지 않은 값(질문 생성 설정, 공통 금지 질문)이 있을 때 탭을 바꾸거나 나가려 하면 먼저 묻는다(lib/unsaved.js).
//   질문 유형을 고친 뒤 다시 읽을 때도 고치던 두 값은 그대로 둔다. 읽지 못했으면 뼈대 대신 "다시 읽기"를 보여 준다.
// 2026-12-02 사용자 결정("권장대로"): 질문 유형 목록을 참고 목업(dsinterview_mockup.html 12/2판)의 기능대로 바꿨다. 모양은 지금 것 그대로.
//   - 이름 옆 상태 배지 하나: 모든 지원자 · 수정 필요(쓸 수 없는 항목) · 기준 확인 필요(모호한 표현) · 테스트 안 함(지금 대상 조건으로 테스트하지 않음). 금지 질문 있음은 따로
//   - 둘째 줄은 대상 조건 글(모든 지원자이면 "대상: 모든 지원자")
//   - 줄을 끌어서도 순서를 바꾼다(▲▼와 함께). 줄마다 사용 스위치와 삭제 단추. 삭제는 한 번 묻고 바로 지운다(되돌릴 수 없다)
// 2026-12-03 사용자 지시("순번이나 내용이 변경되었을때 자동 저장이 아닌 저장 버튼을 통해 저장"): 순서(▲▼ · 끌기)와 사용 스위치는 바꾸는 즉시 저장하지 않고,
//   "저장"을 눌러야 저장한다. 그 전에는 "저장 안 됨" 배지가 보이고, 탭을 바꾸거나 나가려 하면 먼저 묻는다.
// 2026-12-03 사용자 지시("질문 준비의 전체에 대한 저장을 관리하는 버튼으로 수정하자"): 구역마다 있던 저장 단추 셋(질문 유형 우선순위 · 질문 생성 설정 · 공통 금지 질문)을 없애고,
//   꼬리 질문 추천 · 리포트 작성 탭처럼 제목 줄 오른쪽의 "되돌리기" · "저장"(주 단추) 하나로 세 구역의 바꾼 것을 한 번에 저장한다. "질문 유형 추가"는 보조 단추로 내렸다.
//   구역마다 "저장 안 됨" 배지는 남겨 어디를 바꿨는지 보이게 한다. 질문 유형의 글은 수정 팝업의 "저장"으로, 삭제는 한 번 묻고 바로 저장한다(그대로).
//   질문 유형을 고치거나 더하거나 지운 뒤 목록을 다시 읽을 때도 저장하지 않은 순서 · 스위치는 그대로 둔다.
//   - "질문 유형 추가"는 고르는 창을 연다: 새로 만들기 / 다른 면접 종류에서 가져오기(QuestionTypeAddDialog.vue)
import { computed, ref, watch } from 'vue'
import { ChevronDown, ChevronUp, GripVertical, ListChecks, Plus, Trash2, TriangleAlert } from 'lucide-vue-next'
import AgentHead from './AgentHead.vue'
import QuestionTypeDialog from './QuestionTypeDialog.vue'
import QuestionTypeAddDialog from './QuestionTypeAddDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import { ruleStatus } from './rule-text.js'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { RULE_STATUS, agentLabel, labelOf, toneOf } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'

const props = defineProps({ agent: { type: Object, default: null } })
const emit = defineEmits(['changed'])

const ui = useUi()
const data = ref(null) // { ban, banAt, banBy, items, setting{ maxQuestions, maxFollowUps, savedAt, savedBy }, limits }
// 질문 생성 설정: 고치는 중인 값(저장 전)
const form = ref({ maxQuestions: 5, maxFollowUps: 2 })
const fill = () => {
  const s = data.value.setting
  form.value = { maxQuestions: s.maxQuestions, maxFollowUps: s.maxFollowUps }
}
// 질문 유형 목록: 저장 전의 순서(id)와 바꾼 스위치(id → 켬 · 끔. 저장된 값과 다른 것만)
const order = ref([])
const onOff = ref({})
const savedItems = computed(() => data.value?.items || [])
const savedOf = (id) => savedItems.value.find((x) => String(x.id) === String(id))
// keep: 저장하지 않은 순서 · 스위치를 남긴다. 없어진 질문 유형은 빼고, 새로 생긴 것은 맨 아래에 붙인다
function fillList(keep) {
  const ids = savedItems.value.map((x) => x.id)
  if (!keep) {
    order.value = ids
    onOff.value = {}
    return
  }
  const kept = order.value.filter((id) => ids.includes(id))
  order.value = [...kept, ...ids.filter((id) => !kept.includes(id))]
  onOff.value = Object.fromEntries(Object.entries(onOff.value).filter(([id, v]) => savedOf(id) && savedOf(id).enabled !== v))
}
const ban = ref('')
const dialog = ref(null) // { id: 질문 유형 id 또는 null(추가) }
const failed = ref(false) // 질문 유형과 설정을 읽지 못했다
const sources = ref([]) // 대상 조건에서 고를 수 있는 지원자 정보와 항목(서버가 준다. 2026-12-04 DB 대조 점검 C-8)

// keep: 고치던 값(질문 생성 설정, 공통 금지 질문, 질문 유형의 순서 · 스위치)을 버리지 않고 목록만 다시 읽는다(질문 유형을 고친 뒤, 저장에 실패한 뒤)
async function load({ keep = false } = {}) {
  if (!props.agent) return
  failed.value = false
  const draft = keep && data.value ? { form: { ...form.value }, ban: ban.value } : null
  try {
    const [d, s] = await Promise.all([agentApi.questionTypes(props.agent.id), agentApi.applicantSources(props.agent.id)])
    data.value = d
    sources.value = s.items
    ban.value = data.value.ban || ''
    fill()
    fillList(!!draft)
    if (draft) {
      form.value = draft.form
      ban.value = draft.ban
    }
  } catch (e) {
    failed.value = true
    ui.fail(e)
  }
}
watch(() => props.agent?.id, () => load(), { immediate: true })

// 화면에 보이는 목록: 저장 전의 순서와 스위치를 입힌다
const items = computed(() => order.value.map((id) => savedOf(id)).filter(Boolean).map((x) => (String(x.id) in onOff.value ? { ...x, enabled: onOff.value[String(x.id)] } : x)))
const orderDirty = computed(() => order.value.join() !== savedItems.value.map((x) => x.id).join())
const listDirty = computed(() => orderDirty.value || Object.keys(onOff.value).length > 0)
const enabledCount = computed(() => items.value.filter((x) => x.enabled).length)
const banDirty = computed(() => ban.value !== (data.value?.ban || ''))
const setting = computed(() => data.value?.setting || null)
const limits = computed(() => data.value?.limits || { maxQuestions: { min: 1, max: 10 }, maxFollowUps: { min: 0, max: 4 } })
const settingDirty = computed(() => !!setting.value && (form.value.maxQuestions !== setting.value.maxQuestions || form.value.maxFollowUps !== setting.value.maxFollowUps))
// 지금 저장돼 있는 설정을 한 문장으로
const settingLine = computed(() => {
  const s = setting.value
  if (!s) return ''
  return `지원자 한 명에게 질문 최대 ${s.maxQuestions}개, ${s.maxFollowUps ? `질문마다 예상 꼬리 질문 최대 ${s.maxFollowUps}개` : '예상 꼬리 질문은 만들지 않음'}`
})
// 세 구역(질문 유형의 순서 · 사용 여부, 질문 생성 설정, 공통 금지 질문) 가운데 하나라도 바꿨는가
const dirty = computed(() => listDirty.value || settingDirty.value || banDirty.value)
// 세 구역을 저장된 값으로 되돌린다
function resetAll() {
  fill()
  fillList(false)
  ban.value = data.value?.ban || ''
}
// 저장하지 않은 값이 있으면 탭 바꾸기 · 나가기 전에 묻는다. "버리기"를 누르면 세 구역을 저장된 값으로 되돌린 뒤 그 일을 한다
const guard = useUnsavedGuard(dirty, { reset: resetAll })
// 제목 줄의 "저장": 바꾼 구역만 차례로 저장한다(순서 → 사용 스위치를 바꾼 질문 유형마다 → 질문 생성 설정 → 공통 금지 질문).
// 중간에 실패하면 알림을 띄우고, 저장하지 못한 것은 고치던 그대로 남긴 채 다시 읽는다(앞에서 저장된 것은 저장된 값과 같아져 "저장 안 됨"이 사라진다)
const saving = ref(false)
async function saveAll() {
  saving.value = true
  try {
    const id = props.agent.id
    if (orderDirty.value) await agentApi.orderQuestionTypes(id, order.value)
    for (const [qid, enabled] of Object.entries(onOff.value)) await agentApi.saveQuestionType(id, savedOf(qid).id, { ...savedOf(qid), enabled })
    if (settingDirty.value) await agentApi.saveQuestionSetting(id, { ...form.value })
    if (banDirty.value) await agentApi.saveQuestionBan(id, ban.value)
    await load()
    emit('changed')
    ui.toast(`${agentLabel(props.agent)}의 질문 준비를 저장했습니다. 이제부터 만드는 질문에 적용됩니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
    load({ keep: true })
  } finally {
    saving.value = false
  }
}
const statusOf = (it) => ruleStatus(it, sources.value)

// ▲▼와 끌어 놓기는 보이는 순서만 바꾼다. "저장"을 눌러야 저장된다
function move(i, dir) {
  const j = i + dir
  if (j < 0 || j >= items.value.length) return
  reorder(i, j)
}
const dragFrom = ref(null)
const dragOver = ref(null)
function dropAt(i) {
  const from = dragFrom.value
  dragFrom.value = null
  dragOver.value = null
  if (from === null || from === i) return
  reorder(from, i)
}
function reorder(from, to) {
  const list = items.value.map((x) => x.id)
  const [id] = list.splice(from, 1)
  list.splice(to, 0, id)
  order.value = list
}
// 줄의 사용 스위치: 보이는 값만 바꾼다. 저장된 값으로 돌아오면 바꾼 것에서 뺀다
function setEnabled(it, v) {
  const key = String(it.id)
  const next = { ...onOff.value }
  if (savedOf(key)?.enabled === v) delete next[key]
  else next[key] = v
  onOff.value = next
}

function saved() {
  dialog.value = null
  adding.value = false
  load({ keep: true })
  emit('changed')
}

// 질문 유형 추가: 고르는 창(새로 만들기 / 다른 면접 종류에서 가져오기)
const adding = ref(false)
function startNew() {
  adding.value = false
  dialog.value = { id: null }
}

// 줄의 삭제: 한 번 묻고 지운다
const removing = ref(null)
const removeBusy = ref(false)
async function removeType() {
  removeBusy.value = true
  try {
    await agentApi.removeQuestionType(props.agent.id, removing.value.id)
    ui.toast(`‘${removing.value.name}’ 질문 유형을 삭제했습니다.`, 'ok')
    removing.value = null
    await load({ keep: true })
    emit('changed')
  } catch (e) {
    ui.fail(e)
  } finally {
    removeBusy.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <AgentHead :agent="agent" tab="prep" :unsaved="guard" @changed="emit('changed')">
      <template #actions>
        <div class="flex items-center gap-2">
          <button class="btn" type="button" :disabled="!data || saving" @click="adding = true"><Plus :size="16" />질문 유형 추가</button>
          <button class="btn" type="button" :disabled="!dirty || saving" @click="resetAll">되돌리기</button>
          <button class="btn btn-primary" type="button" :disabled="!dirty || saving" @click="saveAll">{{ saving ? '저장하는 중…' : '저장' }}</button>
        </div>
      </template>
    </AgentHead>

    <section v-if="failed && !data" class="card"><LoadFailed title="질문 유형과 설정을 불러오지 못했습니다" @retry="load()" /></section>
    <div v-else-if="!data" class="space-y-2"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <div class="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section class="min-w-0">
          <header class="flex items-center justify-between gap-3 border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">질문 유형 우선순위</h2>
            <span class="flex items-center gap-2">
              <span v-if="items.length" class="text-[0.86rem] tabular-nums text-faint">사용 {{ enabledCount }} / {{ items.length }}개</span>
              <span v-if="listDirty" class="badge tone-warn">저장 안 됨</span>
            </span>
          </header>
          <p class="px-2 pt-2.5 text-[0.86rem] text-sub">위에 있을수록 먼저 질문을 만듭니다. 끌거나 ▲▼로 순서를 바꾸고, 질문 유형을 누르면 수정 팝업이 열립니다. 이 화면에서 바꾼 것은 오른쪽 위 ‘저장’을 눌러야 저장됩니다.</p>
          <ol v-if="items.length" class="mt-1">
            <!-- 꺼 둔 질문 유형은 글만 흐리게 한다(스위치와 단추는 그대로: 다시 켜는 곳이므로) -->
            <li
              v-for="(it, i) in items"
              :key="it.id"
              class="row-line flex cursor-pointer items-center gap-2 px-2 py-3"
              :class="{ 'bg-sunken': dragOver === i && dragFrom !== i, 'opacity-50': dragFrom === i }"
              tabindex="0"
              title="눌러서 수정"
              draggable="true"
              @dragstart="dragFrom = i"
              @dragover.prevent="dragOver = i"
              @dragleave="dragOver === i && (dragOver = null)"
              @drop.prevent="dropAt(i)"
              @dragend="(dragFrom = null), (dragOver = null)"
              @click="dialog = { id: it.id }"
              @keydown.enter.self="dialog = { id: it.id }"
            >
              <GripVertical :size="16" class="shrink-0 cursor-grab text-faint" aria-hidden="true" />
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-semibold tabular-nums text-sub">{{ i + 1 }}</span>
              <span class="min-w-0 flex-1 pl-1" :class="{ 'opacity-60': !it.enabled }">
                <span class="flex flex-wrap items-center gap-2">
                  <span class="font-semibold">{{ it.name }}</span>
                  <span v-if="!it.enabled" class="badge tone-idle">사용 안 함</span>
                  <span v-if="it.ban" class="badge tone-warn">금지 질문 있음</span>
                  <span v-if="statusOf(it)" class="badge" :class="`tone-${toneOf(RULE_STATUS, statusOf(it))}`">{{ labelOf(RULE_STATUS, statusOf(it)) }}</span>
                </span>
                <span class="mt-0.5 block truncate text-[0.84rem] text-sub" :title="it.description">{{ it.description }}</span>
                <span class="mt-0.5 block truncate text-[0.82rem] text-faint" :title="it.target === 'ALL' ? '' : it.rule">{{ it.target === 'ALL' ? '대상: 모든 지원자 (대상 조건 없음)' : `대상 조건: ${it.rule}` }}</span>
              </span>
              <span class="flex shrink-0 items-center gap-1">
                <button type="button" class="btn btn-ghost btn-icon btn-sm" title="위로" :aria-label="`${it.name} 위로`" :disabled="i === 0 || saving" @click.stop="move(i, -1)"><ChevronUp :size="16" /></button>
                <button type="button" class="btn btn-ghost btn-icon btn-sm" title="아래로" :aria-label="`${it.name} 아래로`" :disabled="i === items.length - 1 || saving" @click.stop="move(i, 1)"><ChevronDown :size="16" /></button>
                <span class="px-1.5" @click.stop><ToggleSwitch :model-value="it.enabled" :label="`${it.name} 사용`" :disabled="saving" @update:model-value="(v) => setEnabled(it, v)" /></span>
                <button type="button" class="btn btn-ghost btn-icon btn-sm" title="삭제" :aria-label="`${it.name} 삭제`" @click.stop="removing = it"><Trash2 :size="15" /></button>
              </span>
            </li>
          </ol>
          <EmptyState v-else title="아직 질문 유형이 없습니다" hint="질문 유형 추가를 눌러 이 에이전트의 첫 질문 유형을 만들어 주세요.">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <p class="help-note border-t border-line px-2 py-2.5 text-[0.8rem] leading-snug text-faint">스위치를 켠 질문 유형으로만 질문을 만듭니다. 지원자마다 대상 조건에 해당하는 질문 유형을 위에서부터 골라 질문을 만들고, 해당하지 않는 질문 유형은 건너뜁니다. 순서와 스위치는 오른쪽 위 ‘저장’을 눌러야 저장되고, 저장한 뒤에 만드는 질문부터 적용됩니다. 삭제는 한 번 묻고 바로 지웁니다.</p>
        </section>

        <div class="space-y-7">
          <!-- 질문 생성 설정: 최대 질문 수 · 질문마다 예상 꼬리 질문 수(기본 페르소나는 2026-12-03에 뺐다) -->
          <section>
            <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
              <h2 class="h-sec">질문 생성 설정</h2>
              <span v-if="settingDirty" class="badge tone-warn">저장 안 됨</span>
            </header>
            <div class="space-y-4 pt-3">
              <!-- 지금 저장돼 있는 값을 한 문장으로 먼저 읽힌다 -->
              <p class="border-l-2 border-brand pl-3.5 text-[0.95rem] font-semibold leading-snug">{{ settingLine }}</p>
              <div>
                <p class="label mb-1">최대 질문 수</p>
                <div class="flex items-center gap-2"><NumberStepper v-model="form.maxQuestions" :min="limits.maxQuestions.min" :max="limits.maxQuestions.max" :disabled="saving" /><span class="text-[0.9rem] text-sub">개</span></div>
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">지원자 한 명에게 면접 한 번에 만드는 질문의 최대 개수입니다. ({{ limits.maxQuestions.min }}~{{ limits.maxQuestions.max }})</p>
                <p v-if="enabledCount < form.maxQuestions" class="mt-1 flex items-start gap-1.5 text-[0.82rem] leading-snug text-warn"><TriangleAlert :size="14" class="mt-0.5 shrink-0" /><template v-if="enabledCount">사용 중인 질문 유형이 {{ enabledCount }}개라, 유형마다 만든 뒤 모자란 질문은 우선순위가 높은 유형부터 더 만들어 {{ form.maxQuestions }}개를 채웁니다.</template><template v-else>사용 중인 질문 유형이 없습니다. 질문 유형에 맞추지 않고 지원자 정보만 보고 질문 {{ form.maxQuestions }}개를 만듭니다.</template></p>
              </div>
              <div>
                <p class="label mb-1">질문마다 예상 꼬리 질문 수</p>
                <div class="flex items-center gap-2"><NumberStepper v-model="form.maxFollowUps" :min="limits.maxFollowUps.min" :max="limits.maxFollowUps.max" :disabled="saving" /><span class="text-[0.9rem] text-sub">개</span></div>
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">질문을 만들 때 미리 붙이는 꼬리 질문의 최대 개수입니다. 0이면 만들지 않습니다. ({{ limits.maxFollowUps.min }}~{{ limits.maxFollowUps.max }}) <template v-if="agent?.liveEnabled">면접 중에 추천하는 실시간 꼬리 질문은 ‘꼬리 질문 추천’ 탭에서 정합니다.</template><template v-else>이 면접 종류는 면접 AI를 쓰지 않아, 면접 중에는 이 예상 꼬리 질문을 씁니다.</template></p>
              </div>
              <p class="text-[0.78rem] leading-snug text-faint">{{ setting.savedAt ? `마지막 저장 ${ymd(setting.savedAt)} · ${setting.savedBy}` : '처음 값 그대로입니다.' }}</p>
              <p class="text-[0.78rem] leading-snug text-faint">저장한 뒤에 만드는 질문부터 적용됩니다. 이미 만든 질문은 바뀌지 않고, 다시 만들 때 새 값이 쓰입니다.</p>
            </div>
          </section>
          <section>
            <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
              <h2 class="h-sec">공통 금지 질문</h2>
              <span v-if="banDirty" class="badge tone-warn">저장 안 됨</span>
            </header>
            <div class="space-y-3 pt-3">
              <p class="text-[0.86rem] leading-relaxed text-sub">이 에이전트의 모든 질문 유형에 적용됩니다. 질문 유형마다 따로 둘 금지 질문은 그 질문 유형의 수정 팝업에 적습니다.</p>
              <textarea v-model="ban" class="input" rows="5" maxlength="1000" :disabled="saving" aria-label="공통 금지 질문" placeholder="예: 출신 지역, 가족 관계, 혼인 여부를 묻는 질문은 하지 않는다" />
              <p class="text-[0.78rem] leading-snug text-faint">{{ data.banAt ? `마지막 저장 ${ymd(data.banAt)} · ${data.banBy}` : '(선택) 비워 둬도 됩니다.' }}</p>
            </div>
          </section>
          <section>
            <h2 class="h-sec border-b border-line pb-2.5">질문을 만드는 규칙</h2>
            <div class="space-y-1.5 pt-3 text-[0.86rem] leading-relaxed text-sub">
              <p>1. 지원자마다 대상 조건에 해당하는 질문 유형(모든 지원자에게 묻는 것 포함)을 우선순위대로 고릅니다.</p>
              <p>2. 질문 생성 설정의 최대 질문 수까지 질문을 만들고, 질문마다 정해 둔 수까지 예상 꼬리 질문을 붙입니다.</p>
              <p>3. 우선순위가 높아도 대상 조건에 해당하지 않으면 건너뛰고 다음 순위로 넘어갑니다. 판단이 애매할 때는 질문 유형마다 정한 대로(질문 만들지 않음 · 질문 만들기) 합니다.</p>
              <p>4. AI가 질문을 만들지 못하면 그 질문 유형의 대체 질문을 대신 넣습니다.</p>
              <p>5. 그래도 최대 질문 수보다 적으면 우선순위가 높은 질문 유형부터 질문을 더 만들어 채웁니다. 더 만들지 못하면 대체 질문과 질문 예시를 우선순위 순으로 넣습니다(‘대체 질문’으로 표시됩니다).</p>
            </div>
          </section>
        </div>
      </div>
    </template>

    <QuestionTypeAddDialog v-if="adding" :agent="agent" :items="items" @close="adding = false" @create="startNew" @imported="saved" />
    <QuestionTypeDialog v-if="dialog" :key="String(dialog.id)" :agent="agent" :sources="sources" :items="items" :edit-id="dialog.id" @close="dialog = null" @saved="saved" />
    <ConfirmDialog v-if="removing" title="질문 유형 삭제" confirm-label="삭제" danger :busy="removeBusy" @cancel="removing = null" @confirm="removeType">
      <p>‘{{ removing.name }}’ 질문 유형을 {{ agentLabel(agent) }}에서 삭제합니다. 삭제한 뒤에는 되돌릴 수 없습니다.</p>
    </ConfirmDialog>
    <UnsavedDialog :guard="guard" message="저장하지 않은 질문 유형의 순서 · 사용 여부, 질문 생성 설정이나 공통 금지 질문이 있습니다. 버리면 고치던 내용이 사라집니다." />
  </div>
</template>
