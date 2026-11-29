<script setup>
// 시스템 관리 > 사용자와 권한: 누가 면접위원이고 누가 관리자인지, 면접위원의 권한이 언제까지인지 본다. 역할은 둘이다(면접위원, 관리자).
// 면접위원은 면접 일정(신입 일정 파일 · 경력 채용 시스템)에 들어오면 저절로 추가되고 권한을 받는다. 만료일은 마지막 면접일 + 3일이고,
// 그 하루까지 쓰고 다음 날 0시에 거둔다(2026-11-27 사용자 결정). 그래서 "사용자 추가"는 관리자만 추가한다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 /admin/users. 개발팀 원본에는 없는 화면이라 모양을 보고 새로 썼다.
// 바꾼 것:
//   - "면접관" → "면접위원"(2026-11-25 결정).
//   - "앞으로 맡은 면접" 열을 뺐다. 대신 "권한 기간"(면접 일정에서 계산한 만료일과 마지막 면접일)을 보여 주고, 맡은 면접이 남은 면접위원을 관리자로 바꾸려 하면 경고한다.
//   - 역할 설명 글을 새 목업의 메뉴에 맞췄다(평가를 뺐다).
// [디자인 시안 2026-11-29] 위쪽 큰 숫자 넷을 작은 한 줄로 낮추고 이름 옆의 머리글자 네모를 뺐다(목록이 주인공). 회수된 사람은 이름을 흐리게, 창 안의 경고와 찾은 사람은 색 면 대신 왼쪽 세로선이다. 동작과 데이터는 그대로다.
// 2026-11-29 사용자 지시: 목록을 읽지 못했으면 "등록된 사용자가 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다(위쪽 숫자도 0명으로 적지 않는다).
// API는 명세에 없는 제안이다(api/index.js 의 adminApi).
import { computed, onMounted, ref, watch } from 'vue'
import { ChevronRight, Plus, Search, TriangleAlert, Users } from 'lucide-vue-next'
import AdminHead from './AdminHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import Modal from '@/components/Modal.vue'
import Pager from '@/components/Pager.vue'
import SearchBox from '@/components/SearchBox.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { adminApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { GRANT_SOURCE, GRANT_STATE, ROLE, labelOf } from '@/lib/labels.js'
import { mdOf, todayYmd, withRo, ymd } from '@/lib/format.js'

const ui = useUi()
const users = ref([])
const loaded = ref(false)
const failed = ref(false) // 목록을 읽지 못했다
const q = ref('')
const role = ref('')
// 쪽 넘기기(2026-11-27 사용자 지시: 면접위원이 일정으로 저절로 들어와 목록이 길다). 한 쪽 20명, 검색 · 탭을 바꾸면 첫 쪽으로
const SIZE = 20
const page = ref(0)
watch([q, role], () => (page.value = 0))

// 회수됨: 권한이 끝난 면접위원. 면접위원 탭에는 권한이 있는 사람(사용 중 · 곧 만료 · 맡은 면접 없음)만 보인다
const ROLE_TABS = [{ value: '', label: '전체' }, { value: 'INTERVIEWER', label: labelOf(ROLE, 'INTERVIEWER') }, { value: 'ADMIN', label: labelOf(ROLE, 'ADMIN') }, { value: 'REVOKED', label: labelOf(GRANT_STATE, 'REVOKED') }]
// 역할 카드: 그 역할이 무엇을 쓰는지 한 줄로 적는다
const ROLE_OPTS = [
  { key: 'INTERVIEWER', desc: '맡은 면접의 지원자와 질문을 보고 면접을 진행합니다.' },
  { key: 'ADMIN', desc: '신입, 경력, 에이전트 관리(질문 준비, 꼬리 질문 추천, 리포트 작성), 페르소나, 시스템 관리를 씁니다.' },
]

async function load() {
  users.value = (await adminApi.users()).items
  failed.value = false
}
// 처음 읽기와 "다시 읽기"
const first = () =>
  load()
    .catch((e) => {
      failed.value = true
      ui.fail(e)
    })
    .finally(() => (loaded.value = true))
onMounted(first)

