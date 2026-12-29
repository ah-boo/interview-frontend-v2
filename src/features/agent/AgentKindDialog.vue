<script setup>
// 에이전트 관리 > 유형의 "면접 종류 추가" 팝업(2026-11-27 사용자 결정: 유형마다 면접 종류를 추가 · 삭제, 추가할 때 다른 면접 종류를 복사해서 쓴다, 이름은 원하는 대로).
// 칸: 이름(필수, 같은 유형 안에서 겹치지 않게, 20자) · 면접 종류 코드(경력만, 필수: 채용 시스템이 면접 일정에 주는 면접 종류 코드) · 시작 방법(빈 설정 / 다른 면접 종류에서 복사) · 복사할 것 · 면접 AI 사용 여부.
// 복사는 같은 구분 안에서만(신입과 경력은 참고하는 지원자 정보가 달라 대상 조건이 깨진다). 새 면접 종류는 사용 여부 N으로 만든다(설정을 마치고 켜면 질문을 만들기 시작한다).
// [디자인 시안 2026-11-29] 고른 시작 방법의 바탕을 다른 화면의 "고른 것" 표시(테두리 + 옅은 면)와 맞추고, 맨 아래 안내를 색 면 대신 왼쪽 세로선으로 바꿨다. 동작과 데이터는 그대로다.
import { computed, ref, watch } from 'vue'
import { Info, Plus } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'
import { AGENT_TYPE, TRACK, kindName, kindRank, labelOf } from '@/lib/labels.js'

const props = defineProps({
  track: { type: String, required: true },
  applicantType: { type: String, required: true },
  agents: { type: Array, required: true }, // 에이전트 전체(복사할 것을 고른다)
})
const emit = defineEmits(['added', 'close'])
const ui = useUi()

const NAME_MAX = 20
const exp = computed(() => props.track === 'EXPERIENCED')
const name = ref('')
const code = ref('')
const mode = ref('COPY') // BLANK | COPY
// 복사할 수 있는 것: 같은 구분의 면접 종류. 이 유형의 것을 먼저 둔다
const sources = computed(() => props.agents.filter((a) => a.track === props.track).sort((x, y) => (x.applicantType === props.applicantType ? 0 : 1) - (y.applicantType === props.applicantType ? 0 : 1) || kindRank(x.interviewType) - kindRank(y.interviewType) || x.order - y.order)) // 직무 → 인성(2026-12-18)
const fromId = ref(sources.value[0]?.id ?? null)
const from = computed(() => sources.value.find((a) => a.id === fromId.value) || null)
const PARTS = [
  { key: 'QUESTION', label: '질문 유형 · 질문 생성 설정', note: (a) => `질문 유형 ${a.questionTypes?.length || 0}개 · 공통 금지 질문 포함` },
  { key: 'FOLLOW_UP', label: '꼬리 질문 추천', note: () => '지침 · 개수 · 금지 질문' },
  { key: 'REPORT', label: '리포트 작성', note: (a) => `리포트 항목 ${a.reportItemCount}개` },
]
const parts = ref(PARTS.map((p) => p.key))
const live = ref(false)
// 복사하면 원본의 면접 AI 사용 여부, 빈 설정이면 N에서 시작한다
watch([mode, from], () => (live.value = exp.value && mode.value === 'COPY' ? !!from.value?.liveEnabled : false), { immediate: true })
const togglePart = (k) => (parts.value = parts.value.includes(k) ? parts.value.filter((x) => x !== k) : [...parts.value, k])

