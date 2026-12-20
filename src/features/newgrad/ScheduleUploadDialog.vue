<script setup>
// 신입 > 면접 일정 > 일정 파일 올리기(2026-12-03 사용자 결정 "1번으로 수정하자"). 새로 썼다(개발팀 원본 · 기존 목업에 없는 화면. 지원자 파일에 쓰는 ExcelUploadDialog.vue 의 모양을 따랐다).
// 일정 파일은 칸 넷이다: 줄 = 면접 종류(기술면접 · 임원면접, 둘로 고정. 순서는 2026-12-18 사용자 지시), 열 = 파일(지원자 일정 · 면접위원). 칸 하나에 파일 하나라 최대 4개다.
//  - 면접 종류는 파일을 넣은 칸이 정한다(파일 안에 면접 종류 열은 없다). 임원면접과 기술면접은 조를 따로 짜서, 같은 조 이름이라도 인성 A1과 직무 A1은 다른 조다.
//  - 위의 자리에 여러 파일을 한꺼번에 놓으면 파일 이름으로 칸을 맞춘다(면접 종류 낱말 "기술" · "임원"(옛 낱말 "직무" · "인성"도 알아본다)과 파일 낱말 "지원자" · "면접위원"(평가위원 · 면접관 · 위원)이 둘 다 있어야 한다).
//    맞추지 못한 파일은 아래에 빨간 세로선으로 따로 보이고 칸을 고르게 한다. 칸을 눌러 하나씩 골라도 된다. 4개가 넘으면 막는다.
//  - 이미 올린 칸에 새 파일을 넣으면 "지금 파일(n행)을 바꿉니다"를 적고, 확인 체크를 해야 올린다.
//  - 올리는 순서: 면접 종류마다 지원자 일정 → 면접위원.
//  - 올릴 범위는 고르지 않는다(2026-12-03 사용자 지시). 2026-12-14부터 채용 시즌마다 유형이 하나라, 다시 올리면 그 칸의 일정 전체가 바뀐다(면접일이 지난 조는 그대로).
import { computed, ref } from 'vue'
import { CircleCheckBig, CircleX, Clock, FileSpreadsheet, FlaskConical, LoaderCircle, Plus, TriangleAlert, UploadCloud, UserCheck, Users, X } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import { isMock } from '@/api/index.js'
import { hm, md } from '@/lib/format.js'

const props = defineProps({
  // 칸 넷: [{ key, interviewType, kindName(면접 종류 이름), fileName(파일 이름: 지원자 일정 · 면접위원), file: 'APPLICANT' | 'INTERVIEWER', existing: { uploadedAt, uploadedBy } | null }]
  slots: { type: Array, required: true },
  upload: { type: Function, required: true }, // (칸, File) → { rows }
  granted: { type: Number, default: 0 }, // 면접위원 파일로 권한을 받은 사람 수(인성 · 직무 합쳐). 일정 탭에서 옮겨 왔다(2026-12-16)
})
const emit = defineEmits(['close', 'uploaded'])

const MAX = 4
const KINDS = computed(() => [...new Set(props.slots.map((s) => s.kindName))])
const COLS = [
  { file: 'APPLICANT', name: '지원자 일정', icon: Users, hint: '접수번호 · 평가위원조 · 평가조 · 면접일자' },
  { file: 'INTERVIEWER', name: '면접위원', icon: UserCheck, hint: '평가위원조 · 녹스아이디' },
]
const slotOf = (kindName, file) => props.slots.find((s) => s.kindName === kindName && s.file === file)

const picked = ref({}) // 칸 key → File
const loose = ref([]) // 칸을 맞추지 못한 파일 [{ file }]
const dragging = ref(false)
const error = ref('')
const jobs = ref(null) // 올리기 시작한 뒤: [{ label, fileName, state: WAITING | UPLOADING | DONE | FAILED, rows, keptGroups(면접일이 지나 그대로 둔 조 수. 2026-12-04), error }]
const busy = ref(false)
const agreed = ref(false)

