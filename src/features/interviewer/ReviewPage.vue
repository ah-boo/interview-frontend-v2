<script setup>
// 면접위원 > 경력 > 면접 후: 끝난 면접의 AI 리포트를 보고, 내 평가를 적고, 그 리포트가 내게 메일로 왔는지 본다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접 후 화면 가운데 "보고서" 탭. 개발팀 원본 features/review/ReviewPage.vue 의 구성.
// 바꾼 것:
//   - "준비된 질문은 도움이 됐나요?", 대화 기록 · 물은 질문 탭, 리포트 다시 만들기를 넣지 않았다(리포트는 서버의 자동 작업이다).
//   - 면접 방에서 적은 내 메모를 오른쪽 아래에 보여 준다. 보기만 한다.
//   - "보고서" → "리포트". 리포트 본문은 관리자의 면접 평가 상세와 같은 공통 부품(AiReportView)이 그린다.
// 리포트 만들기와 메일 보내기는 서버의 자동 작업이다. 진행 중이면 3초마다 다시 읽어 저절로 바뀐다(적던 평가는 그대로 둔다).
// [디자인 시안 2026-11-29] 카드 세 장을 세로선 하나로 나눈 두 칸으로 바꿨다. 메일 칸은 상태 한 줄 → 실패 사유(왼쪽 세로선) → 시각 세 줄(회색 면 대신 가는 선) → 설명 순이다.
// 2026-12-05 내 평가(API 명세 12.2 의 myEvaluation · PUT …/evaluation. 새 DB 구상 experienced-db.md 3.24절):
//   - 4차 미팅에서 뺐던 평가 입력을 다시 넣었다(새 목업의 면접 후 화면). 항목은 그 면접 종류(에이전트)의 리포트 항목이고, 항목마다 결과를 글로 적어 저장한다. 점수 · 등급 · 제출은 없다.
//   - 적은 평가는 나만 본다(관리자 화면 · 다른 면접위원 · AI 리포트 · 메일에 나오지 않는다).
//   - 관리자가 지운 리포트 항목에 적어 둔 평가는 처음 적은 때의 이름으로 아래에 남는다(고칠 수 없다).
//   - 화면을 반으로 나눴다(왼쪽 AI 리포트, 오른쪽 평가 입력 → 메일 → 내 메모). 저장하지 않은 평가가 있으면 나가기 전에 묻는다.
//   - 새 목업의 "대화 기록" 탭과 "글로벌인재포털 바로가기"는 API 명세에 없어 넣지 않았다.
import { computed, onMounted, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { CircleCheckBig, Clock, FileText, Mail, NotebookPen, PenLine, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import InterviewHead from './InterviewHead.vue'
import AiReportView from '@/components/AiReportView.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import UnsavedDialog from '@/components/UnsavedDialog.vue'
import { myApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { useUnsavedGuard } from '@/lib/unsaved.js'
import { hm, mdhm } from '@/lib/format.js'
import { MAIL_JOB, REPORT_JOB, agentLabel, labelOf } from '@/lib/labels.js'

const props = defineProps({ id: { type: String, required: true } })
const router = useRouter()
const ui = useUi()
const it = ref(null)

// ---- 내 평가: 리포트 항목 id → 결과 글. saved 는 서버에 저장된 값(고쳤는지 견준다) ----
const MAX = 1000 // 항목마다 적을 수 있는 글자 수(API 명세 12.2. 넘으면 서버가 400 EVAL_TOO_LONG)
const results = ref({})
const saved = ref({})
const saving = ref(false)
const fill = () => {
  const m = Object.fromEntries((it.value?.myEvaluation?.items || []).map((x) => [x.itemId, x.result || '']))
  saved.value = m
  results.value = { ...m }
}
const items = computed(() => it.value?.myEvaluation?.items || [])
const past = computed(() => it.value?.myEvaluation?.past || [])
const textOf = (x) => (results.value[x.itemId] || '').trim()
const dirty = computed(() => items.value.some((x) => textOf(x) !== (saved.value[x.itemId] || '').trim()))
const filled = computed(() => items.value.filter((x) => (saved.value[x.itemId] || '').trim()).length)
const tooLong = computed(() => items.value.some((x) => textOf(x).length > MAX))
const guard = useUnsavedGuard(dirty, { reset: () => (results.value = { ...saved.value }) })

// 다시 읽기(3초마다): 리포트 · 메일의 상태만 바뀐다. 적던 평가는 건드리지 않는다
const load = async () => (it.value = await myApi.experiencedInterview(props.id))
async function init() {
  it.value = null
  try {
    await load()
    fill()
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
usePolling(load, { interval: 3000, when: () => done.value && !saving.value && (!settled(it.value.report) || !settled(m.value)) })

async function save() {
  if (!dirty.value || saving.value || tooLong.value) return
  saving.value = true
  try {
    it.value = await myApi.saveExperiencedEvaluation(props.id, items.value.map((x) => ({ itemId: x.itemId, result: textOf(x) })))
    fill()
    ui.toast('평가를 저장했습니다.', 'ok')
  } catch (e) {
    ui.fail(e)
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-4">
    <div v-if="!it" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <InterviewHead :it="it" step="review" />

      <section v-if="!done" class="card">
        <EmptyState title="아직 끝나지 않은 면접입니다" hint="면접이 끝나면 AI 리포트가 만들어져 여기에 나오고, 평가를 적을 수 있습니다.">
          <template #icon><Clock :size="22" /></template>
          <button type="button" class="btn" @click="router.push({ name: 'prep', params: { id: it.interviewId } })">사전 리포트 보기</button>
        </EmptyState>
      </section>

      <!-- 카드 대신 세로선 하나로 나눈 두 칸(반씩). 단계 탭의 밑줄이 위쪽 선이 된다. 왼쪽은 읽는 것(AI 리포트), 오른쪽은 적는 것(내 평가)과 메일 · 메모 -->
      <div v-else class="!mt-0 grid border-b border-line lg:grid-cols-2">
        <section class="min-w-0 border-b border-line lg:border-b-0 lg:border-r">
          <CardHead :icon="FileText" title="AI 리포트"><StatusBadge :map="REPORT_JOB" :value="it.report.status" /></CardHead>
          <div class="p-4"><AiReportView :report="it.report" :agent-name="agentLabel(it.agent)" /></div>
        </section>

        <div class="min-w-0">
        <!-- 내 평가: 리포트 항목마다 글로 적는다. 나만 본다 -->
        <section v-if="it.myEvaluation">
          <CardHead :icon="PenLine" title="내 평가"><span class="text-[0.82rem] text-faint">나만 봅니다</span></CardHead>
          <div v-if="items.length" class="space-y-4 p-4">
            <p class="text-[0.84rem] leading-snug text-faint">리포트 항목마다 평가 결과를 글로 적습니다. 관리자 화면 · 다른 면접위원 · AI 리포트 · 메일에는 나오지 않습니다.</p>
            <div v-for="(x, i) in items" :key="x.itemId" :class="i ? 'border-t border-line pt-4' : ''">
              <label :for="`ev-${i}`" class="block text-[0.95rem] font-bold">{{ x.name }}</label>
              <p v-if="x.description" class="mt-0.5 text-[0.84rem] leading-snug text-faint">{{ x.description }}</p>
              <textarea :id="`ev-${i}`" v-model="results[x.itemId]" class="input mt-2 block min-h-[84px] w-full resize-y leading-[1.6]" rows="3" placeholder="이 항목의 평가 결과를 적어 주세요" />
              <p class="mt-1 text-right text-[0.78rem] tabular-nums" :class="textOf(x).length > MAX ? 'font-semibold text-bad' : 'text-faint'">{{ textOf(x).length.toLocaleString() }} / {{ MAX.toLocaleString() }}자<template v-if="textOf(x).length > MAX"> · {{ MAX.toLocaleString() }}자까지 적을 수 있습니다</template></p>
            </div>
          </div>
          <EmptyState v-else title="평가할 리포트 항목이 없습니다" hint="관리자가 에이전트 관리 > 리포트 작성에서 리포트 항목을 정하면 여기에 나옵니다.">
            <template #icon><PenLine :size="22" /></template>
          </EmptyState>
          <!-- 지운 리포트 항목에 적어 둔 평가: 처음 적은 때의 이름으로 남고 고칠 수 없다 -->
          <div v-if="past.length" class="border-t border-line p-4">
            <p class="text-[0.9rem] font-bold text-sub">지운 리포트 항목</p>
            <p class="mt-0.5 text-[0.82rem] leading-snug text-faint">관리자가 리포트 항목에서 지운 항목입니다. 적어 둔 평가는 적은 때의 이름으로 남고, 고칠 수 없습니다.</p>
            <div v-for="(p, i) in past" :key="i" class="mt-2 rounded-md bg-sunken p-3 text-[0.88rem]">
              <p class="font-semibold">{{ p.name }}</p>
              <p class="mt-1 whitespace-pre-wrap leading-relaxed text-sub">{{ p.result }}</p>
            </div>
          </div>
          <div v-if="items.length" class="flex flex-wrap items-center gap-3 border-t border-line px-4 py-3">
            <span class="text-[0.84rem]" :class="dirty ? 'font-semibold text-warn' : 'text-faint'">
              <template v-if="dirty">저장하지 않은 내용이 있습니다</template>
              <template v-else-if="it.myEvaluation.savedAt">{{ mdhm(it.myEvaluation.savedAt) }}에 저장함 · {{ items.length }}개 항목 가운데 {{ filled }}개 적음</template>
              <template v-else>아직 저장하지 않았습니다</template>
            </span>
            <button type="button" class="btn btn-primary ml-auto" :disabled="!dirty || saving || tooLong" @click="save">{{ saving ? '저장하는 중…' : '저장' }}</button>
          </div>
        </section>

        <section :class="it.myEvaluation ? 'border-t border-line' : ''">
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
    <UnsavedDialog :guard="guard" message="저장하지 않은 평가가 있습니다. 버리면 적던 내용이 사라집니다." />
  </div>
</template>
