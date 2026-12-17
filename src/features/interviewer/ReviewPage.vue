<script setup>
// 면접위원 > 경력 > 면접 후: 끝난 면접의 AI 리포트와 대화 기록을 탭으로 나눠 본다(2026-12-16 사용자 요청. 앞에는 두 칸으로 나란히).
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접 후 화면 가운데 "보고서" 탭. 개발팀 원본 features/review/ReviewPage.vue 의 구성.
// 바꾼 것:
//   - "준비된 질문은 도움이 됐나요?", 대화 기록 · 물은 질문 탭, 리포트 다시 만들기를 넣지 않았다(리포트는 서버의 자동 작업이다).
//   - 2026-12-16 사용자 요청("평가 부분에는 대화 전체 이력을 보이도록"): 대화 전체(API 명세 12.2 의 transcript)를 "대화 기록" 탭에 보여 준다. 내 메모는 없앴다.
//     말한 사람이 이어지는 말은 한 덩어리로 묶는다(면접 방의 대화 칸과 같게). 보기만 한다(말한 사람을 고치는 것은 면접 방에서).
//   - "보고서" → "리포트". 리포트 본문은 관리자의 면접 평가 상세와 같은 공통 부품(AiReportView)이 그린다.
// 리포트 만들기는 서버의 자동 작업이다. 만드는 중이면 3초마다 다시 읽어 저절로 바뀐다.
// [디자인 시안 2026-11-29] 카드 세 장을 세로선 하나로 나눈 두 칸으로 바꿨다.
// 2026-12-05 에 넣었던 "내 평가"(리포트 항목마다 글로 적는 평가)는 2026-12-16 사용자 요청("경력면접 평가 내용 작성하는 부분을 삭제할꺼야")으로 없앴다.
//   API(PUT …/evaluation, myEvaluation)와 표(experienced_interview_evaluation)도 같이 없앴다.
// 2026-12-10(목업 2026-12-03 "메일 관련 화면은 삭제하자", "글로벌인재포털 바로가기". 수정 계획 27 의 바1 · 바3):
//   - 메일 칸(발송 상태 · 실패 사유 · 면접 종료 · 리포트 만든 때 · 메일 보낸 때)을 뺐다. 응답의 myMail 은 그대로 오지만 이 화면은 읽지 않는다
//     (메일의 상태는 관리자 > 경력 > 면접 평가에서 본다). 다시 읽기도 리포트가 끝나면 멈춘다.
//   - "글로벌인재포털 바로가기": 새 창으로 연다. 내 평가를 없앤 뒤로 AI 리포트 머리 오른쪽에 둔다(2026-12-16).
//     주소는 lib/links.js 의 GLOBAL_TALENT_PORTAL_URL(아직 받지 못해 비어 있고, 그동안은 빈 창이 열린다).
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { AudioLines, Clock, ExternalLink, FileText } from 'lucide-vue-next'
import InterviewHead from './InterviewHead.vue'
import AiReportView from '@/components/AiReportView.vue'
import EmptyState from '@/components/EmptyState.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { myApi } from '@/api/index.js'
import { expTo } from '@/lib/expRoute.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { GLOBAL_TALENT_PORTAL_URL } from '@/lib/links.js'
import { REPORT_JOB, SPEAKER, agentLabel, labelOf, toneOf } from '@/lib/labels.js'
import { clock } from '@/lib/format.js'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const ui = useUi()
const it = ref(null)

// 다시 읽기(3초마다): 리포트의 상태만 바뀐다
const load = async () => (it.value = await myApi.experiencedInterview(props.id))
async function init() {
  it.value = null
  try {
    await load()
  } catch (e) {
    if (e?.status === 401) return // 로그인 화면으로 가는 중이다(돌아올 주소를 지우지 않는다)
    ui.fail(e)
    router.replace({ name: 'iv-experienced' })
  }
}
onMounted(init)
watch(() => props.id, init)

