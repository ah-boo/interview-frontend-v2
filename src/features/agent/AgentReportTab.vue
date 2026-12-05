<script setup>
// 에이전트 상세 > 리포트 작성: 면접이 끝난 뒤 AI가 리포트를 쓸 때 따르는 기준.
// [디자인 시안 2026-11-29] 카드를 선과 여백으로 나눈 구역으로 바꾸고, 작성 지침을 읽기 편한 줄 길이(720px)와 넉넉한 칸으로 넓혔다. 고른 "정리할 내용"은 테두리 색으로도 보인다. 동작과 데이터는 그대로다.
// 기존 목업의 리포트 작성 탭을 같은 모양으로 옮겼다. 바꾼 것(2026-11-26 사용자 결정):
//  - "평가 항목" → "리포트 항목". 4차 미팅에서 시스템 안의 평가 기능을 뺐으므로 평가 양식 · AI 참고 평가에 쓰인다는 설명을 없앴다.
//    리포트 항목은 AI 리포트를 나눠 정리하는 기준이다.
// 2026-12-03 사용자 결정: 리포트 항목에 글로벌인재포털의 평가 항목을 넣는다. 경력 면접위원은 면접 후 화면에서 이 항목마다 평가를 적는다(interviewer/ReviewPage.vue).
//  - 면접 AI 사용 여부가 N이면 이 탭이 숨겨진다(AI 리포트를 만들지 않는다. 2026-11-27).
//  - 면접자 · 면접관 → 지원자 · 면접위원
// 2026-11-29 사용자 지시: 저장하지 않은 값이 있을 때 탭을 바꾸거나 나가거나 설정을 가져오려 하면 먼저 묻는다(lib/unsaved.js). 읽지 못했으면 뼈대 대신 "다시 읽기"를 보여 준다.
import { computed, ref, watch } from 'vue'
import { Plus, Trash2 } from 'lucide-vue-next'
import AgentHead from './AgentHead.vue'
import CopySettingsCard from './CopySettingsCard.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel } from '@/lib/labels.js'
import { ymd } from '@/lib/format.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'

const props = defineProps({ agent: { type: Object, default: null } })
const emit = defineEmits(['changed'])

const ui = useUi()
const form = ref(null) // { items[{ id(리포트 항목 id. 새로 더한 항목은 없음. 2026-12-04), name, description }], include{ good, bad, quote, unknown }, prompt, updatedAt, updatedBy }
const saved = ref('')
const busy = ref(false)
const failed = ref(false) // 리포트 기준을 읽지 못했다

const INCLUDE = [
  { key: 'good', label: '잘 드러난 부분', help: '리포트 항목에서 잘 드러난 점을 씁니다.' },
  { key: 'bad', label: '미흡했던 부분', help: '부족했거나 드러나지 않은 점을 씁니다.' },
  { key: 'quote', label: '근거가 된 답변 인용', help: '그렇게 본 근거가 된 지원자의 답변을 인용합니다.' },
  { key: 'unknown', label: '확인되지 않은 부분', help: '면접에서 확인하지 못한 점을 따로 적습니다.' },
]

async function load() {
  if (!props.agent) return
  failed.value = false
  try {
    form.value = await agentApi.report(props.agent.id)
    saved.value = JSON.stringify(form.value)
  } catch (e) {
    failed.value = true
    ui.fail(e)
  }
}
watch(() => props.agent?.id, load, { immediate: true })

const dirty = computed(() => !!form.value && JSON.stringify(form.value) !== saved.value)
const ok = computed(() => {
  const v = form.value
  return !!v && v.items.length > 0 && v.items.every((x) => x.name.trim()) && INCLUDE.some((c) => v.include[c.key]) && !!v.prompt.trim()
})
const first = computed(() => form.value?.items[0] || { name: '', description: '' })
const stamp = computed(() => (form.value?.updatedAt ? `${ymd(form.value.updatedAt)} · ${form.value.updatedBy}` : ''))

