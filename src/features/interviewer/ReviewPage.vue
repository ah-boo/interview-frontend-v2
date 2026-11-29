<script setup>
// 면접위원 > 경력 > 면접 후: 끝난 면접의 AI 리포트를 보고, 그 리포트가 내게 메일로 왔는지 본다. 보기만 한다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접 후 화면 가운데 "보고서" 탭. 개발팀 원본 features/review/ReviewPage.vue 의 구성.
// 바꾼 것(4차 미팅: 시스템 안의 평가 기능 제외):
//   - 오른쪽 "내 평가"(항목별 점수, 종합 등급, 제출)를 뺐다. 그 자리에 메일 발송 상태를 둔다.
//   - "준비된 질문은 도움이 됐나요?", 대화 기록 · 물은 질문 탭, 리포트 다시 만들기를 넣지 않았다(리포트는 서버의 자동 작업이다).
//   - 면접 방에서 적은 내 메모를 오른쪽 아래에 보여 준다(기존에는 내 평가의 메모 칸으로 이어졌다). 보기만 한다.
//   - "보고서" → "리포트". 리포트 본문은 관리자의 면접 평가 상세와 같은 공통 부품(AiReportView)이 그린다.
// 리포트 만들기와 메일 보내기는 서버의 자동 작업이다. 진행 중이면 3초마다 다시 읽어 저절로 바뀐다.
// [디자인 시안 2026-11-29] 카드 세 장을 세로선 하나로 나눈 두 칸으로 바꾸고 리포트 글의 한 줄 길이를 묶었다. 메일 칸은 상태 한 줄 → 실패 사유(왼쪽 세로선) → 시각 세 줄(회색 면 대신 가는 선) → 설명 순으로 다시 놓았다. 동작과 데이터는 그대로다.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CircleCheckBig, Clock, FileText, Mail, NotebookPen, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import InterviewHead from './InterviewHead.vue'
import AiReportView from '@/components/AiReportView.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { myApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { hm, mdhm } from '@/lib/format.js'
import { MAIL_JOB, REPORT_JOB, agentLabel, labelOf } from '@/lib/labels.js'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const ui = useUi()
const it = ref(null)

const load = async () => (it.value = await myApi.experiencedInterview(props.id))
async function init() {
  it.value = null
  try {
    await load()
  } catch (e) {
    ui.fail(e)
    router.replace({ name: 'iv-experienced' })
  }
}
onMounted(init)
watch(() => props.id, init)

const done = computed(() => it.value?.status === 'DONE')
const m = computed(() => it.value?.myMail)
// 아직 끝나지 않은 작업이 있는가(끝남 = 만들어짐 · 발송됨 · 모두 실패)
const settled = (j) => !j || j.status === 'SUCCEEDED' || j.status === 'FAILED' || j.status === 'SKIPPED'
usePolling(load, { interval: 3000, when: () => done.value && (!settled(it.value.report) || !settled(m.value)) })
</script>

