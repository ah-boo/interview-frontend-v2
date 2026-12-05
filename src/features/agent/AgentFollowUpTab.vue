<script setup>
// 에이전트 상세 > 꼬리 질문 추천: 면접 중 AI가 실시간으로 꼬리 질문을 만들 때 따르는 지침.
// [디자인 시안 2026-11-29] 카드를 선과 여백으로 나눈 구역으로 바꾸고, 지침 글을 읽기 편한 줄 길이(720px)와 넉넉한 칸으로 넓혔다. 테스트 결과(AI가 만든 글)와 안내는 색 면 대신 왼쪽 세로선이다. 동작과 데이터는 그대로다.
// 기존 목업의 꼬리 질문 추천 탭을 같은 모양으로 옮겼다. 바꾼 것: 면접자 · 면접관 → 지원자 · 면접위원,
// 질문 하나에 자동으로 추천하는 횟수는 지금 2번으로 고정이다(정하는 곳은 미정). 면접 AI 사용 여부가 N이면 이 탭이 숨겨진다(2026-11-27).
// 2026-11-29 사용자 지시: 저장하지 않은 값이 있을 때 탭을 바꾸거나 나가거나 설정을 가져오려 하면 먼저 묻는다(lib/unsaved.js). 읽지 못했으면 뼈대 대신 "다시 읽기"를 보여 준다.
import { computed, ref, watch } from 'vue'
import { CircleCheckBig, Sparkles } from 'lucide-vue-next'
import AgentHead from './AgentHead.vue'
import CopySettingsCard from './CopySettingsCard.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'

const props = defineProps({ agent: { type: Object, default: null } })
const emit = defineEmits(['changed'])

const ui = useUi()
const failed = ref(false) // 지침을 읽지 못했다
const form = ref(null) // { prompt, count, usePersonaTone, ban, updatedAt, updatedBy }
const saved = ref('') // 저장된 값(되돌리기 · 바뀜 확인용)
const busy = ref(false)
const answer = ref('')
const result = ref(null)

async function load() {
  if (!props.agent) return
  failed.value = false
  try {
    form.value = await agentApi.followUp(props.agent.id)
    saved.value = JSON.stringify(form.value)
  } catch (e) {
    failed.value = true
    ui.fail(e)
  }
}
watch(() => props.agent?.id, load, { immediate: true })

const dirty = computed(() => !!form.value && JSON.stringify(form.value) !== saved.value)
const ok = computed(() => !!form.value?.prompt.trim())
const stamp = computed(() => (form.value?.updatedAt ? `${ymd(form.value.updatedAt)} · ${form.value.updatedBy}` : ''))