const siblings = computed(() => props.agents.filter((a) => a.track === props.track && a.applicantType === props.applicantType))
// 추가 단추는 꺼 두지 않는다(2026-12-19 검토): 누르면 빈 칸 아래에 까닭을 적는다
const tried = ref(false)
const nameError = computed(() => {
  const n = name.value.trim()
  if (!n) return tried.value ? '면접 종류 이름을 적어 주세요.' : ''
  if (n.length > NAME_MAX) return `${NAME_MAX}자까지 쓸 수 있습니다.`
  if (siblings.value.some((a) => a.name === n)) return '같은 유형에 같은 이름의 면접 종류가 있습니다.'
  return ''
})
const codeError = computed(() => {
  const c = code.value.trim().toUpperCase()
  if (!exp.value) return ''
  if (!c) return tried.value ? '면접 종류 코드를 적어 주세요.' : ''
  if (!/^[A-Z0-9_-]{1,30}$/.test(c)) return '영문 대문자 · 숫자 · _ · - 로 30자까지 적어 주세요.'
  if (siblings.value.some((a) => a.interviewType === c)) return '같은 유형에 같은 코드의 면접 종류가 있습니다.'
  return ''
})
const ready = computed(() => !!name.value.trim() && !nameError.value && (!exp.value || (!!code.value.trim() && !codeError.value)) && (mode.value === 'BLANK' || (!!from.value && parts.value.length > 0)))
const busy = ref(false)
// 적던 이름 · 코드가 있는데 닫으려 하면 묻는다
const guard = useUnsavedGuard(computed(() => !!(name.value.trim() || code.value.trim())))
const close = () => busy.value || guard.ask(() => emit('close'))
async function submit() {
  if (busy.value) return
  if (!ready.value) {
    tried.value = true
    document.getElementById(nameError.value ? 'kind-name' : 'kind-code')?.focus()
    return
  }
  busy.value = true
  try {
    const a = await agentApi.create({
      track: props.track, applicantType: props.applicantType, name: name.value.trim(), ...(exp.value ? { code: code.value.trim().toUpperCase() } : {}),
      liveEnabled: live.value, copyFrom: mode.value === 'COPY' ? { agentId: from.value.id, parts: parts.value } : null,
    })
    guard.release()
    emit('added', a)
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
const sourceLabel = (a) => `${labelOf(AGENT_TYPE, a.applicantType)} · ${kindName(a.interviewType, a.name)}`
</script>

<template>
  <Modal :title="`${labelOf(AGENT_TYPE, applicantType)}에 면접 종류 추가`" wide @close="close">
    <div class="space-y-4">
      <p class="text-[0.9rem] leading-relaxed text-sub">{{ labelOf(TRACK, track) }} · {{ labelOf(AGENT_TYPE, applicantType) }} 유형에 면접 종류를 추가합니다. 이 유형의 지원자는 사용 중인 면접 종류마다 질문을 받습니다.<template v-if="AGENT_TYPE[applicantType]?.tip">{{ ' ' + AGENT_TYPE[applicantType].tip }}.</template></p>
      <div class="grid gap-4" :class="exp ? 'sm:grid-cols-2' : ''">
        <div>
          <label class="label mb-1 block" for="kind-name">면접 종류 이름</label>
          <input id="kind-name" v-model="name" class="input" autocomplete="off" spellcheck="false" :maxlength="NAME_MAX + 5" placeholder="예: 임원 면접" :disabled="busy" />
          <p class="mt-1 text-[0.82rem] leading-snug" :class="nameError ? 'text-bad' : 'text-faint'">{{ nameError || `화면과 리포트에 보이는 이름입니다. 나중에 고칠 수 있습니다. (${NAME_MAX}자까지)` }}</p>
        </div>
        <div v-if="exp">
          <label class="label mb-1 block" for="kind-code">면접 종류 코드</label>
          <input id="kind-code" v-model="code" class="input uppercase" autocomplete="off" spellcheck="false" maxlength="30" placeholder="예: EXECUTIVE" :disabled="busy" />
          <p class="mt-1 text-[0.82rem] leading-snug" :class="codeError ? 'text-bad' : 'text-faint'">{{ codeError || '채용 시스템이 면접 일정에 주는 면접 종류 코드와 같게 적습니다. 이 코드로 면접 일정과 이어집니다.' }}</p>
        </div>
      </div>

      <div>
        <p class="label mb-1">시작 방법</p>
        <div class="space-y-1.5" role="radiogroup" aria-label="시작 방법">
          <label class="flex cursor-pointer items-start gap-2.5 rounded-md border px-3 py-2.5" :class="mode === 'COPY' ? 'border-brand bg-brand-soft/40' : 'border-line'">
            <input v-model="mode" type="radio" value="COPY" class="mt-1 h-4 w-4 accent-[rgb(var(--brand))]" :disabled="busy || !sources.length" />
            <span class="min-w-0 flex-1 space-y-2">
              <span class="block"><b class="font-semibold">다른 면접 종류에서 복사</b> <span class="text-[0.86rem] text-sub">설정을 그대로 가져와 고쳐 씁니다</span></span>
              <select v-model="fromId" class="input h-9 w-full max-w-[340px] text-[0.9rem]" aria-label="복사할 면접 종류" :disabled="busy" @change="mode = 'COPY'">
                <option v-for="a in sources" :key="a.id" :value="a.id">{{ sourceLabel(a) }}{{ a.enabled ? '' : ' (사용 안 함)' }}</option>
              </select>
              <span v-if="from" class="block space-y-1">
                <label v-for="p in PARTS" :key="p.key" class="flex cursor-pointer items-center gap-2 text-[0.9rem]">
                  <input type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" :checked="parts.includes(p.key)" :disabled="busy || mode !== 'COPY'" @change="togglePart(p.key)" />
                  <span class="font-medium">{{ p.label }}</span><span class="text-[0.84rem] text-faint">{{ p.note(from) }}</span>
                </label>
              </span>
              <span v-if="mode === 'COPY' && !parts.length" class="block text-[0.82rem] text-bad">복사할 것을 하나 이상 골라 주세요.</span>
            </span>
          </label>
          <label class="flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5" :class="mode === 'BLANK' ? 'border-brand bg-brand-soft/40' : 'border-line'">
            <input v-model="mode" type="radio" value="BLANK" class="h-4 w-4 accent-[rgb(var(--brand))]" :disabled="busy" />
            <b class="font-semibold">빈 설정으로 시작</b><span class="text-[0.86rem] text-sub">질문 유형 없이, 꼬리 질문 · 리포트는 기본값으로 시작합니다</span>
          </label>
        </div>
        <p class="mt-1 text-[0.82rem] leading-snug text-faint">같은 구분({{ labelOf(TRACK, track) }})의 면접 종류만 복사할 수 있습니다. 신입과 경력은 참고하는 지원자 정보가 달라 질문 유형의 대상 조건이 맞지 않습니다.</p>
      </div>

      <!-- 신입은 면접 방이 없어 면접 AI 를 쓰지 않는다(2026-12-15) -->
      <div v-if="exp" class="flex items-center gap-2 text-[0.9rem]">
        <ToggleSwitch v-model="live" label="면접 AI 사용 여부" :disabled="busy" />
        <span class="font-semibold">면접 AI 사용 여부</span>
        <span class="text-sub">{{ live ? '녹음 · 실시간 꼬리 질문 · AI 리포트' : '끔 · 미리 만든 질문과 예상 꼬리 질문으로 면접' }}</span>
      </div>
      <p class="flex gap-1.5 border-l-2 border-line pl-3.5 text-[0.84rem] leading-snug text-sub"><Info :size="15" class="mt-0.5 shrink-0 text-faint" /><span>처음에는 <b class="font-semibold text-ink">사용 안 함</b>으로 만듭니다. 설정을 확인한 뒤 사용 여부를 켜면 그때부터 이 유형의 지원자에게 이 면접 종류의 질문을 만듭니다.</span></p>
    </div>
    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="close">취소</button>
      <button type="button" class="btn btn-primary" :disabled="busy" @click="submit"><Plus :size="16" />{{ busy ? '추가하는 중…' : '추가' }}</button>
    </template>
  </Modal>
  <UnsavedDialog :guard="guard" message="적던 면접 종류를 추가하지 않았습니다. 버리면 적던 내용이 사라집니다." />
</template>
