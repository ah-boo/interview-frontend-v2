// 신입 > 면접 일정 > 일정 파일 올리기(2026-12-03 사용자 결정 "1번으로 수정하자"). 새로 썼다(개발팀 원본 · 기존 목업에 없는 화면. 지원자 파일에 쓰는 ExcelUploadDialog.vue 의 모양을 따랐다).
// 2026-12-21 사용자 결정(8차 회의 D1 · D2 · D5: 글린포에서 일정 파일이 면접 차수마다 따로 온다. 65 인성 · 65 직무 · 66 인성 · 67 인성 · 67 직무 처럼):
//  - 창을 "지원자 일정" 부분과 "면접위원" 부분으로 나눈다(그 전의 면접 종류 × 파일 2 × 2 칸을 없앴다). 파일은 넣은 부분이 정한다.
//  - 넣은 파일마다 면접 종류(기술면접 · 임원면접)를 셀렉트로 고른다. 파일 이름에 "기술" · "직무" / "임원" · "인성"이 있으면 미리 골라 둔다.
//    고르지 않은 파일이 있으면 올리지 않는다.
//  - 같은 부분 · 같은 면접 종류의 파일들은 요청 하나로 함께 보내고, 서버가 모두 합쳐 넣는다(예: 인성 면접위원 파일 셋은 한 번에).
//  - 다시 올리면 파일에 든 조만 새 내용으로 바뀌고 파일에 없는 조는 그대로다(나눠 올려도 다 남는다. 같은 날 사용자 결정). 그래서 바꾸기 확인 체크를 없앴다.
//  - 다른 차수의 같은 조 이름은 같은 조로 합친다(같은 날 사용자 결정). 면접일이 지난 조는 그대로 둔다(2026-12-04).
//  - 올리는 순서: 면접 종류마다 지원자 일정 → 면접위원(2026-12-03). 면접 종류 순서는 기술면접 → 임원면접(2026-12-18).
//  - 다른 부분의 파일을 넣었는지(지원자 일정 부분에 면접위원 파일 등)는 창에서 미리 보지 않는다. 파일 이름만으로는 맞는지 알 수 없어서다.
//    올릴 때 서버가 첫 줄의 열 이름을 보고 "면접위원 파일로 보입니다. 면접위원 부분에 넣어 주세요."로 알린다(400 SCHEDULE_FILE_WRONG_KIND. 2026-12-22 사용자 결정).
//  - 올리지 못한 곳의 오류 글은 자르지 않고 줄을 바꿔 다 보인다(같은 날).
<script setup>
import { computed, ref } from 'vue'
import { CircleCheckBig, CircleX, Clock, FileSpreadsheet, FlaskConical, LoaderCircle, TriangleAlert, UploadCloud, UserCheck, Users, X } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import { isMock } from '@/api/index.js'
import { hm, md } from '@/lib/format.js'

const props = defineProps({
  // 칸 넷: [{ key, interviewType, kindName(면접 종류 이름), fileName(파일 이름: 지원자 일정 · 면접위원), file: 'APPLICANT' | 'INTERVIEWER', existing: { uploadedAt, uploadedBy } | null }]
  // 2026-12-21 부터 칸은 화면에 그리지 않고, (부분, 면접 종류)마다 올린 기록과 올릴 곳을 찾는 데 쓴다
  slots: { type: Array, required: true },
  upload: { type: Function, required: true }, // (칸, File[]) → { rows, keptGroups }
  granted: { type: Number, default: 0 }, // 면접위원 파일로 권한을 받은 사람 수(인성 · 직무 합쳐). 일정 탭에서 옮겨 왔다(2026-12-16)
})
const emit = defineEmits(['close', 'uploaded'])

const MAX = 10 // 한 부분에 넣을 수 있는 파일 수
// 면접 종류: 칸 순서 그대로(기술면접 → 임원면접)
const KINDS = computed(() => props.slots.reduce((a, s) => (a.some((k) => k.interviewType === s.interviewType) ? a : [...a, { interviewType: s.interviewType, name: s.kindName }]), []))
const SECTIONS = [
  { file: 'APPLICANT', name: '지원자 일정', icon: Users, hint: '접수번호 · 평가위원조 · 평가조 · 면접일자' },
  { file: 'INTERVIEWER', name: '면접위원', icon: UserCheck, hint: '평가위원조 · 녹스아이디' },
]
const slotOf = (interviewType, file) => props.slots.find((s) => s.interviewType === interviewType && s.file === file)

