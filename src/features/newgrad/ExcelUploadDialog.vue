<script setup>
// 엑셀 파일 여러 개를 한 번에 올리는 팝업. 파일마다 "어느 정보의 파일인지"(kind)를 정해 하나씩 올린다.
// 신입의 지원자 파일 8개와 면접 일정 파일 2개가 같이 쓴다. 개발팀 interview-frontend 의 UploadDialog.vue 를 본보기로 썼다.
//  - 파일 이름으로 어느 정보인지 알아맞히고(kinds 의 keywords), 틀리면 사용자가 고친다.
//  - 한 정보에 파일은 하나다. 요청 한 번에 파일 하나씩, kinds 의 순서대로 올린다. 한 파일이 실패해도 나머지는 계속 올린다.
//  - 이미 올린 정보의 파일을 다시 올리면 그 정보 전체가 바뀐다. 무엇이 바뀌는지 보여 주고 확인을 받은 뒤에만 올린다(kinds 의 existing).
//  - 실제 서비스에서는 서버가 엑셀의 첫 행(열 이름)을 읽어 어느 정보인지 확인한다. 목업은 파일 내용을 읽지 않는다.
//  - 올릴 범위(scopes. 지원자 파일과 일정 파일이 쓴다): 전체 또는 유형 하나. 유형 하나를 고르면 그 유형의 줄만 바뀌고 다른 유형의 줄은 그대로다. 고른 범위는 함께 올리는 모든 파일에 적용한다.
//  - 2026-11-29 사용자 지시: 여러 유형의 줄이 이미 있는데 범위 "전체"로 다시 올리면 모든 유형의 줄이 바뀐다. 올리기 전에 어느 유형 몇 명의 줄이 바뀌는지 적어 한 번 묻는다(typeCounts 를 받은 때에만).
// [디자인 시안 2026-11-29] 다시 올릴 때의 경고와 실패 까닭을 색 면 대신 왼쪽 세로선으로 바꿨다. 동작과 데이터는 그대로다.
import { computed, ref, watch } from 'vue'
import { CircleCheckBig, FileSpreadsheet, FlaskConical, LoaderCircle, TriangleAlert, UploadCloud, X } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import { isMock } from '@/api/index.js'

const props = defineProps({
  title: { type: String, required: true },
  kinds: { type: Array, required: true }, // [{ key, name, keywords[], existing?: { fileName, rows, edits } }]. existing 은 이미 올린 파일(없으면 처음 올리는 것)
  hint: { type: String, default: '' }, // 끌어다 놓는 자리 아래의 한 줄
  notes: { type: Array, default: () => [] }, // 안내 글
  scopes: { type: Array, default: () => [] }, // 올릴 범위 [{ value('' = 전체), label(단추 글), name(유형 이름. 전체는 '') }]. 비어 있으면 범위를 고르는 줄이 없다
  initialScope: { type: String, default: '' }, // 창을 열 때 골라져 있는 범위
  scopeRule: { type: String, default: '' }, // 유형을 골랐을 때 덧붙이는 설명. 비어 있으면 지원자 파일의 설명(유형 칸)을 쓴다
  typeCounts: { type: Array, default: () => [] }, // 지금 있는 지원자의 유형별 수 [{ name, count }]. 둘 이상의 유형에 지원자가 있으면 "전체"로 올리기 전에 묻는다. 비어 있으면 묻지 않는다
  typeCountsFrom: { type: String, default: 'rows' }, // rows: 그 수가 곧 바뀌는 줄의 수다(지원자 파일). applicants: 지원자 목록의 수다(일정 파일. 일정의 줄을 유형별로 세는 값이 없다)
  upload: { type: Function, required: true }, // (kindKey, file, scope) => Promise<{ rows, kept?, keptOtherRows? }>
})
const emit = defineEmits(['close', 'uploaded'])

const picked = ref([]) // [{ file, kind }]
const dragging = ref(false)
const error = ref('')
const busy = ref(false)
const jobs = ref(null) // 올리기 시작하면 파일마다 한 줄: { kindName, fileName, state: WAITING | UPLOADING | DONE | FAILED, rows, error }

// 올릴 범위: '' = 전체
const scope = ref(props.scopes.some((s) => s.value === props.initialScope) ? props.initialScope : '')
const scopeName = computed(() => props.scopes.find((s) => s.value === scope.value)?.name || '')
const scopeLabel = computed(() => props.scopes.find((s) => s.value === scope.value)?.label || '')
const otherNames = computed(() => props.scopes.filter((s) => s.value && s.value !== scope.value).map((s) => s.name).join(' · '))

