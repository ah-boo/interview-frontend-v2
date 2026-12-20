<script setup>
// 신입 > 면접 일정: 엑셀 내려받기 팝업. 전체 또는 면접일 하루를 골라, 올리는 양식과 같은 열의 엑셀 파일로 받는다(2026-11-27 사용자 요청).
// 파일은 올릴 때와 같이 면접 종류마다 둘이다: 지원자 일정 파일, 면접위원 파일. 일정 탭에서 고른 면접 종류(인성 · 직무)의 두 파일을 받는다(2026-12-03). 화면에서 고친 내용이 들어 있다.
// 면접 종류 "전체"(2026-12-03)에서는 두 면접 종류의 네 파일을 함께 고른다. 파일은 면접 종류:파일 종류의 열쇠로 가린다.
// 목업은 서버에서 줄을 받아 화면에서 엑셀 파일로 만든다(lib/xlsx-lite.js). 실제로는 서버가 만든 파일을 받는다.
// [디자인 시안 2026-11-29] 고른 범위의 표시를 옅게(bg-brand-soft/40) 맞추고, 하루치 파일의 경고를 색 면 대신 왼쪽 세로선으로 바꿨다. 동작과 데이터는 그대로다.
import { computed, ref } from 'vue'
import { Download, TriangleAlert } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import { newGradApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md } from '@/lib/format.js'
import { sortKinds } from '@/lib/labels.js'
import { makeXlsx, saveBlob } from '@/lib/xlsx-lite.js'

const props = defineProps({
  days: { type: Array, required: true }, // [{ date, groups[] }]
  date: { type: String, default: '' }, // 지금 보고 있는 면접일(면접일 하루를 받을 때의 처음 값)
  files: { type: Array, required: true }, // 그 면접 종류의 두 파일(전체면 넷) [{ interviewType, interviewTypeName, kind, name, upload }]
  interviewType: { type: String, required: true }, // 받을 면접 종류(PERSONALITY · JOB · ALL)
  kindName: { type: String, required: true }, // 그 이름(기술면접 · 임원면접 · 직무 · 인성)
})
const emit = defineEmits(['close'])
const ui = useUi()

const dated = computed(() => props.days.filter((d) => d.date))
const scope = ref('ALL') // ALL | DAY
const day = ref(dated.value.some((d) => d.date === props.date) ? props.date : dated.value[0]?.date || '')
const fileKey = (f) => `${f.interviewType}:${f.kind}`
const kinds = ref(props.files.filter((f) => f.upload).map(fileKey))
const busy = ref(false)
const groupsOf = (d) => props.days.find((x) => x.date === d)?.groups.length || 0
const total = computed(() => props.days.reduce((n, d) => n + d.groups.length, 0))
const ready = computed(() => kinds.value.length > 0 && (scope.value === 'ALL' || !!day.value))
const toggle = (k) => (kinds.value = kinds.value.includes(k) ? kinds.value.filter((x) => x !== k) : [...kinds.value, k])

async function run() {
  if (!ready.value || busy.value) return
  busy.value = true
  try {
    const r = await newGradApi.scheduleExport(props.interviewType, scope.value === 'DAY' ? day.value : '')
    const picked = sortKinds(r.files).filter((f) => kinds.value.includes(fileKey(f))) // 직무 → 인성 순서로 받는다(2026-12-18 사용자 지시)
    for (const f of picked) {
      saveBlob(makeXlsx(f.name, f.columns, f.rows), f.fileName)
      // 파일을 잇달아 받으면 브라우저가 둘째 파일을 놓칠 수 있어 조금 띄운다
      await new Promise((ok) => setTimeout(ok, 400))
    }
    ui.toast(`엑셀 파일 ${picked.length}개를 내려받았습니다: ${picked.map((f) => f.fileName).join(', ')}`, 'ok')
    emit('close')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal :title="`엑셀 내려받기 · ${kindName}`" @close="emit('close')">
    <div class="space-y-4">
      <div>
        <p class="label mb-1">범위</p>
        <div class="space-y-1.5" role="radiogroup" aria-label="범위">
          <label class="flex cursor-pointer items-center gap-2.5 rounded-md border px-3 py-2.5" :class="scope === 'ALL' ? 'border-brand bg-brand-soft/40' : 'border-line'">
            <input v-model="scope" type="radio" value="ALL" class="h-4 w-4 accent-[rgb(var(--brand))]" />
            <span class="font-semibold">전체</span><span class="text-[0.88rem] tabular-nums text-sub">면접일 {{ dated.length }}일 · 조 {{ total }}개</span>
          </label>
          <label class="flex cursor-pointer flex-wrap items-center gap-2.5 rounded-md border px-3 py-2.5" :class="scope === 'DAY' ? 'border-brand bg-brand-soft/40' : 'border-line'">
            <input v-model="scope" type="radio" value="DAY" class="h-4 w-4 accent-[rgb(var(--brand))]" :disabled="!dated.length" />
            <span class="font-semibold">면접일 하루</span>
            <select v-model="day" class="input h-8 w-[170px] text-[0.9rem]" aria-label="면접일" :disabled="!dated.length" @change="scope = 'DAY'">
              <option v-for="d in dated" :key="d.date" :value="d.date">{{ md(d.date) }} · 조 {{ d.groups.length }}개</option>
            </select>
            <span v-if="scope === 'DAY' && day" class="text-[0.88rem] tabular-nums text-sub">조 {{ groupsOf(day) }}개</span>
          </label>
        </div>
      </div>
      <div>
        <p class="label mb-1">받을 파일</p>
        <div class="space-y-1.5">
          <label v-for="f in files" :key="fileKey(f)" class="flex items-center gap-2.5 text-[0.93rem]" :class="f.upload ? 'cursor-pointer' : 'text-faint'">
            <input type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" :checked="kinds.includes(fileKey(f))" :disabled="!f.upload" @change="toggle(fileKey(f))" />
            <span class="font-semibold">{{ f.interviewTypeName }} {{ f.name }} 파일</span>
            <span v-if="!f.upload" class="text-[0.86rem]">올린 적이 없어 받을 내용이 없습니다</span>
          </label>
        </div>
        <p class="mt-1.5 text-[0.82rem] leading-snug text-faint">올리는 양식과 같은 열로 받습니다. 화면에서 고친 내용이 들어 있습니다.<template v-if="scope === 'ALL'"> 고쳐서 다시 올릴 수 있습니다.</template></p>
        <p v-if="scope === 'DAY'" class="mt-2 flex items-start gap-2 border-l-2 border-warn pl-3 text-[0.86rem] font-medium leading-snug text-warn" role="alert"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />하루치 파일은 보는 용도입니다. 다시 올리면 그 면접 종류의 일정이 그 파일로 바뀌어 다른 날의 일정이 없어집니다. 고쳐서 다시 올리려면 ‘전체’로 받으세요.</p>
      </div>
    </div>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">취소</button>
      <button type="button" class="btn btn-primary" :disabled="!ready || busy" @click="run"><Download :size="16" />{{ busy ? '만드는 중…' : '내려받기' }}</button>
    </template>
  </Modal>
</template>
