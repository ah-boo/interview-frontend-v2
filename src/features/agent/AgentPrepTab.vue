<script setup>
// 에이전트 상세 > 질문 준비: 질문 유형의 우선순위, 공통 금지 질문, 질문을 만드는 규칙.
// [디자인 시안 2026-11-29] 카드 셋을 선과 여백으로 나눈 구역으로 바꿨다. 지금 저장된 설정 한 문장을 왼쪽 세로선으로 먼저 읽히게 하고, 오른쪽의 작은 저장 단추 둘은 주 단추에서 내렸다(화면의 주 단추는 "질문 유형 추가" 하나. 고친 값이 있으면 "저장 안 됨" 배지). 동작과 데이터는 그대로다.
// 기존 목업의 질문 준비 탭을 같은 모양으로 옮겼다. 바꾼 것: 면접자 → 지원자, 질문 수 · 예상 꼬리 질문 수는 이 탭의 질문 생성 설정에서 정한다(2026-11-27).
// 질문 생성 설정(2026-11-27 사용자 요청): 이 에이전트로 지원자 한 명에게 만드는 질문의 최대 수(1~10), 질문마다 붙이는 예상 꼬리 질문의 최대 수(0~4), 기본 페르소나.
//   오른쪽 열 맨 위의 카드에서 정하고 "저장"으로 세 값을 함께 저장한다. 저장한 뒤에 만드는 질문부터 쓰인다.
//   기본 페르소나: 면접위원이 자기 화면에서 따로 고르지 않으면 이 페르소나의 말투로 보인다(면접위원이 고르면 그 사람 화면에서만 바뀐다).
//   면접 중 실시간 꼬리 질문의 개수는 꼬리 질문 추천 탭에서 정한다(여기는 미리 붙이는 예상 꼬리 질문이다).
// 2026-11-29 사용자 지시: 저장하지 않은 값(질문 생성 설정, 공통 금지 질문)이 있을 때 탭을 바꾸거나 나가려 하면 먼저 묻는다(lib/unsaved.js).
//   질문 유형을 고친 뒤 다시 읽을 때도 고치던 두 값은 그대로 둔다. 읽지 못했으면 뼈대 대신 "다시 읽기"를 보여 준다.
import { computed, ref, watch } from 'vue'
import { ChevronDown, ChevronRight, ChevronUp, ListChecks, Plus, TriangleAlert } from 'lucide-vue-next'
import AgentHead from './AgentHead.vue'
import QuestionTypeDialog from './QuestionTypeDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import { sourceName } from './applicant-sources.js'
import { agentApi, personaApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { CONDITION_MODE, agentLabel, labelOf } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'

const props = defineProps({ agent: { type: Object, default: null } })
const emit = defineEmits(['changed'])

const ui = useUi()
const data = ref(null) // { ban, banAt, banBy, items, setting{ maxQuestions, maxFollowUps, personaId, personaOff, savedAt, savedBy }, limits }
// 질문 생성 설정: 고치는 중인 값(저장 전)
const form = ref({ maxQuestions: 5, maxFollowUps: 2, personaId: null })
const personas = ref([]) // 사용 중인 페르소나(기본 페르소나로 고를 수 있는 것)
const settingBusy = ref(false)
const fill = () => {
  const s = data.value.setting
  form.value = { maxQuestions: s.maxQuestions, maxFollowUps: s.maxFollowUps, personaId: s.personaId }
}
const ban = ref('')
const busy = ref(false)
const dialog = ref(null) // { id: 질문 유형 id 또는 null(추가) }
const failed = ref(false) // 질문 유형과 설정을 읽지 못했다

// keep: 고치던 값(질문 생성 설정, 공통 금지 질문)을 버리지 않고 목록만 다시 읽는다(질문 유형을 고친 뒤, 순서 바꾸기에 실패한 뒤)
async function load({ keep = false } = {}) {
  if (!props.agent) return
  failed.value = false
  const draft = keep && data.value ? { form: { ...form.value }, ban: ban.value } : null
  try {
    const [d, p] = await Promise.all([agentApi.questionTypes(props.agent.id), personaApi.list()])
    data.value = d
    personas.value = p.items.filter((x) => x.enabled)
    ban.value = data.value.ban || ''
    fill()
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

const items = computed(() => data.value?.items || [])
const enabledCount = computed(() => items.value.filter((x) => x.enabled).length)
const banDirty = computed(() => ban.value !== (data.value?.ban || ''))
const setting = computed(() => data.value?.setting || null)
const limits = computed(() => data.value?.limits || { maxQuestions: { min: 1, max: 10 }, maxFollowUps: { min: 0, max: 4 } })
const settingDirty = computed(() => !!setting.value && (form.value.maxQuestions !== setting.value.maxQuestions || form.value.maxFollowUps !== setting.value.maxFollowUps || form.value.personaId !== setting.value.personaId))
const personaName = (id) => personas.value.find((p) => p.id === id)?.name || ''
// 지금 저장돼 있는 설정을 한 문장으로
const settingLine = computed(() => {
  const s = setting.value
  if (!s) return ''
  return `지원자 한 명에게 질문 최대 ${s.maxQuestions}개, ${s.maxFollowUps ? `질문마다 예상 꼬리 질문 최대 ${s.maxFollowUps}개` : '예상 꼬리 질문은 만들지 않음'}`
})
// 저장하지 않은 값이 있으면 탭 바꾸기 · 나가기 전에 묻는다. "버리기"를 누르면 두 값을 저장된 값으로 되돌린 뒤 그 일을 한다
const guard = useUnsavedGuard(computed(() => settingDirty.value || banDirty.value), {
  reset: () => {
    fill()
    ban.value = data.value?.ban || ''
  },
})
async function saveSetting() {
  settingBusy.value = true
  try {
    data.value = await agentApi.saveQuestionSetting(props.agent.id, { ...form.value })
    fill()
    emit('changed')
    ui.toast(`${agentLabel(props.agent)}의 질문 생성 설정을 저장했습니다. 이제부터 만드는 질문에 적용됩니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    settingBusy.value = false
  }
}
const sourcesOf = (it) => [...new Set((it.conditions || []).map((c) => sourceName(c.source)))].join(', ')

// ▲▼는 누르는 즉시 저장한다
async function move(i, dir) {
  const list = items.value.slice()
  const j = i + dir
  if (j < 0 || j >= list.length) return
  ;[list[i], list[j]] = [list[j], list[i]]
  data.value.items = list
  try {
    await agentApi.orderQuestionTypes(props.agent.id, list.map((x) => x.id))
    emit('changed')
  } catch (e) {
    ui.fail(e)
    load({ keep: true })
  }
}

async function saveBan() {
  busy.value = true
  try {
    // 공통 금지 질문만 저장한다. 고치는 중인 질문 생성 설정은 그대로 둔다
    data.value = await agentApi.saveQuestionBan(props.agent.id, ban.value)
    ban.value = data.value.ban
    ui.toast(`${agentLabel(props.agent)}의 공통 금지 질문을 저장했습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}

function saved() {
  dialog.value = null
  load({ keep: true })
  emit('changed')
}
</script>

<template>
  <div class="space-y-4">
    <AgentHead :agent="agent" tab="prep" :unsaved="guard" @changed="emit('changed')">
      <template #actions>
        <button class="btn btn-primary" :disabled="!data" @click="dialog = { id: null }"><Plus :size="16" />질문 유형 추가</button>
      </template>
    </AgentHead>

    <section v-if="failed && !data" class="card"><LoadFailed title="질문 유형과 설정을 불러오지 못했습니다" @retry="load()" /></section>
    <div v-else-if="!data" class="space-y-2"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <div class="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section class="min-w-0">
          <header class="flex items-center justify-between gap-3 border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">질문 유형 우선순위</h2>
            <span v-if="items.length" class="text-[0.86rem] tabular-nums text-faint">사용 {{ enabledCount }} / {{ items.length }}개</span>
          </header>
          <p class="px-2 pt-2.5 text-[0.86rem] text-sub">위에 있을수록 먼저 질문을 만듭니다. ▲▼로 순서를 바꾸고, 질문 유형을 누르면 수정 팝업이 열립니다.</p>
          <ol v-if="items.length" class="mt-1">
            <li
              v-for="(it, i) in items"
              :key="it.id"
              class="row-line flex cursor-pointer items-center gap-3 px-2 py-3"
              tabindex="0"
              title="눌러서 수정"
              @click="dialog = { id: it.id }"
              @keydown.enter.self="dialog = { id: it.id }"
            >
              <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-semibold tabular-nums text-sub">{{ i + 1 }}</span>
              <span class="min-w-0 flex-1" :class="{ 'opacity-60': !it.enabled }">
                <span class="flex flex-wrap items-center gap-2">
                  <span class="font-semibold">{{ it.name }}</span>
                  <span v-if="!it.enabled" class="badge tone-neutral">사용 안 함</span>
                  <span v-if="it.ban" class="badge tone-warn">금지 질문 있음</span>
                </span>
                <span class="mt-0.5 block truncate text-[0.84rem] text-sub" :title="it.description">{{ it.description }}</span>
                <span class="mt-0.5 block text-[0.82rem] text-faint">대상 조건: {{ sourcesOf(it) }} · {{ labelOf(CONDITION_MODE, it.conditionMode) }}</span>
              </span>
              <span class="flex shrink-0 items-center gap-1">
                <button type="button" class="btn btn-ghost btn-icon btn-sm" title="위로" :aria-label="`${it.name} 위로`" :disabled="i === 0" @click.stop="move(i, -1)"><ChevronUp :size="16" /></button>
                <button type="button" class="btn btn-ghost btn-icon btn-sm" title="아래로" :aria-label="`${it.name} 아래로`" :disabled="i === items.length - 1" @click.stop="move(i, 1)"><ChevronDown :size="16" /></button>
                <ChevronRight :size="17" class="text-faint" />
              </span>
            </li>
          </ol>
          <EmptyState v-else title="아직 질문 유형이 없습니다" hint="질문 유형 추가를 눌러 이 에이전트의 첫 질문 유형을 만들어 주세요.">
            <template #icon><ListChecks :size="22" /></template>
          </EmptyState>
          <p class="border-t border-line px-2 py-2.5 text-[0.8rem] leading-snug text-faint">지원자마다 조건을 만족하는 질문 유형을 위에서부터 골라 질문을 만듭니다. 조건을 만족하지 않는 질문 유형은 건너뜁니다. 순서는 바꾸는 즉시 저장됩니다.</p>
        </section>

        <div class="space-y-7">
          <!-- 질문 생성 설정: 최대 질문 수 · 질문마다 예상 꼬리 질문 수 · 기본 페르소나 -->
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
                <div class="flex items-center gap-2"><NumberStepper v-model="form.maxQuestions" :min="limits.maxQuestions.min" :max="limits.maxQuestions.max" :disabled="settingBusy" /><span class="text-[0.9rem] text-sub">개</span></div>
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">지원자 한 명에게 면접 한 번에 만드는 질문의 최대 개수입니다. ({{ limits.maxQuestions.min }}~{{ limits.maxQuestions.max }})</p>
                <p v-if="enabledCount < form.maxQuestions" class="mt-1 flex items-start gap-1.5 text-[0.82rem] leading-snug text-warn"><TriangleAlert :size="14" class="mt-0.5 shrink-0" /><template v-if="enabledCount">사용 중인 질문 유형이 {{ enabledCount }}개라, 유형마다 만든 뒤 모자란 질문은 우선순위가 높은 유형부터 더 만들어 {{ form.maxQuestions }}개를 채웁니다.</template><template v-else>사용 중인 질문 유형이 없습니다. 질문 유형에 맞추지 않고 지원자 정보만 보고 질문 {{ form.maxQuestions }}개를 만듭니다.</template></p>
              </div>
              <div>
                <p class="label mb-1">질문마다 예상 꼬리 질문 수</p>
                <div class="flex items-center gap-2"><NumberStepper v-model="form.maxFollowUps" :min="limits.maxFollowUps.min" :max="limits.maxFollowUps.max" :disabled="settingBusy" /><span class="text-[0.9rem] text-sub">개</span></div>
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">질문을 만들 때 미리 붙이는 꼬리 질문의 최대 개수입니다. 0이면 만들지 않습니다. ({{ limits.maxFollowUps.min }}~{{ limits.maxFollowUps.max }}) <template v-if="agent?.liveEnabled">면접 중에 추천하는 실시간 꼬리 질문은 ‘꼬리 질문 추천’ 탭에서 정합니다.</template><template v-else>이 면접 종류는 면접 AI를 쓰지 않아, 면접 중에는 이 예상 꼬리 질문을 씁니다.</template></p>
              </div>
              <div>
                <label class="label mb-1 block" for="prep-persona">기본 페르소나</label>
                <select id="prep-persona" v-model="form.personaId" class="input" :disabled="settingBusy">
                  <option :value="null">페르소나 없음 (말투를 바꾸지 않음)</option>
                  <option v-for="p in personas" :key="p.id" :value="p.id">{{ p.name }}</option>
                </select>
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">면접위원이 자기 화면에서 따로 고르지 않으면 이 페르소나의 말투로 질문이 보입니다. 면접위원이 고르면 그 사람 화면에서만 바뀝니다.</p>
                <p v-if="setting.personaOff" class="mt-1 flex items-start gap-1.5 text-[0.82rem] leading-snug text-warn"><TriangleAlert :size="14" class="mt-0.5 shrink-0" />정해 둔 페르소나를 지금 쓸 수 없어 ‘페르소나 없음’으로 쓰이고 있습니다. 다시 골라 저장해 주세요.</p>
              </div>
              <div class="flex items-center justify-between gap-2">
                <p class="text-[0.78rem] leading-snug text-faint">{{ setting.savedAt ? `마지막 저장 ${ymd(setting.savedAt)} · ${setting.savedBy}` : '처음 값 그대로입니다.' }}</p>
                <span class="flex shrink-0 items-center gap-2">
                  <button v-if="settingDirty" type="button" class="btn btn-sm" :disabled="settingBusy" @click="fill">되돌리기</button>
                  <button type="button" class="btn btn-sm" :class="settingDirty ? 'border-ink' : ''" :disabled="!settingDirty || settingBusy" @click="saveSetting">{{ settingBusy ? '저장하는 중…' : '저장' }}</button>
                </span>
              </div>
              <p class="text-[0.78rem] leading-snug text-faint">저장한 뒤에 만드는 질문부터 적용됩니다. 이미 만든 질문은 바뀌지 않고, 다시 만들 때 새 값이 쓰입니다.<template v-if="form.personaId && form.personaId !== setting.personaId"> 기본 페르소나를 ‘{{ personaName(form.personaId) }}’(으)로 바꾸면 따로 고르지 않은 면접위원의 화면이 바로 이 말투로 바뀝니다.</template></p>
            </div>
          </section>
          <section>
            <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
              <h2 class="h-sec">공통 금지 질문</h2>
              <span v-if="banDirty" class="badge tone-warn">저장 안 됨</span>
            </header>
            <div class="space-y-3 pt-3">
              <p class="text-[0.86rem] leading-relaxed text-sub">이 에이전트의 모든 질문 유형에 적용됩니다. 질문 유형마다 따로 둘 금지 질문은 그 질문 유형의 수정 팝업에 적습니다.</p>
              <textarea v-model="ban" class="input" rows="5" aria-label="공통 금지 질문" placeholder="예: 출신 지역, 가족 관계, 혼인 여부를 묻는 질문은 하지 않는다" />
              <div class="flex items-center justify-between gap-2">
                <p class="text-[0.78rem] leading-snug text-faint">{{ data.banAt ? `마지막 저장 ${ymd(data.banAt)} · ${data.banBy}` : '(선택) 비워 둬도 됩니다.' }}</p>
                <button type="button" class="btn btn-sm" :class="banDirty ? 'border-ink' : ''" :disabled="!banDirty || busy" @click="saveBan">{{ busy ? '저장하는 중…' : '저장' }}</button>
              </div>
            </div>
          </section>
          <section>
            <h2 class="h-sec border-b border-line pb-2.5">질문을 만드는 규칙</h2>
            <div class="space-y-1.5 pt-3 text-[0.86rem] leading-relaxed text-sub">
              <p>1. 지원자마다 조건을 만족하는 질문 유형을 우선순위대로 고릅니다.</p>
              <p>2. 질문 생성 설정의 최대 질문 수까지 질문을 만들고, 질문마다 정해 둔 수까지 예상 꼬리 질문을 붙입니다.</p>
              <p>3. 우선순위가 높아도 조건을 만족하지 않으면 건너뛰고 다음 순위로 넘어갑니다.</p>
              <p>4. AI가 질문을 만들지 못하면 그 질문 유형의 대체 질문을 대신 넣습니다.</p>
              <p>5. 그래도 최대 질문 수보다 적으면 우선순위가 높은 질문 유형부터 질문을 더 만들어 채웁니다. 더 만들지 못하면 대체 질문과 질문 예시를 우선순위 순으로 넣습니다(‘대체 질문’으로 표시됩니다).</p>
            </div>
          </section>
        </div>
      </div>
    </template>

    <QuestionTypeDialog v-if="dialog" :key="String(dialog.id)" :agent="agent" :items="items" :edit-id="dialog.id" @close="dialog = null" @saved="saved" />
    <UnsavedDialog :guard="guard" message="저장하지 않은 질문 생성 설정이나 공통 금지 질문이 있습니다. 버리면 고치던 내용이 사라집니다." />
  </div>
</template>
