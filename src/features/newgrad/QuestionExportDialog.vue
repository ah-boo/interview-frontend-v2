<script setup>
// 신입 > 지원자 · 질문: 면접 질문 엑셀 내려받기 팝업(2026-11-27 사용자 요청 · 결정).
// 질문 상태가 정상 · 개수 부족 · 대체 질문인 면접 종류의 질문을 받는다(지원자 × 면접 종류 단위. 2026-12-29 고객 요청. 앞에는 정상만). 상태는 "질문 상태" 열에 나온다. 한 줄에 질문 하나. 범위는 전체 또는 면접일 하루. 사전 리포트는 넣지 않는다.
// 모양은 면접 일정의 "엑셀 내려받기" 팝업(ScheduleExportDialog.vue)과 같다. 고를 때마다 받을 양과 빠지는 양을 서버에서 다시 센다.
// 목업은 서버에서 줄을 받아 화면에서 엑셀 파일로 만든다(lib/xlsx-lite.js). 실제로는 서버가 만든 파일을 받는다.
// [디자인 시안 2026-11-29] 고른 범위의 표시를 옅게(bg-brand-soft/40) 맞췄다. 동작과 데이터는 그대로다.
import { computed, onMounted, ref, watch } from 'vue'
import { Download, Info, TriangleAlert } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import { newGradApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md } from '@/lib/format.js'
import { sortKinds } from '@/lib/labels.js'
import { makeXlsx, saveBlob } from '@/lib/xlsx-lite.js'

const emit = defineEmits(['close'])
const ui = useUi()

const scope = ref('ALL') // ALL | DAY
const day = ref('')
// 면접 종류: 처음에는 등록된 것 모두(서버가 kinds 로 알려 준다). null 이면 아직 모른다(서버가 모두로 센다)
const types = ref(null)
const kinds = ref([])
const followUps = ref(true)
const count = ref(null) // countOnly 응답
const counting = ref(false)
const busy = ref(false)
const days = ref([])
const toggle = (t) => (types.value = types.value.includes(t) ? types.value.filter((x) => x !== t) : [...types.value, t])
const params = () => ({ date: scope.value === 'DAY' ? day.value : '', ...(types.value ? { interviewTypes: sortKinds(types.value, (t) => t).join(',') } : {}), followUps: followUps.value ? 'Y' : 'N' })
const ready = computed(() => !!types.value?.length && (scope.value === 'ALL' || !!day.value) && !!count.value?.questions && !counting.value)
const excludedText = computed(() => {
  const e = count.value?.excluded
  if (!e) return ''
  return [e.check && `질문 실패 · 만들기 전 ${e.check}명`, e.running && `질문 만드는 중 ${e.running}명`, e.other && `질문을 만들지 않는 ${e.other}명`].filter(Boolean).join(', ')
})

let seq = 0
async function recount() {
  if (types.value && !types.value.length) return (count.value = null)
  const my = ++seq
  counting.value = true
  try {
    const r = await newGradApi.questionExport({ ...params(), countOnly: 'Y' })
    if (my !== seq) return
    count.value = r
    if (!days.value.length) days.value = r.days
    if (!kinds.value.length) kinds.value = sortKinds(r.kinds, 'code') // 직무 → 인성 순서(2026-12-18 사용자 지시)
    if (!types.value) types.value = r.types
  } catch (e) {
    if (my === seq) ui.fail(e)
  } finally {
    if (my === seq) counting.value = false
  }
}
onMounted(async () => {
  await recount()
  day.value = days.value[0]?.date || ''
})
watch([scope, day, types, followUps], recount)