const squash = (s) => s.replace(/\s+/g, '').toLowerCase()
const guess = (fileName) => props.kinds.find((k) => k.keywords.some((w) => squash(fileName).includes(squash(w))))?.key || ''

function pick(list) {
  error.value = ''
  const files = [...(list || [])]
  if (!files.length) return
  const bad = files.filter((f) => !/\.xlsx?$/i.test(f.name))
  if (bad.length) error.value = `엑셀 파일(.xlsx · .xls)만 올릴 수 있습니다. 뺀 파일: ${bad.map((f) => f.name).join(', ')}`
  // 같은 파일(이름과 크기가 같은 것)을 두 번 넣지 않는다
  const fresh = files.filter((f) => /\.xlsx?$/i.test(f.name) && !picked.value.some((x) => x.file.name === f.name && x.file.size === f.size))
  picked.value = [...picked.value, ...fresh.map((file) => ({ file, kind: guess(file.name) }))]
}
// 목업 전용: 정보마다 견본 파일을 하나씩 넣는다. 고른 범위의 견본만 넣는다(공채만이면 공채 지원자만 든 견본. 2026-11-29 사용자 지시).
// 파일 이름에 유형을 적어 어느 유형의 견본인지 보이게 한다(가짜 서버는 고른 범위의 견본 줄만 넣는다)
const sampleFile = (k) => new File(['mock'], `2026_${scopeName.value || '신입'}_${k.name}.xlsx`)
function putSamples() {
  error.value = ''
  const mine = picked.value.filter((x) => !x.sample) // 직접 넣은 파일은 그대로 둔다
  picked.value = [...mine, ...props.kinds.filter((k) => !mine.some((x) => x.kind === k.key)).map((k) => ({ file: sampleFile(k), kind: k.key, sample: true }))]
}
// 범위를 바꾸면 넣어 둔 견본도 그 범위의 견본으로 바꾼다(인턴만을 골랐는데 공채 견본이 남지 않게)
watch(scope, () => {
  if (picked.value.some((x) => x.sample)) picked.value = picked.value.map((x) => (x.sample ? { ...x, file: sampleFile(props.kinds.find((k) => k.key === x.kind)) } : x))
})

const unknown = computed(() => picked.value.filter((x) => !x.kind).length)
const doubled = computed(() => props.kinds.filter((k) => picked.value.filter((x) => x.kind === k.key).length > 1).map((k) => k.name))
const missing = computed(() => props.kinds.filter((k) => !picked.value.some((x) => x.kind === k.key)).map((k) => k.name))
// 이미 올린 정보를 다시 올리는 파일: 그 정보 전체가 새 파일로 바뀐다
const replacing = computed(() => props.kinds.filter((k) => k.existing && picked.value.some((x) => x.kind === k.key)))
const agreed = ref(false)
// 바뀌는 것이 달라지면(정보나 범위) 확인을 다시 받는다
watch(() => `${scope.value}|${replacing.value.map((k) => k.key).join()}`, () => (agreed.value = false))
const ready = computed(() => picked.value.length > 0 && !unknown.value && !doubled.value.length && (!replacing.value.length || agreed.value))
const kindName = (key) => props.kinds.find((k) => k.key === key)?.name || ''

// ---- "전체"로 올리기 전에 묻기: 여러 유형의 줄이 이미 있고, 이미 올린 정보를 범위 "전체"로 다시 올릴 때 ----
const existingTypes = computed(() => props.typeCounts.filter((t) => t.count > 0))
const existingText = computed(() => existingTypes.value.map((t) => `${t.name} ${t.count.toLocaleString()}명`).join(' · '))
const wipeAsk = ref(false)
const needsWipeAsk = computed(() => props.scopes.length > 0 && !scope.value && replacing.value.length > 0 && existingTypes.value.length > 1)
function start() {
  if (!ready.value || busy.value) return
  if (needsWipeAsk.value) wipeAsk.value = true
  else run()
}
function confirmWipe() {
  wipeAsk.value = false
  run()
}

