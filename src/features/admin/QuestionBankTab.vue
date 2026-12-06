<script setup>
// 시스템 관리 > 질문 은행: 면접에서 자주 쓰는 질문을 모아 둔다. 질문마다 에이전트를 하나 정하고,
// 그 에이전트를 쓰는 면접에서 면접위원이 이 질문을 말하면 알아본다. 에이전트의 질문 유형으로 만드는 질문과는 따로 관리한다.
// 가져온 곳: 개발팀 interview-frontend 의 features/bank/QuestionBankPage.vue + 기존 목업의 /question-bank(시스템 관리의 탭, 질문마다 에이전트).
// 바꾼 것:
//   - 시스템 관리의 탭으로 옮김(기존 목업과 같다). 머리를 AdminHead 로, 도구 줄을 SearchBox · FilterTabs 로 바꿈.
//   - 에이전트(구분 · 유형 · 면접 종류)에서 고른다. 사용 여부와 면접 AI 사용 여부가 모두 Y인 것만 고를 수 있다(면접 중 AI가 쓰는 질문이라서). 원본의 "면접 유형" 단추와 직무 탭은 에이전트가 대신한다.
//   - 줄 목록을 표로 바꿈(분야 · 분류 / 에이전트 / 질문). 지우기 단추를 늘 보이게 하고 지우면 알림을 띄움.
//   - 면접 후 화면의 "은행에 담기"(POST /question-bank/from-question/:id)는 가져오지 않았다(4차 미팅: 좋은 질문 체크는 필수가 아니다. 면접 후 화면에는 리포트만 둔다).
// [디자인 시안 2026-11-29] 표의 칸 순서를 질문 → 분야 · 분류 → 에이전트로 바꿔 질문 글이 같은 자리에서 시작하게 하고, 분야 · 분류를 한 줄로 붙여 줄 높이를 줄였다. 동작과 데이터는 그대로다.
// 2026-11-29 사용자 지시: 목록을 읽지 못했으면 "등록된 질문이 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
// 질문 은행 API 는 명세 9.5 다(agentId 로 에이전트를 고른다. api/index.js 의 miscApi). 질문 칸은 서버와 같은 1000자까지(2026-12-06 점검 L3).
import { computed, onMounted, ref, watch } from 'vue'
import { Library, Plus, Trash2 } from 'lucide-vue-next'
import AdminHead from './AdminHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import Modal from '@/components/Modal.vue'
import SearchBox from '@/components/SearchBox.vue'
import { agentApi, miscApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel } from '@/lib/labels.js'

const ui = useUi()
const rows = ref([])
const agents = ref([])
const usedAgentIds = ref([]) // 질문이 있는 에이전트(탭으로 보여 준다)
const loaded = ref(false)
const failed = ref(false) // 질문 목록이나 에이전트 목록을 읽지 못했다
const q = ref('')
const agentTab = ref('') // 탭 값은 글자다('' = 전체)

const nameOf = (id) => agentLabel(agents.value.find((a) => a.id === id)) || '에이전트 없음'
const tabs = computed(() => [{ value: '', label: '전체' }, ...agents.value.filter((a) => usedAgentIds.value.includes(a.id)).map((a) => ({ value: String(a.id), label: agentLabel(a) }))])
const filtered = computed(() => !!q.value.trim() || !!agentTab.value)

// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function load() {
  const my = ++listSeq
  try {
    const items = (await miscApi.questionBank({ q: q.value.trim(), agentId: agentTab.value })).items
    if (my !== listSeq) return
    rows.value = items
    failed.value = false
    // 거르지 않은 목록을 읽었을 때만 탭을 다시 만든다
    if (!filtered.value) usedAgentIds.value = [...new Set(rows.value.map((r) => r.agentId))]
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
// 처음 읽기와 "다시 읽기": 에이전트 목록(이름과 탭에 쓴다)을 먼저 읽고 질문을 읽는다
async function init() {
  try {
    agents.value = (await agentApi.list()).items
  } catch (e) {
    failed.value = true
    loaded.value = true
    ui.fail(e)
    return
  }
  await load()
}
onMounted(init)
watch(agentTab, load)
let timer = null
watch(q, () => {
  clearTimeout(timer)
  timer = setTimeout(load, 250)
})

// ---- 질문 추가 ----
// 면접 중에 말을 알아보려면 녹음이 있어야 하므로 면접 AI 사용 여부가 Y인 것만 고른다(2026-11-27)
const choices = computed(() => agents.value.filter((a) => a.enabled && a.liveEnabled))
const form = ref(null) // { jobCode, category, agentId, text }
const saving = ref(false)
// 분야는 코드 관리의 "질문 은행 분야"(QUESTION_BANK_FIELD)에서 고른다(2026-12-05 DB 설계. 전에는 직접 적었다)
const fields = ref([])
async function openAdd() {
  try {
    fields.value = (await miscApi.bankFields()).items
  } catch (e) {
    return ui.fail(e)
  }
  // 처음 값: 지금 보고 있는 탭의 에이전트, 없으면 사용 중인 첫 직무 면접 에이전트. 분야는 고르게 비워 둔다
  const first = choices.value.find((a) => String(a.id) === agentTab.value) || choices.value.find((a) => a.interviewType === 'JOB') || choices.value[0]
  form.value = { jobCode: '', category: '', agentId: first?.id ?? null, text: '' }
}
const canAdd = computed(() => form.value && form.value.jobCode && form.value.agentId && form.value.text.trim())
async function add() {
  if (!canAdd.value || saving.value) return
  saving.value = true
  try {
    await miscApi.addBankQuestion({ ...form.value, text: form.value.text.trim() })
    form.value = null
    ui.toast('질문을 추가했습니다.', 'ok')
    // 새 질문이 보이도록 거르기를 풀고 다시 읽는다
    if (q.value || agentTab.value) {
      q.value = ''
      agentTab.value = ''
    }
    await load()
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}

const removing = ref(null)
async function remove() {
  const row = removing.value
  saving.value = true
  try {
    await miscApi.removeBankQuestion(row.id)
    removing.value = null
    ui.toast('질문을 지웠습니다.', 'ok')
    await load()
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <AdminHead tab="bank">
      <template #actions>
        <button class="btn btn-primary" :disabled="!choices.length" @click="openAdd"><Plus :size="16" />질문 추가</button>
      </template>
    </AdminHead>

    <section class="card">
      <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
        <SearchBox v-model="q" placeholder="질문 검색" />
        <FilterTabs v-model="agentTab" :options="tabs" label="에이전트" />
        <span v-if="!failed" class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ rows.length }}개</span>
      </div>

      <LoadFailed v-if="failed" title="질문 은행을 불러오지 못했습니다" @retry="init" />
      <table v-else-if="rows.length" class="w-full">
        <thead>
          <tr class="border-b border-line">
            <th class="th whitespace-nowrap pl-4">질문</th>
            <th class="th w-[150px] whitespace-nowrap">분야 · 분류</th>
            <th class="th w-[240px] whitespace-nowrap">에이전트</th>
            <th class="th w-12" />
          </tr>
        </thead>
        <tbody>
          <!-- 질문이 맨 앞: 줄을 알아보는 것은 질문 글이다. 분야 · 분류는 한 줄로 붙여 줄 높이를 줄인다 -->
          <tr v-for="r in rows" :key="r.id" class="row-line">
            <td class="td pl-4 font-medium leading-snug">{{ r.text }}</td>
            <td class="td whitespace-nowrap text-[0.88rem]">
              <span class="block max-w-[138px] truncate" :title="`${r.jobCode || '분야 없음'} · ${r.category || '분류 없음'}`">
                <span v-if="r.jobCode" class="font-semibold">{{ r.jobName || r.jobCode }}</span><span v-else class="text-faint">분야 없음</span>
                <span class="text-faint"> · {{ r.category || '분류 없음' }}</span>
              </span>
            </td>
            <td class="td whitespace-nowrap text-[0.88rem] text-sub">{{ nameOf(r.agentId) }}</td>
            <td class="td text-right"><button class="btn btn-ghost btn-icon btn-sm" :aria-label="`질문 지우기: ${r.text}`" title="지우기" @click="removing = r"><Trash2 :size="15" /></button></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!failed && rows.length" class="border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">면접 중에 면접위원이 여기 있는 질문을 말하면 알아봅니다. 에이전트의 질문 유형으로 만드는 질문과는 따로 관리합니다.</p>
      <template v-else-if="!failed && loaded">
        <EmptyState v-if="filtered" title="찾는 질문이 없습니다" hint="검색어나 에이전트를 바꿔 보세요.">
          <template #icon><Library :size="22" /></template>
        </EmptyState>
        <EmptyState v-else title="등록된 질문이 없습니다" hint="질문 추가를 눌러 자주 쓰는 질문을 넣어 주세요.">
          <template #icon><Library :size="22" /></template>
        </EmptyState>
      </template>
    </section>

    <Modal v-if="form" title="질문 추가" @close="form = null">
      <div class="space-y-3">
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="label mb-1 block" for="bank-job">분야</label>
            <select id="bank-job" v-model="form.jobCode" class="input">
              <option value="" disabled>분야 고르기</option>
              <option v-for="f in fields" :key="f.code" :value="f.code">{{ f.name }}</option>
            </select>
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">코드 관리의 "질문 은행 분야"에서 고릅니다.</p>
          </div>
          <div>
            <label class="label mb-1 block" for="bank-cat">분류</label>
            <input id="bank-cat" v-model="form.category" class="input" maxlength="50" placeholder="예: CS기초" />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">직접 적습니다. 비워 둬도 됩니다.</p>
          </div>
        </div>
        <div>
          <label class="label mb-1 block" for="bank-agent">에이전트</label>
          <select id="bank-agent" v-model="form.agentId" class="input">
            <option v-for="a in choices" :key="a.id" :value="a.id">{{ agentLabel(a) }}</option>
          </select>
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">이 에이전트를 쓰는 면접에서 면접위원이 이 질문을 말하면 알아봅니다.</p>
        </div>
        <div>
          <label class="label mb-1 block" for="bank-text">질문</label>
          <textarea id="bank-text" v-model="form.text" rows="3" class="input" maxlength="1000" placeholder="예: 프로세스와 스레드의 차이를 설명해 주세요." />
        </div>
      </div>
      <template #footer>
        <button class="btn" :disabled="saving" @click="form = null">취소</button>
        <button class="btn btn-primary" :disabled="!canAdd || saving" @click="add">{{ saving ? '추가하는 중…' : '추가' }}</button>
      </template>
    </Modal>

    <Modal v-if="removing" title="질문 지우기" @close="removing = null">
      <p class="font-semibold">이 질문을 질문 은행에서 지울까요?</p>
      <p class="mt-1 leading-relaxed text-sub">{{ removing.text }}</p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="removing = null">취소</button>
        <button class="btn btn-danger" :disabled="saving" @click="remove">지우기</button>
      </template>
    </Modal>
  </div>
</template>
