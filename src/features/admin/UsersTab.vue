<script setup>
// 시스템 관리 > 사용자와 권한: 누가 면접위원이고 누가 관리자인지, 면접위원의 권한이 언제까지인지 본다. 역할은 둘이다(면접위원, 관리자).
// 면접위원은 면접 일정(신입 일정 파일 · 경력 채용 시스템)에 들어오면 저절로 추가되고 권한을 받는다. 만료일은 마지막 면접일 + 3일이고,
// 그 하루까지 쓰고 다음 날 0시에 거둔다(2026-11-27 사용자 결정). 그래서 "사용자 추가"는 관리자만 추가한다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 /admin/users. 개발팀 원본에는 없는 화면이라 모양을 보고 새로 썼다.
// 바꾼 것:
//   - "면접관" → "면접위원"(2026-11-25 결정).
//   - "앞으로 맡은 면접" 열을 뺐다. 대신 "권한 기간"(면접 일정에서 계산한 만료일과 마지막 면접일)을 보여 주고, 맡은 면접이 남은 면접위원을 관리자로 바꾸려 하면 경고한다.
//   - 역할 설명 글을 새 목업의 메뉴에 맞췄다(평가를 뺐다).
// [디자인 시안 2026-11-29] 위쪽 큰 숫자 넷을 작은 한 줄로 낮추고 이름 옆의 머리글자 네모를 뺐다(목록이 주인공). 회수된 사람은 이름을 흐리게, 창 안의 경고와 찾은 사람은 색 면 대신 왼쪽 세로선이다. 동작과 데이터는 그대로다. (2026-12-06 회수됨을 없애 흐리게 하기도 뺐다)
// 2026-11-29 사용자 지시: 목록을 읽지 못했으면 "등록된 사용자가 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다(위쪽 숫자도 0명으로 적지 않는다).
// API 는 명세 8장이다(api/index.js 의 adminApi).
// 2026-12-06 권한 표(API 명세 8장. 목업과 같다): 목록의 사람은 권한 줄(개인 관리자 · 면접위원)이 있는 사람이고 사번으로 가리킨다.
//   역할 바꾸기 = 관리자 권한을 주고 빼는 일: "면접위원"을 고르면 그 사람의 관리자 줄을 지운다. 면접 일정에 들어 있으면 면접위원으로 남고, 아니면 목록에서 빠진다.
// 2026-12-06(API 명세 8장. 목업과 같다): "관리자 추가"에서 사람 / 부서를 고른다. 부서는 목록 맨 앞에 한 줄(부서 이름 + "부서")로 보이고, 누르면 "빼기".
//   그 부서에 든 사람은 모두 관리자다(adminVia: DEPARTMENT). 부서로 받은 사람은 개인 화면에서 바꾸지 않는다. 부서는 아직 견본이다(인사 정보 연동 전).
import { computed, onMounted, ref, shallowRef, watch } from 'vue'
import { Building2, ChevronRight, Plus, Search, TriangleAlert, Users } from 'lucide-vue-next'
import AdminHead from './AdminHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import Modal from '@/components/Modal.vue'
import Pager from '@/components/Pager.vue'
import SearchBox from '@/components/SearchBox.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import { adminApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePageLimit } from '@/lib/page.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'
import { GRANT_SOURCE, GRANT_STATE, ROLE, labelOf } from '@/lib/labels.js'
import { mdOf, todayYmd, withRo, ymd } from '@/lib/format.js'

const ui = useUi()
const users = shallowRef([]) // 2026-12-07: 줄을 고치지 않고 다시 읽을 때 통째로 바꾸므로 깊은 반응형으로 감싸지 않는다
const loaded = ref(false)
const failed = ref(false) // 목록을 읽지 못했다
const q = ref('')
const role = ref('')
// 쪽 넘기기(2026-11-27 사용자 지시: 면접위원이 일정으로 저절로 들어와 목록이 길다). 한 쪽 20명, 검색 · 탭을 바꾸면 첫 쪽으로
const SIZE = 20
const page = ref(0)
watch([q, role], () => (page.value = 0))

