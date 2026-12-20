<script setup>
// 에이전트 관리 화면의 고른 면접 종류 줄(2026-12-14 사용자 결정 "전체를 다 가져와서 수정해줘": 참고 목업 v4처럼 목록 · 상세를 한 화면으로 합쳤다).
// 예전 상세 화면의 머리(AgentHead.vue)에서 옮겼다: 두 스위치(사용 여부 · 면접 AI 사용 여부. 누르면 바로 저장. 면접 AI 는 경력만, 2026-12-15),
// 면접 종류 이름 · 경력의 코드 고치기(연필 → "면접 종류 고치기" 창. 코드는 쓰인 곳이 없을 때만. 2026-12-15), 면접 종류 지우기(쓰인 곳이 있거나 유형의 마지막이면 못 지움). 뒤로 · 제목 · 탭 줄은 화면(AgentPage)이 그린다.
// 면접 AI 사용을 끄면 꼬리 질문 추천 · 리포트 작성 탭이 숨겨진다. 그 탭을 보고 있으면 화면이 먼저 질문 유형 탭으로 옮긴 뒤(고치던 값이 있으면 묻는다) 끈다.
import { computed, ref } from 'vue'
import { Pencil, Trash2, TriangleAlert } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'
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
    ui.toast(field === 'liveEnabled' ? (value ? '면접 AI 사용을 켰습니다. 꼬리 질문 추천 · 리포트 작성 탭이 다시 보입니다.' : '면접 AI 사용을 껐습니다. 꼬리 질문 추천 · 리포트 작성 탭을 숨겼습니다(설정은 그대로 남습니다).') : `${value ? '사용' : '사용 안 함'}으로 바꿨습니다.${value ? ' 이 유형의 지원자에게 이 면접 종류의 질문을 만듭니다.' : ''}`, 'ok')
    emit('changed')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = ''
  }
}