const done = computed(() => it.value?.status === 'DONE')
// 리포트가 아직 끝나지 않았는가(끝남 = 만들어짐 · 모두 실패 · 만들지 않음)
const settled = (j) => !j || j.status === 'SUCCEEDED' || j.status === 'FAILED' || j.status === 'SKIPPED'
usePolling(load, { interval: 3000, when: () => done.value && !settled(it.value.report) })
// 글로벌인재포털 바로가기: 새 창. 주소를 받기 전에는 빈 창이 열린다
// 탭: report(AI 리포트) | talk(대화 기록)
const view = ref('report')
// 대화 기록: 말한 사람이 이어지는 말을 한 덩어리로
const turns = computed(() => {
  const out = []
  for (const u of it.value?.transcript || []) {
    const speaker = SPEAKER[u.speaker] ? u.speaker : 'UNKNOWN'
    const last = out[out.length - 1]
    if (last && last.speaker === speaker) last.items.push(u)
    else out.push({ key: u.seq, speaker, items: [u] })
  }
  return out
})
const openGlobal = () => window.open(GLOBAL_TALENT_PORTAL_URL || 'about:blank', '_blank', 'noopener')
</script>

<template>
  <div class="space-y-4">
    <div v-if="!it" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <InterviewHead :it="it" step="review" />

      <section v-if="!done" class="card">
        <EmptyState title="아직 끝나지 않은 면접입니다" hint="면접이 끝나면 AI 리포트가 만들어져 여기에 나옵니다.">
          <template #icon><Clock :size="22" /></template>
          <button type="button" class="btn" @click="router.push(expTo('prep', it))">사전 리포트 보기</button>
        </EmptyState>
      </section>

      <!-- AI 리포트 · 대화 기록을 탭으로 나눈다(2026-12-16). 단계 탭의 밑줄이 위쪽 선이 된다 -->
      <div v-else class="!mt-0 border-b border-line">
        <div class="flex items-center justify-between gap-3 border-b border-line pr-1">
          <nav class="flex" role="tablist" aria-label="면접 후에 볼 것">
            <button type="button" role="tab" class="tab" :class="{ 'tab-on': view === 'report' }" :aria-selected="view === 'report'" @click="view = 'report'">
              <FileText :size="15" />AI 리포트<StatusBadge v-if="it.report" class="ml-1" :map="REPORT_JOB" :value="it.report.status" />
            </button>
            <button type="button" role="tab" class="tab" :class="{ 'tab-on': view === 'talk' }" :aria-selected="view === 'talk'" @click="view = 'talk'">
              <AudioLines :size="15" />대화 기록<span class="ml-1 text-[0.8rem] font-medium tabular-nums text-faint">{{ (it.transcript || []).length }}마디</span>
            </button>
          </nav>
          <button type="button" class="btn btn-sm" title="새 창에서 글로벌인재포털을 엽니다" @click="openGlobal">글로벌인재포털 바로가기<ExternalLink :size="15" /></button>
        </div>

        <div v-if="view === 'report'" class="p-4">
          <AiReportView v-if="it.report" :report="it.report" :agent-name="agentLabel(it.agent)" />
          <EmptyState v-else title="AI 리포트가 없습니다" hint="이 면접에는 만들어진 리포트가 없습니다. 대화 기록 탭에서 받아 적은 대화를 볼 수 있습니다.">
            <template #icon><FileText :size="22" /></template>
          </EmptyState>
        </div>

        <!-- 대화 기록(면접 방에서 받아 적은 말. 다시 받아 적었으면 그것) -->
        <template v-else>
          <div v-if="turns.length" class="max-w-4xl space-y-4 p-4">
            <article v-for="t in turns" :key="t.key" :class="t.speaker === 'INTERVIEWER' ? 'pr-10' : ''">
              <div class="mb-1 flex items-center gap-2">
                <span class="badge h-[22px] px-2 text-[0.76rem]" :class="`tone-${toneOf(SPEAKER, t.speaker)}`">{{ labelOf(SPEAKER, t.speaker) }}</span>
                <span class="text-[0.76rem] tabular-nums text-faint">{{ clock(t.items[0].startMs) }}</span>
              </div>
              <p v-for="u in t.items" :key="u.seq" class="leading-relaxed" :class="t.speaker === 'CANDIDATE' ? 'text-[0.97rem] text-ink' : 'text-[0.93rem] font-medium text-sub'">{{ u.refinedText || u.rawText }}</p>
            </article>
          </div>
          <EmptyState v-else title="받아 적은 대화가 없습니다" hint="면접 AI를 쓰지 않는 면접이거나, 면접 방에서 받아 적은 말이 없습니다.">
            <template #icon><AudioLines :size="22" /></template>
          </EmptyState>
        </template>
      </div>
    </template>
  </div>
</template>
