<script setup>
// 질문 스타일 추가 · 수정 팝업.
// 가져온 곳: 참고 목업(dsinterview_mockup.html 12/2판)의 질문 스타일 편집(psForm). 2026-12-02 사용자 지시 "참고 목업의 기능을 그대로 가져오고 디자인만 우리 쪽".
// 기능은 참고 목업 그대로: 사용 · 견본에서 시작하기(새로 만들 때만, 빈 칸만 채움) · 질문 스타일 이름* · 설명* · 면접 스타일*(형용사만 적으면 안내) · 질문 길이
//   · 꼬리 질문 가이드 · 이 질문 스타일만의 지침 · 미리보기(질문 유형 하나로 원래 질문 → 바꾼 질문 → 예시 답변 → 꼬리 질문) · 삭제(되돌릴 수 없다고 묻는다).
// 모양은 우리 것: 참고 목업은 목록 안에서 펼쳐 고치지만, 우리는 넓은 팝업(왼쪽 입력 · 오른쪽 세로선으로 나눈 미리보기. QuestionTypeDialog.vue 와 같은 구성)으로 그린다.
//   필수 칸을 다 채우기 전에는 저장 단추가 꺼진다(우리 다른 팝업과 같다). 저장하지 않은 변경이 있으면 닫기 전에 묻는다(lib/unsaved.js).
// 바꾼 낱말: "면접관 유형에서 시작하기" → "견본에서 시작하기", "LLM" → "AI".
// 2026-12-04 사용자 지시 "배지색을 코드값으로 관리하고 선택하는 화면을 만들자": 기본 정보에 "배지 색"(필수)을 더했다. 고를 수 있는 색은 고정 목록이다(2026-12-15. 백엔드 enum BadgeColor).
//   색은 점 견본으로 나란히 놓고 하나를 고른다. 새로 만들 때는 서버가 알려 준 다음 차례 색을 미리 골라 둔다. 지금 색이 목록에 없으면 그 색을 맨 뒤에 "사용 안 함"으로
//   함께 보이고, 그대로 두면 그 색으로 저장된다(다른 색으로 바꾸면 다시 고를 수 없다).
import { computed, onMounted, ref } from 'vue'
import { CircleCheckBig, CircleOff, Trash2 } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import ToggleSwitch from '@/components/ToggleSwitch.vue'
import { personaApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { QUESTION_LENGTH, codeOptions } from '@/lib/labels.js'
import { badgeColorName, badgeStyle, toneVars } from '@/lib/badge-colors.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'
import { PERSONA_EXAMPLES, PERSONA_PRESETS, personaSample, styleIsWeak } from './persona-examples.js'

const props = defineProps({
  persona: { type: Object, default: null }, // 없으면 새로 만들기
})
const emit = defineEmits(['close', 'saved'])
const ui = useUi()

const isNew = !props.persona
const p = props.persona
const form = ref(
  p
    ? { name: p.name || '', description: p.description || '', tone: p.tone || '', interviewStyle: p.interviewStyle || '', questionLength: p.questionLength || 'MEDIUM', followUpGuide: p.followUpGuide || '', guard: p.guard || '', enabled: p.enabled !== false }
    : { name: '', description: '', tone: '', interviewStyle: '', questionLength: 'MEDIUM', followUpGuide: '', guard: '', enabled: true },
)
const busy = ref(false)
const confirmDelete = ref(false)

let initial = JSON.stringify(form.value)
const guard = useUnsavedGuard(computed(() => JSON.stringify(form.value) !== initial))

// 배지 색: 고를 수 있는 색(고정 목록. 2026-12-15)을 서버에서 받는다
const colors = ref([])
const colorsState = ref('loading') // loading · ok · failed
// 고를 수 있는 색 + 목록에 없는 지금 색(고칠 때만, 맨 뒤)
const choices = computed(() => (!isNew && p.tone && !colors.value.some((c) => c.code === p.tone) ? [...colors.value, { code: p.tone, name: badgeColorName(p.tone), off: true }] : colors.value))
// 색의 모양: 방금 받은 목록에서 먼저 찾고, 없으면 화면의 고정 목록(lib/badge-colors.js)에서 찾는다
const styleOf = (code) => {
  const c = colors.value.find((x) => x.code === code)
  return c ? toneVars(c.light, c.dark) : badgeStyle(code)
}
const toneOk = computed(() => choices.value.some((c) => c.code === form.value.tone))
async function loadColors() {
  colorsState.value = 'loading'
  try {
    const r = await personaApi.badgeColors()
    colors.value = r.items
    // 새로 만들 때는 다음 차례 색을 미리 고른다. 미리 고른 것은 "고친 것"으로 치지 않는다
    if (isNew && !form.value.tone && r.next) {
      form.value.tone = r.next
      initial = JSON.stringify(form.value)
    }
    colorsState.value = 'ok'
  } catch (e) {
    colorsState.value = 'failed'
    ui.fail(e)
  }
}
onMounted(loadColors)
const close = () => !busy.value && guard.ask(() => emit('close'))

// 질문 길이: lib/labels.js 의 이름 · 순서를 따른다
const LENGTHS = computed(() => codeOptions(QUESTION_LENGTH, { keys: ['SHORT', 'MEDIUM', 'LONG'] }))
const ok = computed(() => ['name', 'description', 'interviewStyle'].every((k) => form.value[k].trim()) && toneOk.value)
// 주 단추는 꺼 두지 않는다(2026-12-19 검토. 시즌 등록과 같게): 누르면 비어 있는 칸을 단추 옆에 적고 첫 칸으로 초점을 옮긴다
const REQUIRED = [['name', '질문 스타일 이름', 'ps-name'], ['description', '설명', 'ps-desc'], ['interviewStyle', '면접 스타일', 'ps-style']]
const tried = ref(false)
const missing = computed(() => [...REQUIRED.filter(([k]) => !form.value[k].trim()).map(([, label]) => label), ...(toneOk.value ? [] : ['배지 색'])])
const weak = computed(() => styleIsWeak(form.value.interviewStyle))

// 견본에서 시작하기: 참고 목업 그대로 빈 칸만 채우고(면접 스타일 · 꼬리 질문 가이드 · 지침), 질문 길이는 견본 값으로 바꾼다
function usePreset(x) {
  const f = form.value
  f.questionLength = x.questionLength
  if (!f.interviewStyle.trim()) f.interviewStyle = x.interviewStyle
  if (!f.followUpGuide.trim()) f.followUpGuide = x.followUpGuide
  if (!f.guard.trim()) f.guard = x.guard
  ui.toast(`‘${x.name}’ 견본으로 빈 칸을 채웠습니다. 상황에 맞게 고쳐 주세요.`, 'ok')
}

// 미리보기
const exampleKeys = Object.keys(PERSONA_EXAMPLES)
const pv = ref(exampleKeys[0])
const ex = computed(() => PERSONA_EXAMPLES[pv.value])
const sample = computed(() => personaSample(form.value, pv.value))

async function save() {
  if (busy.value) return
  if (!ok.value) {
    tried.value = true
    const first = REQUIRED.find(([k]) => !form.value[k].trim())
    if (first) document.getElementById(first[2])?.focus()
    return
  }
  busy.value = true
  try {
    // 고칠 때는 읽은 때의 updatedAt 을 함께 보내 그 사이 다른 사람이 고쳤는지 본다(409 PERSONA_CHANGED. 2026-12-15)
    const saved = isNew ? await personaApi.create(form.value) : await personaApi.update(p.id, { ...form.value, updatedAt: p.updatedAt })
    const name = saved?.name || form.value.name.trim()
    // 사용 중이 이미 다섯이면 서버가 사용 안 함으로 저장한다(API 명세 2.12)
    if (form.value.enabled && saved && saved.enabled === false) {
      ui.toast(`사용 중인 질문 스타일이 다섯 개라 ‘${name}’은(는) 사용 안 함으로 ${isNew ? '추가' : '저장'}했습니다. 사용할 질문 스타일을 골라 사용 여부를 조정해 주세요.`, 'warn')
    } else ui.toast(isNew ? '질문 스타일을 추가했습니다.' : '질문 스타일을 저장했습니다.', 'ok')
    guard.release()
    emit('saved')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
async function remove() {
  busy.value = true
  try {
    await personaApi.remove(p.id)
    ui.toast(`‘${p.name}’ 질문 스타일을 지웠습니다.`, 'ok')
    confirmDelete.value = false
    guard.release()
    emit('saved')
  } catch (e) {
    confirmDelete.value = false // 지우지 못했으면 묻는 창을 닫고 알림으로 까닭을 보인다
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal :title="isNew ? '질문 스타일 추가' : `질문 스타일 고치기 · ${p.name}`" max-width="1080px" @close="close">
    <p class="mb-3 text-[0.86rem] text-sub">이미 만든 질문을 지원자에게 어떻게 물을지 정합니다. 질문 유형의 의도는 바꾸지 않습니다.</p>
    <div class="grid items-start gap-x-6 gap-y-5 lg:grid-cols-[minmax(0,1fr)_340px]">
      <section class="min-w-0 space-y-6">
        <!-- 견본에서 시작하기(새로 만들 때만) -->
        <div v-if="isNew" class="border-l-2 border-brand pl-3.5">
          <p class="label">견본에서 시작하기</p>
          <div class="mt-2 flex flex-wrap gap-1.5">
            <button v-for="x in PERSONA_PRESETS" :key="x.key" type="button" class="btn btn-sm" :title="x.method" @click="usePreset(x)">{{ x.name }}</button>
          </div>
          <p class="mt-1.5 text-[0.82rem] leading-snug text-faint">고르면 그 견본의 면접 스타일, 꼬리 질문 가이드, 지침이 채워집니다. 비어 있는 칸만 채우고, 질문 길이는 견본 값으로 바뀝니다.</p>
        </div>

        <div>
          <h3 class="h-sec border-b border-line pb-2.5">기본 정보</h3>
          <div class="space-y-4 pt-3">
            <div>
              <label class="label mb-1 block" for="ps-name">질문 스타일 이름</label>
              <input id="ps-name" v-model="form.name" class="input" maxlength="20" autocomplete="off" placeholder="예: 협업 검증형" />
            </div>
            <div>
              <label class="label mb-1 block" for="ps-desc">설명</label>
              <input id="ps-desc" v-model="form.description" class="input" maxlength="120" autocomplete="off" placeholder="예: 팀 안에서 갈등을 어떻게 다뤘는지 구체적으로 확인합니다" />
              <p class="mt-1 text-[0.82rem] leading-snug text-faint">면접위원이 질문 스타일을 고를 때 보는 문장입니다.</p>
            </div>
            <div>
              <p id="ps-tone" class="label mb-1">배지 색</p>
              <LoadFailed v-if="colorsState === 'failed'" title="배지 색을 불러오지 못했습니다" hint="" @retry="loadColors" />
              <p v-else-if="colorsState === 'loading'" class="py-1.5 text-[0.86rem] text-faint">색을 불러오는 중…</p>
              <div v-else class="flex flex-wrap gap-1.5" role="radiogroup" aria-labelledby="ps-tone">
                <button
                  v-for="c in choices"
                  :key="c.code"
                  type="button"
                  role="radio"
                  :aria-checked="form.tone === c.code"
                  class="badge tone-code h-8 cursor-pointer px-2.5 text-[0.86rem] transition-colors"
                  :class="form.tone === c.code ? 'border-brand text-ink ring-2 ring-brand/15' : 'hover:bg-sunken'"
                  :style="styleOf(c.code)"
                  @click="form.tone = c.code"
                >
                  {{ c.name }}<span v-if="c.off" class="font-normal text-faint">· 목록에 없음</span>
                </button>
              </div>
              <p v-if="colorsState === 'ok' && choices.some((c) => c.off)" class="mt-1.5 text-[0.82rem] leading-snug text-faint">지금 색({{ badgeColorName(p.tone) }})은 지금 고를 수 있는 색이 아닙니다. 그대로 두면 이 색으로 남고, 다른 색으로 바꾸면 다시 고를 수 없습니다.</p>
              <p v-if="colorsState === 'ok'" class="mt-1.5 flex flex-wrap items-center gap-1.5 text-[0.82rem] leading-snug text-faint">
                목록과 면접위원 화면에 이렇게 보입니다.
                <span class="badge tone-code h-6 text-[0.86rem] font-semibold text-ink" :style="styleOf(form.tone)">{{ form.name.trim() || '질문 스타일 이름' }}</span>
              </p>
            </div>
          </div>
        </div>

        <div>
          <h3 class="h-sec border-b border-line pb-2.5">질문을 바꾸는 방식</h3>
          <div class="space-y-4 pt-3">
            <div>
              <label class="label mb-1 block" for="ps-style">면접 스타일</label>
              <textarea id="ps-style" v-model="form.interviewStyle" class="input" rows="3" placeholder="예: 협업 경험을 묻고, 본인이 한 일과 팀이 한 일을 구분해 다시 묻는다" />
              <p v-if="weak" class="mt-1.5 border-l-2 border-warn pl-3 text-[0.82rem] leading-snug text-warn">형용사만으로는 AI가 제각각 해석합니다. "~를 묻고, ~하면 ~를 다시 묻는다"처럼 행동으로 적어 주세요.</p>
              <p v-else class="mt-1 text-[0.82rem] leading-snug text-faint">AI에게 그대로 전달합니다. "~를 묻고, ~하면 ~를 다시 묻는다"처럼 행동으로 적으면 AI가 일관되게 따릅니다.</p>
            </div>
            <div class="max-w-[260px]">
              <label class="label mb-1 block" for="ps-len">질문 길이</label>
              <select id="ps-len" v-model="form.questionLength" class="input">
                <option v-for="l in LENGTHS" :key="l.value" :value="l.value">{{ l.label }}</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <h3 class="h-sec border-b border-line pb-2.5">꼬리 질문 가이드</h3>
          <div class="pt-3">
            <textarea v-model="form.followUpGuide" class="input" rows="4" aria-label="꼬리 질문 가이드" placeholder="답변이 모호하면 본인이 직접 한 행동을 다시 묻는다.&#10;성과가 과해 보이면 어떻게 측정했는지 묻는다.&#10;답변이 충분하면 다음 주제로 넘어간다." />
            <p class="mt-1 text-[0.82rem] leading-snug text-faint">지원자 답변을 듣고 꼬리 질문을 어떻게 이어 갈지 적습니다. "답변이 모호하면 ~", "성과가 과해 보이면 ~"처럼 경우를 나눠 적으면 AI가 더 정확히 따릅니다.</p>
          </div>
        </div>

        <div>
          <h3 class="h-sec border-b border-line pb-2.5">지침과 범위</h3>
          <div class="space-y-4 pt-3">
            <div>
              <label class="label mb-1 block" for="ps-guard">이 질문 스타일만의 지침<span class="ml-1 font-normal text-faint">(선택)</span></label>
              <textarea id="ps-guard" v-model="form.guard" class="input" rows="2" placeholder="예: 팀원 개인을 평가하게 하는 질문은 하지 않는다" />
            </div>
            <div class="flex items-start justify-between gap-3 border-t border-line pt-4">
              <div>
                <p class="label">이 질문 스타일 사용</p>
                <p class="mt-1 text-[0.82rem] leading-snug text-faint">끄면 면접위원 화면의 질문 스타일 목록에 보이지 않고, 이 질문 스타일로 질문을 바꿔 두지 않습니다. 사용 중인 질문 스타일은 다섯 개까지이고, 넘으면 사용 안 함으로 저장합니다.</p>
              </div>
              <ToggleSwitch v-model="form.enabled" label="이 질문 스타일 사용" />
            </div>
          </div>
        </div>
      </section>

      <!-- 미리보기 -->
      <section class="lg:sticky lg:top-0 lg:border-l lg:border-line lg:pl-6">
        <header class="flex items-center justify-between gap-2 border-b border-line pb-2">
          <h3 class="h-sec">미리보기</h3>
          <select v-model="pv" class="input h-8 w-auto py-0 text-[0.86rem]" aria-label="미리볼 질문 유형">
            <option v-for="k in exampleKeys" :key="k" :value="k">{{ k }}</option>
          </select>
        </header>
        <div class="space-y-3 pt-3">
          <div class="flex items-center gap-2 text-[0.95rem] font-semibold">
            <CircleCheckBig v-if="form.enabled" :size="17" class="text-ok" /><CircleOff v-else :size="17" class="text-faint" />{{ form.enabled ? '사용 중' : '사용 안 함' }}
          </div>
          <div>
            <p class="text-[0.78rem] font-semibold text-faint">질문 유형 기준으로 만든 원래 질문</p>
            <p class="mt-1 text-[0.88rem] leading-relaxed text-sub">{{ ex.original }}</p>
          </div>
          <div>
            <p class="text-[0.78rem] font-semibold text-faint">이 질문 스타일로 바꾼 질문</p>
            <p class="mt-1 border-l-2 border-brand pl-3 text-[0.9rem] leading-relaxed">{{ sample.main }}</p>
          </div>
          <div>
            <p class="text-[0.78rem] font-semibold text-faint">지원자 답변 (예시)</p>
            <p class="mt-1 rounded-md bg-sunken p-3 text-[0.88rem] leading-relaxed text-sub">{{ ex.answer }}</p>
          </div>
          <div>
            <p class="text-[0.78rem] font-semibold text-faint">꼬리 질문 · 꼬리 질문 가이드 적용</p>
            <p class="mt-1 border-l-2 border-brand pl-3 text-[0.9rem] leading-relaxed">{{ sample.follow }}</p>
          </div>
          <p class="text-[0.78rem] leading-snug text-faint">{{ sample.authored ? '직접 작성한 예시 질문입니다.' : '규칙으로 흉내 낸 목업 결과입니다.' }} 실제로는 면접위원이 이 질문 스타일을 고르면 AI가 원래 질문의 의도는 그대로 두고 묻는 방식만 바꿉니다.</p>
        </div>
      </section>
    </div>
    <template #footer>
      <button v-if="!isNew" type="button" class="btn btn-ghost mr-auto text-bad" :disabled="busy" @click="confirmDelete = true"><Trash2 :size="15" />질문 스타일 지우기</button>
      <p v-if="tried && !ok" class="self-center text-[0.84rem] text-bad" :class="isNew ? 'mr-auto' : ''" role="alert">아직 비어 있습니다: {{ missing.join(', ') }}</p>
      <button type="button" class="btn" :disabled="busy" @click="close">취소</button>
      <button type="button" class="btn btn-primary" :disabled="busy" @click="save">{{ busy ? '저장하는 중…' : isNew ? '질문 스타일 추가' : '저장' }}</button>
    </template>
  </Modal>
  <ConfirmDialog v-if="confirmDelete" title="질문 스타일을 지울까요?" confirm-label="지우기" danger :busy="busy" @confirm="remove" @cancel="confirmDelete = false">
    <p>‘{{ p.name }}’ 질문 스타일을 지웁니다. 지운 뒤에는 되돌릴 수 없습니다.</p>
    <p>이 질문 스타일의 말투로 바꾼 질문은 면접위원 화면의 질문 스타일 목록에서 더 이상 보이지 않습니다. 잠시 쓰지 않으려면 지우는 대신 사용을 꺼 주세요.</p>
  </ConfirmDialog>
  <UnsavedDialog :guard="guard" message="저장하지 않고 닫으면 고치던 내용이 사라집니다." />
</template>
