<script setup>
// 에이전트 상세 > 꼬리 질문 추천: 면접 중 AI가 실시간으로 꼬리 질문을 만들 때 따르는 지침.
// 기존 목업의 꼬리 질문 추천 탭을 같은 모양으로 옮겼다. 바꾼 것: 면접자 · 면접관 → 지원자 · 면접위원,
// 질문 하나에 자동으로 추천하는 횟수는 지금 2번으로 고정이다(정하는 곳은 미정). 면접 AI 사용 여부가 N이면 이 탭이 숨겨진다(2026-11-27).
import { computed, ref, watch } from 'vue'
import { CircleCheckBig, FlaskConical, MessagesSquare, Sparkles } from 'lucide-vue-next'
import AgentHead from './AgentHead.vue'
import CopySettingsCard from './CopySettingsCard.vue'
import CardHead from '@/components/CardHead.vue'
import NumberStepper from '@/components/NumberStepper.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'

const props = defineProps({ agent: { type: Object, default: null } })
const emit = defineEmits(['changed'])

const ui = useUi()
const form = ref(null) // { prompt, count, usePersonaTone, ban, updatedAt, updatedBy }
const saved = ref('') // 저장된 값(되돌리기 · 바뀜 확인용)
const busy = ref(false)
const answer = ref('')
const result = ref(null)

async function load() {
  if (!props.agent) return
  try {
    form.value = await agentApi.followUp(props.agent.id)
    saved.value = JSON.stringify(form.value)
  } catch (e) {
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
    <AgentHead :agent="agent" tab="follow-up" @changed="emit('changed')">
      <template #actions>
        <div class="flex items-center gap-2">
          <button class="btn" type="button" :disabled="!dirty || busy" @click="reset">되돌리기</button>
          <button class="btn btn-primary" type="button" :disabled="!dirty || !ok || busy" @click="save">{{ busy ? '저장하는 중…' : '저장' }}</button>
        </div>
      </template>
    </AgentHead>

    <div v-if="!form" class="space-y-2"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <p class="text-[0.86rem] text-sub">면접 중 지원자의 답변을 듣고 AI가 실시간으로 꼬리 질문을 만들 때 따르는 지침입니다.</p>
      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <section class="card">
          <CardHead :icon="MessagesSquare" title="꼬리 질문 지침"><span v-if="dirty" class="badge tone-warn">저장 안 됨</span></CardHead>
          <div class="space-y-4 px-4 py-4">
            <div class="flex items-start gap-2 rounded-md bg-sunken p-3 text-[0.86rem] leading-relaxed">
              <CircleCheckBig :size="16" class="mt-0.5 shrink-0" />
              면접 AI 사용 여부가 켜져 있습니다. 아래 지침으로 답변마다 꼬리 질문을 추천합니다. 끄면 이 탭이 숨겨집니다(켜고 끄기는 위쪽 이름 아래에서 합니다).
            </div>
            <div class="space-y-4">
              <div>
                <label class="label mb-1 block" for="fu-prompt">AI에게 주는 지침</label>
                <textarea id="fu-prompt" v-model="form.prompt" class="input" rows="5" placeholder="예: 답변에서 구체적이지 않은 부분을 찾아 사실과 본인의 역할을 확인하는 질문을 만든다" />
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 답변을 듣고 꼬리 질문을 만들 때 따르는 지침입니다.</p>
              </div>
              <div>
                <p class="label mb-1">한 번에 추천할 꼬리 질문 수</p>
                <NumberStepper v-model="form.count" :min="1" :max="3" />
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">면접위원 화면에 한 번에 보여 줄 개수입니다. (1~3)</p>
              </div>
              <div class="flex items-start justify-between gap-3">
                <div>
                  <p class="label">면접에 고른 페르소나의 말투 반영</p>
                  <p class="mt-1 text-[0.82rem] leading-snug text-faint">질문을 만들 때 고른 페르소나의 말투와 방식을 꼬리 질문에도 따릅니다.</p>
                </div>
                <ToggleSwitch v-model="form.usePersonaTone" label="페르소나의 말투 반영" />
              </div>
              <div>
                <label class="label mb-1 block" for="fu-ban">금지 질문 (면접 중)<span class="ml-1 font-normal text-faint">(선택)</span></label>
                <textarea id="fu-ban" v-model="form.ban" class="input" rows="3" placeholder="예: 전 직장의 영업 비밀에 해당하는 내용은 묻지 않는다" />
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">면접 중 실시간 꼬리 질문에만 적용됩니다. 미리 만드는 질문의 금지 질문은 질문 준비 탭에서 정합니다.</p>
              </div>
            </div>
          </div>
        </section>

        <div class="space-y-4">
          <section class="card">
            <CardHead :icon="FlaskConical" title="테스트" />
            <div class="space-y-3 p-4">
              <p class="text-[0.86rem] leading-relaxed text-sub">저장하기 전에 샘플 답변으로 지금 지침의 결과를 확인합니다.</p>
              <textarea v-model="answer" class="input" rows="4" aria-label="샘플 답변" placeholder="예: 프로젝트에서 성능 문제를 맡아 응답 시간을 많이 줄였습니다." />
              <button type="button" class="btn btn-sm w-full" :disabled="!answer.trim()" @click="runTest"><Sparkles :size="15" />꼬리 질문 만들어 보기</button>
              <div v-if="result" class="space-y-1 rounded-md bg-sunken p-3 text-[0.88rem]">
                <p v-for="(x, i) in result" :key="i" class="leading-relaxed">{{ i + 1 }}. {{ x }}</p>
              </div>
              <p class="text-[0.78rem] leading-snug text-faint">추천 개수는 ‘한 번에 추천할 꼬리 질문 수’를 따릅니다.</p>
            </div>
          </section>
          <CopySettingsCard :agent-id="agent.id" :track="agent.track" :stamp="stamp" @copy="copyFrom" @default="loadDefault" />
        </div>
      </div>
    </template>
  </div>
</template>
