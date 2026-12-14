<script setup>
// 신입 > 채용 시즌 등록 팝업(2026-12-03 사용자 결정). 입력은 최소로: 연도와 상반기 · 하반기를 고르면 이름을 미리 채운다("2026년 하반기 신입 채용").
// 이름은 고칠 수 있다(필수, 60자까지, 지우지 않은 시즌과 겹치면 안 된다). 등록하면 그 시즌 화면으로 바로 간다(부모가 한다).
// 2026-12-14 사용자 결정("채용 시즌 등록 팝업에 유형을 등록할 수 있게" · "중복선택이 불가하게"): 유형을 하나 고른다
//   (신입 유형 OPEN · INTERN · SCHOLARSHIP. 코드 표 "유형"의 이름 · 순서 · 사용 여부를 따른다). 모양은 상반기 · 하반기와 같은 묶음 단추.
//   이름에 유형을 넣어 채운다("2027년 상반기 신입 공채 채용"). 같은 반기에 유형마다 시즌을 따로 만들기 때문이다. 처음 값은 첫 유형.
import { computed, ref, watch } from 'vue'
import { APPLICANT_TYPE, RECRUITMENT_HALF, codeOptions, labelOf } from '@/lib/labels.js'
import Modal from '@/components/Modal.vue'
import { seasonApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'

const props = defineProps({ names: { type: Array, default: () => [] } }) // 지금 있는 시즌 이름(겹치는지 미리 본다)
const emit = defineEmits(['created', 'close'])
const ui = useUi()

const thisYear = new Date().getFullYear()
const YEARS = [thisYear - 1, thisYear, thisYear + 1]
// 반기: 코드 표의 이름 · 순서 · 사용 여부를 따른다(2026-12-06 codes.md 0.1절). 값은 H1 · H2 로 고정(DB CHECK)
const HALVES = computed(() => codeOptions(RECRUITMENT_HALF, { keys: ['H1', 'H2'] }))
const year = ref(thisYear)
// 처음 값은 지금 달의 반기. 그 반기의 사용을 껐으면 켜진 반기 가운데 첫째(API 명세 16장: 사용을 끈 코드는 고르는 칸에서 빠진다)
const nowHalf = new Date().getMonth() < 6 ? 'H1' : 'H2'
const half = ref(HALVES.value.some((h) => h.value === nowHalf) ? nowHalf : HALVES.value[0]?.value || nowHalf)
// 신입 유형: 값은 고정(에이전트 · 지원자 표와 같은 값). 사용을 끈 유형은 나오지 않는다
const TYPES = computed(() => codeOptions(APPLICANT_TYPE, { keys: ['OPEN', 'INTERN', 'SCHOLARSHIP'] }))
const applicantType = ref(TYPES.value[0]?.value || '')
const suggest = computed(() => `${year.value}년 ${labelOf(RECRUITMENT_HALF, half.value)} 신입 ${applicantType.value ? `${labelOf(APPLICANT_TYPE, applicantType.value)} ` : ''}채용`)
const name = ref(suggest.value)
const touched = ref(false) // 이름을 직접 고쳤으면 연도 · 반기를 바꿔도 이름을 덮어쓰지 않는다
watch(suggest, (v) => !touched.value && (name.value = v))
const busy = ref(false)

const trimmed = computed(() => name.value.trim())
const taken = computed(() => props.names.includes(trimmed.value))
const error = computed(() => (!applicantType.value ? '유형을 골라 주세요.' : !trimmed.value ? '채용 시즌 이름을 적어 주세요.' : trimmed.value.length > 60 ? '60자까지 적을 수 있습니다.' : taken.value ? '이미 있는 채용 시즌 이름입니다.' : ''))

async function submit() {
  if (error.value || busy.value) return
  busy.value = true
  try {
    emit('created', await seasonApi.create({ name: trimmed.value, year: year.value, half: half.value, applicantType: applicantType.value }))
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal title="채용 시즌 등록" @close="emit('close')">
    <div class="space-y-4">
      <div class="grid grid-cols-[150px_minmax(0,1fr)] gap-3">
        <div>
          <label class="label mb-1 block" for="season-year">연도</label>
          <select id="season-year" v-model="year" class="input">
            <option v-for="y in YEARS" :key="y" :value="y">{{ y }}년</option>
          </select>
        </div>
        <div>
          <p class="label mb-1">상반기 · 하반기</p>
          <span class="inline-flex items-center gap-0.5 rounded-md bg-sunken p-1" role="radiogroup" aria-label="상반기 · 하반기">
            <button v-for="h in HALVES" :key="h.value" type="button" role="radio" :aria-checked="half === h.value" class="flex h-8 items-center rounded border px-4 text-[0.93rem] font-semibold transition-colors" :class="half === h.value ? 'border-line bg-surface text-ink' : 'border-transparent text-sub hover:text-ink'" @click="half = h.value">{{ h.label }}</button>
          </span>
        </div>
      </div>
      <div>
        <p class="label mb-1">유형</p>
        <span class="inline-flex items-center gap-0.5 rounded-md bg-sunken p-1" role="radiogroup" aria-label="유형">
          <button v-for="t in TYPES" :key="t.value" type="button" role="radio" :aria-checked="applicantType === t.value" class="flex h-8 items-center rounded border px-4 text-[0.93rem] font-semibold transition-colors" :class="applicantType === t.value ? 'border-line bg-surface text-ink' : 'border-transparent text-sub hover:text-ink'" @click="applicantType = t.value">{{ t.label }}</button>
        </span>
        <p class="mt-1 text-[0.82rem] leading-snug text-faint">에이전트 관리의 신입 유형 가운데 하나를 고릅니다. 등록한 뒤에는 바꿀 수 없습니다.</p>
      </div>
      <div>
        <label class="label mb-1 block" for="season-name">채용 시즌 이름</label>
        <input id="season-name" v-model="name" class="input" maxlength="60" autocomplete="off" @input="touched = true" @keydown.enter.prevent="submit" />
        <p v-if="error && (touched || taken)" class="mt-1 text-[0.82rem] leading-snug text-bad">{{ error }}</p>
        <p v-else class="mt-1 text-[0.82rem] leading-snug text-faint">연도 · 반기 · 유형을 고르면 이름을 채워 둡니다. 고쳐 써도 됩니다(60자까지).</p>
      </div>
      <p class="text-[0.82rem] leading-snug text-faint">등록하면 그 시즌 화면으로 가서 지원자 파일과 면접 일정 파일을 올립니다. 진행 중인 시즌을 여러 개 둘 수 있습니다.</p>
    </div>
    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="emit('close')">취소</button>
      <button type="button" class="btn btn-primary" :disabled="!!error || busy" @click="submit">{{ busy ? '등록하는 중…' : '등록' }}</button>
    </template>
  </Modal>
</template>