const reset = () => (form.value = JSON.parse(saved.value))
// 저장하지 않은 값이 있으면 탭 바꾸기 · 나가기 · 가져오기 전에 묻는다. "버리기"를 누르면 저장된 값으로 되돌린 뒤 그 일을 한다
const guard = useUnsavedGuard(dirty, { reset })
async function save() {
  if (!ok.value || busy.value) return
  busy.value = true
  try {
    form.value = await agentApi.saveReport(props.agent.id, form.value)
    saved.value = JSON.stringify(form.value)
    ui.toast(`${agentLabel(props.agent)}의 리포트 기준을 저장했습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
// 가져오거나 불러온 값은 화면에만 넣는다. 마지막 저장 기록은 그대로 둔다
const keep = () => ({ updatedAt: form.value.updatedAt, updatedBy: form.value.updatedBy })
async function loadDefault() {
  try {
    form.value = { ...(await agentApi.reportDefault(props.agent.id)), ...keep() }
    ui.toast('기본값을 불러왔습니다. 저장을 눌러야 반영됩니다.', 'ok')
  } catch (e) {
    ui.fail(e)
  }
}
async function copyFrom(other) {
  try {
    const { items, include, prompt } = await agentApi.report(other.id)
    form.value = { items, include, prompt, ...keep() }
    ui.toast(`${agentLabel(other)}의 설정을 가져왔습니다. 저장을 눌러야 반영됩니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  }
}
</script>

<template>
  <div class="space-y-4">
    <AgentHead :agent="agent" tab="report" :unsaved="guard" @changed="emit('changed')">
      <template #actions>
        <div class="flex items-center gap-2">
          <button class="btn" type="button" :disabled="!dirty || busy" @click="reset">되돌리기</button>
          <button class="btn btn-primary" type="button" :disabled="!dirty || !ok || busy" @click="save">{{ busy ? '저장하는 중…' : '저장' }}</button>
        </div>
      </template>
    </AgentHead>

    <section v-if="failed && !form" class="card"><LoadFailed title="리포트 기준을 불러오지 못했습니다" @retry="load" /></section>
    <div v-else-if="!form" class="space-y-2"><div v-for="n in 3" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <p class="text-[0.86rem] text-sub">리포트 항목은 AI 리포트를 나눠 정리하는 기준이고, 경력 면접위원이 면접 후에 평가를 적는 항목입니다. 글로벌인재포털의 평가 항목과 같게 적어 주세요. 리포트에는 점수를 넣지 않고, 리포트 항목마다 잘 드러난 부분과 미흡했던 부분을 정리합니다.</p>
      <div class="grid items-start gap-x-8 gap-y-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div class="min-w-0 space-y-7">
          <section>
            <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
              <h2 class="h-sec">리포트 항목</h2>
              <span class="flex items-center gap-2"><span v-if="dirty" class="badge tone-warn">저장 안 됨</span><span class="text-[0.86rem] tabular-nums text-faint">{{ form.items.length }}개</span></span>
            </header>
            <ol>
              <li v-for="(x, i) in form.items" :key="i" class="flex items-start gap-3 border-b border-line py-2.5">
                <span class="mt-1.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.86rem] font-semibold tabular-nums text-sub">{{ i + 1 }}</span>
                <div class="flex min-w-0 flex-1 flex-wrap gap-2">
                  <div class="w-60"><input v-model="x.name" class="input" maxlength="100" autocomplete="off" :aria-label="`리포트 항목 ${i + 1} 이름`" placeholder="리포트 항목 이름" /></div>
                  <div class="min-w-0 flex-1"><input v-model="x.description" class="input" maxlength="500" autocomplete="off" :aria-label="`리포트 항목 ${i + 1} 기준`" placeholder="기준 (예: 직무 지식과 경험을 구체적 사례로 설명하는가)" /></div>
                </div>
                <button type="button" class="btn btn-ghost btn-icon btn-sm mt-0.5" title="이 리포트 항목 빼기" :aria-label="`리포트 항목 ${i + 1} 빼기`" :disabled="form.items.length <= 1" @click="form.items.splice(i, 1)"><Trash2 :size="15" /></button>
              </li>
            </ol>
            <div class="pt-3">
              <button type="button" class="btn btn-sm" @click="form.items.push({ name: '', description: '' })"><Plus :size="15" />리포트 항목 추가</button>
            </div>
          </section>

          <section>
            <h2 class="h-sec border-b border-line pb-2.5">리포트 작성 기준</h2>
            <!-- 긴 글을 읽고 고치는 곳이라 줄 길이를 읽기 편한 폭으로 묶는다 -->
            <div class="max-w-[720px] space-y-5 pt-3">
              <div>
                <p class="label mb-1">리포트 항목마다 정리할 내용</p>
                <div class="grid gap-2 sm:grid-cols-2">
                  <label v-for="c in INCLUDE" :key="c.key" class="flex cursor-pointer items-start gap-2 rounded-md border p-3 transition-colors" :class="form.include[c.key] ? 'border-brand bg-brand-soft/40' : 'border-line hover:bg-sunken/70'">
                    <input v-model="form.include[c.key]" type="checkbox" class="mt-1 accent-[rgb(var(--brand))]" />
                    <span><span class="block font-semibold">{{ c.label }}</span><span class="block text-[0.82rem] leading-snug text-faint">{{ c.help }}</span></span>
                  </label>
                </div>
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">하나 이상 골라야 합니다.</p>
              </div>
              <div>
                <label class="label mb-1 block" for="rp-prompt">리포트 작성 지침</label>
                <textarea id="rp-prompt" v-model="form.prompt" class="input leading-[1.7]" rows="8" placeholder="예: 점수나 등급은 매기지 않는다. 리포트 항목마다 잘 드러난 부분과 미흡했던 부분을 서술하고 근거가 된 답변을 인용한다." />
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">AI가 면접이 끝난 뒤 리포트를 쓸 때 따르는 지침입니다. 점수, 등급, 합격 여부는 쓰지 않습니다.</p>
              </div>
            </div>
          </section>
        </div>

        <div class="space-y-7">
          <section>
            <h2 class="h-sec border-b border-line pb-2.5">리포트 예시</h2>
            <div class="space-y-3 pt-3">
              <p class="text-[0.95rem] font-semibold">{{ first.name.trim() || '리포트 항목' }}</p>
              <p v-if="first.description" class="text-[0.82rem] text-faint">{{ first.description }}</p>
              <p v-if="form.include.good" class="flex gap-2 text-[0.88rem] leading-relaxed"><span class="w-[76px] shrink-0 font-semibold text-ok">잘 드러남</span><span>경험을 설명할 때 상황, 본인의 행동, 결과를 순서대로 말했고 맡은 역할이 분명했습니다.</span></p>
              <p v-if="form.include.bad" class="flex gap-2 text-[0.88rem] leading-relaxed"><span class="w-[76px] shrink-0 font-semibold text-warn">미흡</span><span>성과를 뒷받침하는 수치나 비교 기준은 말하지 않았습니다.</span></p>
              <p v-if="form.include.unknown" class="flex gap-2 text-[0.88rem] leading-relaxed"><span class="w-[76px] shrink-0 font-semibold text-faint">확인 안 됨</span><span>다른 사람과 협의한 과정은 답변에서 확인되지 않았습니다.</span></p>
              <p v-if="form.include.quote" class="border-l-2 border-line pl-3 text-[0.86rem] leading-relaxed text-sub">근거 · “맡은 일이 중단될 때마다 제가 더 성장할 수 있는 곳을 기준으로 옮겼습니다.”</p>
              <p class="text-[0.78rem] leading-snug text-faint">지금 설정으로 만들어질 리포트의 모습을 첫 번째 리포트 항목으로 보여 줍니다. 점수와 등급은 쓰지 않습니다.</p>
            </div>
          </section>
          <CopySettingsCard :agent-id="agent.id" :track="agent.track" :stamp="stamp" @copy="(a) => guard.ask(() => copyFrom(a))" @default="guard.ask(loadDefault)" />
        </div>
      </div>
    </template>
    <UnsavedDialog :guard="guard" message="저장하지 않은 리포트 기준이 있습니다. 버리면 고치던 내용이 사라집니다." />
  </div>
</template>
