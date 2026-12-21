<script setup>
// 신입 > 채용 시즌 등록 팝업(2026-12-03 사용자 결정). 이름(필수, 60자까지, 지우지 않은 시즌과 겹치면 안 된다)만 받는다.
// 등록하면 그 시즌 화면으로 바로 간다(부모가 한다).
// 2026-12-21 사용자 결정("채용 시즌 등록 팝업에서는 유형 등록 항목을 제거"): 유형 고르기를 없앴다. 유형은 지원자마다 기본사항의 채용차수로 서버가 정한다
//   (API 명세 10.3. 2026-12-14 ~ 12-20 에는 여기서 유형을 하나 골랐고 그 시즌 지원자 모두가 그 유형이었다).
// 2026-12-15 사용자 결정("연도 상반기 하반기 지워" · "텍스트 미리 채우기 기능도 제거"): 연도 · 반기 칸과 이름 미리 채우기를 없앴다
//   (DB 칸 recruitment_year · recruitment_half 도 없앴다). 이름은 빈 칸에서 직접 적는다.
import { computed, ref } from 'vue'
import Modal from '@/components/Modal.vue'
import { seasonApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'

const props = defineProps({ names: { type: Array, default: () => [] } }) // 지금 있는 시즌 이름(겹치는지 미리 본다)
const emit = defineEmits(['created', 'close'])
const ui = useUi()

const name = ref('')
const touched = ref(false) // 이름 칸을 만진 뒤에만 "적어 주세요"를 보인다
const busy = ref(false)

const trimmed = computed(() => name.value.trim())
const taken = computed(() => props.names.includes(trimmed.value))
const error = computed(() => (!trimmed.value ? '채용 시즌 이름을 적어 주세요.' : trimmed.value.length > 60 ? '60자까지 적을 수 있습니다.' : taken.value ? '이미 있는 채용 시즌 이름입니다.' : ''))

// 등록 단추는 꺼 두지 않는다(2026-12-18 검토 ⑮: 왜 꺼져 있는지 보이지 않았다). 누르면 이름 칸 아래에 까닭을 적는다
async function submit() {
  touched.value = true
  if (error.value || busy.value) return
  busy.value = true
  try {
    emit('created', await seasonApi.create({ name: trimmed.value }))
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
        <label class="label mb-1 block" for="season-name">채용 시즌 이름</label>
        <input id="season-name" v-model="name" class="input" maxlength="60" autocomplete="off" placeholder="예: 2027년 상반기 신입 공채" @input="touched = true" @keydown.enter.prevent="submit" />
        <p v-if="error && (touched || taken)" class="mt-1 text-[0.82rem] leading-snug text-bad">{{ error }}</p>
        <p v-else class="mt-1 text-[0.82rem] leading-snug text-faint">목록과 시즌 화면에 보이는 이름입니다(60자까지).</p>
      </div>
      <p class="text-[0.82rem] leading-snug text-faint">등록하면 그 시즌 화면으로 가서 지원자 파일과 면접 일정 파일을 올립니다. 지원자의 유형(공채 · 인턴 · 장학생)은 기본사항 파일의 채용차수로 지원자마다 정해집니다. 면접 일정을 올리면 면접 날짜에 따라 상태가 면접 준비 → 면접 진행 → 마감으로 바뀝니다.</p>
    </div>
    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="emit('close')">취소</button>
      <button type="button" class="btn btn-primary" :disabled="busy" @click="submit">{{ busy ? '등록하는 중…' : '등록' }}</button>
    </template>
  </Modal>
</template>
