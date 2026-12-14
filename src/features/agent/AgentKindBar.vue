<script setup>
// 에이전트 관리 화면의 고른 면접 종류 줄(2026-12-14 사용자 결정 "전체를 다 가져와서 수정해줘": 참고 목업 v4처럼 목록 · 상세를 한 화면으로 합쳤다).
// 예전 상세 화면의 머리(AgentHead.vue)에서 옮겼다: 두 스위치(사용 여부 · 면접 AI 사용 여부. 누르면 바로 저장), 면접 종류 이름 고치기(연필),
// 경력의 면접 종류 코드 고치기(쓰인 곳이 없을 때만), 면접 종류 지우기(쓰인 곳이 있거나 유형의 마지막이면 못 지움). 뒤로 · 제목 · 탭 줄은 화면(AgentPage)이 그린다.
// 면접 AI 사용을 끄면 꼬리 질문 추천 · 리포트 작성 탭이 숨겨진다. 그 탭을 보고 있으면 화면이 먼저 질문 유형 탭으로 옮긴 뒤(고치던 값이 있으면 묻는다) 끈다.
import { computed, nextTick, ref } from 'vue'
import { Pencil, Trash2, TriangleAlert } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { APPLICANT_TYPE, kindName, labelOf } from '@/lib/labels.js'

const props = defineProps({
  agent: { type: Object, required: true },
  beforeLiveOff: { type: Function, default: null }, // 면접 AI 사용을 끄기 전에 부른다. false 를 돌려주면 끄지 않는다
})
const emit = defineEmits(['changed', 'removed'])

const ui = useUi()
const busy = ref('')
const typeName = computed(() => labelOf(APPLICANT_TYPE, props.agent.applicantType))

async function set(field, value) {
  if (busy.value) return
  if (field === 'liveEnabled' && !value && props.beforeLiveOff && (await props.beforeLiveOff()) === false) return
  busy.value = field
  try {
    await agentApi.update(props.agent.id, { [field]: value })
    ui.toast(field === 'liveEnabled' ? (value ? '면접 AI 사용을 켰습니다. 꼬리 질문 추천 · 리포트 작성 탭이 다시 보입니다.' : '면접 AI 사용을 껐습니다. 꼬리 질문 추천 · 리포트 작성 탭을 숨겼습니다(설정은 그대로 남습니다).') : `사용 여부를 ${value ? 'Y로' : 'N으로'} 바꿨습니다.${value ? ' 이 유형의 지원자에게 이 면접 종류의 질문을 만듭니다.' : ''}`, 'ok')
    emit('changed')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = ''
  }
}

// ---- 이름 · 코드 고치기 ----
const editing = ref('') // '' | 'name' | 'code'
const draft = ref('')
const input = ref(null)
async function startEdit(field) {
  editing.value = field
  draft.value = field === 'name' ? kindName(props.agent.interviewType, props.agent.name) : props.agent.interviewType
  await nextTick()
  input.value?.focus()
  input.value?.select()
}
async function saveEdit() {
  const v = draft.value.trim()
  const field = editing.value
  if (!v || busy.value) return
  if ((field === 'name' && v === props.agent.name) || (field === 'code' && v.toUpperCase() === props.agent.interviewType)) return (editing.value = '')
  busy.value = field
  try {
    await agentApi.update(props.agent.id, { [field]: v })
    ui.toast(field === 'name' ? `면접 종류 이름을 ‘${v}’(으)로 바꿨습니다. 이미 만든 질문과 리포트에도 새 이름으로 보입니다.` : `면접 종류 코드를 ${v.toUpperCase()}(으)로 바꿨습니다.`, 'ok')
    editing.value = ''
    emit('changed')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = ''
  }
}

