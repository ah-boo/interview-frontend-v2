<script setup>
// 시스템 관리 > 코드 관리(API 명세 16장): 화면과 서버에 박혀 있던 값(고르는 목록)을 코드로 꺼내 한곳에서 관리한다.
// 표는 둘이다. 코드 그룹과 그 아래의 코드. 왼쪽에서 그룹을 고르면 오른쪽에 그 그룹의 코드가 보인다. 코드마다 "추가 내용" 세 칸이 있다(무엇을 적는지는 그룹의 설명에 적는다).
// 여기서 고친 이름 · 순서 · 사용 여부 · 배지 색은 다른 화면에 바로 보인다: 저장하면 화면이 쓰는 코드(GET /codes)를 다시 받는다(2026-12-06. 새 DB 구상 codes.md 0.1절).
//   다른 관리자 · 면접위원의 화면에는 다음 로그인(또는 새로 고침) 때 보인다.
// 규칙:
//   - 관리자가 코드 그룹을 더한다. 어느 그룹에나 코드를 더하고 사용을 끈다. 그룹은 고치거나 지우지 않는다.
//   - 그룹 코드와 코드 값은 관리자가 적고, 더한 뒤에는 바꾸지 않는다.
//   - 코드는 지우지 않고 사용을 끈다. 이미 저장된 값의 이름이 계속 보여야 하기 때문이다.
//   - 배지 색: 코드 추가 · 고치기 팝업에서 고른다(상태 배지 색 STATUS_COLOR 그룹의 사용 중인 코드 + "점 없음"). 목록에는 열을 두지 않는다.
//     상태 배지 색 그룹 자기 코드와 페르소나 이름 배지 색(BADGE_COLOR)의 코드에는 두지 않는다(색은 추가 내용에 있다).
//   - "프로그램이 봄"인 그룹(programUsed Y)을 고르면 안내 한 줄을 보인다: 새로 더한 코드는 개발이 반영된 뒤에 쓰인다.
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { ChevronDown, ChevronRight, ChevronUp, FolderPlus, ListTree, Plus } from 'lucide-vue-next'
import AdminHead from './AdminHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import Modal from '@/components/Modal.vue'
import SearchBox from '@/components/SearchBox.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import YnBadge from '@/components/YnBadge.vue'
import { codeApi } from '@/api/index.js'
import { loadCodes, toneName } from '@/stores/codes.js'
import { BADGE_COLOR_GROUP, loadBadgeColors } from '@/lib/badge-colors.js'
import { useUi } from '@/stores/ui.js'

const ui = useUi()
const route = useRoute()
const router = useRouter()
const groups = ref([])
const loaded = ref(false)
const failed = ref(false)
const q = ref('')

async function load() {
  groups.value = (await codeApi.groups()).items
  failed.value = false
}
const first = () =>
  load()
    .catch((e) => {
      failed.value = true
      ui.fail(e)
    })
    .finally(() => (loaded.value = true))
onMounted(first)

const stats = computed(() => {
  const codes = groups.value.flatMap((g) => g.codes)
  return [
    { label: '코드 그룹', value: groups.value.length },
    { label: '코드', value: codes.length },
    { label: '사용을 끈 코드', value: codes.filter((c) => !c.enabled).length },
  ]
})
// 검색은 그룹 이름 · 그룹 코드 · 그 안의 코드 이름을 함께 본다("대체 질문"으로 찾으면 질문 생성 결과가 나온다)
const shown = computed(() => {
  const k = q.value.trim().toLowerCase()
  return groups.value.filter((g) => !k || [g.name, g.groupCode, ...g.codes.map((c) => c.name)].some((x) => x.toLowerCase().includes(k)))
})
// 고른 그룹은 주소의 ?group= 에 남긴다(없으면 보이는 첫 그룹)
const sel = computed(() => groups.value.find((g) => g.groupCode === route.query.group) || shown.value[0] || null)
const pick = (g) => router.replace({ name: 'admin', query: { tab: 'codes', group: g.groupCode } })
const put = (g) => {
  groups.value = groups.value.map((x) => (x.groupCode === g.groupCode ? g : x))
  if (g.groupCode === BADGE_COLOR_GROUP) loadBadgeColors(true) // 다른 화면의 이름 배지가 새 색으로 그려지게 다시 읽는다
}
// 추가 내용은 세 칸이다(코드 표의 extra_value_1 ~ 3)
const EXTRA = [0, 1, 2]

