<script setup>
// 엑셀 파일 여러 개를 한 번에 올리는 팝업. 파일마다 "어느 정보의 파일인지"(kind)를 정해 하나씩 올린다.
// 신입의 지원자 파일 8개를 올린다(면접 일정 파일도 같이 쓰다가 2026-12-03부터 네 칸 팝업 ScheduleUploadDialog.vue 로 옮겼다). 개발팀 interview-frontend 의 UploadDialog.vue 를 본보기로 썼다.
//  - 파일 이름으로 어느 정보인지 알아맞히고(kinds 의 keywords), 틀리면 사용자가 고친다.
//  - 한 정보에 파일은 하나다. 요청 한 번에 파일 하나씩, kinds 의 순서대로 올린다. 한 파일이 실패해도 나머지는 계속 올린다.
//  - 이미 올린 정보의 파일을 다시 올리면 그 정보 전체가 바뀐다. 무엇이 바뀌는지 보여 주고 확인을 받은 뒤에만 올린다(kinds 의 existing).
//  - 실제 서비스에서는 서버가 엑셀의 첫 행(열 이름)을 읽어 어느 정보인지 확인한다. 목업은 파일 내용을 읽지 않는다.
//  - 올릴 범위를 고르지 않는다(2026-12-03 사용자 지시. 지원자 파일에서 먼저 빼고, 같은 날 면접 일정 파일에서도 뺐다). 서버가 파일에 든 유형의 줄만 바꾸고 파일에 없는 유형의 줄은 그대로 둔다(byFileType).
//    지원자 파일은 파일의 유형 값으로, 일정 파일은 유형 칸이 없어 접수번호로 지원자 목록에서 유형을 읽는다(면접위원 파일은 그 조에 든 지원자의 유형).
//    범위 "전체"로 다시 올리기 전에 묻던 창(2026-11-29)과 범위를 고르는 줄도 함께 없앴다.
// [디자인 시안 2026-11-29] 다시 올릴 때의 경고와 실패 까닭을 색 면 대신 왼쪽 세로선으로 바꿨다. 동작과 데이터는 그대로다.
import { computed, ref, watch } from 'vue'
import { CircleCheckBig, FileSpreadsheet, FlaskConical, LoaderCircle, TriangleAlert, UploadCloud, X } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import { isMock } from '@/api/index.js'
import { hm, md } from '@/lib/format.js'

const props = defineProps({
  title: { type: String, required: true },
  kinds: { type: Array, required: true }, // [{ key, name, keywords[], existing?: { uploadedAt, uploadedBy } }]. existing 은 이미 올린 파일(없으면 처음 올리는 것)
  hint: { type: String, default: '' }, // 끌어다 놓는 자리 아래의 한 줄
  notes: { type: Array, default: () => [] }, // 안내 글
  byFileType: Boolean, // 파일에 든 유형의 줄만 바뀐다(지원자 파일 · 일정 파일). 다시 올릴 때의 안내 글이 달라진다
  upload: { type: Function, required: true }, // (kindKey, file) => Promise<{ rows, kept?, keptOtherRows? }>
})
const emit = defineEmits(['close', 'uploaded'])

const picked = ref([]) // [{ file, kind }]
const dragging = ref(false)
const error = ref('')
const busy = ref(false)
const jobs = ref(null) // 올리기 시작하면 파일마다 한 줄: { kindName, fileName, state: WAITING | UPLOADING | DONE | FAILED, rows, error }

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
// 목업 전용: 정보마다 세 유형이 모두 든 견본 파일을 하나씩 넣는다. 한 유형만 든 파일은 이름에 유형 이름을 넣어 직접 올린다(가짜 서버는 파일 이름으로 유형을 맞힌다)
const sampleFile = (k) => new File(['mock'], `2026_신입_${k.name}.xlsx`)
function putSamples() {
  error.value = ''
  const mine = picked.value.filter((x) => !x.sample) // 직접 넣은 파일은 그대로 둔다
  picked.value = [...mine, ...props.kinds.filter((k) => !mine.some((x) => x.kind === k.key)).map((k) => ({ file: sampleFile(k), kind: k.key, sample: true }))]
}