// ---- 지우기 ----
const use = computed(() => props.agent.use || { applicants: 0, interviews: 0, any: false })
const deleteBlock = computed(() => {
  if (props.agent.last) return '유형마다 면접 종류가 하나는 있어야 해서 지울 수 없습니다.'
  if (use.value.any) return `${[use.value.applicants && `이 면접 종류로 만든 질문(${use.value.applicants}명)`, use.value.interviews && `면접 일정(${use.value.interviews}건)`, use.value.bank && `질문 은행의 질문(${use.value.bank}개)`].filter(Boolean).join(' · ')}이 있어 지울 수 없습니다. 대신 사용 여부를 N으로 바꿔 주세요.`
  return ''
})
const codeBlock = computed(() => (use.value.any ? '이 면접 종류로 만든 질문이나 면접 일정이 있어 코드를 바꿀 수 없습니다.' : ''))
const confirmDelete = ref(false)
async function remove() {
  busy.value = 'delete'
  try {
    await agentApi.remove(props.agent.id)
    ui.toast(`‘${kindName(props.agent.interviewType, props.agent.name)}’ 면접 종류를 지웠습니다.`, 'ok')
    confirmDelete.value = false
    emit('removed')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-5 gap-y-2 border-b border-line px-4 py-2.5 text-[0.88rem]">
    <!-- 면접 종류 이름: 연필로 바로 고친다 -->
    <span class="flex items-center gap-1.5">
      <span class="text-faint">면접 종류 이름</span>
      <template v-if="editing === 'name'">
        <input ref="input" v-model="draft" class="input h-8 w-[200px]" maxlength="20" aria-label="면접 종류 이름" :disabled="!!busy" @keydown.enter="saveEdit" @keydown.esc="editing = ''" />
        <button type="button" class="btn btn-primary btn-sm" :disabled="!draft.trim() || !!busy" @click="saveEdit">저장</button>
        <button type="button" class="btn btn-sm" :disabled="!!busy" @click="editing = ''">취소</button>
      </template>
      <template v-else>
        <span class="font-semibold">{{ typeName }} · {{ kindName(agent.interviewType, agent.name) }}</span>
        <button type="button" class="btn btn-ghost btn-sm px-1.5" title="면접 종류 이름 고치기" aria-label="면접 종류 이름 고치기" @click="startEdit('name')"><Pencil :size="14" /></button>
      </template>
    </span>
    <!-- 경력: 면접 일정과 잇는 면접 종류 코드(채용 시스템 값). 신입은 시스템이 정해 화면에 내지 않는다 -->
    <span v-if="agent.track === 'EXPERIENCED'" class="flex items-center gap-1.5 border-l border-line pl-5">
      <span class="text-faint">면접 종류 코드</span>
      <template v-if="editing === 'code'">
        <input ref="input" v-model="draft" class="input h-8 w-[160px] uppercase" maxlength="30" aria-label="면접 종류 코드" :disabled="!!busy" @keydown.enter="saveEdit" @keydown.esc="editing = ''" />
        <button type="button" class="btn btn-primary btn-sm" :disabled="!draft.trim() || !!busy" @click="saveEdit">저장</button>
        <button type="button" class="btn btn-sm" :disabled="!!busy" @click="editing = ''">취소</button>
      </template>
      <template v-else>
        <span class="tabular-nums">{{ agent.interviewType }}</span>
        <span :title="codeBlock"><button type="button" class="btn btn-ghost btn-sm px-1.5" :disabled="!!codeBlock || !!busy" @click="startEdit('code')">고치기</button></span>
      </template>
    </span>
    <span class="flex items-center gap-2 border-l border-line pl-5">
      <ToggleSwitch :model-value="agent.enabled" label="사용 여부" :disabled="!!busy" @update:model-value="set('enabled', $event)" />
      <span class="font-semibold">사용 여부</span>
    </span>
    <span class="flex items-center gap-2">
      <ToggleSwitch :model-value="agent.liveEnabled" label="면접 AI 사용 여부" :disabled="!!busy" @update:model-value="set('liveEnabled', $event)" />
      <span class="font-semibold" :title="agent.liveEnabled ? '녹음 · 실시간 꼬리 질문 · AI 리포트' : '미리 만든 질문과 예상 꼬리 질문으로 면접'">면접 AI 사용 여부</span>
    </span>
    <span class="text-[0.8rem] text-faint">두 스위치는 누르면 바로 저장됩니다</span>
    <span class="ml-auto" :title="deleteBlock">
      <button type="button" class="btn btn-ghost btn-sm text-bad disabled:text-faint" :disabled="!!deleteBlock || !!busy" @click="confirmDelete = true"><Trash2 :size="14" />면접 종류 지우기</button>
    </span>
  </div>
  <div v-if="!agent.enabled" class="mx-4 mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn" role="status">
    <TriangleAlert :size="16" class="mt-0.5 shrink-0" />
    <span v-if="agent.everUsed">사용 여부가 N인 면접 종류입니다. 새로 질문을 만들지 않고, 이미 만든 질문은 그대로 보입니다. 다시 켜면 이 유형의 지원자에게 질문을 만듭니다.</span>
    <span v-else>아직 쓰지 않는 면접 종류입니다(사용 여부 N). 설정을 확인한 뒤 사용 여부를 켜면 이 유형의 지원자에게 이 면접 종류의 질문을 만들기 시작합니다.</span>
  </div>

  <Modal v-if="confirmDelete" title="면접 종류를 지울까요?" @close="busy !== 'delete' && (confirmDelete = false)">
    <p class="text-[0.93rem] leading-relaxed"><b class="font-semibold">‘{{ typeName }} · {{ kindName(agent.interviewType, agent.name) }}’</b> 면접 종류와 그 설정(질문 유형 {{ agent.questionTypes?.length || 0 }}개, 꼬리 질문 추천, 리포트 작성)을 지웁니다. 되돌릴 수 없습니다.</p>
    <template #footer>
      <button type="button" class="btn" :disabled="busy === 'delete'" @click="confirmDelete = false">취소</button>
      <button type="button" class="btn btn-danger" :disabled="busy === 'delete'" @click="remove"><Trash2 :size="15" />{{ busy === 'delete' ? '지우는 중…' : '지우기' }}</button>
    </template>
  </Modal>
</template>