const saving = ref(false)
async function run(job, done) {
  if (saving.value) return
  saving.value = true
  try {
    done?.(await job())
    loadCodes() // 다른 화면이 새 이름 · 순서 · 배지 색을 쓰게 다시 받는다
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}

// ---- 코드 그룹 추가 ----
const GROUP_CODE_RE = /^[A-Z][A-Z0-9_]{0,29}$/
const newGroup = ref(null) // { name, groupCode, description }
const openGroup = () => (newGroup.value = { name: '', groupCode: '', description: '' })
// 그룹 코드 · 코드 값을 적을 때: 소문자는 대문자로, 빈칸과 - 는 밑줄로 바꿔 준다(적는 사람이 규칙을 외우지 않게)
const typeCode = (e, target, key) => {
  target[key] = e.target.value.toUpperCase().replace(/[\s-]+/g, '_')
  e.target.value = target[key]
}
const groupNameError = computed(() => {
  const name = newGroup.value?.name.trim()
  return name && groups.value.some((g) => g.name === name) ? '같은 이름의 코드 그룹이 이미 있습니다.' : ''
})
const groupCodeError = computed(() => {
  const code = newGroup.value?.groupCode
  if (!code) return ''
  if (!GROUP_CODE_RE.test(code)) return '영문 대문자로 시작하고 영문 대문자 · 숫자 · 밑줄(_)만 쓸 수 있습니다.'
  return groups.value.some((g) => g.groupCode === code) ? '이미 있는 그룹 코드입니다.' : ''
})
const groupReady = computed(() => !!newGroup.value && !!newGroup.value.name.trim() && !!newGroup.value.groupCode && !groupNameError.value && !groupCodeError.value)
const groupList = ref(null)
function addGroup() {
  const n = newGroup.value
  run(
    () => codeApi.addGroup({ groupCode: n.groupCode, name: n.name, description: n.description }),
    async (g) => {
      groups.value = [...groups.value, g]
      q.value = ''
      newGroup.value = null
      ui.toast(`${g.name} 그룹을 추가했습니다. 코드를 넣어 주세요.`, 'ok')
      await pick(g)
      await nextTick()
      groupList.value?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'nearest' })
    },
  )
}

// ---- 순서 바꾸기 ----
function move(i, step) {
  const codes = sel.value.codes.map((c) => c.code)
  const j = i + step
  if (j < 0 || j >= codes.length) return
  ;[codes[i], codes[j]] = [codes[j], codes[i]]
  run(() => codeApi.orderCodes(sel.value.groupCode, codes), put)
}

// ---- 배지 색 ----
const NO_TONE_GROUPS = ['STATUS_COLOR', 'BADGE_COLOR']
const toneAllowed = computed(() => !!sel.value && !NO_TONE_GROUPS.includes(sel.value.groupCode))
/** 고를 수 있는 배지 색: 상태 배지 색 그룹의 사용 중인 코드(순서대로). 지금 값은 꺼져 있어도 남긴다. 맨 앞은 점 없음 */
const toneChoices = (keep) => [
  { code: '', name: '점 없음' },
  ...(groups.value.find((g) => g.groupCode === 'STATUS_COLOR')?.codes || []).filter((c) => c.enabled || c.code === keep).map((c) => ({ code: c.code, name: c.enabled ? c.name : `${c.name}(사용 안 함)` })),
]
const PROGRAM_NOTE = '이 그룹은 프로그램이 값을 보고 동작합니다. 새로 더한 코드는 개발이 반영된 뒤에 쓰입니다.'

// ---- 코드 고치기 ----
const editing = ref(null) // { code, name, description, extras[3], enabled, tone, was }
const openEdit = (c) => (editing.value = { code: c.code, name: c.name, description: c.description, extras: [...c.extras], enabled: c.enabled, tone: c.tone || '', was: c })
const changed = computed(() => {
  const e = editing.value
  return !!e && (e.name.trim() !== e.was.name || e.description.trim() !== e.was.description || e.enabled !== e.was.enabled || e.tone !== (e.was.tone || '') || e.extras.some((v, i) => v.trim() !== e.was.extras[i]))
})
function saveEdit() {
  const e = editing.value
  run(
    () => codeApi.updateCode(sel.value.groupCode, e.code, { name: e.name, description: e.description, extras: e.extras, ...(e.enabled !== e.was.enabled && { enabled: e.enabled }), ...(e.tone !== (e.was.tone || '') && { tone: e.tone || null }) }),
    (g) => {
      put(g)
      ui.toast(`${e.name.trim()} 코드를 저장했습니다.`, 'ok')
      editing.value = null
    },
  )
}

