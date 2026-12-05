<script setup>
// 첨부파일 목록(지원자 팝업의 "첨부파일" 탭): 파일마다 추출 결과를 보고, 눌러서 뽑힌 글을 읽고, 잘못 뽑혔으면 다시 추출한다(2026-11-27 사용자 요청).
// 채용 시스템은 원본 파일(워드 · PPT · PDF · 이미지 등)을 넘겨주고, 우리 시스템이 글자를 뽑는다(워드 · PPT · PDF는 텍스트 추출, 이미지와 스캔한 PDF는 OCR). 뽑힌 글은 질문 생성과 사전 리포트에 쓴다.
// 원본 파일을 보거나 내려받는 기능은 없다(2026-11-27 사용자 결정). 이 부품은 서버를 부르지 않는다. 다시 추출은 부모가 한다.
// files: [{ attachmentId, seq, docType, fileName, fileSize, kind, method, status, extractionStatus, reason, text, chars, check, locked, round, reextractedBy, extractedAt }]
// 2026-12-05(API 명세 11.2): 배지는 저장된 상태 여섯 가지(extractionStatus)로 적는다. 원본을 받기 전은 "받기 전", 받지 못했으면 "받기 실패"다(status 로는 추출 중 · 실패로 온다).
// locked: 면접일이 지난 지원자의 파일이다. 추출 결과와 뽑힌 글은 그대로 보이고 "다시 추출"만 없다(2026-11-27 사용자 결정).
import { ref, watch } from 'vue'
import { ChevronDown, FileText, FileType, Image as ImageIcon, Lock, Paperclip, Presentation, RefreshCw } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { mdhm } from '@/lib/format.js'
import { EXTRACT_METHOD, EXTRACT_STATE, FILE_KIND, labelOf } from '@/lib/labels.js'

const props = defineProps({
  files: { type: Array, required: true },
  owner: { type: String, default: '' }, // 지원자 번호. 바뀌면 펼친 파일을 다시 고른다
  busy: Boolean, // 다시 추출을 요청하는 중
})
const emit = defineEmits(['reextract'])

const ICON = { WORD: FileText, PPT: Presentation, PDF: FileType, IMAGE: ImageIcon }
const opened = ref(0) // 펼친 파일의 순번(0 = 모두 접음)
// 지원자가 바뀌면 확인이 필요한 파일부터 펼친다. 없으면 첫 파일
watch(() => props.owner, () => {
  opened.value = (props.files.find((f) => f.check) || props.files.find((f) => f.issue) || props.files[0])?.seq || 0
}, { immediate: true })

const size = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)}MB` : `${Math.max(1, Math.round(n / 1024))}KB`)
const meta = (f) => [
  labelOf(FILE_KIND, f.kind), labelOf(EXTRACT_METHOD, f.method), size(f.fileSize),
  ...(f.status === 'RUNNING' ? [] : [`${f.chars.toLocaleString()}자`]),
  ...(f.round && f.extractedAt ? [`${mdhm(f.extractedAt)}에 다시 추출${f.reextractedBy ? `(${f.reextractedBy})` : ''}`] : []),
].join(' · ')
</script>

<template>
  <EmptyState v-if="!files.length" title="첨부파일이 없습니다" hint="채용 시스템에서 넘어온 첨부파일이 없는 지원자입니다.">
    <template #icon><Paperclip :size="22" /></template>
  </EmptyState>
  <ul v-else>
    <li v-for="f in files" :key="f.seq" class="row-line">
      <div class="flex items-start gap-3 px-4 py-3">
        <button type="button" class="flex min-w-0 flex-1 items-start gap-3 text-left" :aria-expanded="opened === f.seq" :title="opened === f.seq ? '추출된 글 접기' : '눌러서 추출된 글 보기'" @click="opened = opened === f.seq ? 0 : f.seq">
          <span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-sunken text-sub"><component :is="ICON[f.kind] || Paperclip" :size="18" /></span>
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-center gap-2"><span class="text-[1rem] font-semibold">{{ f.docType }}</span><StatusBadge :map="EXTRACT_STATE" :value="f.extractionStatus || f.status" /></span>
            <span class="block truncate text-[0.84rem] text-faint" :title="f.fileName">{{ f.fileName }}</span>
            <span class="block text-[0.82rem] tabular-nums text-faint">{{ meta(f) }}</span>
            <span v-if="f.reason" class="mt-0.5 block text-[0.86rem] leading-snug" :class="f.status === 'FAILED' ? 'text-bad' : 'text-warn'">{{ f.reason }}</span>
          </span>
          <ChevronDown :size="17" class="mt-1 shrink-0 text-faint transition-transform" :class="{ 'rotate-180': opened === f.seq }" />
        </button>
        <span v-if="f.locked" class="mt-1 flex shrink-0 items-center gap-1 text-[0.84rem] font-semibold text-faint" title="면접일이 지난 지원자의 첨부파일은 다시 추출할 수 없습니다"><Lock :size="13" />잠김</span>
        <button v-else type="button" class="btn btn-sm shrink-0" :class="{ 'btn-primary': f.check }" :disabled="busy || f.status === 'RUNNING'" title="이 파일의 글자를 다시 추출합니다" @click="emit('reextract', f.seq)">
          <RefreshCw :size="14" :class="{ 'animate-spin': f.status === 'RUNNING' }" />{{ f.extractionStatus === 'WAITING' ? '받는 중…' : f.status === 'RUNNING' ? '추출 중…' : '다시 추출' }}
        </button>
      </div>
      <div v-if="opened === f.seq" class="px-4 pb-3 pl-[64px]">
        <div v-if="f.status === 'RUNNING'" class="space-y-2"><div v-for="n in 3" :key="n" class="h-5 animate-pulse rounded bg-sunken" /></div>
        <template v-else-if="f.text">
          <p class="mb-1 text-[0.8rem] font-semibold text-faint">추출된 글 · {{ f.chars.toLocaleString() }}자</p>
          <pre class="max-h-[280px] overflow-auto whitespace-pre-wrap break-words rounded-md bg-sunken p-3 font-sans text-[0.9rem] leading-relaxed text-ink">{{ f.text }}</pre>
        </template>
        <p v-else class="rounded-md bg-sunken p-3 text-[0.88rem] text-sub">추출된 글이 없습니다.</p>
      </div>
    </li>
  </ul>
</template>