const stateOf = (u) => u.grant?.state || ''
const countState = (...s) => users.value.filter((u) => s.includes(stateOf(u))).length
const stats = computed(() => [
  { label: '권한이 있는 면접위원', value: countState('ACTIVE', 'SOON'), unit: '명' },
  { label: '3일 안에 만료', value: countState('SOON'), unit: '명', tone: countState('SOON') ? 'text-warn' : '' },
  { label: '회수됨', value: countState('REVOKED'), unit: '명' },
  { label: '관리자', value: users.value.filter((u) => u.role === 'ADMIN').length, unit: '명' },
])
const inTab = (u) => {
  if (!role.value) return true
  if (role.value === 'REVOKED') return stateOf(u) === 'REVOKED'
  if (role.value === 'INTERVIEWER') return u.role === 'INTERVIEWER' && stateOf(u) !== 'REVOKED'
  return u.role === role.value
}
const items = computed(() => {
  const k = q.value.trim().toLowerCase()
  return users.value.filter((u) => inTab(u) && (!k || [u.name, u.employeeNo, u.department].some((x) => (x || '').toLowerCase().includes(k))))
})
const paged = computed(() => items.value.slice(page.value * SIZE, (page.value + 1) * SIZE))
const date = ymd
const roleWord = (r) => withRo(labelOf(ROLE, r))
const day = mdOf
// 맡은 면접이 남은 면접위원인가(관리자로 바꾸면 그 면접을 진행할 수 없다)
const hasUpcoming = (u) => u.role === 'INTERVIEWER' && !!u.grant?.lastDate && u.grant.lastDate >= todayYmd()
const sourceText = (g) => (g?.sources || []).map((s) => labelOf(GRANT_SOURCE, s)).join(' · ')
// 권한 기간 칸의 한 줄
const grantLine = (g) => {
  if (g.state === 'NONE') return '면접 일정에 들어가면 권한이 생깁니다'
  if (g.state === 'REVOKED') return `${day(g.expiresOn)}에 회수 · 마지막 면접 ${day(g.lastDate)}`
  return `${day(g.expiresOn)}까지 · 마지막 면접 ${day(g.lastDate)}`
}