// ---- 코드 추가 ----
const CODE_RE = /^[A-Z0-9][A-Z0-9_]{0,29}$/
const adding = ref(null) // { name, code, description, extras[3], tone }
const openAdd = () => (adding.value = { name: '', code: '', description: '', extras: ['', '', ''], tone: '' })
const codeError = computed(() => {
  const code = adding.value?.code
  if (!code) return ''
  if (!CODE_RE.test(code)) return '영문 대문자나 숫자로 시작하고 영문 대문자 · 숫자 · 밑줄(_)만 쓸 수 있습니다.'
  return sel.value.codes.some((c) => c.code === code) ? '같은 코드 값이 이 그룹에 이미 있습니다.' : ''
})
const addReady = computed(() => !!adding.value && !!adding.value.name.trim() && !!adding.value.code && !codeError.value)
function add() {
  const a = adding.value
  run(
    () => codeApi.addCode(sel.value.groupCode, { ...a, tone: toneAllowed.value && a.tone ? a.tone : null }),
    (g) => {
      put(g)
      ui.toast(`${a.name.trim()} 코드를 추가했습니다.`, 'ok')
      adding.value = null
    },
  )
}
</script>

<template>
  <div class="space-y-4">
    <AdminHead tab="codes">
      <template #actions>
        <button class="btn btn-primary" :disabled="failed || !loaded" @click="openGroup"><FolderPlus :size="16" />그룹 추가</button>
      </template>
    </AdminHead>

    <dl v-if="!failed" class="flex flex-wrap gap-y-1">
      <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0">
        <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
        <dd class="text-[1.05rem] font-bold tabular-nums">{{ s.value }}개</dd>
      </div>
    </dl>

    <section v-if="failed" class="card">
      <LoadFailed title="코드를 불러오지 못했습니다" @retry="first" />
    </section>

    <div v-else class="grid items-start gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      <!-- 왼쪽: 코드 그룹(마스터) -->
      <section class="card" aria-label="코드 그룹">
        <div class="flex items-center gap-2 border-b border-line px-3 py-2.5">
          <SearchBox v-model="q" placeholder="그룹 또는 코드 이름" />
          <span class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ shown.length }}개</span>
        </div>
        <ul v-if="shown.length" ref="groupList" class="max-h-[calc(100vh-281px)] min-h-[240px] overflow-y-auto overscroll-contain">
          <li v-for="g in shown" :key="g.groupCode" class="border-b border-line last:border-0">
            <button type="button" class="flex w-full items-center gap-2 px-4 py-2.5 text-left" :class="sel?.groupCode === g.groupCode ? 'bg-brand-soft/40' : 'hover:bg-sunken/70'" :aria-current="sel?.groupCode === g.groupCode ? 'true' : undefined" @click="pick(g)">
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold">{{ g.name }}</span>
                <span class="block truncate text-[0.82rem] tabular-nums text-faint">코드 {{ g.codes.length }}개 · {{ g.groupCode }}</span>
              </span>
              <ChevronRight :size="17" class="shrink-0" :class="sel?.groupCode === g.groupCode ? 'text-brand' : 'text-faint'" />
            </button>
          </li>
        </ul>
        <template v-else-if="loaded">
          <EmptyState v-if="groups.length" title="찾는 코드 그룹이 없습니다" hint="검색어를 바꿔 보세요.">
            <template #icon><ListTree :size="22" /></template>
          </EmptyState>
          <EmptyState v-else title="등록된 코드 그룹이 없습니다" hint="그룹 추가를 눌러 코드 그룹을 넣어 주세요.">
            <template #icon><ListTree :size="22" /></template>
          </EmptyState>
        </template>
      </section>

      <!-- 오른쪽: 고른 그룹의 코드(서브) -->
      <section v-if="sel" class="card" :aria-label="`${sel.name}의 코드`">
        <header class="flex items-start justify-between gap-3 border-b border-line px-4 py-3">
          <div class="min-w-0">
            <h2 class="h-sec flex items-center gap-2">{{ sel.name }}<span class="text-[0.82rem] font-medium tabular-nums text-faint">{{ sel.groupCode }}</span></h2>
            <p class="mt-0.5 text-[0.88rem] leading-snug" :class="sel.description ? 'text-sub' : 'text-faint'">{{ sel.description || '설명 없음' }}</p>
            <p v-if="sel.programUsed === 'Y'" class="mt-1.5 border-l-2 border-warn pl-2.5 text-[0.84rem] leading-snug text-sub">{{ PROGRAM_NOTE }}</p>
          </div>
          <button class="btn btn-sm shrink-0" @click="openAdd"><Plus :size="15" />코드 추가</button>
        </header>

        <template v-if="sel.codes.length">
          <table class="w-full table-fixed">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[92px] whitespace-nowrap pl-4">순서</th>
                <th class="th w-[250px] whitespace-nowrap">이름</th>
                <th class="th whitespace-nowrap">설명 · 추가 내용</th>
                <th class="th w-[60px] whitespace-nowrap">사용</th>
                <th class="th w-11" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="(c, i) in sel.codes" :key="c.code" class="row-line cursor-pointer" tabindex="0" title="눌러서 고치기" @click="openEdit(c)" @keydown.enter.self="openEdit(c)">
                <td class="td pl-2.5">
                  <span class="flex">
                    <button type="button" class="btn btn-ghost btn-icon btn-sm" :disabled="i === 0 || saving" :aria-label="`${c.name} 위로`" title="위로" @click.stop="move(i, -1)"><ChevronUp :size="16" /></button>
                    <button type="button" class="btn btn-ghost btn-icon btn-sm" :disabled="i === sel.codes.length - 1 || saving" :aria-label="`${c.name} 아래로`" title="아래로" @click.stop="move(i, 1)"><ChevronDown :size="16" /></button>
                  </span>
                </td>
                <td class="td" :class="c.enabled ? '' : 'opacity-60'">
                  <span class="block truncate font-semibold" :title="c.name">{{ c.name }}</span>
                  <span class="block truncate text-[0.82rem] tabular-nums text-faint" :title="c.code">{{ c.code }}</span>
                </td>
                <td class="td text-[0.88rem] leading-snug">
                  <span v-if="c.description" class="line-clamp-2 text-sub" :title="c.description">{{ c.description }}</span>
                  <span v-else class="block text-faint">설명 없음</span>
                  <template v-for="k in EXTRA" :key="k"><span v-if="c.extras[k]" class="block truncate text-[0.82rem] text-faint" :title="c.extras[k]"><span class="font-semibold">추가 내용 {{ k + 1 }}</span> {{ c.extras[k] }}</span></template>
                </td>
                <td class="td"><YnBadge :value="c.enabled" /></td>
                <td class="td text-faint"><ChevronRight :size="17" /></td>
              </tr>
            </tbody>
          </table>
          <p class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">코드를 누르면 이름과 설명, {{ toneAllowed ? '배지 색, ' : '' }}추가 내용, 사용 여부를 고칠 수 있습니다. 고친 이름 · 순서는 다른 화면에도 바로 보입니다. 쓰지 않는 코드는 지우지 않고 사용을 끕니다. 사용을 끄면 새로 고를 수 없고, 이미 저장된 값의 이름은 그대로 보입니다.</p>
        </template>
        <EmptyState v-else title="등록된 코드가 없습니다" hint="위의 코드 추가를 눌러 이 그룹의 코드를 넣어 주세요.">
          <template #icon><ListTree :size="22" /></template>
        </EmptyState>
      </section>
    </div>

    <!-- 코드 그룹 추가 -->
    <Modal v-if="newGroup" title="코드 그룹 추가" @close="newGroup = null">
      <div class="space-y-3">
        <div>
          <label class="label mb-1 block" for="group-new-name">그룹 이름</label>
          <input id="group-new-name" v-model="newGroup.name" class="input" maxlength="100" autocomplete="off" placeholder="예: 면접 장소" />
          <p class="mt-1 text-[0.82rem] leading-snug" :class="groupNameError ? 'text-bad' : 'text-faint'">{{ groupNameError || '목록에 보이는 이름입니다. 다른 그룹과 겹치지 않아야 합니다.' }}</p>
        </div>
        <div>
          <label class="label mb-1 block" for="group-new-code">그룹 코드</label>
          <input id="group-new-code" :value="newGroup.groupCode" class="input tabular-nums" maxlength="30" autocomplete="off" spellcheck="false" placeholder="예: INTERVIEW_PLACE" @input="typeCode($event, newGroup, 'groupCode')" />
          <p class="mt-1 text-[0.82rem] leading-snug" :class="groupCodeError ? 'text-bad' : 'text-faint'">{{ groupCodeError || '이 그룹을 가리키는 값입니다. 영문 대문자 · 숫자 · 밑줄(_)로 적습니다. 추가한 뒤에는 바꾸지 못합니다.' }}</p>
        </div>
        <div>
          <label class="label mb-1 block" for="group-new-desc">설명</label>
          <textarea id="group-new-desc" v-model="newGroup.description" rows="3" class="input" maxlength="1000" placeholder="이 그룹을 어디에 쓰는지 적습니다" />
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">코드의 추가 내용 1 · 2 · 3에 무엇을 적는지도 여기에 적어 둡니다.</p>
        </div>
      </div>
      <p class="mt-3 text-[0.82rem] leading-snug text-faint">목록의 맨 아래에 들어갑니다. 추가한 뒤 코드 추가로 이 그룹의 코드를 넣습니다.</p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="newGroup = null">취소</button>
        <button class="btn btn-primary" :disabled="!groupReady || saving" @click="addGroup">{{ saving ? '추가하는 중…' : '추가' }}</button>
      </template>
    </Modal>

    <!-- 코드 고치기 -->
    <Modal v-if="editing" title="코드 고치기" @close="editing = null">
      <div class="min-w-0">
        <p class="text-[1.1rem] font-bold">{{ editing.was.name }}</p>
        <p class="text-[0.86rem] tabular-nums text-faint">{{ sel.name }} · {{ editing.code }}</p>
      </div>
      <div class="mt-4 space-y-3">
        <div>
          <label class="label mb-1 block" for="code-name">이름</label>
          <input id="code-name" v-model="editing.name" class="input" maxlength="100" autocomplete="off" />
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">화면에 보이는 이름입니다. 고치면 이미 저장된 값도 새 이름으로 보입니다.</p>
        </div>
        <div>
          <label class="label mb-1 block" for="code-desc">설명</label>
          <textarea id="code-desc" v-model="editing.description" rows="2" class="input" maxlength="1000" placeholder="이 코드가 어떤 때 쓰이는지 적습니다" />
        </div>
        <div v-if="toneAllowed">
          <label class="label mb-1 block" for="code-tone">배지 색</label>
          <div class="flex items-center gap-3">
            <select id="code-tone" v-model="editing.tone" class="input w-[200px]">
              <option v-for="t in toneChoices(editing.was.tone)" :key="t.code" :value="t.code">{{ t.name }}</option>
            </select>
            <span class="badge" :class="`tone-${toneName(editing.tone)}`" title="화면에 보이는 모양">{{ editing.name.trim() || editing.was.name }}</span>
          </div>
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">상태 배지의 점 색입니다. 색은 코드 그룹 "상태 배지 색"에서 고릅니다. 점 없음이면 글자만 보입니다.</p>
        </div>
        <div class="border-t border-line pt-3">
          <div class="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
            <template v-for="i in EXTRA" :key="i">
              <label class="text-[0.88rem] text-sub" :for="`code-extra-${i}`">추가 내용 {{ i + 1 }}</label>
              <input :id="`code-extra-${i}`" v-model="editing.extras[i]" class="input" maxlength="1000" autocomplete="off" />
            </template>
          </div>
          <p class="mt-1.5 text-[0.82rem] leading-snug text-faint">코드마다 더 적어 두는 내용입니다. 칸마다 무엇을 적는지는 그룹의 설명을 따릅니다. 쓰지 않는 칸은 비워 둡니다.</p>
        </div>
        <div class="flex items-center justify-between gap-3 border-t border-line pt-3">
          <div class="min-w-0">
            <p class="font-semibold">사용 여부</p>
            <p class="text-[0.82rem] leading-snug text-faint">끄면 새로 고를 수 없습니다. 이미 저장된 값의 이름은 그대로 보입니다.</p>
          </div>
          <ToggleSwitch v-model="editing.enabled" label="사용 여부" />
        </div>
      </div>
      <p class="mt-3 text-[0.82rem] leading-snug text-faint">코드 값({{ editing.code }})은 바꾸지 않습니다.</p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="editing = null">취소</button>
        <button class="btn btn-primary" :disabled="!changed || !editing.name.trim() || saving" @click="saveEdit">{{ saving ? '저장하는 중…' : '저장' }}</button>
      </template>
    </Modal>

    <!-- 코드 추가 -->
    <Modal v-if="adding" title="코드 추가" @close="adding = null">
      <div class="border-l-2 border-brand pl-3.5">
        <p class="font-semibold">{{ sel.name }}</p>
        <p class="text-[0.86rem] leading-snug text-sub">{{ sel.description || sel.groupCode }}</p>
      </div>
      <p v-if="sel.programUsed === 'Y'" class="mt-3 border-l-2 border-warn pl-3 text-[0.86rem] leading-snug text-sub">{{ PROGRAM_NOTE }}</p>
      <div class="mt-4 space-y-3">
        <div>
          <label class="label mb-1 block" for="code-new-name">이름</label>
          <input id="code-new-name" v-model="adding.name" class="input" maxlength="100" autocomplete="off" :placeholder="sel.codes[0] ? `예: ${sel.codes[0].name}` : ''" />
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">화면에서 고를 때 보이는 이름입니다. 이 그룹 안에서 겹치지 않아야 합니다.</p>
        </div>
        <div>
          <label class="label mb-1 block" for="code-new-code">코드 값</label>
          <input id="code-new-code" :value="adding.code" class="input tabular-nums" maxlength="30" autocomplete="off" spellcheck="false" :placeholder="sel.codes[0] ? `예: ${sel.codes[0].code}` : ''" @input="typeCode($event, adding, 'code')" />
          <p class="mt-1 text-[0.82rem] leading-snug" :class="codeError ? 'text-bad' : 'text-faint'">{{ codeError || '저장되는 값입니다. 영문 대문자 · 숫자 · 밑줄(_)로 적습니다. 추가한 뒤에는 바꾸지 못합니다.' }}</p>
        </div>
        <div>
          <label class="label mb-1 block" for="code-new-desc">설명</label>
          <textarea id="code-new-desc" v-model="adding.description" rows="2" class="input" maxlength="1000" placeholder="이 코드가 어떤 때 쓰이는지 적습니다" />
        </div>
        <div v-if="toneAllowed">
          <label class="label mb-1 block" for="code-new-tone">배지 색</label>
          <div class="flex items-center gap-3">
            <select id="code-new-tone" v-model="adding.tone" class="input w-[200px]">
              <option v-for="t in toneChoices()" :key="t.code" :value="t.code">{{ t.name }}</option>
            </select>
            <span class="badge" :class="`tone-${toneName(adding.tone)}`" title="화면에 보이는 모양">{{ adding.name.trim() || '이름' }}</span>
          </div>
          <p class="mt-1 text-[0.82rem] leading-snug text-faint">상태 배지의 점 색입니다. 색은 코드 그룹 "상태 배지 색"에서 고릅니다. 점 없음이면 글자만 보입니다.</p>
        </div>
        <div class="border-t border-line pt-3">
          <div class="grid grid-cols-[84px_minmax(0,1fr)] items-center gap-x-3 gap-y-2">
            <template v-for="i in EXTRA" :key="i">
              <label class="text-[0.88rem] text-sub" :for="`code-new-extra-${i}`">추가 내용 {{ i + 1 }}</label>
              <input :id="`code-new-extra-${i}`" v-model="adding.extras[i]" class="input" maxlength="1000" autocomplete="off" />
            </template>
          </div>
          <p class="mt-1.5 text-[0.82rem] leading-snug text-faint">코드마다 더 적어 두는 내용입니다. 칸마다 무엇을 적는지는 그룹의 설명을 따릅니다. 쓰지 않는 칸은 비워 둡니다.</p>
        </div>
      </div>
      <template #footer>
        <button class="btn" :disabled="saving" @click="adding = null">취소</button>
        <button class="btn btn-primary" :disabled="!addReady || saving" @click="add">{{ saving ? '추가하는 중…' : '추가' }}</button>
      </template>
    </Modal>
  </div>
</template>
