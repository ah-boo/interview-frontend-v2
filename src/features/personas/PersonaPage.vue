<script setup>
// 페르소나(관리자 전용): 질문의 말투와 접근 방식을 정하는 페르소나를 보고, 쓰는 것을 켜고 끄고, 더하거나 고친다.
// 가져온 곳: 개발팀 interview-frontend 의 features/admin/PersonaPage.vue + 기존 목업(interview-mockup-2026-w53.html)의 "페르소나" 메뉴.
// 바꾼 것:
//   - 시스템 관리의 탭이 아니라 따로 된 메뉴다(기존 목업과 같다). 그래서 탭 줄이 없다.
//   - 추천을 뺐다: 개발팀 원본의 "추천" 스위치 · "면접관에게 추천되는 순서" 카드, 기존 목업의 "추천하는 에이전트" 열 · "에이전트별 추천 페르소나" 카드.
//     새 목업의 에이전트에는 추천 페르소나가 없고, 4차 미팅에서 한 면접에 여러 페르소나를 쓰는 안을 검토 중이다(정해지면 넣는다).
//   - "어울리는 때"는 설명 아래 한 줄로 보여 준다(원본은 추천 카드에서 보여 주던 값).
//   - 평가 기능을 뺐으므로 "평가 항목"이라고 쓰지 않는다 → "리포트 항목".
//   - 팝업의 "질문 유형" · "꼬리질문 유형"은 우리 용어 "질문 유형"(에이전트의 질문 종류)과 겹쳐 "질문 방식" · "꼬리 질문 방식"으로 적는다. 값 이름(questionType, followUpType)은 명세 그대로다.
//   - 단추 이름을 다른 화면과 맞췄다: "페르소나 더하기" → "페르소나 추가", 팝업 "더하기 / 고치기" → "추가 / 저장".
// [디자인 시안 2026-11-29] 페르소나 이름을 줄에서 가장 또렷하게 하고 설명을 읽기 편한 줄 길이로 묶었다. 꺼 둔 줄은 글만 흐리게 하고 "사용 안 함"을 글자로 적었다(스위치와 단추는 또렷하게). "지키는 것"은 카드와 회색 면을 빼고 선으로 나눈 목록으로 바꿨다. 동작과 데이터는 그대로다.
// 2026-11-29 사용자 지시: 목록을 읽지 못했으면 "페르소나가 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
// API 명세 2.12(api/index.js 의 personaApi).
import { computed, onMounted, ref } from 'vue'
import { Drama, Info, Pencil, Plus, Trash2 } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import Modal from '@/components/Modal.vue'
import { personaApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'

const ui = useUi()
const personas = ref([])
const loaded = ref(false)
const failed = ref(false) // 목록을 읽지 못했다
const busy = ref(null) // 바꾸는 중인 페르소나 id

const enabled = computed(() => personas.value.filter((p) => p.enabled))

async function load() {
  personas.value = (await personaApi.list()).items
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

async function setEnabled(p, v) {
  busy.value = p.id
  try {
    await personaApi.update(p.id, { enabled: v })
    await load()
    ui.toast(v ? `‘${p.name}’ 사용을 켰습니다.` : `‘${p.name}’ 사용을 껐습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = null
  }
}

// ---- 추가 · 수정 · 지우기 ----
const TONES = [
  { key: 'brand', label: '파랑' },
  { key: 'ok', label: '초록' },
  { key: 'warn', label: '주황' },
  { key: 'bad', label: '빨강' },
  { key: 'neutral', label: '회색' },
]
const EMPTY = { name: '', description: '', questionType: '', followUpType: '', fit: '', guard: '', tone: 'brand' }
const form = ref(null) // 열려 있는 팝업의 값. id 가 있으면 수정
const removing = ref(null)
const saving = ref(false)
const canSave = computed(() => form.value && ['name', 'description', 'questionType', 'followUpType'].every((k) => (form.value[k] || '').trim()))

const openNew = () => (form.value = { ...EMPTY })
const openEdit = (p) => (form.value = { id: p.id, name: p.name || '', description: p.description || '', questionType: p.questionType || '', followUpType: p.followUpType || '', fit: p.fit || '', guard: p.guard || '', tone: p.tone || 'neutral' })
async function save() {
  if (!canSave.value || saving.value) return
  saving.value = true
  try {
    const { id, ...body } = form.value
    if (id) await personaApi.update(id, body)
    else await personaApi.create(body)
    await load()
    ui.toast(id ? '페르소나를 저장했습니다.' : '페르소나를 추가했습니다.', 'ok')
    form.value = null
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}
async function remove() {
  const p = removing.value
  saving.value = true
  try {
    await personaApi.remove(p.id)
    removing.value = null
    await load()
    ui.toast(`‘${p.name}’ 페르소나를 지웠습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="h-page">페르소나</h1>
        <p class="text-[0.9rem] text-sub">질문의 말투와 접근 방식을 정하는 면접 페르소나입니다. 꺼 둔 페르소나는 면접에서 고를 수 없습니다</p>
      </div>
      <button class="btn btn-primary" @click="openNew"><Plus :size="16" />페르소나 추가</button>
    </div>

    <div class="grid items-start gap-x-8 gap-y-7 min-[1400px]:grid-cols-[minmax(0,1fr)_360px]">
      <section class="card min-w-0">
        <header class="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
          <h2 class="h-sec">페르소나</h2>
          <span class="text-[0.86rem] tabular-nums text-faint">사용 {{ enabled.length }} / {{ personas.length }}개</span>
        </header>
        <table v-if="personas.length" class="w-full">
          <thead>
            <tr class="border-b border-line">
              <th class="th whitespace-nowrap pl-4">페르소나</th>
              <th class="th w-[140px] whitespace-nowrap">질문</th>
              <th class="th w-[150px] whitespace-nowrap">꼬리 질문</th>
              <th class="th w-[64px] whitespace-nowrap">사용</th>
              <th class="th w-[84px]" />
            </tr>
          </thead>
          <tbody>
            <!-- 꺼 둔 페르소나는 글만 흐리게 한다(스위치와 단추는 그대로 또렷하게: 다시 켜는 곳이므로) -->
            <tr v-for="p in personas" :key="p.id" class="row-line">
              <td class="td py-3 pl-4 align-top" :class="p.enabled ? '' : 'opacity-60'">
                <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span class="badge h-6 text-[0.93rem] font-semibold text-ink" :class="`tone-${p.tone === 'neutral' ? 'idle' : p.tone}`">{{ p.name }}</span>
                  <span v-if="p.custom" class="text-[0.78rem] font-semibold text-faint">직접 만든 것</span>
                  <span v-if="!p.enabled" class="text-[0.78rem] font-semibold text-faint">사용 안 함</span>
                </span>
                <p class="mt-1.5 max-w-[68ch] text-[0.88rem] leading-snug text-sub">{{ p.description }}</p>
                <p v-if="p.fit" class="mt-0.5 max-w-[68ch] text-[0.82rem] leading-snug text-faint">어울리는 때: {{ p.fit }}</p>
              </td>
              <td class="td whitespace-nowrap py-3 align-top text-[0.9rem]" :class="p.enabled ? '' : 'opacity-60'">{{ p.questionType }}</td>
              <td class="td whitespace-nowrap py-3 align-top text-[0.9rem]" :class="p.enabled ? '' : 'opacity-60'">{{ p.followUpType }}</td>
              <td class="td"><ToggleSwitch :model-value="p.enabled" :label="`${p.name} 사용`" :disabled="busy === p.id" @update:model-value="(v) => setEnabled(p, v)" /></td>
              <td class="td whitespace-nowrap text-right">
                <button class="btn btn-ghost btn-icon btn-sm" :aria-label="`${p.name} 고치기`" title="고치기" @click="openEdit(p)"><Pencil :size="15" /></button>
                <button v-if="p.custom" class="btn btn-ghost btn-icon btn-sm" :aria-label="`${p.name} 지우기`" title="지우기" @click="removing = p"><Trash2 :size="15" /></button>
              </td>
            </tr>
          </tbody>
        </table>
        <LoadFailed v-else-if="failed" title="페르소나 목록을 불러오지 못했습니다" @retry="first" />
        <EmptyState v-else-if="loaded" title="페르소나가 없습니다" hint="페르소나 추가를 눌러 만들어 주세요.">
          <template #icon><Drama :size="22" /></template>
        </EmptyState>
        <p v-if="personas.length" class="border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">기본 페르소나는 지울 수 없고 사용을 끌 수 있습니다. 직접 만든 페르소나는 지울 수 있습니다. 페르소나는 하나 이상 사용해야 합니다.</p>
      </section>

      <section>
        <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
          <h2 class="h-sec">페르소나마다 지키는 것</h2>
          <span class="text-[0.86rem] tabular-nums text-faint">사용 중 {{ enabled.length }}개</span>
        </header>
        <div class="space-y-3 pt-3">
          <p class="max-w-[70ch] text-[0.86rem] leading-relaxed text-sub">사용 중인 페르소나가 질문을 바꿀 때 지키는 것입니다. 수정 팝업의 ‘지키는 것’에서 고칩니다.</p>
          <ul class="max-w-[70ch] divide-y divide-line text-[0.88rem]">
            <li v-for="p in enabled" :key="p.id" class="py-2 leading-snug">
              <b class="font-semibold">{{ p.name }}</b>
              <span v-if="p.guard" class="block text-sub">{{ p.guard }}</span>
              <span v-else class="block text-faint">적지 않음</span>
            </li>
          </ul>
          <p class="flex gap-2 text-[0.78rem] leading-snug text-faint">
            <Info :size="14" class="mt-0.5 shrink-0" />
            <span>페르소나는 질문의 표현만 바꿉니다. 금지 질문 검사와 리포트 항목은 모든 페르소나에서 같습니다.</span>
          </p>
        </div>
      </section>
    </div>

    <!-- 추가 · 수정 -->
    <Modal v-if="form" :title="form.id ? '페르소나 수정' : '페르소나 추가'" wide @close="form = null">
      <form class="grid gap-3 sm:grid-cols-2" @submit.prevent="save">
        <label class="block sm:col-span-2">
          <span class="label mb-1 block">이름</span>
          <input v-model="form.name" class="input" maxlength="20" placeholder="예: 사례 검증형" />
        </label>
        <label class="block sm:col-span-2">
          <span class="label mb-1 block">어떻게 묻는가</span>
          <textarea v-model="form.description" rows="2" class="input" maxlength="120" placeholder="예: 실제 사례를 하나 고르게 하고 그 사례만 끝까지 묻습니다." />
          <span class="mt-1 block text-[0.82rem] leading-snug text-faint">면접위원에게 보이는 한두 문장 설명입니다.</span>
        </label>
        <label class="block">
          <span class="label mb-1 block">질문 방식</span>
          <input v-model="form.questionType" class="input" maxlength="20" placeholder="예: 사례 선택 질문" />
        </label>
        <label class="block">
          <span class="label mb-1 block">꼬리 질문 방식</span>
          <input v-model="form.followUpType" class="input" maxlength="20" placeholder="예: 같은 사례 심화" />
        </label>
        <label class="block sm:col-span-2">
          <span class="label mb-1 block">어울리는 때 <span class="font-medium">(선택)</span></span>
          <input v-model="form.fit" class="input" maxlength="60" placeholder="예: 경험이 많아 이야기가 넓게 퍼지는 지원자를 만날 때" />
        </label>
        <label class="block sm:col-span-2">
          <span class="label mb-1 block">지키는 것 <span class="font-medium">(선택)</span></span>
          <input v-model="form.guard" class="input" maxlength="80" placeholder="예: 고른 사례 밖의 일은 묻지 않습니다." />
        </label>
        <div class="sm:col-span-2">
          <span class="label mb-1 block">표시 색</span>
          <div class="flex flex-wrap gap-1.5" role="radiogroup" aria-label="표시 색">
            <button v-for="t in TONES" :key="t.key" type="button" class="badge h-7 cursor-pointer px-2.5" :class="[`tone-${t.key}`, form.tone === t.key ? 'ring-2 ring-brand' : '']" role="radio" :aria-checked="form.tone === t.key" @click="form.tone = t.key">{{ t.label }}</button>
          </div>
        </div>
      </form>
      <p class="mt-3 flex gap-2 text-[0.82rem] leading-snug text-sub">
        <Info :size="15" class="mt-0.5 shrink-0 text-faint" />
        <span>페르소나는 질문의 표현만 바꿉니다. 여기에 무엇을 적어도 금지 질문 검사와 리포트 항목은 그대로 적용됩니다.</span>
      </p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="form = null">취소</button>
        <button class="btn btn-primary" :disabled="!canSave || saving" :title="canSave ? '' : '이름, 어떻게 묻는가, 질문 방식, 꼬리 질문 방식을 적어 주세요'" @click="save">{{ saving ? '저장하는 중…' : form.id ? '저장' : '추가' }}</button>
      </template>
    </Modal>

    <Modal v-if="removing" title="페르소나 지우기" @close="removing = null">
      <p class="font-semibold">‘{{ removing.name }}’ 페르소나를 지울까요?</p>
      <p class="mt-1 leading-relaxed text-sub">페르소나 목록에서 빠지고 되돌릴 수 없습니다.</p>
      <template #footer>
        <button class="btn" :disabled="saving" @click="removing = null">취소</button>
        <button class="btn btn-danger" :disabled="saving" @click="remove">지우기</button>
      </template>
    </Modal>
  </div>
</template>