// ---- 역할 바꾸기 ----
const editing = ref(null) // { user, role }
const saving = ref(false)
const openEdit = (u) => (editing.value = { user: u, role: u.role })
async function saveRole() {
  const { user, role: next } = editing.value
  if (user.me || next === user.role || saving.value) return
  saving.value = true
  try {
    await adminApi.setRole(user.id, next)
    await load()
    ui.toast(`${user.name}님의 역할을 ${roleWord(next)} 바꿨습니다.`, 'ok')
    editing.value = null
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}

// ---- 사용자 추가: 사번 하나만 넣고 이름 · 부서는 인사 정보에서 가져온다 ----
const adding = ref(null) // { no, found, err, role, finding }
const openAdd = () => (adding.value = { no: '', found: null, err: '', role: 'ADMIN', finding: false })
function onNo() {
  adding.value.found = null
  adding.value.err = ''
}
async function find() {
  const a = adding.value
  if (!a.no.trim() || a.finding) return
  a.finding = true
  a.err = ''
  try {
    a.found = await adminApi.lookupUser(a.no.trim())
  } catch (e) {
    a.found = null
    a.err = e.message
  } finally {
    a.finding = false
  }
}
async function create() {
  const a = adding.value
  if (!a.found || saving.value) return
  saving.value = true
  try {
    await adminApi.addUser({ employeeNo: a.found.employeeNo, role: a.role })
    await load()
    ui.toast(`${a.found.name}님을 관리자로 추가했습니다.`, 'ok')
    adding.value = null
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <AdminHead tab="users">
      <template #actions>
        <button class="btn btn-primary" @click="openAdd"><Plus :size="16" />관리자 추가</button>
      </template>
    </AdminHead>

    <!-- 숫자는 한 줄로 낮춘다. 이 화면의 주인공은 아래의 목록이다. 곧 만료되는 사람이 있을 때만 색을 쓴다 -->
    <dl v-if="!failed" class="flex flex-wrap gap-y-1">
      <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0">
        <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
        <dd class="text-[1.05rem] font-bold tabular-nums" :class="s.tone || ''">{{ s.value }}{{ s.unit }}</dd>
      </div>
    </dl>

    <section class="card">
      <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
        <SearchBox v-model="q" placeholder="이름, 사번 또는 부서" />
        <FilterTabs v-model="role" :options="ROLE_TABS" label="역할" />
        <span v-if="!failed" class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ items.length }}명</span>
      </div>

      <LoadFailed v-if="failed" title="사용자 목록을 불러오지 못했습니다" @retry="first" />
      <table v-else-if="items.length" class="w-full">
        <thead>
          <tr class="border-b border-line">
            <th class="th w-[240px] whitespace-nowrap pl-4">사용자</th>
            <th class="th w-[200px] whitespace-nowrap">부서</th>
            <th class="th w-[130px] whitespace-nowrap">역할</th>
            <th class="th whitespace-nowrap">권한 기간</th>
            <th class="th w-8" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="u in paged" :key="u.id" class="row-line cursor-pointer" tabindex="0" title="눌러서 역할 바꾸기" @click="openEdit(u)" @keydown.enter="openEdit(u)">
            <td class="td pl-4" :class="stateOf(u) === 'REVOKED' ? 'opacity-60' : ''">
              <span class="block whitespace-nowrap font-semibold">{{ u.name }}<span v-if="u.me" class="ml-1.5 rounded border border-line px-1 text-[0.76rem] font-semibold text-faint">나</span></span>
              <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ u.employeeNo }}<template v-if="sourceText(u.grant)"> · {{ sourceText(u.grant) }}</template></span>
            </td>
            <td class="td whitespace-nowrap text-sub">{{ u.department }}</td>
            <td class="td whitespace-nowrap"><StatusBadge :map="ROLE" :value="u.role" /></td>
            <td class="td whitespace-nowrap text-[0.88rem] tabular-nums">
              <span v-if="u.grant" class="flex items-center gap-2"><StatusBadge :map="GRANT_STATE" :value="u.grant.state" /><span :class="u.grant.state === 'REVOKED' || u.grant.state === 'NONE' ? 'text-faint' : 'text-sub'">{{ grantLine(u.grant) }}</span></span>
              <span v-else class="text-faint" :title="`${date(u.roleAt)} · ${u.roleBy}`">기한 없음</span>
            </td>
            <td class="td text-faint"><ChevronRight :size="17" /></td>
          </tr>
        </tbody>
      </table>
      <Pager v-if="!failed && items.length" v-model:page="page" :size="SIZE" :total="items.length" unit="명" />
      <p v-if="!failed && items.length" class="border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">면접위원은 신입 일정 파일이나 경력 채용 시스템의 면접 일정에 들어오면 저절로 추가되고 권한을 받습니다. 권한은 맡은 마지막 면접일 3일 뒤까지이고, 그다음 날 0시에 회수됩니다. 일정이 바뀌면 만료일을 다시 계산합니다. 관리자는 기한이 없습니다. 사용자를 누르면 역할을 바꿀 수 있습니다.</p>
      <template v-else-if="!failed && loaded">
        <EmptyState v-if="users.length" title="찾는 사용자가 없습니다" hint="검색어나 역할을 바꿔 보세요.">
          <template #icon><Users :size="22" /></template>
        </EmptyState>
        <EmptyState v-else title="등록된 사용자가 없습니다" hint="관리자 추가를 눌러 사번으로 추가해 주세요. 면접위원은 면접 일정이 들어오면 저절로 추가됩니다.">
          <template #icon><Users :size="22" /></template>
        </EmptyState>
      </template>
    </section>

    <!-- 역할 바꾸기 -->
    <Modal v-if="editing" title="역할 바꾸기" @close="editing = null">
      <div class="min-w-0">
        <p class="flex items-center gap-2 text-[1.1rem] font-bold">{{ editing.user.name }}<StatusBadge :map="ROLE" :value="editing.user.role" /></p>
        <p class="text-[0.86rem] tabular-nums text-faint">{{ editing.user.department }} · {{ editing.user.employeeNo }}</p>
      </div>
      <p v-if="hasUpcoming(editing.user) && editing.role === 'ADMIN'" class="mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />이 면접위원은 {{ day(editing.user.grant.lastDate) }}까지 맡은 면접이 있습니다. 관리자로 바꾸면 면접위원 화면을 쓸 수 없어 그 면접을 진행할 수 없습니다. 면접 일정에서 먼저 다른 면접위원으로 바꿔 주세요.</p>
      <p v-if="editing.user.me" class="mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />내 역할은 스스로 바꿀 수 없습니다. 다른 관리자에게 요청해 주세요.</p>
      <p class="label mb-1 mt-4">역할</p>
      <div class="space-y-2" role="radiogroup" aria-label="역할">
        <button v-for="o in ROLE_OPTS" :key="o.key" type="button" role="radio" :aria-checked="editing.role === o.key" :disabled="editing.user.me" class="block w-full rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60" :class="editing.role === o.key ? 'border-brand bg-brand-soft/40' : 'border-line hover:bg-sunken'" @click="editing.role = o.key">
          <span class="block font-semibold">{{ labelOf(ROLE, o.key) }}</span>
          <span class="block text-[0.86rem] leading-snug text-sub">{{ o.desc }}</span>
        </button>
      </div>
      <p v-if="editing.user.grant && editing.user.grant.state !== 'NONE'" class="mt-3 flex items-center gap-2 border-t border-line pt-3 text-[0.88rem]"><span class="label">권한 기간</span><StatusBadge :map="GRANT_STATE" :value="editing.user.grant.state" /><span class="tabular-nums text-sub">{{ grantLine(editing.user.grant) }}</span></p>
      <p class="mt-3 text-[0.82rem] leading-snug text-faint">바꾼 역할은 그 사용자가 다음에 로그인할 때부터 적용됩니다. 한 사람은 역할을 하나만 가집니다. 면접위원의 권한 기간은 면접 일정으로 정해지고 여기서 고칠 수 없습니다. 관리자로 바꾸면 기한이 없어집니다.</p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="editing = null">취소</button>
        <button class="btn btn-primary" :disabled="editing.user.me || editing.role === editing.user.role || saving" @click="saveRole">{{ saving ? '저장하는 중…' : '저장' }}</button>
      </template>
    </Modal>

    <!-- 사용자 추가 -->
    <Modal v-if="adding" title="관리자 추가" @close="adding = null">
      <label class="label mb-1 block" for="user-no">사번</label>
      <div class="flex gap-2">
        <input id="user-no" v-model="adding.no" class="input" autocomplete="off" placeholder="예: E1010" @input="onNo" @keydown.enter.prevent="find" />
        <button type="button" class="btn shrink-0" :disabled="!adding.no.trim() || adding.finding" @click="find"><Search :size="15" />{{ adding.finding ? '찾는 중…' : '찾기' }}</button>
      </div>
      <p v-if="adding.err" class="mt-1 text-[0.82rem] leading-snug text-bad">{{ adding.err }}</p>
      <p v-else class="mt-1 text-[0.82rem] leading-snug text-faint">사번만 넣으면 이름과 부서는 인사 정보에서 가져옵니다. 면접위원은 여기서 추가하지 않습니다. 면접 일정이 들어오면 저절로 추가됩니다.</p>

      <template v-if="adding.found">
        <div class="mt-4 border-l-2 border-brand pl-3.5">
          <p class="font-semibold">{{ adding.found.name }}</p>
          <p class="text-[0.86rem] tabular-nums text-faint">{{ adding.found.department }} · {{ adding.found.employeeNo }}</p>
        </div>
        <p class="mt-3 text-[0.82rem] leading-snug text-faint">관리자로 추가합니다. 관리자는 기한 없이 신입, 경력, 에이전트 관리, 페르소나, 시스템 관리를 씁니다.</p>
      </template>
      <template #footer>
        <button class="btn" :disabled="saving" @click="adding = null">취소</button>
        <button class="btn btn-primary" :disabled="!adding.found || saving" @click="create">{{ saving ? '추가하는 중…' : '추가' }}</button>
      </template>
    </Modal>
  </div>
</template>