const unknown = computed(() => picked.value.filter((x) => !x.kind).length)
const doubled = computed(() => props.kinds.filter((k) => picked.value.filter((x) => x.kind === k.key).length > 1).map((k) => k.name))
const missing = computed(() => props.kinds.filter((k) => !picked.value.some((x) => x.kind === k.key)).map((k) => k.name))
// 이미 올린 정보를 다시 올리는 파일: 그 정보 전체가 새 파일로 바뀐다
// 이미 올린 정보의 올린 때 · 사람(올린 기록 표가 없어 파일 이름 · 줄 수는 보여 주지 않는다. API 명세 10.2)
const stamp = (u) => [`${md(u.uploadedAt)} ${hm(u.uploadedAt)}`, u.uploadedBy].filter(Boolean).join(' · ')
const replacing = computed(() => props.kinds.filter((k) => k.existing && picked.value.some((x) => x.kind === k.key)))
const agreed = ref(false)
// 바뀌는 정보가 달라지면 확인을 다시 받는다
watch(() => replacing.value.map((k) => k.key).join(), () => (agreed.value = false))
const ready = computed(() => picked.value.length > 0 && !unknown.value && !doubled.value.length && (!replacing.value.length || agreed.value))
const kindName = (key) => props.kinds.find((k) => k.key === key)?.name || ''

async function start() {
  if (!ready.value || busy.value) return
  busy.value = true
  error.value = ''
  // kinds 의 순서대로 올린다(지원자 파일은 기본사항이 먼저)
  const order = props.kinds.map((k) => picked.value.find((x) => x.kind === k.key)).filter(Boolean)
  jobs.value = order.map((x) => ({ kindName: kindName(x.kind), fileName: x.file.name, state: 'WAITING', rows: 0, error: '' }))
  for (let i = 0; i < order.length; i += 1) {
    jobs.value[i].state = 'UPLOADING'
    try {
      const res = await props.upload(order[i].kind, order[i].file)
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
      <!-- (맨 위에 둔다: 파일이 많으면 아래쪽은 스크롤해야 보인다) 다시 올리는 정보: 무엇이 바뀌는지 보여 주고 확인을 받는다 -->
      <div v-if="replacing.length" class="space-y-2 border-l-2 border-warn pl-3.5 text-[0.9rem] text-warn" role="alert">
        <p class="flex items-start gap-2 font-semibold"><TriangleAlert :size="16" class="mt-0.5 shrink-0" /><span v-if="byFileType">이미 올린 정보 {{ replacing.length }}개에서, 새 파일에 든 유형(공채 · 인턴 · 장학생)의 지원자 줄이 새 파일의 내용으로 바뀝니다. 그 유형인데 새 파일에 없는 지원자의 줄은 없어집니다. 새 파일에 없는 유형의 줄은 그대로입니다.</span><span v-else>이미 올린 정보 {{ replacing.length }}개가 새 파일의 내용으로 통째로 바뀝니다. 새 파일에 없는 줄은 없어집니다.</span></p>
        <ul class="space-y-0.5 pl-6 text-sub">
          <li v-for="k in replacing" :key="k.key" class="tabular-nums">· <b>{{ k.name }}</b>: {{ stamp(k.existing) }} 올림</li>
        </ul>
        <label class="flex cursor-pointer items-center gap-2 pl-6 font-semibold text-ink">
          <input v-model="agreed" type="checkbox" class="h-4 w-4 accent-[rgb(var(--brand))]" />{{ byFileType ? '새 파일이 그 유형의 지원자 모두를 담고 있는 것을 확인했습니다' : '새 파일이 전체 내용을 담고 있는 것을 확인했습니다' }}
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
          <p v-if="j.state === 'DONE' && j.keptOther" class="border-t border-line px-3 py-1.5 text-[0.86rem] tabular-nums text-sub">{{ byFileType ? '파일에 없는 유형' : '다른 유형' }}의 {{ j.keptOther }}줄은 그대로 두었습니다.</p>
          <p v-if="j.state === 'FAILED'" class="border-l-2 border-t border-l-bad border-t-line px-3 py-2 text-[0.88rem] text-bad">{{ j.error }}</p>
        </li>
      </ul>
    </div>

    <template #footer>
      <template v-if="!jobs">
        <button v-if="isMock" type="button" class="btn btn-ghost mr-auto" title="목업 전용: 세 유형이 모두 든 견본 파일을 정보마다 하나씩 넣습니다" @click="putSamples"><FlaskConical :size="15" />견본 파일 넣기</button>
        <button type="button" class="btn" @click="close">취소</button>
        <button type="button" class="btn btn-primary" :disabled="!ready" @click="start">{{ picked.length ? `${picked.length}개 파일 올리기` : '올리기' }}</button>
      </template>
      <template v-else>
        <button type="button" class="btn" :disabled="busy" @click="again">다른 파일 올리기</button>
        <button type="button" class="btn btn-primary" :disabled="busy" @click="close">닫기</button>
      </template>
    </template>
  </Modal>
</template>
