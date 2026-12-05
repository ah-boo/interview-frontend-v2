<script setup>
// 에이전트(= 면접 종류) 상세의 머리(세 탭 공통): 뒤로(유형으로), 경로, 이름(유형 · 면접 종류)과 구분, 두 스위치(면접 AI 사용 여부 · 사용 여부), 탭 줄.
// 기존 목업의 머리를 본보기로 썼다. 사용 여부는 팝업이 아니라 머리의 스위치로 바로 바꾼다.
// [디자인 시안 2026-11-29] 두 스위치와 면접 종류 코드 사이를 세로선으로 나누고, 사용 여부 N 안내를 색 면 대신 왼쪽 세로선으로 바꿨다. 동작과 데이터는 그대로다.
// 2026-11-27 사용자 결정(1대N): "← (유형)"으로 돌아가고 옆에 흐린 경로. 면접 종류의 이름을 고칠 수 있고(연필), 경력은 면접 종류 코드(채용 시스템 값)를 고칠 수 있다(쓰인 곳이 없을 때만).
// unsaved(2026-11-29 사용자 지시): 탭이 넘기는 저장 지킴이(lib/unsaved.js). 면접 AI 사용을 끄면 보고 있던 탭이 숨겨지므로, 저장하지 않은 값이 있으면 먼저 묻는다.
// 면접 종류 지우기: 이 면접 종류로 만든 질문 · 면접 일정 · 질문 은행의 질문이 있으면 지울 수 없고(대신 사용 여부 N), 유형의 마지막 면접 종류도 지울 수 없다.
import { computed, nextTick, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, FileText, ListChecks, MessagesSquare, Pencil, Trash2, TriangleAlert } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import TrackBadge from '@/components/TrackBadge.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { APPLICANT_TYPE, kindName, labelOf } from '@/lib/labels.js'

const props = defineProps({ agent: { type: Object, default: null }, tab: { type: String, required: true }, unsaved: { type: Object, default: null } })
const emit = defineEmits(['changed'])

const ui = useUi()
const router = useRouter()
const busy = ref('')

const TABS = [
  { key: 'prep', label: '질문 준비', icon: ListChecks },
  { key: 'follow-up', label: '꼬리 질문 추천', icon: MessagesSquare },
  { key: 'report', label: '리포트 작성', icon: FileText },
]
// 면접 AI 사용 여부가 N이면 꼬리 질문 추천 · 리포트 작성 탭을 숨긴다(2026-11-27 사용자 결정. 실시간 꼬리 질문도 AI 리포트도 없는 면접이다)
const tabs = computed(() => (props.agent && !props.agent.liveEnabled ? TABS.filter((t) => t.key === 'prep') : TABS))
const go = (key) => {
  if (key !== props.tab) router.push({ name: 'agent-detail', params: { id: props.agent.id }, query: key === 'prep' ? {} : { tab: key } })
}
const typeName = computed(() => (props.agent ? labelOf(APPLICANT_TYPE, props.agent.applicantType) : ''))
const back = () => router.push({ name: 'agent', query: props.agent ? { track: props.agent.track, type: props.agent.applicantType } : {} })

