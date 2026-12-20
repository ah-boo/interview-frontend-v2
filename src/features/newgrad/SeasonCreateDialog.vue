<script setup>
// 신입 > 채용 시즌 등록 팝업(2026-12-03 사용자 결정). 이름(필수, 60자까지, 지우지 않은 시즌과 겹치면 안 된다)과 유형을 받는다.
// 등록하면 그 시즌 화면으로 바로 간다(부모가 한다).
// 2026-12-14 사용자 결정("채용 시즌 등록 팝업에 유형을 등록할 수 있게" · "중복선택이 불가하게"): 유형을 하나 고른다
//   (신입 유형 OPEN · INTERN · SCHOLARSHIP. lib/labels.js 의 이름 · 순서를 따른다). 처음 값은 첫 유형.
// 2026-12-15 사용자 결정("연도 상반기 하반기 지워" · "텍스트 미리 채우기 기능도 제거"): 연도 · 반기 칸과 이름 미리 채우기를 없앴다
//   (DB 칸 recruitment_year · recruitment_half 도 없앴다). 이름은 빈 칸에서 직접 적는다.
import { computed, ref } from 'vue'
import { APPLICANT_TYPE, codeOptions } from '@/lib/labels.js'
import Modal from '@/components/Modal.vue'
import { seasonApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'

const props = defineProps({ names: { type: Array, default: () => [] } }) // 지금 있는 시즌 이름(겹치는지 미리 본다)
const emit = defineEmits(['created', 'close'])
const ui = useUi()

// 신입 유형: 값은 고정(에이전트 · 지원자 표와 같은 값). 사용을 끈 유형은 나오지 않는다
const TYPES = computed(() => codeOptions(APPLICANT_TYPE, { keys: ['OPEN', 'INTERN', 'SCHOLARSHIP'] }))
const applicantType = ref(TYPES.value[0]?.value || '')
const name = ref('')
const touched = ref(false) // 이름 칸을 만진 뒤에만 "적어 주세요"를 보인다
const busy = ref(false)

const trimmed = computed(() => name.value.trim())
const taken = computed(() => props.names.includes(trimmed.value))
const error = computed(() => (!applicantType.value ? '유형을 골라 주세요.' : !trimmed.value ? '채용 시즌 이름을 적어 주세요.' : trimmed.value.length > 60 ? '60자까지 적을 수 있습니다.' : taken.value ? '이미 있는 채용 시즌 이름입니다.' : ''))

// 등록 단추는 꺼 두지 않는다(2026-12-18 검토 ⑮: 왜 꺼져 있는지 보이지 않았다). 누르면 이름 칸 아래에 까닭을 적는다
async function submit() {
  touched.value = true
  if (error.value || busy.value) return
  busy.value = true
  try {
    emit('created', await seasonApi.create({ name: trimmed.value, applicantType: applicantType.value }))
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
      <div>
        <p class="label mb-1">유형</p>
        <span class="inline-flex items-center gap-0.5 rounded-md bg-sunken p-1" role="radiogroup" aria-label="유형">
          <button v-for="t in TYPES" :key="t.value" type="button" role="radio" :aria-checked="applicantType === t.value" class="flex h-8 items-center rounded border px-4 text-[0.93rem] font-semibold transition-colors" :class="applicantType === t.value ? 'border-line bg-surface text-ink' : 'border-transparent text-sub hover:text-ink'" @click="applicantType = t.value">{{ t.label }}</button>
        </span>
        <p class="mt-1 text-[0.82rem] leading-snug text-faint">에이전트 관리의 신입 유형 가운데 하나를 고릅니다. 등록한 뒤에는 바꿀 수 없습니다.</p>
      </div>
      <div>
        <label class="label mb-1 block" for="season-name">채용 시즌 이름</label>
        <input id="season-name" v-model="name" class="input" maxlength="60" autocomplete="off" placeholder="예: 2027년 상반기 신입 공채" @input="touched = true" @keydown.enter.prevent="submit" />
        <p v-if="error && (touched || taken)" class="mt-1 text-[0.82rem] leading-snug text-bad">{{ error }}</p>
        <p v-else class="mt-1 text-[0.82rem] leading-snug text-faint">목록과 시즌 화면에 보이는 이름입니다(60자까지).</p>
      </div>
      <p class="text-[0.82rem] leading-snug text-faint">등록하면 그 시즌 화면으로 가서 지원자 파일과 면접 일정 파일을 올립니다. 면접 일정을 올리면 면접 날짜에 따라 상태가 면접 준비 → 면접 진행 → 마감으로 바뀝니다.</p>
    </div>
    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="emit('close')">취소</button>
      <button type="button" class="btn btn-primary" :disabled="busy" @click="submit">{{ busy ? '등록하는 중…' : '등록' }}</button>
    </template>
  </Modal>
</template>
