<script setup>
// 경력 > 면접 평가의 상세 팝업: 끝난 면접 한 건의 AI 리포트 내용과, 면접위원마다 메일이 갔는지 본다. 보기만 한다.
// 리포트 만들기와 메일 보내기는 서버의 자동 작업(job)이라 실패하면 서버가 다시 시도한다. 그래서 다시 만들기 · 다시 보내기 단추가 없고,
// 몇 번째 시도인지 · 언제 다시 하는지 · 왜 실패했는지를 보여 준다. 처리 중이면 3초마다 다시 읽어 저절로 바뀐다.
// 리포트 본문은 공통 부품 AiReportView 가 그린다(면접위원의 면접 후 화면과 같이 쓴다).
// 가져온 곳: 기존 목업의 면접자 팝업 머리(첫 글자 타일 + 이름 + 배지)와 면접 후 화면의 보고서(한 줄 제목, 전체 의견, 항목별 정리, 근거 인용).
// 바꾼 것: 평가 탭(면접관 점수 · 등급, AI 참고 평가)을 빼고 메일 발송 카드를 넣음. "평가 항목" → "리포트 항목", "보고서" → "리포트".
// [디자인 시안 2026-11-29] 머리의 첫 글자 타일과 "경력" 배지를 빼고 이름을 키웠다. 진행 세 단계는 칸마다 왼쪽 세로선의 색으로 어디까지 됐고 어디서 막혔는지 보이게 했다. 메일 목록은 실패 · 다시 시도인 사람에 왼쪽 세로선을 그었다. 동작과 데이터는 그대로다.
import { computed, onMounted, ref } from 'vue'
import { ArrowRight, FileText, Mail } from 'lucide-vue-next'
import AiReportView from '@/components/AiReportView.vue'
import CardHead from '@/components/CardHead.vue'
import Modal from '@/components/Modal.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { experiencedApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { hm, mdhm } from '@/lib/format.js'
import { APPLICANT_TYPE, MAIL_JOB, REPORT_JOB, REPORT_STATE, agentLabel, kindName, labelOf } from '@/lib/labels.js'

const props = defineProps({ interviewId: { type: String, required: true } })
const emit = defineEmits(['close'])

const ui = useUi()
const d = ref(null)
async function load() {
  d.value = await experiencedApi.report(props.interviewId)
}
onMounted(() =>
  load().catch((e) => {
    ui.fail(e)
    emit('close')
  }),
)
usePolling(load, { interval: 3000, when: () => d.value?.state === 'RUNNING' })

const r = computed(() => d.value.report)
// 작업 한 건의 설명 글. what: "리포트를 만들지" / "메일을 보내지"
const failText = (j, what) => `${j.attempts}번 시도했지만 ${what} 못했습니다: ${j.error}`
const retryText = (j) => `${hm(j.nextRetryAt)}에 다시 시도합니다(${j.attempts + 1} / ${j.maxAttempts}번째).`
// 진행 단계와 메일 한 통의 왼쪽 세로선 색: 끝남 ok · 하는 중 brand · 다시 시도 warn · 실패 bad · 아직이거나 하지 않음 line
const JOB_LINE = { SUCCEEDED: 'border-ok', RUNNING: 'border-brand', RETRY: 'border-warn', FAILED: 'border-bad' }
const jobLine = (status) => JOB_LINE[status] || 'border-line'
const mailLine = computed(() => {
  const m = d.value.mail
  if (d.value.state === 'SKIPPED' || !m.total) return 'border-line'
  if (m.failed) return 'border-bad'
  if (m.retrying) return 'border-warn'
  if (m.sent === m.total) return 'border-ok'
  return r.value.status === 'SUCCEEDED' ? 'border-brand' : 'border-line'
})
</script>