const isExcel = (f) => /\.xlsx?$/i.test(f.name)
const squash = (s) => s.replace(/\s+/g, '').toLowerCase()
/** 파일 이름으로 칸 맞추기. 면접 종류 낱말과 파일 낱말이 둘 다 있어야 한다. 못 맞추면 '' */
function guess(name) {
  const n = squash(name)
  // 2026-12-18 에 이름이 바뀌었다(직무 면접 → 기술면접, 인성 면접 → 임원면접). 옛 낱말로 지은 파일 이름도 계속 알아본다
  const OLD = { JOB: '직무', PERSONALITY: '인성' }
  const words = (k) => [squash(k).replace('면접', ''), OLD[props.slots.find((s) => s.kindName === k)?.interviewType]].filter(Boolean)
  const kind = KINDS.value.find((k) => words(k).some((w) => n.includes(w)))
  const file = /면접위원|평가위원|면접관|위원/.test(n) ? 'INTERVIEWER' : /지원자/.test(n) ? 'APPLICANT' : ''
  return kind && file ? slotOf(kind, file)?.key || '' : ''
}
const count = computed(() => Object.keys(picked.value).length)
function place(files) {
  error.value = ''
  const list = [...files]
  const bad = list.filter((f) => !isExcel(f))
  if (bad.length) error.value = `엑셀 파일(.xlsx · .xls)만 올릴 수 있습니다. 뺀 파일: ${bad.map((f) => f.name).join(', ')}`
  for (const f of list.filter(isExcel)) {
    const key = guess(f.name)
    if (key && !picked.value[key]) picked.value = { ...picked.value, [key]: f }
    else loose.value = [...loose.value, { file: f }]
  }
  if (count.value + loose.value.length > MAX) error.value = `파일은 ${MAX}개까지 올릴 수 있습니다. 칸마다 파일 하나입니다. 남는 파일을 빼 주세요.`
}
// 칸을 눌러 파일 하나 고르기
const input = ref(null)
const target = ref('')
function chooseFor(key) {
  target.value = key
  input.value.click()
}
function onInput(e) {
  const f = e.target.files[0]
  e.target.value = ''
  if (!f) return
  if (!isExcel(f)) return (error.value = `엑셀 파일(.xlsx · .xls)만 올릴 수 있습니다. 뺀 파일: ${f.name}`)
  error.value = ''
  picked.value = { ...picked.value, [target.value]: f }
}
/** 칸을 맞추지 못한 파일에 칸을 정한다 */
function assign(i, key) {
  if (!key) return
  picked.value = { ...picked.value, [key]: loose.value[i].file }
  loose.value = loose.value.filter((_, j) => j !== i)
  if (count.value + loose.value.length <= MAX) error.value = ''
}
function dropLoose(i) {
  loose.value = loose.value.filter((_, j) => j !== i)
  if (count.value + loose.value.length <= MAX) error.value = ''
}
function dropSlot(key) {
  const next = { ...picked.value }
  delete next[key]
  picked.value = next
}
const replacing = computed(() => props.slots.filter((s) => s.existing && picked.value[s.key]))
const ready = computed(() => count.value > 0 && !loose.value.length && (!replacing.value.length || agreed.value))
// 목업 전용: 빈 칸마다 견본 파일을 넣는다(이름으로 칸이 맞춰지는 모양)
function putSamples() {
  const next = { ...picked.value }
  props.slots.forEach((s) => next[s.key] || (next[s.key] = new File(['mock'], `2026_신입_${s.kindName.replace(/\s*면접$/, '')}_${s.fileName}.xlsx`)))
  picked.value = next
}
async function start() {
  if (!ready.value || busy.value) return
  busy.value = true
  // 면접 종류마다 지원자 일정 → 면접위원 순서로 올린다
  const order = KINDS.value.flatMap((k) => COLS.map((c) => slotOf(k, c.file))).filter((s) => s && picked.value[s.key])
  jobs.value = order.map((s) => ({ label: `${s.kindName} · ${s.fileName}`, fileName: picked.value[s.key].name, state: 'WAITING', rows: 0, keptGroups: 0, error: '' }))
  for (let i = 0; i < order.length; i += 1) {
    jobs.value[i].state = 'UPLOADING'
    try {
      const r = await props.upload(order[i], picked.value[order[i].key])
      Object.assign(jobs.value[i], { state: 'DONE', rows: r.rows, keptGroups: r.keptGroups || 0 })
    } catch (e) {
      Object.assign(jobs.value[i], { state: 'FAILED', error: e.message || '올리지 못했습니다.' })
    }
  }
  busy.value = false
  emit('uploaded', { ok: jobs.value.filter((j) => j.state === 'DONE').length, failed: jobs.value.filter((j) => j.state === 'FAILED').length })
}
const failedCount = computed(() => (jobs.value || []).filter((j) => j.state === 'FAILED').length)
const close = () => !busy.value && emit('close')
const stamp = (u) => [`${md(u.uploadedAt)} ${hm(u.uploadedAt)}`, u.uploadedBy].filter(Boolean).join(' · ') // 올린 때 · 사람만(API 명세 10.2)
</script>