async function run() {
  if (!ready.value || busy.value) return
  busy.value = true
  error.value = ''
  // kinds 의 순서대로 올린다(지원자 파일은 기본사항이 먼저)
  const order = props.kinds.map((k) => picked.value.find((x) => x.kind === k.key)).filter(Boolean)
  jobs.value = order.map((x) => ({ kindName: kindName(x.kind), fileName: x.file.name, state: 'WAITING', rows: 0, error: '' }))
  for (let i = 0; i < order.length; i += 1) {
    jobs.value[i].state = 'UPLOADING'
    try {
      const res = await props.upload(order[i].kind, order[i].file, scope.value)
      // kept: 면접일이 지나 앞의 내용을 그대로 둔 지원자 수(지원자 정보 파일을 다시 올릴 때. 2026-11-27 사용자 결정)
      Object.assign(jobs.value[i], { state: 'DONE', rows: res.rows, kept: res.kept || 0, keptOther: res.keptOtherRows || 0 })
    } catch (e) {
      Object.assign(jobs.value[i], { state: 'FAILED', error: e.message })
    }
  }
  busy.value = false
  // 하나라도 올라가면 목록을 다시 읽는다. 올리지 못한 파일 수를 함께 알린다(알림 글이 팝업의 결과와 어긋나지 않게)
  const ok = jobs.value.filter((j) => j.state === 'DONE').length
  if (ok) emit('uploaded', { ok, failed: jobs.value.filter((j) => j.state === 'FAILED').length })
}
const failed = computed(() => (jobs.value || []).filter((j) => j.state === 'FAILED').length)
const again = () => {
  jobs.value = null
  picked.value = []
}
// 올리는 동안에는 닫지 않는다
const close = () => !busy.value && emit('close')
</script>