const picked = ref({ APPLICANT: [], INTERVIEWER: [] }) // 부분 → [{ id, file, type(면접 종류 코드, 고르기 전 '') }]
const dragging = ref('')
const error = ref('')
const jobs = ref(null) // 올리기 시작한 뒤: [{ label, fileName, count, state: WAITING | UPLOADING | DONE | FAILED, rows, keptGroups(면접일이 지나 바꾸지 않은 조 수. 2026-12-04), error }]
const busy = ref(false)
let seq = 0

const isExcel = (f) => /\.xlsx?$/i.test(f.name)
const squash = (s) => s.replace(/\s+/g, '').toLowerCase()
/** 파일 이름으로 면접 종류 미리 고르기. 2026-12-18 에 이름이 바뀌었다(직무 → 기술면접, 인성 → 임원면접). 옛 낱말도 알아본다. 못 고르면 '' */
function guess(name) {
  const n = squash(name)
  const OLD = { JOB: '직무', PERSONALITY: '인성' }
  const hits = KINDS.value.filter((k) => [squash(k.name).replace('면접', ''), OLD[k.interviewType]].filter(Boolean).some((w) => n.includes(w)))
  return hits.length === 1 ? hits[0].interviewType : ''
}
const all = computed(() => SECTIONS.flatMap((s) => picked.value[s.file]))
const count = computed(() => all.value.length)
const unchosen = computed(() => all.value.filter((x) => !x.type).length)