<template>
  <Modal title="AI 리포트" max-width="1080px" @close="emit('close')">
    <div v-if="!d" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <div v-else class="space-y-4">
      <!-- 머리: 누구의 어느 면접인가 -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="min-w-0">
          <p class="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5"><span class="text-[1.25rem] font-bold leading-tight tracking-tight">{{ d.applicant.name }}</span><span class="text-[0.93rem] font-medium text-sub">{{ labelOf(APPLICANT_TYPE, d.applicant.applicantType) }} · {{ kindName(d.interviewType, d.interviewTypeName) }}</span></p>
          <p class="text-[0.86rem] tabular-nums text-faint">{{ d.applicant.applyDeptName }} · {{ d.applicant.applicantId }}</p>
        </div>
        <StatusBadge :map="REPORT_STATE" :value="d.state" />
      </div>

      <!-- 흐름 한 줄: 면접 종료 → AI 리포트 → 메일 발송. 칸의 왼쪽 세로선 색이 그 단계의 상태다(글자로도 적혀 있다) -->
      <ol class="grid gap-x-5 gap-y-3 border-y border-line py-3 sm:grid-cols-3" aria-label="진행">
        <li class="border-l-2 border-ok pl-3.5">
          <p class="label">1 · 면접 종료</p>
          <p class="text-[0.93rem] font-semibold tabular-nums">{{ mdhm(d.endedAt) }}</p>
          <p class="text-[0.82rem] text-faint">{{ d.startTime }} ~ {{ d.endTime }} · {{ d.room }}</p>
        </li>
        <li class="border-l-2 pl-3.5" :class="jobLine(r.status)">
          <p class="label">2 · AI 리포트</p>
          <p class="flex items-center gap-2 text-[0.93rem] font-semibold"><StatusBadge :map="REPORT_JOB" :value="r.status" /><span v-if="r.doneAt" class="font-medium tabular-nums text-sub">{{ mdhm(r.doneAt) }}</span></p>
          <p class="text-[0.82rem] tabular-nums text-faint">{{ r.status === 'SKIPPED' ? '만들지 않는 면접' : r.attempts ? `시도 ${r.attempts}번` : '아직 시작하지 않음' }}</p>
        </li>
        <li class="border-l-2 pl-3.5" :class="mailLine">
          <p class="label">3 · 메일 발송</p>
          <p v-if="d.state === 'SKIPPED'" class="text-[0.93rem] font-semibold text-faint">{{ labelOf(MAIL_JOB, 'SKIPPED') }}</p>
          <p v-else class="text-[0.93rem] font-semibold tabular-nums">{{ d.mail.sent }} / {{ d.mail.total }}명 발송<span v-if="d.mail.failed" class="ml-2 text-bad">실패 {{ d.mail.failed }}</span><span v-if="d.mail.retrying" class="ml-2 font-medium text-warn">다시 시도 {{ d.mail.retrying }}</span></p>
          <p class="text-[0.82rem] text-faint">{{ d.state === 'SKIPPED' ? '리포트가 없어 보낼 것이 없습니다' : d.mail.total && d.mail.sent === d.mail.total ? '면접위원 모두에게 보냈습니다' : '리포트가 만들어지면 보냅니다' }}</p>
        </li>
      </ol>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <!-- AI 리포트 -->
        <section class="min-w-0 rounded-md border border-line">
          <CardHead :icon="FileText" title="AI 리포트"><StatusBadge :map="REPORT_JOB" :value="r.status" /></CardHead>
          <div class="p-4"><AiReportView :report="r" :agent-name="agentLabel(d.agent)" /></div>
        </section>

        <!-- 메일 발송 -->
        <section class="rounded-md border border-line">
          <CardHead :icon="Mail" title="메일 발송"><span class="text-[0.86rem] tabular-nums text-faint">{{ d.mail.sent }} / {{ d.mail.total }}명</span></CardHead>
          <div class="space-y-3 p-4">
            <p class="text-[0.86rem] leading-relaxed text-sub">AI 리포트가 만들어지면 이 면접의 면접위원에게 한 통씩 보냅니다.</p>
            <ul class="overflow-hidden rounded-md bg-sunken text-[0.88rem]">
              <li v-for="m in d.mails" :key="m.employeeNo" class="border-l-2 border-t border-line px-3 py-2.5 first:border-t-0" :class="m.status === 'FAILED' ? 'border-l-bad' : m.status === 'RETRY' ? 'border-l-warn' : 'border-l-transparent'">
                <p class="flex items-center justify-between gap-2"><b class="font-semibold">{{ m.name }}</b><StatusBadge :map="MAIL_JOB" :value="m.status" /></p>
                <p class="truncate text-[0.82rem] text-faint" :title="m.department">{{ m.department }} · {{ m.knoxId }}</p>
                <p v-if="m.status === 'SUCCEEDED'" class="mt-0.5 text-[0.82rem] tabular-nums text-sub">{{ mdhm(m.doneAt) }} 발송<template v-if="m.attempts > 1"> · {{ m.attempts }}번째 시도</template></p>
                <p v-else-if="m.status === 'RUNNING'" class="mt-0.5 text-[0.82rem] text-sub">보내는 중입니다{{ m.attempts > 1 ? ` (${m.attempts}번째 시도)` : '' }}.</p>
                <p v-else-if="m.status === 'RETRY'" class="mt-0.5 text-[0.82rem] leading-snug text-warn">{{ failText(m, '메일을 보내지') }} {{ retryText(m) }}</p>
                <p v-else-if="m.status === 'FAILED'" class="mt-0.5 text-[0.82rem] leading-snug text-bad">{{ failText(m, '메일을 보내지') }} 더 시도하지 않습니다.</p>
                <p v-else-if="m.status === 'SKIPPED'" class="mt-0.5 text-[0.82rem] text-faint">리포트를 만들지 않는 면접이라 보내지 않습니다.</p>
                <p v-else class="mt-0.5 text-[0.82rem] text-faint">리포트를 기다리는 중입니다.</p>
              </li>
            </ul>
            <p class="flex items-center gap-1.5 text-[0.78rem] leading-snug text-faint">실패 <ArrowRight :size="12" /> 자동으로 다시 시도 <ArrowRight :size="12" /> {{ r.maxAttempts }}번 모두 실패하면 ‘확인 필요’</p>
          </div>
        </section>
      </div>
    </div>
    <template #footer>
      <button class="btn" @click="emit('close')">닫기</button>
    </template>
  </Modal>
</template>