async function run() {
  if (!ready.value || busy.value) return
  busy.value = true
  try {
    const r = await newGradApi.questionExport(params())
    saveBlob(makeXlsx(r.sheetName, r.columns, r.rows, { widths: r.widths, freeze: true }), r.fileName)
    ui.toast(`엑셀 파일을 내려받았습니다: ${r.fileName} (지원자 ${r.applicants}명 · 질문 ${r.questions.toLocaleString()}개)`, 'ok')
    emit('close')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal title="질문 엑셀 내려받기" @close="emit('close')">
    <div class="space-y-4">
      <div>
        <p class="label mb-1">범위</p>
        <div class="space-y-1.5" role="radiogroup" aria-label="범위">
          <label class="flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5" :class="scope === 'ALL' ? 'border-brand bg-brand-soft/40' : 'border-line'">
            <input v-model="scope" type="radio" value="ALL" class="h-4 w-4 accent-[rgb(var(--brand))]" />
            <span class="font-semibold">전체</span><span class="text-[0.88rem] text-sub">면접 일정이 없는 지원자도 들어갑니다</span>
          </label>
          <label class="flex flex-wrap items-center gap-2.5 rounded-md border px-3 py-2.5" :class="[scope === 'DAY' ? 'border-brand bg-brand-soft/40' : 'border-line', days.length ? 'cursor-pointer' : 'text-faint']">
            <input v-model="scope" type="radio" value="DAY" class="h-4 w-4 accent-[rgb(var(--brand))]" :disabled="!days.length" />
            <span class="font-semibold">면접일 하루</span>
            <select v-if="days.length" v-model="day" class="input h-8 w-[190px] text-[0.9rem]" aria-label="면접일" @change="scope = 'DAY'">
              <option v-for="d in days" :key="d.date" :value="d.date">{{ md(d.date) }} · 지원자 {{ d.applicants }}명</option>
            </select>
            <span v-else class="text-[0.88rem]">면접 일정을 올리면 고를 수 있습니다</span>
          </label>
        </div>
      </div>
      <div>
        <p class="label mb-1">면접 종류</p>
        <div class="flex flex-wrap gap-x-5 gap-y-1.5">
          <label v-for="k in kinds" :key="k.code" class="flex cursor-pointer items-center gap-2.5 text-[0.93rem]">
            <input type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" :checked="types?.includes(k.code)" @change="toggle(k.code)" />
            <span class="font-semibold">{{ k.name }}</span>
          </label>
        </div>
        <p v-if="types && !types.length" class="mt-1 text-[0.82rem] leading-snug text-bad">면접 종류를 하나 이상 골라 주세요.</p>
      </div>
      <div>
        <p class="label mb-1">함께 받을 것</p>
        <label class="flex cursor-pointer items-center gap-2.5 text-[0.93rem]">
          <input v-model="followUps" type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" />
          <span class="font-semibold">예상 꼬리 질문</span><span class="text-[0.86rem] text-sub">질문 옆 열에 하나씩 들어갑니다</span>
        </label>
      </div>

      <div v-if="!types || types.length" class="space-y-1.5 rounded-md bg-sunken p-3 text-[0.88rem]" aria-live="polite">
        <p v-if="!count" class="text-faint">받을 양을 세는 중입니다…</p>
        <template v-else>
          <p v-if="count.questions" class="flex items-center gap-2 font-semibold"><Download :size="15" class="shrink-0 text-brand" /><span class="tabular-nums">지원자 {{ count.applicants }}명 · 질문 {{ count.questions.toLocaleString() }}개를 받습니다</span></p>
          <p v-else class="flex items-center gap-2 font-semibold text-bad"><TriangleAlert :size="15" class="shrink-0" />받을 수 있는 질문이 없습니다</p>
          <p v-if="excludedText" class="flex items-start gap-2 leading-snug text-sub"><Info :size="15" class="mt-0.5 shrink-0 text-faint" /><span class="tabular-nums">{{ excludedText }}의 해당 면접 종류는 빠집니다</span></p>
          <p class="truncate text-[0.82rem] text-faint" :title="count.fileName">파일 이름: {{ count.fileName }}</p>
        </template>
      </div>
      <p class="text-[0.82rem] leading-snug text-faint">질문 상태가 정상 · 개수 부족 · 대체 질문인 면접 종류의 질문을 받습니다(상태는 "질문 상태" 열에 나옵니다). 실패 · 만들기 전 · 만드는 중인 면접 종류는 빠집니다. 한 줄에 질문 하나이고, 면접일 → 조 → 순번 → 면접 종류 → 질문 순서로 놓입니다.</p>
    </div>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">취소</button>
      <button type="button" class="btn btn-primary" :disabled="!ready || busy" @click="run"><Download :size="16" />{{ busy ? '만드는 중…' : '내려받기' }}</button>
    </template>
  </Modal>
</template>