<template>
  <Modal :title="title" wide @close="close">
    <!-- 1. 파일 고르기 -->
    <div v-if="!jobs" class="space-y-3">
      <!-- 올릴 범위: 전체 또는 유형 하나. 다시 올릴 때 무엇이 지워지는지가 여기서 갈린다 -->
      <div v-if="scopes.length" class="space-y-1.5">
        <div class="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[0.88rem]">
          <span class="font-semibold text-sub">올릴 범위</span>
          <span class="flex overflow-hidden rounded-md border border-line" role="radiogroup" aria-label="올릴 범위">
            <button v-for="s in scopes" :key="s.value" type="button" role="radio" :aria-checked="scope === s.value" class="h-8 px-3 font-semibold transition-colors" :class="scope === s.value ? 'bg-brand-soft text-brand-ink' : 'text-sub hover:bg-sunken'" @click="scope = s.value">{{ s.label }}</button>
          </span>
        </div>
        <p v-if="scopeName" class="text-[0.88rem] leading-snug text-sub"><b class="text-ink">{{ scopeName }} 지원자의 줄만 바꿉니다.</b> {{ otherNames }}의 줄은 그대로 둡니다. <template v-if="scopeRule">{{ scopeRule }}</template><template v-else>파일에서 유형 칸이 빈 줄은 {{ scopeName }} 유형으로 넣고, 다른 유형이 적힌 줄이 있으면 올리지 않습니다.</template></p>
        <p v-else class="text-[0.88rem] leading-snug text-sub"><b class="text-ink">파일마다 그 정보의 줄 전체를 바꿉니다.</b> 세 유형이 한 파일에 들어 있을 때 고릅니다. 유형마다 파일이 따로 있으면 유형을 골라 올리세요.</p>
      </div>
      <!-- (맨 위에 둔다: 파일이 많으면 아래쪽은 스크롤해야 보인다) 다시 올리는 정보: 무엇이 바뀌는지 보여 주고 확인을 받는다 -->
      <div v-if="replacing.length" class="space-y-2 border-l-2 border-warn pl-3.5 text-[0.9rem] text-warn" role="alert">
        <p class="flex items-start gap-2 font-semibold"><TriangleAlert :size="16" class="mt-0.5 shrink-0" /><span v-if="scopeName">이미 올린 정보 {{ replacing.length }}개에서 {{ scopeName }} 지원자의 줄이 새 파일의 내용으로 바뀝니다. 새 파일에 없는 {{ scopeName }} 지원자의 줄은 없어집니다. {{ otherNames }}의 줄은 그대로입니다.</span><span v-else>이미 올린 정보 {{ replacing.length }}개가 새 파일의 내용으로 통째로 바뀝니다. 새 파일에 없는 줄은 없어집니다.</span></p>
        <ul class="space-y-0.5 pl-6 text-sub">
          <li v-for="k in replacing" :key="k.key" class="tabular-nums">· <b>{{ k.name }}</b>: 지금 <template v-if="scopeName">모든 유형을 합쳐 </template>{{ k.existing.rows }}행({{ k.existing.fileName }})<template v-if="k.existing.edits"> · <b>화면에서 고친 {{ k.existing.edits }}번이 사라집니다</b></template></li>
        </ul>
        <label class="flex cursor-pointer items-center gap-2 pl-6 font-semibold text-ink">
          <input v-model="agreed" type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" />{{ scopeName ? `새 파일이 ${scopeName} 지원자 모두를 담고 있는 것을 확인했습니다` : '새 파일이 전체 내용을 담고 있는 것을 확인했습니다' }}
        </label>
      </div>
      <label
        class="flex cursor-pointer flex-col items-center gap-2 rounded-lg border-2 border-dashed px-6 text-center transition-colors"
        :class="[dragging ? 'border-brand bg-sunken' : 'border-line hover:bg-sunken', picked.length ? 'py-5' : 'py-9']"
        @dragover.prevent="dragging = true"
        @dragleave="dragging = false"
        @drop.prevent="dragging = false; pick($event.dataTransfer.files)"
      >
        <input type="file" accept=".xlsx,.xls" multiple class="sr-only" @change="pick($event.target.files); $event.target.value = ''" />
        <span class="flex h-12 w-12 items-center justify-center rounded-lg bg-sunken text-sub"><UploadCloud :size="24" /></span>
        <p class="font-semibold">{{ picked.length ? '파일을 더 끌어다 놓거나 눌러서 더하세요' : '엑셀 파일을 끌어다 놓거나 눌러서 고르세요' }}</p>
        <p v-if="hint" class="text-[0.86rem] text-sub">{{ hint }}</p>
      </label>

      <ul v-if="picked.length" class="divide-y divide-line rounded-md border border-line">
        <li v-for="(x, i) in picked" :key="x.file.name + x.file.size" class="flex items-center gap-2.5 px-3 py-2">
          <FileSpreadsheet :size="17" class="shrink-0 text-faint" />
          <span class="min-w-0 flex-1 truncate text-[0.93rem] font-medium" :title="x.file.name">{{ x.file.name }}</span>
          <select v-model="x.kind" class="input h-8 w-44 shrink-0 text-[0.88rem]" :class="x.kind ? '' : 'border-bad'" :aria-label="`${x.file.name}의 정보`">
            <option value="">어느 정보인지 고르기</option>
            <option v-for="k in kinds" :key="k.key" :value="k.key">{{ k.name }}</option>
          </select>
          <button type="button" class="btn btn-ghost btn-icon btn-sm" :aria-label="`${x.file.name} 빼기`" title="빼기" @click="picked.splice(i, 1)"><X :size="15" /></button>
        </li>
      </ul>

      <p v-if="error" class="flex items-start gap-2 border-l-2 border-bad pl-3 text-[0.9rem] font-medium text-bad" role="alert"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />{{ error }}</p>
      <p v-if="unknown" class="flex items-start gap-2 border-l-2 border-bad pl-3 text-[0.9rem] font-medium text-bad"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />어느 정보인지 알 수 없는 파일이 {{ unknown }}개 있습니다. 파일 오른쪽에서 골라 주세요.</p>
      <p v-if="doubled.length" class="flex items-start gap-2 border-l-2 border-bad pl-3 text-[0.9rem] font-medium text-bad"><TriangleAlert :size="16" class="mt-0.5 shrink-0" />한 정보에는 파일을 하나만 올립니다. 겹친 정보: {{ doubled.join(', ') }}</p>
      <p v-if="picked.length && missing.length" class="text-[0.86rem] text-sub">이번에 올리지 않는 정보: {{ missing.join(', ') }}</p>

      <ul class="space-y-1 text-[0.86rem] text-sub">
        <li v-for="n in notes" :key="n">· {{ n }}</li>
        <li>· 파일 이름으로 어느 정보인지 알아맞힙니다. 다르게 잡혔으면 파일 오른쪽에서 고칩니다.</li>
      </ul>
    </div>

    <!-- 2. 올리는 중 · 결과 -->
    <div v-else class="space-y-4">
      <p v-if="busy" class="flex items-center gap-2 font-semibold text-brand"><LoaderCircle :size="17" class="animate-spin" />올리는 중입니다. 창을 닫지 마세요.</p>
      <p v-else-if="!failed" class="flex items-center gap-2 font-semibold text-ok"><CircleCheckBig :size="18" />모든 파일을 올렸습니다.</p>
      <p v-else class="flex items-center gap-2 font-semibold"><TriangleAlert :size="17" class="text-bad" />올리지 못한 파일이 {{ failed }}개 있습니다. 고친 뒤 그 파일만 다시 올리세요.</p>

      <p v-if="scopeName" class="text-[0.88rem] text-sub">올린 범위: <b class="text-ink">{{ scopeLabel }}</b> · {{ otherNames }}의 줄은 바꾸지 않습니다.</p>

      <ul class="space-y-2">
        <li v-for="(j, i) in jobs" :key="i" class="overflow-hidden rounded-md border border-line">
          <div class="flex items-center gap-2.5 px-3 py-2">
            <LoaderCircle v-if="j.state === 'UPLOADING'" :size="16" class="shrink-0 animate-spin text-brand" />
            <CircleCheckBig v-else-if="j.state === 'DONE'" :size="16" class="shrink-0 text-ok" />
            <TriangleAlert v-else-if="j.state === 'FAILED'" :size="16" class="shrink-0 text-bad" />
            <FileSpreadsheet v-else :size="16" class="shrink-0 text-faint" />
            <span class="w-32 shrink-0 text-[0.93rem] font-semibold">{{ j.kindName }}</span>
            <span class="min-w-0 flex-1 truncate text-[0.88rem] text-sub" :title="j.fileName">{{ j.fileName }}</span>
            <span v-if="j.state === 'WAITING'" class="shrink-0 text-[0.82rem] text-faint">기다리는 중</span>
            <span v-else-if="j.state === 'UPLOADING'" class="shrink-0 text-[0.82rem] font-semibold text-brand">올리는 중…</span>
            <span v-else-if="j.state === 'DONE'" class="shrink-0 text-[0.84rem] tabular-nums text-sub" :title="j.kept ? '면접일이 지난 지원자의 정보는 바꾸지 않습니다' : ''"><template v-if="j.keptOther"><b class="text-ok">{{ Math.max(0, j.rows - j.keptOther) }}</b>행 바꿈 · 전체 {{ j.rows }}행</template><template v-else><b class="text-ok">{{ j.rows }}</b>행 올림</template><template v-if="j.kept"> · 면접일이 지난 {{ j.kept }}명은 그대로 둠</template></span>
            <span v-else class="shrink-0 text-[0.84rem] font-semibold text-bad">올리지 못함</span>
          </div>
          <p v-if="j.state === 'DONE' && j.keptOther" class="border-t border-line px-3 py-1.5 text-[0.86rem] tabular-nums text-sub">다른 유형의 {{ j.keptOther }}줄은 그대로 두었습니다.</p>
          <p v-if="j.state === 'FAILED'" class="border-l-2 border-t border-l-bad border-t-line px-3 py-2 text-[0.88rem] text-bad">{{ j.error }}</p>
        </li>
      </ul>
    </div>

    <template #footer>
      <template v-if="!jobs">
        <button v-if="isMock" type="button" class="btn btn-ghost mr-auto" :title="scopeName ? `목업 전용: ${scopeName} 지원자만 든 견본 파일을 정보마다 하나씩 넣습니다` : '목업 전용: 세 유형이 모두 든 견본 파일을 정보마다 하나씩 넣습니다'" @click="putSamples"><FlaskConical :size="15" />{{ scopeName ? `${scopeName} 견본 파일 넣기` : '견본 파일 넣기' }}</button>
        <button type="button" class="btn" @click="close">취소</button>
        <button type="button" class="btn btn-primary" :disabled="!ready" @click="start">{{ picked.length ? `${picked.length}개 파일 올리기` : '올리기' }}</button>
      </template>
      <template v-else>
        <button type="button" class="btn" :disabled="busy" @click="again">다른 파일 올리기</button>
        <button type="button" class="btn btn-primary" :disabled="busy" @click="close">닫기</button>
      </template>
    </template>
  </Modal>

  <!-- 범위 "전체"로 다시 올리기 전에 한 번 묻는다: 다른 유형의 줄까지 바뀐다 -->
  <ConfirmDialog v-if="wipeAsk" title="전체로 올릴까요?" confirm-label="전체로 올리기" cancel-label="범위 고르기" danger @confirm="confirmWipe" @cancel="wipeAsk = false">
    <p v-if="typeCountsFrom === 'applicants'">전체로 올리면 <b class="text-ink">모든 유형의 일정 줄</b>이 새 파일의 내용으로 바뀝니다. 지금 지원자 목록에는 <b class="tabular-nums text-ink">{{ existingText }}</b>이 있습니다. 한 유형만 바꾸려면 범위를 골라 주세요.</p>
    <p v-else>전체로 올리면 <b class="tabular-nums text-ink">{{ existingText }}</b>의 줄이 모두 새 파일의 내용으로 바뀝니다. 한 유형만 바꾸려면 범위를 골라 주세요.</p>
    <p class="tabular-nums">다시 올리는 정보: {{ replacing.map((k) => `${k.name} ${k.existing.rows.toLocaleString()}행`).join(' · ') }}</p>
  </ConfirmDialog>
</template>