// 스위치는 누르는 즉시 저장한다
// 면접 AI 사용을 끄면 꼬리 질문 추천 · 리포트 작성 탭이 숨겨진다: 그 탭에서 고치던 값이 있으면 먼저 묻는다
function set(field, value) {
  if (field === 'liveEnabled' && !value && props.tab !== 'prep' && props.unsaved) return props.unsaved.ask(() => apply(field, value))
  return apply(field, value)
}
async function apply(field, value) {
  if (busy.value) return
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

// ---- 이름 · 코드 고치기(제목 자리에서 바로) ----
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

// ---- 지우기(2026-11-27 사용자 결정: 다른 화면처럼 "지우기") ----
const use = computed(() => props.agent?.use || { applicants: 0, interviews: 0, any: false })
const deleteBlock = computed(() => {
  if (!props.agent) return ''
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
    props.unsaved?.release() // 지운 면접 종류의 고치던 값은 묻지 않고 버린다
    back()
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = ''
  }
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <!-- 2026-12-03 디자인 점검: 돌아가기 옆의 경로("에이전트 관리 › 신입 › 공채")를 빼고, 다른 화면처럼 돌아가기 글 하나만 둔다(돌아가면 그 유형이 골라져 있다) -->
      <button type="button" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-sub hover:text-ink" @click="back"><ArrowLeft :size="16" />에이전트 관리</button>
      <span v-if="agent" :title="deleteBlock">
        <button type="button" class="btn btn-ghost btn-sm text-bad disabled:text-faint" :disabled="!!deleteBlock || !!busy" @click="confirmDelete = true"><Trash2 :size="15" />면접 종류 지우기</button>
      </span>
    </div>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <div class="flex flex-wrap items-center gap-2">
          <template v-if="editing === 'name'">
            <span class="h-page text-sub">{{ typeName }} ·</span>
            <input ref="input" v-model="draft" class="input h-10 w-[260px] text-[1.1rem] font-bold" maxlength="20" aria-label="면접 종류 이름" :disabled="!!busy" @keydown.enter="saveEdit" @keydown.esc="editing = ''" />
            <button type="button" class="btn btn-primary btn-sm" :disabled="!draft.trim() || !!busy" @click="saveEdit">저장</button>
            <button type="button" class="btn btn-sm" :disabled="!!busy" @click="editing = ''">취소</button>
          </template>
          <template v-else>
            <h1 class="h-page">{{ agent ? `${typeName} · ${kindName(agent.interviewType, agent.name)}` : '…' }}</h1>
            <button v-if="agent" type="button" class="btn btn-ghost btn-sm px-1.5" title="면접 종류 이름 고치기" aria-label="면접 종류 이름 고치기" @click="startEdit('name')"><Pencil :size="15" /></button>
          </template>
          <TrackBadge v-if="agent" :track="agent.track" />
        </div>
        <!-- 지금 설정: 스위치마다 세로선으로 나눠, 어느 글이 어느 스위치의 것인지 헷갈리지 않게 한다 -->
        <div v-if="agent" class="mt-2.5 flex flex-wrap items-center gap-y-2 text-[0.9rem] [&>div+div]:ml-5 [&>div+div]:border-l [&>div+div]:border-line [&>div+div]:pl-5">
          <div class="flex items-center gap-2">
            <ToggleSwitch :model-value="agent.liveEnabled" label="면접 AI 사용 여부" :disabled="!!busy" @update:model-value="set('liveEnabled', $event)" />
            <span class="font-semibold">면접 AI 사용 여부</span>
            <span :class="agent.liveEnabled ? 'text-sub' : 'text-warn'">{{ agent.liveEnabled ? '녹음 · 실시간 꼬리 질문 · AI 리포트' : '끔 · 미리 만든 질문과 예상 꼬리 질문으로 면접' }}</span>
          </div>
          <div class="flex items-center gap-2">
            <ToggleSwitch :model-value="agent.enabled" label="사용 여부" :disabled="!!busy" @update:model-value="set('enabled', $event)" />
            <span class="font-semibold">사용 여부</span>
            <span :class="agent.enabled ? 'text-sub' : 'text-warn'">{{ agent.enabled ? '이 면접 종류의 질문을 만듭니다' : '질문을 만들지 않습니다' }}</span>
          </div>
          <!-- 2026-12-03 디자인 점검: 아래 탭의 내용은 '저장'을 눌러야 저장되므로, 이 두 스위치는 누르는 즉시 저장된다는 것을 적어 둔다 -->
          <span class="ml-5 text-[0.82rem] text-faint">두 스위치는 누르면 바로 저장됩니다</span>
          <!-- 경력: 면접 일정과 잇는 면접 종류 코드(채용 시스템 값). 신입은 시스템이 정해 화면에 내지 않는다 -->
          <div v-if="agent.track === 'EXPERIENCED'" class="flex items-center gap-2">
            <span class="font-semibold">면접 종류 코드</span>
            <template v-if="editing === 'code'">
              <input ref="input" v-model="draft" class="input h-8 w-[170px] uppercase" maxlength="30" aria-label="면접 종류 코드" :disabled="!!busy" @keydown.enter="saveEdit" @keydown.esc="editing = ''" />
              <button type="button" class="btn btn-primary btn-sm" :disabled="!draft.trim() || !!busy" @click="saveEdit">저장</button>
              <button type="button" class="btn btn-sm" :disabled="!!busy" @click="editing = ''">취소</button>
            </template>
            <template v-else>
              <span class="tabular-nums text-sub">{{ agent.interviewType }}</span>
              <span :title="codeBlock"><button type="button" class="btn btn-ghost btn-sm px-1.5" :disabled="!!codeBlock || !!busy" @click="startEdit('code')">고치기</button></span>
            </template>
          </div>
        </div>
        <!-- 탭이 하나뿐이면(면접 AI 사용 여부 N: 질문 준비만) 탭 줄을 그리지 않고 구분선만 둔다(2026-12-03 디자인 점검) -->
        <div v-if="tabs.length < 2" class="mt-3 border-b border-line" />
        <nav v-else class="mt-2 flex border-b border-line" aria-label="에이전트 하위 메뉴">
          <button v-for="t in tabs" :key="t.key" type="button" class="tab" :class="{ 'tab-on': tab === t.key }" :aria-current="tab === t.key ? 'page' : undefined" :disabled="!agent" @click="go(t.key)">
            <component :is="t.icon" :size="15" />{{ t.label }}
          </button>
        </nav>
      </div>
      <slot name="actions" />
    </div>
    <div v-if="agent && !agent.enabled" class="flex max-w-[80ch] items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn" role="status">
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
  </div>
</template>