// ---- 이름 · 코드 고치기(창. 2026-12-15 사용자 결정: 줄 안에서 바로 고치던 것을 "면접 종류 고치기" 창으로 옮겼다) ----
const exp = computed(() => props.agent.track === 'EXPERIENCED')
const curName = computed(() => kindName(props.agent.interviewType, props.agent.name))
const editing = ref(false)
const draft = ref({ name: '', code: '' })
function startEdit() {
  draft.value = { name: curName.value, code: props.agent.interviewType }
  editing.value = true
}
// 바뀐 것만 보낸다(코드는 경력이고 쓰인 곳이 없을 때만)
const editChanges = computed(() => {
  const out = {}
  const name = draft.value.name.trim()
  const code = draft.value.code.trim().toUpperCase()
  if (name && name !== curName.value) out.name = name
  if (exp.value && !codeBlock.value && code && code !== props.agent.interviewType) out.code = code
  return out
})
// 고치던 이름 · 코드를 저장하지 않고 닫으려 하면 묻는다(비운 칸도 고친 것으로 본다)
const editDirty = computed(() => editing.value && (draft.value.name.trim() !== curName.value || (exp.value && !codeBlock.value && draft.value.code.trim().toUpperCase() !== props.agent.interviewType)))
const guard = useUnsavedGuard(editDirty, { reset: () => (editing.value = false) })
const closeEdit = () => busy.value === 'edit' || guard.ask(() => (editing.value = false))
const editOk = computed(() => !!draft.value.name.trim() && (!exp.value || !!draft.value.code.trim()) && Object.keys(editChanges.value).length > 0)
async function saveEdit() {
  if (!editOk.value || busy.value) return
  const ch = editChanges.value
  busy.value = 'edit'
  try {
    await agentApi.update(props.agent.id, ch)
    ui.toast([ch.name && `면접 종류 이름을 ‘${ch.name}’(으)로 바꿨습니다. 이미 만든 질문과 리포트에도 새 이름으로 보입니다.`, ch.code && `면접 종류 코드를 ${ch.code}(으)로 바꿨습니다.`].filter(Boolean).join(' '), 'ok')
    editing.value = false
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
  if (use.value.any) return `${[use.value.applicants && `이 면접 종류로 만든 질문(${use.value.applicants}명)`, use.value.interviews && `면접 일정(${use.value.interviews}건)`].filter(Boolean).join(' · ')}이 있어 지울 수 없습니다. 대신 사용 여부를 꺼 주세요.`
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
    <!-- 면접 종류 이름(경력은 코드도): 연필을 누르면 "면접 종류 고치기" 창(2026-12-15) -->
    <span class="flex items-center gap-1.5">
      <span class="text-faint">면접 종류 이름</span>
      <span class="font-semibold">{{ typeName }} · {{ curName }}</span>
      <template v-if="exp">
        <span class="ml-2 text-faint">코드</span>
        <span class="tabular-nums">{{ agent.interviewType }}</span>
      </template>
      <button type="button" class="btn btn-ghost btn-sm px-1.5" :title="exp ? '면접 종류 이름 · 코드 고치기' : '면접 종류 이름 고치기'" :aria-label="exp ? '면접 종류 이름 · 코드 고치기' : '면접 종류 이름 고치기'" :disabled="!!busy" @click="startEdit"><Pencil :size="14" /></button>
    </span>
    <span class="flex items-center gap-2 border-l border-line pl-5">
      <ToggleSwitch :model-value="agent.enabled" label="사용 여부" :disabled="!!busy" @update:model-value="set('enabled', $event)" />
      <span class="font-semibold">사용 여부</span>
    </span>
    <!-- 신입은 면접 방이 없어 면접 AI 를 쓰지 않는다(2026-12-15. 서버도 막는다) -->
    <span v-if="exp" class="flex items-center gap-2">
      <ToggleSwitch :model-value="agent.liveEnabled" label="면접 AI 사용 여부" :disabled="!!busy" @update:model-value="set('liveEnabled', $event)" />
      <span class="font-semibold" :title="agent.liveEnabled ? '녹음 · 실시간 꼬리 질문 · AI 리포트' : '미리 만든 질문과 예상 꼬리 질문으로 면접'">면접 AI 사용 여부</span>
    </span>
    <span class="text-[0.8rem] text-faint">{{ exp ? '두 스위치는' : '스위치는' }} 누르면 바로 저장됩니다</span>
    <span class="ml-auto" :title="deleteBlock">
      <button type="button" class="btn btn-ghost btn-sm text-bad disabled:text-faint" :disabled="!!deleteBlock || !!busy" @click="confirmDelete = true"><Trash2 :size="14" />면접 종류 지우기</button>
    </span>
  </div>
  <div v-if="!agent.enabled" class="mx-4 mt-3 flex items-start gap-2 border-l-2 border-warn pl-3 text-[0.88rem] leading-snug text-warn" role="status">
    <TriangleAlert :size="16" class="mt-0.5 shrink-0" />
    <!-- 한 번도 쓰지 않은 것과 쓰다가 끈 것을 나누지 않는다(2026-12-15. 켠 적이 있는가 everUsed 를 없앴다) -->
    <span>사용하지 않는 면접 종류입니다. 새로 질문을 만들지 않고, 이미 만든 질문이 있으면 그대로 보입니다. 설정을 확인한 뒤 사용 여부를 켜면 이 유형의 지원자에게 이 면접 종류의 질문을 만듭니다.</span>
  </div>

  <Modal v-if="editing" title="면접 종류 고치기" @close="closeEdit">
    <div class="space-y-4">
      <div>
        <label class="label mb-1 block" for="kind-edit-name">면접 종류 이름</label>
        <input id="kind-edit-name" v-model="draft.name" class="input" maxlength="20" autocomplete="off" :disabled="busy === 'edit'" @keydown.enter="saveEdit" />
        <p class="mt-1 text-[0.82rem] leading-snug text-faint">{{ typeName }} 유형 안에서 보이는 이름입니다. 이미 만든 질문과 리포트에도 새 이름으로 보입니다.</p>
      </div>
      <div v-if="exp">
        <label class="label mb-1 block" for="kind-edit-code">면접 종류 코드</label>
        <input id="kind-edit-code" v-model="draft.code" class="input uppercase" spellcheck="false" maxlength="30" autocomplete="off" :disabled="busy === 'edit' || !!codeBlock" @keydown.enter="saveEdit" />
        <p class="mt-1 text-[0.82rem] leading-snug" :class="codeBlock ? 'text-warn' : 'text-faint'">{{ codeBlock || '채용 시스템이 면접 일정에 주는 면접 종류 코드와 같게 적습니다. 이 코드로 면접 일정과 이어집니다.' }}</p>
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn" :disabled="busy === 'edit'" @click="closeEdit">취소</button>
      <button type="button" class="btn btn-primary" :disabled="!editOk || busy === 'edit'" @click="saveEdit">{{ busy === 'edit' ? '저장하는 중…' : '저장' }}</button>
    </template>
  </Modal>

  <UnsavedDialog :guard="guard" message="고치던 면접 종류 이름이나 코드를 저장하지 않았습니다. 버리면 고치던 내용이 사라집니다." />

  <Modal v-if="confirmDelete" title="면접 종류를 지울까요?" @close="busy !== 'delete' && (confirmDelete = false)">
    <p class="text-[0.93rem] leading-relaxed"><b class="font-semibold">‘{{ typeName }} · {{ kindName(agent.interviewType, agent.name) }}’</b> 면접 종류와 그 설정(질문 유형 {{ agent.questionTypes?.length || 0 }}개, 꼬리 질문 추천, 리포트 작성)을 지웁니다. 되돌릴 수 없습니다.</p>
    <template #footer>
      <button type="button" class="btn" :disabled="busy === 'delete'" @click="confirmDelete = false">취소</button>
      <button type="button" class="btn btn-danger" :disabled="busy === 'delete'" @click="remove"><Trash2 :size="15" />{{ busy === 'delete' ? '지우는 중…' : '지우기' }}</button>
    </template>
  </Modal>
</template>