// 회수됨 탭은 없앴다(2026-12-06 권한 표: 기한이 지난 권한 줄은 지우므로 그 사람은 맡은 면접 없음으로 보인다)
const ROLE_TABS = [{ value: '', label: '전체' }, { value: 'INTERVIEWER', label: labelOf(ROLE, 'INTERVIEWER') }, { value: 'ADMIN', label: labelOf(ROLE, 'ADMIN') }]
// 역할 카드: 고르면 무엇이 되는지 한 줄로 적는다. 면접위원 = 관리자 권한을 뺀다(면접위원 권한은 면접 일정으로만 생긴다)
const ROLE_OPTS = [
  { key: 'INTERVIEWER', desc: '관리자 권한을 뺍니다. 면접 일정에 들어 있으면 맡은 면접의 지원자와 질문을 보고 면접을 진행합니다.' },
  { key: 'ADMIN', desc: '신입, 경력, 에이전트 관리(질문 준비, 꼬리 질문 추천, 리포트 작성), 질문 스타일, 시스템 관리를 씁니다.' },
]

// 관리자 추가: 사람 / 부서
const ADD_KINDS = [
  { key: 'USER', label: '사람' },
  { key: 'DEPARTMENT', label: '부서' },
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
const isDept = (u) => u.kind === 'DEPARTMENT'
const deptCount = computed(() => users.value.filter(isDept).length)
const countState = (...s) => users.value.filter((u) => s.includes(stateOf(u))).length
const stats = computed(() => [
  { label: '권한이 있는 면접위원', value: countState('ACTIVE', 'SOON'), unit: '명' },
  { label: '3일 안에 만료', value: countState('SOON'), unit: '명', tone: countState('SOON') ? 'text-warn' : '' },
  { label: '관리자', value: users.value.filter((u) => !isDept(u) && u.role === 'ADMIN').length, unit: '명' },
  ...(deptCount.value ? [{ label: '관리자 부서', value: deptCount.value, unit: '곳' }] : []),
])
const inTab = (u) => !role.value || u.role === role.value
const items = computed(() => {
  const k = q.value.trim().toLowerCase()
  return users.value.filter((u) => inTab(u) && (!k || [u.name, u.employeeNo, u.department, u.code].some((x) => (x || '').toLowerCase().includes(k))))
})
const paged = computed(() => items.value.slice(page.value * SIZE, (page.value + 1) * SIZE))
usePageLimit(page, SIZE, () => items.value.length)
const date = ymd
const roleWord = (r) => withRo(labelOf(ROLE, r))
const day = mdOf
// 맡은 면접이 남은 면접위원인가(관리자로 바꾸면 그 면접을 진행할 수 없다)
const hasUpcoming = (u) => u.role === 'INTERVIEWER' && !!u.grant?.lastDate && u.grant.lastDate >= todayYmd()
const sourceText = (g) => (g?.sources || []).map((s) => labelOf(GRANT_SOURCE, s)).join(' · ')
// 권한 기간 칸의 한 줄
const grantLine = (g) => `${day(g.expiresOn)}까지 · 마지막 면접 ${day(g.lastDate)}`
// 받은 곳마다의 기한(역할 바꾸기 창. API 명세 8.2 newGradExpiresOn · experiencedExpiresOn)
const sourceLines = (g) => [
  g?.newGradExpiresOn && `${labelOf(GRANT_SOURCE, 'NEW_GRAD_SCHEDULE')} ${day(g.newGradExpiresOn)}까지`,
  g?.experiencedExpiresOn && `${labelOf(GRANT_SOURCE, 'EXPERIENCED_SCHEDULE')} ${day(g.experiencedExpiresOn)}까지`,
].filter(Boolean).join(' · ')
const rowKey = (u) => (isDept(u) ? `D:${u.code}` : u.employeeNo)

// ---- 역할 바꾸기(관리자 권한 주기 · 빼기). 관리자 부서 줄은 따로 연다 ----
const editing = ref(null) // { user, role }
const editingDept = ref(null) // 관리자 부서 줄
const saving = ref(false)
const openRow = (u) => (isDept(u) ? (editingDept.value = u) : (editing.value = { user: u, role: u.role }))
// 부서로만 관리자 권한을 받은 사람은 여기서 바꾸지 않는다(부서 줄을 빼야 한다)
// 고른 역할을 저장하지 않고 닫으려 하면 묻는다
const roleGuard = useUnsavedGuard(computed(() => !!editing.value && editing.value.role !== editing.value.user.role), { reset: () => (editing.value = null) })
const closeRole = () => saving.value || roleGuard.ask(() => (editing.value = null))
const byDept = (u) => u.adminVia === 'DEPARTMENT'
async function saveRole() {
  const { user, role: next } = editing.value
  if (user.me || byDept(user) || next === user.role || saving.value) return
  saving.value = true
  try {
    const r = await adminApi.setRole(user.employeeNo, next)
    await load()
    if (next === 'ADMIN') ui.toast(`${user.name}님을 ${roleWord(next)} 바꿨습니다.`, 'ok')
    else ui.toast(r.listed ? `${user.name}님의 관리자 권한을 뺐습니다. 면접 일정에 들어 있어 면접위원으로 남습니다.` : `${user.name}님의 관리자 권한을 뺐습니다. 맡은 면접이 없어 목록에서 빠졌습니다.`, 'ok')
    editing.value = null
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}

// 관리자 부서 빼기 = 그 부서의 관리자 권한을 뺀다
async function removeDept() {
  const d = editingDept.value
  if (!d || d.me || saving.value) return
  saving.value = true
  try {
    await adminApi.removeDepartment(d.code)
    await load()
    ui.toast(`${d.name} 부서의 관리자 권한을 뺐습니다.`, 'ok')
    editingDept.value = null
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}

// ---- 관리자 추가: 사람(사번 하나만 넣고 이름 · 부서는 인사 정보에서) 또는 부서(이름으로 찾아 고른다) ----
const adding = ref(null) // { kind, no, found, err, role, finding, deptQ, depts, dept }
const openAdd = () => (adding.value = { kind: 'USER', no: '', found: null, err: '', role: 'ADMIN', finding: false, deptQ: '', depts: null, dept: null })
function onDeptQ() {
  adding.value.depts = null
  adding.value.dept = null
  adding.value.err = ''
}
async function findDept() {
  const a = adding.value
  if (!a.deptQ.trim() || a.finding) return
  a.finding = true
  a.err = ''
  try {
    a.depts = (await adminApi.departments(a.deptQ.trim())).items
    a.dept = null
  } catch (e) {
    a.err = e.message
  } finally {
    a.finding = false
  }
}
const canCreate = computed(() => !!adding.value && (adding.value.kind === 'USER' ? !!adding.value.found : !!adding.value.dept))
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
  if (saving.value) return
  // 추가 단추는 꺼 두지 않는다(2026-12-19 검토): 아직 찾지 않았으면 까닭을 칸 아래에 적는다
  if (!canCreate.value) {
    if (a.kind === 'USER') {
      a.err = 'Knox ID를 넣고 찾기를 눌러 추가할 사람을 먼저 확인해 주세요.'
      document.getElementById('user-no')?.focus()
    } else {
      a.err = '부서를 찾아 하나를 골라 주세요.'
      document.getElementById('dept-q')?.focus()
    }
    return
  }
  saving.value = true
  try {
    if (a.kind === 'DEPARTMENT') {
      await adminApi.addUser({ departmentCode: a.dept.code, role: a.role })
      ui.toast(`${a.dept.name} 부서를 관리자로 추가했습니다. 이 부서에 든 ${a.dept.memberCount}명이 관리자 화면을 씁니다.`, 'ok')
    } else {
      await adminApi.addUser({ employeeNo: a.found.employeeNo, role: a.role })
      ui.toast(`${a.found.name}님을 관리자로 추가했습니다.`, 'ok')
    }
    await load()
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
        <button class="btn btn-primary" :disabled="failed" @click="openAdd"><Plus :size="16" />관리자 추가</button>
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
        <SearchBox v-model="q" placeholder="이름, Knox ID 또는 부서" />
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
          <tr v-for="u in paged" :key="rowKey(u)" class="row-line cursor-pointer" tabindex="0" :title="isDept(u) ? '눌러서 부서의 관리자 권한 보기' : '눌러서 역할 바꾸기'" @click="openRow(u)" @keydown.enter="openRow(u)" @keydown.space.prevent="openRow(u)">
            <!-- 관리자 부서: 부서 한 줄(부서 이름 + "부서"). 그 부서에 든 사람은 모두 관리자다 -->
            <template v-if="isDept(u)">
              <td class="td pl-4">
                <span class="flex items-center gap-1.5 whitespace-nowrap font-semibold"><Building2 :size="15" class="text-faint" />{{ u.name }}<span class="rounded border border-line px-1 text-[0.76rem] font-semibold text-faint">부서</span></span>
                <!-- 부서 코드는 사내 정의로 120자까지라 길면 줄이고(…), 전체는 마우스를 올리면 보인다 -->
                <span class="flex whitespace-nowrap text-[0.84rem] tabular-nums text-faint"><span class="max-w-[9rem] truncate" :title="u.code">{{ u.code }}</span><span class="shrink-0">&nbsp;· 이 부서에 든 {{ u.memberCount }}명</span></span>
              </td>
              <td class="td whitespace-nowrap text-sub">{{ u.name }}</td>
              <td class="td whitespace-nowrap"><StatusBadge :map="ROLE" :value="u.role" /></td>
              <td class="td whitespace-nowrap text-[0.88rem] text-faint" :title="`${date(u.roleAt)} · ${u.roleBy}`">기한 없음</td>
            </template>
            <template v-else>
            <td class="td pl-4">
              <span class="block whitespace-nowrap font-semibold">{{ u.name }}<span v-if="u.me" class="ml-1.5 rounded border border-line px-1 text-[0.76rem] font-semibold text-faint">나</span></span>
              <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ u.employeeNo }}<template v-if="byDept(u)"> · 부서로 받은 관리자</template><template v-else-if="sourceText(u.grant)"> · {{ sourceText(u.grant) }}</template></span>
            </td>
            <td class="td whitespace-nowrap text-sub">{{ u.department }}</td>
            <td class="td whitespace-nowrap"><StatusBadge :map="ROLE" :value="u.role" /></td>
            <td class="td whitespace-nowrap text-[0.88rem] tabular-nums">
              <span v-if="u.grant" class="flex items-center gap-2"><StatusBadge :map="GRANT_STATE" :value="u.grant.state" /><span class="text-sub">{{ grantLine(u.grant) }}</span></span>
              <span v-else class="text-faint" :title="`${date(u.roleAt)} · ${u.roleBy}`">기한 없음</span>
            </td>
            </template>
            <td class="td text-faint"><ChevronRight :size="17" /></td>
          </tr>
        </tbody>
      </table>
      <Pager v-if="!failed && items.length" v-model:page="page" :size="SIZE" :total="items.length" unit="명" />
      <p v-if="!failed && items.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">면접위원은 신입 일정 파일이나 경력 채용 시스템의 면접 일정에 들어오면 저절로 추가되고 권한을 받습니다. 권한은 맡은 마지막 면접일 3일 뒤까지이고, 그다음 날 0시에 회수되어 목록에서 빠집니다. 일정이 바뀌면 만료일을 다시 계산합니다. 관리자는 사람이나 부서로 주고, 기한이 없습니다. 사용자를 누르면 역할을 바꿀 수 있습니다.</p>
      <template v-else-if="!failed && loaded">
        <EmptyState v-if="users.length" title="찾는 사용자가 없습니다" hint="검색어나 역할을 바꿔 보세요.">
          <template #icon><Users :size="22" /></template>
        </EmptyState>
        <EmptyState v-else title="등록된 사용자가 없습니다" hint="관리자 추가를 눌러 Knox ID 나 부서로 추가해 주세요. 면접위원은 면접 일정이 들어오면 저절로 추가됩니다.">
          <template #icon><Users :size="22" /></template>
        </EmptyState>
      </template>
    </section>

    <!-- 역할 바꾸기 -->
    <Modal v-if="editing" title="역할 바꾸기" @close="closeRole">
      <div class="min-w-0">
        <p class="flex items-center gap-2 text-[1.1rem] font-bold">{{ editing.user.name }}<StatusBadge :map="ROLE" :value="editing.user.role" /></p>
        <p class="text-[0.86rem] tabular-nums text-faint">{{ editing.user.department }} · {{ editing.user.employeeNo }}</p>
      </div>
      <p v-if="hasUpcoming(editing.user) && editing.role === 'ADMIN'" class="mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />이 면접위원은 {{ day(editing.user.grant.lastDate) }}까지 맡은 면접이 있습니다. 관리자로 바꾼 뒤에도 면접위원 화면으로 바꾸면 그 면접을 진행할 수 있습니다.</p>
      <p v-if="editing.user.me" class="mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />내 역할은 스스로 바꿀 수 없습니다. 다른 관리자에게 요청해 주세요.</p>
      <p v-else-if="byDept(editing.user)" class="mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />{{ editing.user.department }} 부서로 받은 관리자 권한입니다. 여기서 바꿀 수 없습니다. 빼려면 목록에서 {{ editing.user.department }} 부서 줄을 빼 주세요.</p>
      <p v-else-if="editing.user.role === 'ADMIN' && editing.role === 'INTERVIEWER' && !editing.user.hasGrant" class="mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />이 사람은 맡은 면접이 없습니다. 관리자 권한을 빼면 사용자 목록에서 빠지고, 다음에 면접 일정에 들어가면 다시 나옵니다.</p>
      <p class="label mb-1 mt-4">역할</p>
      <div class="space-y-2" role="radiogroup" aria-label="역할">
        <button v-for="o in ROLE_OPTS" :key="o.key" type="button" role="radio" :aria-checked="editing.role === o.key" :disabled="editing.user.me || byDept(editing.user)" class="block w-full rounded-md border p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60" :class="editing.role === o.key ? 'border-brand bg-brand-soft/40' : 'border-line hover:bg-sunken'" @click="editing.role = o.key">
          <span class="block font-semibold">{{ labelOf(ROLE, o.key) }}</span>
          <span class="block text-[0.86rem] leading-snug text-sub">{{ o.desc }}</span>
        </button>
      </div>
      <p v-if="editing.user.grant && editing.user.grant.state !== 'NONE'" class="mt-3 flex flex-wrap items-center gap-2 border-t border-line pt-3 text-[0.88rem]"><span class="label">권한 기간</span><StatusBadge :map="GRANT_STATE" :value="editing.user.grant.state" /><span class="tabular-nums text-sub">{{ grantLine(editing.user.grant) }}</span><span v-if="editing.user.grant.sources.length > 1" class="w-full tabular-nums text-faint">{{ sourceLines(editing.user.grant) }}</span></p>
      <p class="mt-3 text-[0.82rem] leading-snug text-faint">바꾼 역할은 늦어도 30분 안에 적용됩니다. 메뉴는 그 사용자가 다시 로그인하면 바뀝니다. 여기서는 관리자 권한을 주고 뺍니다. 면접위원 권한은 면접 일정으로만 생기고, 권한 기간도 여기서 고칠 수 없습니다. 관리자이면서 면접 일정에 든 사람은 관리자로 보이고 기한이 없습니다.</p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="closeRole">취소</button>
        <button class="btn btn-primary" :disabled="editing.user.me || byDept(editing.user) || editing.role === editing.user.role || saving" @click="saveRole">{{ saving ? '저장하는 중…' : '저장' }}</button>
      </template>
    </Modal>

    <UnsavedDialog :guard="roleGuard" message="고른 역할을 저장하지 않았습니다. 버리면 역할이 바뀌지 않습니다." />

    <!-- 관리자 부서: 빼기 = 그 부서의 관리자 권한을 뺀다 -->
    <Modal v-if="editingDept" title="관리자 부서" @close="saving || (editingDept = null)">
      <div class="min-w-0">
        <p class="flex items-center gap-2 text-[1.1rem] font-bold"><Building2 :size="18" class="text-faint" />{{ editingDept.name }}<StatusBadge :map="ROLE" value="ADMIN" /></p>
        <p class="break-all text-[0.86rem] tabular-nums text-faint">{{ editingDept.code }} · 이 부서에 든 {{ editingDept.memberCount }}명 · {{ date(editingDept.roleAt) }} {{ editingDept.roleBy }} 추가</p>
      </div>
      <p v-if="editingDept.me" class="mt-3 flex items-start gap-2 border-l-2 border-warn pl-3.5 text-[0.88rem] leading-snug text-warn"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />내가 든 부서입니다. 내가 이 부서로만 관리자이면 스스로 뺄 수 없습니다. 다른 관리자에게 요청해 주세요.</p>
      <p class="mt-4 text-[0.88rem] leading-relaxed text-sub">이 부서에 든 사람은 모두 관리자입니다. 하위 부서는 들지 않습니다. 빼면 이 부서로 받은 관리자 권한이 없어집니다. 사람으로 받은 관리자 권한과 면접 일정으로 받은 면접위원 권한은 그대로입니다. 바뀐 권한은 늦어도 30분 안에 적용되고, 메뉴는 그 사람이 다시 로그인하면 바뀝니다.</p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="editingDept = null">취소</button>
        <button class="btn btn-danger" :disabled="saving || editingDept.me" @click="removeDept">{{ saving ? '빼는 중…' : '빼기' }}</button>
      </template>
    </Modal>

    <!-- 관리자 추가: 사람 / 부서 -->
    <Modal v-if="adding" title="관리자 추가" @close="saving || (adding = null)">
      <p class="label mb-1">추가할 대상</p>
      <div class="mb-4 flex w-fit overflow-hidden rounded-md border border-line" role="radiogroup" aria-label="추가할 대상">
        <button v-for="k in ADD_KINDS" :key="k.key" type="button" role="radio" :aria-checked="adding.kind === k.key" class="h-8 px-3 text-[0.86rem] font-semibold transition-colors" :class="adding.kind === k.key ? 'bg-brand-soft text-brand-ink' : 'text-sub hover:bg-sunken'" @click="adding.kind = k.key; adding.err = ''">{{ k.label }}</button>
      </div>
      <template v-if="adding.kind === 'DEPARTMENT'">
        <label class="label mb-1 block" for="dept-q">부서</label>
        <div class="flex gap-2">
          <input id="dept-q" v-model="adding.deptQ" class="input" autocomplete="off" placeholder="예: People팀" @input="onDeptQ" @keydown.enter.prevent="findDept" />
          <button type="button" class="btn shrink-0" :disabled="!adding.deptQ.trim() || adding.finding" @click="findDept"><Search :size="15" />{{ adding.finding ? '찾는 중…' : '찾기' }}</button>
        </div>
        <p v-if="adding.err" class="mt-1 text-[0.82rem] leading-snug text-bad">{{ adding.err }}</p>
        <p v-else class="mt-1 text-[0.82rem] leading-snug text-faint">부서 이름이나 코드로 찾습니다. 그 부서에 든 사람은 모두 관리자가 됩니다. 하위 부서는 들지 않습니다.</p>
        <ul v-if="adding.depts && adding.depts.length" class="mt-3 divide-y divide-line rounded-md border border-line">
          <li v-for="d in adding.depts" :key="d.code">
            <button type="button" class="flex w-full items-center gap-2 px-3 py-2 text-left disabled:cursor-not-allowed disabled:opacity-60" :class="adding.dept?.code === d.code ? 'bg-brand-soft/40' : 'hover:bg-sunken'" :disabled="d.admin" :aria-pressed="adding.dept?.code === d.code" @click="adding.dept = d">
              <Building2 :size="15" class="shrink-0 text-faint" />
              <span class="min-w-0 flex-1"><span class="block font-semibold">{{ d.name }}</span><span class="block break-all text-[0.84rem] tabular-nums text-faint">{{ d.code }} · {{ d.memberCount }}명</span></span>
              <span v-if="d.admin" class="text-[0.82rem] text-faint">이미 관리자 부서</span>
              <span v-else-if="adding.dept?.code === d.code" class="text-[0.82rem] font-semibold text-brand">고름</span>
            </button>
          </li>
        </ul>
        <p v-else-if="adding.depts" class="mt-3 text-[0.86rem] text-faint">찾는 부서가 없습니다.</p>
        <p v-if="adding.dept" class="mt-3 text-[0.82rem] leading-snug text-faint">{{ adding.dept.name }} 부서를 관리자로 추가합니다. 목록에는 부서 한 줄로 보입니다.</p>
      </template>
      <template v-else>
      <label class="label mb-1 block" for="user-no">Knox ID</label>
      <div class="flex gap-2">
        <input id="user-no" v-model="adding.no" class="input" autocomplete="off" spellcheck="false" placeholder="예: E1010" @input="onNo" @keydown.enter.prevent="find" />
        <button type="button" class="btn shrink-0" :disabled="!adding.no.trim() || adding.finding" @click="find"><Search :size="15" />{{ adding.finding ? '찾는 중…' : '찾기' }}</button>
      </div>
      <p v-if="adding.err" class="mt-1 text-[0.82rem] leading-snug text-bad">{{ adding.err }}</p>
      <p v-else class="mt-1 text-[0.82rem] leading-snug text-faint">Knox ID 만 넣으면 이름과 부서는 인사 정보에서 가져옵니다. 면접위원은 여기서 추가하지 않습니다. 면접 일정이 들어오면 저절로 추가됩니다.</p>

      <template v-if="adding.found">
        <div class="mt-4 border-l-2 border-brand pl-3.5">
          <p class="font-semibold">{{ adding.found.name }}</p>
          <p class="text-[0.86rem] tabular-nums text-faint">{{ adding.found.department }} · {{ adding.found.employeeNo }}</p>
        </div>
        <p class="mt-3 text-[0.82rem] leading-snug text-faint">관리자로 추가합니다. 관리자는 기한 없이 신입, 경력, 에이전트 관리, 질문 스타일, 시스템 관리를 씁니다.</p>
      </template>
      </template>
      <template #footer>
        <button class="btn" :disabled="saving" @click="adding = null">취소</button>
        <button class="btn btn-primary" :disabled="saving" @click="create">{{ saving ? '추가하는 중…' : '추가' }}</button>
      </template>
    </Modal>
  </div>
</template>