function add(section, files) {
  error.value = ''
  const list = [...files]
  const bad = list.filter((f) => !isExcel(f))
  const good = list.filter(isExcel)
  const room = MAX - picked.value[section].length
  if (bad.length) error.value = `엑셀 파일(.xlsx · .xls)만 올릴 수 있습니다. 뺀 파일: ${bad.map((f) => f.name).join(', ')}`
  if (good.length > room) error.value = `한 부분에 파일은 ${MAX}개까지 넣을 수 있습니다. 뺀 파일: ${good.slice(Math.max(room, 0)).map((f) => f.name).join(', ')}`
  const rows = good.slice(0, Math.max(room, 0)).map((f) => ({ id: ++seq, file: f, type: guess(f.name) }))
  picked.value = { ...picked.value, [section]: [...picked.value[section], ...rows] }
}
function drop(section, id) {
  picked.value = { ...picked.value, [section]: picked.value[section].filter((x) => x.id !== id) }
  error.value = ''
}
function choose(section, id, type) {
  picked.value = { ...picked.value, [section]: picked.value[section].map((x) => (x.id === id ? { ...x, type } : x)) }
}
const ready = computed(() => count.value > 0 && !unchosen.value)
/** 그 부분 · 그 면접 종류의 올린 기록 글 */
const stamp = (u) => [`${md(u.uploadedAt)} ${hm(u.uploadedAt)}`, u.uploadedBy].filter(Boolean).join(' · ') // 올린 때 · 사람만(API 명세 10.2)
function putSamples() {
  const next = { ...picked.value }
  SECTIONS.forEach((s) => {
    const have = new Set(next[s.file].map((x) => x.type))
    const more = KINDS.value.filter((k) => !have.has(k.interviewType)).map((k) => ({ id: ++seq, file: new File(['mock'], `65_${k.name.replace(/\s*면접$/, '')}_${s.name.replace(/\s+/g, '')}.xlsx`), type: k.interviewType }))
    next[s.file] = [...next[s.file], ...more]
  })
  picked.value = next
}
async function start() {
  if (!ready.value || busy.value) return
  busy.value = true
  // 면접 종류마다 지원자 일정 → 면접위원 순서로, (부분, 면접 종류)마다 파일들을 함께 올린다
  const order = KINDS.value.flatMap((k) => SECTIONS.map((s) => ({ slot: slotOf(k.interviewType, s.file), files: picked.value[s.file].filter((x) => x.type === k.interviewType).map((x) => x.file), label: `${k.name} · ${s.name}` }))).filter((o) => o.slot && o.files.length)
  jobs.value = order.map((o) => ({ label: o.label, fileName: o.files.map((f) => f.name).join(', '), count: o.files.length, state: 'WAITING', rows: 0, keptGroups: 0, error: '' }))
  for (let i = 0; i < order.length; i += 1) {
    jobs.value[i].state = 'UPLOADING'
    try {
      const r = await props.upload(order[i].slot, order[i].files)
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
</script>

<template>
  <Modal title="일정 파일 올리기" wide @close="close">
    <div v-if="!jobs" class="space-y-4">
      <!-- 부분 둘: 지원자 일정, 면접위원. 파일마다 면접 종류를 고른다 -->
      <section v-for="s in SECTIONS" :key="s.file" class="space-y-2">
        <div class="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
          <p class="flex items-center gap-1.5 text-[0.95rem] font-bold"><component :is="s.icon" :size="16" class="text-brand" />{{ s.name }}</p>
          <p class="text-[0.78rem] text-faint">{{ s.hint }}</p>
          <p class="ml-auto text-[0.8rem] tabular-nums text-faint">
            <template v-for="(k, i) in KINDS" :key="k.interviewType">
              <template v-if="i"> · </template>{{ k.name }} <template v-if="slotOf(k.interviewType, s.file)?.existing">올림 {{ stamp(slotOf(k.interviewType, s.file).existing) }}</template><template v-else>없음</template>
            </template>
          </p>
        </div>

        <!-- 끌어다 놓거나 눌러서 여러 개 고르는 자리 -->
        <label
          class="flex cursor-pointer items-center gap-3 rounded-lg border-2 border-dashed px-4 py-2.5 transition-colors"
          :class="dragging === s.file ? 'border-brand bg-sunken' : 'border-line hover:bg-sunken'"
          @dragover.prevent="dragging = s.file"
          @dragleave="dragging = ''"
          @drop.prevent="dragging = ''; add(s.file, $event.dataTransfer.files)"
        >
          <input type="file" accept=".xlsx,.xls" multiple class="sr-only" @change="add(s.file, $event.target.files); $event.target.value = ''" />
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-sunken text-sub"><UploadCloud :size="18" /></span>
          <span class="min-w-0">
            <span class="block font-semibold">{{ s.name }} 파일을 끌어다 놓거나 눌러서 고르세요</span>
            <span class="block text-[0.82rem] text-sub">여러 개 · 최대 {{ MAX }}개 · 파일마다 면접 종류를 고릅니다</span>
          </span>
        </label>

        <!-- 넣은 파일: 이름 · 면접 종류 셀렉트 · 빼기 -->
        <ul v-if="picked[s.file].length" class="space-y-1.5">
          <li v-for="x in picked[s.file]" :key="x.id" class="flex items-center gap-2 rounded-md border px-3 py-1.5" :class="x.type ? 'border-line' : 'border-bad'">
            <FileSpreadsheet :size="16" class="shrink-0" :class="x.type ? 'text-brand' : 'text-faint'" />
            <span class="min-w-0 flex-1 truncate text-[0.9rem]" :title="x.file.name">{{ x.file.name }}</span>
            <select class="input h-8 w-36 shrink-0 text-[0.86rem]" :class="{ 'border-bad': !x.type }" :value="x.type" :aria-label="`${x.file.name}의 면접 종류`" @change="choose(s.file, x.id, $event.target.value)">
              <option value="">면접 종류 고르기</option>
              <option v-for="k in KINDS" :key="k.interviewType" :value="k.interviewType">{{ k.name }}</option>
            </select>
            <button type="button" class="btn btn-ghost btn-icon btn-sm" :aria-label="`${x.file.name} 빼기`" title="빼기" @click="drop(s.file, x.id)"><X :size="15" /></button>
          </li>
        </ul>
      </section>

      <p v-if="unchosen" class="flex items-center gap-1.5 border-l-2 border-bad pl-3 text-[0.88rem] font-semibold text-bad"><TriangleAlert :size="15" />면접 종류를 고르지 않은 파일이 {{ unchosen }}개 있습니다. 골라 주세요.</p>
      <p v-if="error" class="flex items-start gap-2 border-l-2 border-bad pl-3 text-[0.88rem] font-medium text-bad" role="alert"><TriangleAlert :size="15" class="mt-0.5 shrink-0" />{{ error }}</p>

      <ul class="space-y-1 text-[0.84rem] leading-snug text-sub">
        <li>· 면접 차수마다 받은 파일(예: 65 인성, 65 직무, 66 인성)을 모두 넣고 파일마다 면접 종류를 고르세요. 같은 면접 종류의 파일은 합쳐서 올립니다.</li>
        <li>· 다시 올리면 파일에 든 조만 새 내용으로 바뀌고, 파일에 없는 조는 그대로입니다. 면접일이 지난 조도 그대로 둡니다.</li>
        <li>· 기술면접과 임원면접은 조가 따로입니다. 같은 면접 종류에서는 차수가 달라도 같은 조 이름이면 한 조로 합칩니다.</li>
      </ul>
    </div>

    <!-- 올리는 중 · 올린 뒤 -->
    <div v-else class="space-y-3">
      <p v-if="busy" class="flex items-center gap-2 font-semibold text-brand"><LoaderCircle :size="17" class="animate-spin" />올리는 중입니다. 창을 닫지 마세요.</p>
      <p v-else-if="failedCount" class="flex items-center gap-2 font-semibold text-bad"><CircleX :size="18" />{{ failedCount }}곳을 올리지 못했습니다. 창을 닫고 그 파일만 다시 올려 주세요.</p>
      <p v-else class="flex items-center gap-2 font-semibold text-ok"><CircleCheckBig :size="18" />모든 파일을 올렸습니다.</p>
      <ul class="space-y-2">
        <li v-for="(j, i) in jobs" :key="i" class="rounded-md border px-3 py-2" :class="j.state === 'FAILED' ? 'border-bad' : 'border-line'">
          <div class="flex items-center gap-2.5">
            <CircleCheckBig v-if="j.state === 'DONE'" :size="16" class="shrink-0 text-ok" />
            <CircleX v-else-if="j.state === 'FAILED'" :size="16" class="shrink-0 text-bad" />
            <LoaderCircle v-else-if="j.state === 'UPLOADING'" :size="16" class="shrink-0 animate-spin text-brand" />
            <Clock v-else :size="16" class="shrink-0 text-faint" />
            <span class="w-44 shrink-0 font-semibold">{{ j.label }}</span>
            <span class="min-w-0 flex-1 truncate text-sub" :title="j.fileName">파일 {{ j.count }}개 · {{ j.fileName }}</span>
            <span v-if="j.state === 'DONE'" class="shrink-0 text-[0.84rem] tabular-nums text-sub" :title="j.keptGroups ? '면접일이 지난 조는 바꾸지 않습니다' : ''"><b class="text-ok">{{ j.rows }}</b>행 올림<template v-if="j.keptGroups"> · 면접일이 지난 조 {{ j.keptGroups }}개는 그대로 둠</template></span>
            <span v-else-if="j.state === 'FAILED'" class="shrink-0 text-[0.84rem] font-medium text-bad">올리지 못함</span>
            <span v-else-if="j.state === 'WAITING'" class="shrink-0 text-[0.84rem] text-faint">기다리는 중</span>
          </div>
          <!-- 오류 글은 자르지 않는다(2026-12-22): 어느 파일 · 어느 줄이 틀렸는지 끝까지 보여야 고칠 수 있다 -->
          <p v-if="j.state === 'FAILED'" class="mt-1 break-words pl-[26px] text-[0.84rem] leading-snug text-bad">{{ j.error }}</p>
        </li>
      </ul>
    </div>

    <p v-if="!jobs && granted" class="mt-3 text-[0.84rem] leading-snug text-faint">면접위원 파일에 든 사람은 저절로 면접위원 권한을 받습니다. 지금 <b class="tabular-nums text-sub">{{ granted }}명</b>(기술 · 임원 합쳐)이 받았고, 각자 마지막 면접일 + 3일까지입니다(그다음 날 0시에 회수).</p>

    <template #footer>
      <template v-if="!jobs">
        <button v-if="isMock" type="button" class="btn btn-ghost mr-auto" title="목업 전용: 부분마다 면접 종류별 견본 파일을 하나씩 넣습니다" @click="putSamples"><FlaskConical :size="15" />견본 파일 넣기</button>
        <button type="button" class="btn" @click="close">취소</button>
        <button type="button" class="btn btn-primary" :disabled="!ready" @click="start">{{ count ? `${count}개 파일 올리기` : '올리기' }}</button>
      </template>
      <button v-else type="button" class="btn btn-primary" :disabled="busy" @click="close">닫기</button>
    </template>
  </Modal>
</template>