<template>
  <Modal title="일정 파일 올리기" wide @close="close">
    <div v-if="!jobs" class="space-y-3">
      <!-- 한꺼번에 놓는 자리: 파일 이름으로 칸을 맞춘다 -->
      <label
        class="flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed px-4 py-3 transition-colors"
        :class="dragging ? 'border-brand bg-sunken' : 'border-line hover:bg-sunken'"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="dragging = false; place($event.dataTransfer.files)"
      >
        <input type="file" accept=".xlsx,.xls" multiple class="sr-only" @change="place($event.target.files); $event.target.value = ''" />
        <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-sunken text-sub"><UploadCloud :size="20" /></span>
        <span class="min-w-0">
          <span class="block font-semibold">파일을 한꺼번에 끌어다 놓거나 눌러서 고르세요</span>
          <span class="block text-[0.84rem] text-sub">최대 {{ MAX }}개 · 파일 이름에 "기술" · "임원"과 "지원자" · "면접위원"이 있으면 칸을 알아서 맞춥니다</span>
        </span>
      </label>
      <input ref="input" type="file" accept=".xlsx,.xls" class="sr-only" @change="onInput" />

      <!-- 2 × 2 판: 줄 = 면접 종류, 열 = 파일 -->
      <div class="grid grid-cols-[96px_minmax(0,1fr)_minmax(0,1fr)] gap-2">
        <span />
        <div v-for="c in COLS" :key="c.file" class="px-1">
          <p class="flex items-center gap-1.5 text-[0.9rem] font-bold"><component :is="c.icon" :size="15" class="text-brand" />{{ c.name }}</p>
          <p class="text-[0.78rem] text-faint">{{ c.hint }}</p>
        </div>
        <template v-for="k in KINDS" :key="k">
          <div class="flex items-center"><span class="badge tone-brand">{{ k }}</span></div>
          <div v-for="c in COLS" :key="c.file" class="min-w-0">
            <template v-for="s in [slotOf(k, c.file)]" :key="s.key">
              <!-- 새로 고른 파일 -->
              <div v-if="picked[s.key]" class="flex h-full min-h-[76px] items-start gap-2 rounded-md border border-brand bg-brand-soft/40 px-3 py-2.5">
                <FileSpreadsheet :size="17" class="mt-0.5 shrink-0 text-brand" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[0.92rem] font-semibold" :title="picked[s.key].name">{{ picked[s.key].name }}</span>
                  <span v-if="s.existing" class="block text-[0.8rem] font-medium text-warn">지금 올린 파일을 바꿉니다</span>
                  <span v-else class="block text-[0.8rem] text-sub">새로 올립니다</span>
                </span>
                <button type="button" class="btn btn-ghost btn-icon btn-sm" :aria-label="`${k} ${c.name} 파일 빼기`" title="빼기" @click="dropSlot(s.key)"><X :size="15" /></button>
              </div>
              <!-- 이미 올린 파일만 있다 -->
              <div v-else-if="s.existing" class="flex h-full min-h-[76px] items-start gap-2 rounded-md border border-line px-3 py-2.5">
                <CircleCheckBig :size="16" class="mt-0.5 shrink-0 text-ok" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-[0.9rem] font-medium">올린 파일</span>
                  <span class="block text-[0.8rem] tabular-nums text-faint">올림 · {{ stamp(s.existing) }}</span>
                </span>
                <button type="button" class="btn btn-sm shrink-0" @click="chooseFor(s.key)">바꾸기</button>
              </div>
              <!-- 비어 있다 -->
              <button v-else type="button" class="flex h-full min-h-[76px] w-full items-center justify-center gap-1.5 rounded-md border border-dashed border-line text-[0.88rem] text-sub transition-colors hover:bg-sunken" @click="chooseFor(s.key)">
                <Plus :size="15" />파일 고르기<span class="text-faint">· 올리지 않음</span>
              </button>
            </template>
          </div>
        </template>
      </div>

      <!-- 칸을 맞추지 못한 파일 -->
      <div v-if="loose.length" class="space-y-1.5 border-l-2 border-bad pl-3">
        <p class="flex items-center gap-1.5 text-[0.88rem] font-semibold text-bad"><TriangleAlert :size="15" />어느 칸인지 알 수 없는 파일이 {{ loose.length }}개 있습니다. 칸을 골라 주세요.</p>
        <div v-for="(x, i) in loose" :key="x.file.name + i" class="flex items-center gap-2">
          <FileSpreadsheet :size="16" class="shrink-0 text-faint" />
          <span class="min-w-0 flex-1 truncate text-[0.9rem]" :title="x.file.name">{{ x.file.name }}</span>
          <select class="input h-8 w-52 shrink-0 border-bad text-[0.86rem]" :aria-label="`${x.file.name}의 칸`" @change="assign(i, $event.target.value)">
            <option value="">칸 고르기</option>
            <option v-for="s in slots" :key="s.key" :value="s.key" :disabled="!!picked[s.key]">{{ s.kindName }} · {{ s.fileName }}{{ picked[s.key] ? ' (이미 있음)' : '' }}</option>
          </select>
          <button type="button" class="btn btn-ghost btn-icon btn-sm" :aria-label="`${x.file.name} 빼기`" title="빼기" @click="dropLoose(i)"><X :size="15" /></button>
        </div>
      </div>
      <p v-if="error" class="flex items-start gap-2 border-l-2 border-bad pl-3 text-[0.88rem] font-medium text-bad" role="alert"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />{{ error }}</p>

      <!-- 이미 올린 칸을 바꾸면 확인 -->
      <label v-if="replacing.length" class="flex cursor-pointer items-start gap-2 border-l-2 border-warn pl-3 text-[0.88rem]">
        <input v-model="agreed" type="checkbox" class="mt-0.5 h-4 w-4 accent-[rgb(var(--brand))]" />
        <span><b class="text-warn">{{ replacing.map((s) => `${s.kindName} ${s.fileName}`).join(' · ') }}</b> 파일을 새 파일로 바꿉니다. 그 칸의 일정 전체가 바뀌고(면접일이 지난 조는 그대로), 화면에서 고친 내용도 새 파일의 내용이 됩니다. 확인했습니다.</span>
      </label>

      <ul class="space-y-1 text-[0.84rem] leading-snug text-sub">
        <li>· 넣은 줄이 면접 종류를 정합니다. 파일 안에 면접 종류 열은 없습니다. 기술면접과 임원면접은 조가 따로라서, 같은 조 이름이라도 다른 조입니다.</li>
        <li>· 한 면접 종류의 두 파일은 평가위원조로 이어집니다. 네 칸을 모두 채우지 않아도 되고, 면접 종류마다 지원자 일정 → 면접위원 순서로 올립니다.</li>
        <li>· 다시 올리면 그 칸의 일정 전체가 새 파일의 내용으로 바뀝니다. 면접일이 지난 조는 그대로 둡니다.</li>
      </ul>
    </div>

    <!-- 올리는 중 · 올린 뒤 -->
    <div v-else class="space-y-3">
      <p v-if="busy" class="flex items-center gap-2 font-semibold text-brand"><LoaderCircle :size="17" class="animate-spin" />올리는 중입니다. 창을 닫지 마세요.</p>
      <p v-else-if="failedCount" class="flex items-center gap-2 font-semibold text-bad"><CircleX :size="18" />파일 {{ failedCount }}개를 올리지 못했습니다. 창을 닫고 그 칸만 다시 올려 주세요.</p>
      <p v-else class="flex items-center gap-2 font-semibold text-ok"><CircleCheckBig :size="18" />모든 파일을 올렸습니다.</p>
      <ul class="space-y-2">
        <li v-for="(j, i) in jobs" :key="i" class="flex items-center gap-2.5 rounded-md border border-line px-3 py-2">
          <CircleCheckBig v-if="j.state === 'DONE'" :size="16" class="shrink-0 text-ok" />
          <CircleX v-else-if="j.state === 'FAILED'" :size="16" class="shrink-0 text-bad" />
          <LoaderCircle v-else-if="j.state === 'UPLOADING'" :size="16" class="shrink-0 animate-spin text-brand" />
          <Clock v-else :size="16" class="shrink-0 text-faint" />
          <span class="w-44 shrink-0 font-semibold">{{ j.label }}</span>
          <span class="min-w-0 flex-1 truncate text-sub" :title="j.fileName">{{ j.fileName }}</span>
          <span v-if="j.state === 'DONE'" class="shrink-0 text-[0.84rem] tabular-nums text-sub" :title="j.keptGroups ? '면접일이 지난 조는 바꾸지 않습니다' : ''"><b class="text-ok">{{ j.rows }}</b>행 올림<template v-if="j.keptGroups"> · 면접일이 지난 조 {{ j.keptGroups }}개는 그대로 둠</template></span>
          <span v-else-if="j.state === 'FAILED'" class="max-w-[45%] shrink-0 truncate text-[0.84rem] font-medium text-bad" :title="j.error">{{ j.error }}</span>
          <span v-else-if="j.state === 'WAITING'" class="shrink-0 text-[0.84rem] text-faint">기다리는 중</span>
        </li>
      </ul>
    </div>

    <p v-if="!jobs && granted" class="mt-3 text-[0.84rem] leading-snug text-faint">면접위원 파일에 든 사람은 저절로 면접위원 권한을 받습니다. 지금 <b class="tabular-nums text-sub">{{ granted }}명</b>(기술 · 임원 합쳐)이 받았고, 각자 마지막 면접일 + 3일까지입니다(그다음 날 0시에 회수).</p>

    <template #footer>
      <template v-if="!jobs">
        <button v-if="isMock" type="button" class="btn btn-ghost mr-auto" title="목업 전용: 빈 칸마다 견본 파일을 넣습니다" @click="putSamples"><FlaskConical :size="15" />견본 파일 넣기</button>
        <button type="button" class="btn" @click="close">취소</button>
        <button type="button" class="btn btn-primary" :disabled="!ready" @click="start">{{ count ? `${count}개 파일 올리기` : '올리기' }}</button>
      </template>
      <button v-else type="button" class="btn btn-primary" :disabled="busy" @click="close">닫기</button>
    </template>
  </Modal>
</template>