function reset() {
  form.value = JSON.parse(saved.value)
  result.value = null
}
// 저장하지 않은 값이 있으면 탭 바꾸기 · 나가기 · 가져오기 전에 묻는다. "버리기"를 누르면 저장된 값으로 되돌린 뒤 그 일을 한다
const guard = useUnsavedGuard(dirty, { reset })
async function save() {
  if (!ok.value || busy.value) return
  busy.value = true
  try {
    form.value = await agentApi.saveFollowUp(props.agent.id, form.value)
    saved.value = JSON.stringify(form.value)
    ui.toast(`${agentLabel(props.agent)}의 꼬리 질문 지침을 저장했습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
async function runTest() {
  try {
    result.value = (await agentApi.testFollowUp(props.agent.id, { answer: answer.value, setting: form.value })).items
  } catch (e) {
    ui.fail(e)
  }
}
// 가져오거나 불러온 값은 화면에만 넣는다. 마지막 저장 기록은 그대로 둔다
const keep = () => ({ updatedAt: form.value.updatedAt, updatedBy: form.value.updatedBy })
async function loadDefault() {
  try {
    form.value = { ...(await agentApi.followUpDefault(props.agent.id)), ...keep() }
    ui.toast('기본값을 불러왔습니다. 저장을 눌러야 반영됩니다.', 'ok')
  } catch (e) {
    ui.fail(e)
  }
}
async function copyFrom(other) {
  try {
    const { prompt, count, usePersonaTone, ban } = await agentApi.followUp(other.id)
    form.value = { prompt, count, usePersonaTone, ban, ...keep() }
    ui.toast(`${agentLabel(other)}의 설정을 가져왔습니다. 저장을 눌러야 반영됩니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  }
}
</script>

<template>
  <div class="space-y-4">
    <AgentHead :agent="agent" tab="follow-up" :unsaved="guard" @changed="emit('changed')">
      <template #actions>
        <div class="flex items-center gap-2">
          <button class="btn" type="button" :disabled="!dirty || busy" @click="reset">되돌리기</button>
          <button class="btn btn-primary" type="button" :disabled="!dirty || !ok || busy" @click="save">{{ busy ? '저장하는 중…' : '저장' }}</button>
        </div>
      </template>
    </AgentHead>

    <section v-if="failed && !form" class="card"><LoadFailed title="꼬리 질문 지침을 불러오지 못했습니다" @retry="load" /></section>
    <div v-else-if="!form" class="space-y-2"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <p class="text-[0.86rem] text-sub">면접 중 지원자의 답변을 듣고 AI가 실시간으로 꼬리 질문을 만들 때 따르는 지침입니다.</p>
      <div class="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section class="min-w-0">
          <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
            <h2 class="h-sec">꼬리 질문 지침</h2>
            <span v-if="dirty" class="badge tone-warn">저장 안 됨</span>
          </header>
          <!-- 긴 글을 읽고 고치는 곳이라 줄 길이를 읽기 편한 폭으로 묶는다 -->
          <div class="max-w-[720px] space-y-5 pt-3">
            <p class="flex items-start gap-2 border-l-2 border-ok pl-3.5 text-[0.86rem] leading-relaxed text-sub">
              <CircleCheckBig :size="16" class="mt-0.5 shrink-0 text-ok" />
              <span>면접 AI 사용 여부가 켜져 있습니다. 아래 지침으로 답변마다 꼬리 질문을 추천합니다. 끄면 이 탭이 숨겨집니다(켜고 끄기는 위쪽 이름 아래에서 합니다).</span>
            </p>
            <div class="space-y-5">
              <div>
                <label class="label mb-1 block" for="fu-prompt">AI에게 주는 지침</label>
                <textarea id="fu-prompt" v-model="form.prompt" class="input leading-[1.7]" rows="8" placeholder="예: 답변에서 구체적이지 않은 부분을 찾아 사실과 본인의 역할을 확인하는 질문을 만든다" />
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 답변을 듣고 꼬리 질문을 만들 때 따르는 지침입니다.</p>
              </div>
              <div>
                <p class="label mb-1">한 번에 추천할 꼬리 질문 수</p>
                <NumberStepper v-model="form.count" :min="1" :max="3" />
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">면접위원 화면에 한 번에 보여 줄 개수입니다. (1~3)</p>
              </div>
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="label">페르소나 지침 반영</p>
                  <p class="mt-1 text-[0.82rem] leading-snug text-faint">질문을 만들 때 고른 페르소나의 말투와 방식을 꼬리 질문에도 따릅니다.</p>
                </div>
                <ToggleSwitch v-model="form.usePersonaTone" label="페르소나 지침 반영" />
              </div>
              <div>
                <label class="label mb-1 block" for="fu-ban">금지 질문 (면접 중)<span class="ml-1 font-normal text-faint">(선택)</span></label>
                <textarea id="fu-ban" v-model="form.ban" class="input" rows="3" maxlength="1000" placeholder="예: 전 직장의 영업 비밀에 해당하는 내용은 묻지 않는다" />
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">면접 중 실시간 꼬리 질문에만 적용됩니다. 미리 만드는 질문의 금지 질문은 질문 준비 탭에서 정합니다.</p>
              </div>
            </div>
          </div>
        </section>

        <div class="space-y-7">
          <section>
            <h2 class="h-sec border-b border-line pb-2.5">테스트</h2>
            <div class="space-y-3 pt-3">
              <p class="text-[0.86rem] leading-relaxed text-sub">저장하기 전에 샘플 답변으로 지금 지침의 결과를 확인합니다.</p>
              <textarea v-model="answer" class="input" rows="4" aria-label="샘플 답변" placeholder="예: 프로젝트에서 성능 문제를 맡아 응답 시간을 많이 줄였습니다." />
              <button type="button" class="btn btn-sm w-full" :disabled="!answer.trim()" @click="runTest"><Sparkles :size="15" />꼬리 질문 만들어 보기</button>
              <!-- AI가 만든 글은 색 면이 아니라 왼쪽 세로선 -->
              <div v-if="result" class="space-y-1 border-l-2 border-brand pl-3.5 text-[0.9rem]">
                <p v-for="(x, i) in result" :key="i" class="leading-relaxed">{{ i + 1 }}. {{ x }}</p>
              </div>
              <p class="text-[0.78rem] leading-snug text-faint">추천 개수는 ‘한 번에 추천할 꼬리 질문 수’를 따릅니다.</p>
            </div>
          </section>
          <CopySettingsCard :agent-id="agent.id" :track="agent.track" :stamp="stamp" @copy="(a) => guard.ask(() => copyFrom(a))" @default="guard.ask(loadDefault)" />
        </div>
      </div>
    </template>
    <UnsavedDialog :guard="guard" message="저장하지 않은 꼬리 질문 지침이 있습니다. 버리면 고치던 내용이 사라집니다." />
  </div>
</template>