<template>
  <div class="space-y-4">
    <div v-if="!it" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <InterviewHead :it="it" step="review" />

      <section v-if="!done" class="card">
        <EmptyState title="아직 끝나지 않은 면접입니다" hint="면접이 끝나면 AI 리포트가 만들어져 여기에 나오고, 메일로도 받습니다.">
          <template #icon><Clock :size="22" /></template>
          <button type="button" class="btn" @click="router.push({ name: 'prep', params: { id: it.interviewId } })">사전 리포트 보기</button>
        </EmptyState>
      </section>

      <!-- 카드 세 장 대신 세로선 하나로 나눈 두 칸. 단계 탭의 밑줄이 위쪽 선이 된다. 왼쪽 리포트가 주인공이고 오른쪽은 조용히 둔다 -->
      <div v-else class="!mt-0 grid border-b border-line lg:grid-cols-[minmax(0,1fr)_380px]">
        <section class="min-w-0 border-b border-line lg:border-b-0 lg:border-r">
          <CardHead :icon="FileText" title="AI 리포트"><StatusBadge :map="REPORT_JOB" :value="it.report.status" /></CardHead>
          <!-- 긴 글이라 한 줄이 너무 길어지지 않게 폭을 묶는다 -->
          <div class="max-w-[760px] p-4"><AiReportView :report="it.report" :agent-name="agentLabel(it.agent)" /></div>
        </section>

        <div>
        <section>
          <CardHead :icon="Mail" title="메일"><StatusBadge :map="MAIL_JOB" :value="m.status" /></CardHead>
          <div class="space-y-3 p-4">
            <p class="flex items-start gap-2 text-[0.95rem] font-semibold leading-snug [&>svg]:mt-0.5 [&>svg]:shrink-0">
              <template v-if="m.status === 'SUCCEEDED'"><CircleCheckBig :size="17" class="text-ok" />이 리포트를 메일로 보냈습니다</template>
              <template v-else-if="m.status === 'RUNNING'"><RefreshCw :size="17" class="animate-spin text-brand" />메일을 보내는 중입니다</template>
              <template v-else-if="m.status === 'RETRY'"><TriangleAlert :size="17" class="text-warn" />메일을 보내지 못해 다시 시도합니다</template>
              <template v-else-if="m.status === 'FAILED'"><TriangleAlert :size="17" class="text-bad" />메일을 보내지 못했습니다</template>
              <template v-else-if="m.status === 'SKIPPED'"><Clock :size="17" class="text-faint" />{{ m.skipReason === 'MAIL_OFF' ? '메일 발송 기능이 아직 연결되지 않아 메일을 보내지 않았습니다' : '리포트를 만들지 않는 면접이라 메일을 보내지 않습니다' }}</template>
              <template v-else><Clock :size="17" class="text-faint" />면접 음성을 다시 받아 적어 리포트를 정리한 뒤 메일을 보냅니다</template>
            </p>
            <p v-if="m.status === 'RETRY'" class="border-l-2 border-warn pl-3 text-[0.86rem] leading-snug text-warn">{{ m.attempts }}번 시도했지만 보내지 못했습니다: {{ m.error }} {{ hm(m.nextRetryAt) }}에 다시 시도합니다.</p>
            <p v-else-if="m.status === 'FAILED'" class="border-l-2 border-bad pl-3 text-[0.86rem] leading-snug text-bad">{{ m.attempts }}번 시도했지만 보내지 못했습니다: {{ m.error }} 리포트는 이 화면에서 볼 수 있습니다.</p>
            <!-- 끝남 → 리포트 → 메일: 일어난 순서대로, 회색 면 없이 가는 선으로 -->
            <dl class="divide-y divide-line border-y border-line text-[0.88rem]">
              <div class="flex items-center justify-between gap-3 py-2"><dt class="text-sub">면접 종료</dt><dd class="tabular-nums">{{ mdhm(it.endedAt) }}</dd></div>
              <div class="flex items-center justify-between gap-3 py-2"><dt class="text-sub">리포트 만든 때</dt><dd class="tabular-nums" :class="it.report.doneAt ? '' : 'text-faint'">{{ it.report.doneAt ? mdhm(it.report.doneAt) : it.report.status === 'SKIPPED' ? labelOf(REPORT_JOB, 'SKIPPED') : '아직 만들지 않음' }}</dd></div>
              <div class="flex items-center justify-between gap-3 py-2"><dt class="text-sub">메일 보낸 때</dt><dd class="tabular-nums" :class="m.doneAt ? '' : 'text-faint'">{{ m.doneAt ? mdhm(m.doneAt) : m.status === 'SKIPPED' ? labelOf(MAIL_JOB, 'SKIPPED') : '아직 보내지 않음' }}</dd></div>
            </dl>
            <p class="text-[0.84rem] leading-relaxed text-faint">면접이 끝나면 시스템이 AI 리포트를 만듭니다. 메일은 면접 음성을 다시 받아 적은 뒤, 그 내용으로 정리한 리포트를 면접위원에게 보냅니다.</p>
            <p class="text-[0.8rem] leading-snug text-faint">평가는 이 시스템에 입력하지 않습니다. 평가는 채용 시스템에서 합니다.</p>
          </div>
        </section>

        <!-- 면접 방에서 적은 내 메모(나만 본다) -->
        <section class="border-t border-line">
          <CardHead :icon="NotebookPen" title="내 메모"><span class="text-[0.82rem] text-faint">나만 봅니다</span></CardHead>
          <div class="p-4">
            <p v-if="it.myMemo" class="whitespace-pre-wrap text-[0.93rem] leading-relaxed">{{ it.myMemo }}</p>
            <p v-else class="text-[0.88rem] text-faint">면접 방에서 적은 메모가 없습니다.</p>
          </div>
        </section>
        </div>
      </div>
    </template>
  </div>
</template>
