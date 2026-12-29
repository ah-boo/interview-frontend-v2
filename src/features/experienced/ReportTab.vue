<script setup>
// 경력 > 면접 평가: 면접이 끝난 건마다 AI 리포트가 만들어졌는지, 면접위원에게 메일이 갔는지 본다. 보기만 한다.
// 평가를 입력하지 않는다(4차 미팅: 시스템 안의 평가 기능 제외). 점수 · 등급도 없다.
// 리포트 만들기와 메일 보내기는 서버의 자동 작업(job)이다. 실패하면 서버가 다시 시도하므로 이 화면에는 "다시 만들기" · "다시 보내기" 단추가 없다(2026-11-27 사용자 결정).
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 채용 시즌 상세 > 면접 평가 탭의 구성(숫자 줄, 왼쪽 목록, 오른쪽 설명 카드, 줄을 누르면 팝업).
// 바꾼 것: 종합 등급 · 평가 완료/대기를 빼고 AI 리포트 · 메일 발송 · 상태로 바꿈. 한 줄이 지원자 한 명이 아니라 끝난 면접 한 건이다.
// API는 명세에 없는 제안이다(api/index.js 의 experiencedApi.reports).
// 2026-11-29 사용자 지시: 읽지 못했으면 빈 카드 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
// [디자인 시안 2026-11-29] 위쪽에는 확인이 필요한 건수만 크게(빨간 왼쪽 세로선) 두고 나머지 숫자는 작은 한 줄로 낮췄다(리포트 · 메일은 "끝난 것 / 만들 것"으로). 목록은 AI 리포트 → 메일 발송을 화살표로 이어 진행을 보이고, 확인이 필요한 줄에 왼쪽 세로선을 그었다. 동작과 데이터는 그대로다.
import { computed, onMounted, ref, watch } from 'vue'
import { ArrowRight, ChevronRight, CircleCheckBig, CircleOff, FileText, RefreshCw, TriangleAlert, Workflow } from 'lucide-vue-next'
import ExperiencedHead from './ExperiencedHead.vue'
import ReportDialog from './ReportDialog.vue'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import Pager from '@/components/Pager.vue'
import SearchBox from '@/components/SearchBox.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { experiencedApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePageLimit } from '@/lib/page.js'
import { usePolling } from '@/lib/poll.js'
import { hm, mdhm } from '@/lib/format.js'
import { APPLICANT_TYPE, kindName, MAIL_JOB, REPORT_JOB, REPORT_SKIP_REASON, REPORT_STATE, labelOf } from '@/lib/labels.js'


const ui = useUi()
const list = ref(null) // { items, total, counts{ ended, reportDone, mailDone, running, check }, applicantCount }
const q = ref('')
const state = ref('')
const page = ref(0)
const SIZE = 50
const opened = ref(null) // 상세 팝업에 띄운 면접 id
const failed = ref(false) // 목록을 읽지 못했다

const STATE_TABS = [{ value: '', label: '전체' }, ...['CHECK', 'RUNNING', 'DONE'].map((value) => ({ value, label: labelOf(REPORT_STATE, value) }))]

// 글자를 칠 때마다 읽으므로, 늦게 온 앞 요청의 답은 버린다(실제 서버는 답이 온 순서가 보낸 순서와 다를 수 있다)
let listSeq = 0
async function load() {
  const my = ++listSeq
  const r = await experiencedApi.reports({ q: q.value.trim(), state: state.value, page: page.value, size: SIZE })
  if (my === listSeq) list.value = r
  failed.value = false
}
const read = () =>
  load().catch((e) => {
    failed.value = true
    ui.fail(e)
  })
onMounted(read)
watch([q, state], () => {
  page.value = 0
  read()
})
watch(page, read)
usePageLimit(page, SIZE, () => list.value?.total)
// 처리 중인 작업이 있으면 5초마다 다시 읽는다(실패 → 다시 시도 → 완료가 저절로 바뀐다)
usePolling(load, { interval: 5000, when: () => (list.value?.counts.running || 0) > 0 })

const c = computed(() => list.value?.counts || { ended: 0, reportDone: 0, mailDone: 0, running: 0, check: 0, skipped: 0 })
// 리포트를 만드는 면접의 수(만들지 않는 면접은 뺀다)
const target = computed(() => c.value.ended - c.value.skipped)
const filtered = computed(() => !!q.value.trim() || !!state.value)
// 위쪽의 작은 숫자 줄. 리포트와 메일은 "끝난 것 / 만들 것"으로 적어 진행이 보이게 한다. 확인 필요는 그 왼쪽에 따로 크게 보여 준다
const stats = computed(() => [
  { label: '끝난 면접', value: `${c.value.ended}건` },
  { label: 'AI 리포트', value: `${c.value.reportDone} / ${target.value}건`, tone: target.value && c.value.reportDone === target.value ? 'text-ok' : '' },
  { label: '메일 발송 완료', value: `${c.value.mailDone} / ${target.value}건`, tone: target.value && c.value.mailDone === target.value ? 'text-ok' : '' },
  ...(c.value.running ? [{ label: '진행 중', value: `${c.value.running}건`, tone: 'text-brand' }] : []),
])
// 리포트 배지 옆의 작은 글: 몇 번째 시도인지, 언제 다시 하는지
const reportNote = (r) => {
  if (r.status === 'RETRY') return `${hm(r.nextRetryAt)}에 다시 시도`
  if (r.status === 'RUNNING' && r.attempts > 1) return `${r.attempts}번째 시도`
  if (r.status === 'FAILED') return `${r.attempts}번 모두 실패`
  // 만들지 않은 까닭의 짧은 이름: lib/labels.js 의 REPORT_SKIP_REASON 이름
  if (r.status === 'SKIPPED') return labelOf(REPORT_SKIP_REASON, r.skipReason, labelOf(REPORT_SKIP_REASON, 'NO_AGENT'))
  return ''
}
</script>

<template>
  <div class="space-y-4">
    <ExperiencedHead tab="report" />

    <!-- 손볼 것(확인 필요)만 크게. 나머지 숫자는 오른쪽의 작은 한 줄 -->
    <div v-if="list?.applicantCount" class="flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
      <div v-if="c.check" class="flex items-end gap-3 border-l-2 border-bad pl-3.5">
        <div>
          <p class="text-[0.78rem] font-semibold text-faint">확인 필요</p>
          <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em] text-bad">{{ c.check }}건</p>
        </div>
        <p class="max-w-[30em] pb-0.5 text-[0.86rem] leading-snug text-sub">리포트를 만들거나 메일을 보내는 데 세 번 모두 실패한 면접입니다. 아래 ‘상태’에서 ‘{{ labelOf(REPORT_STATE, 'CHECK') }}’를 고르면 그 면접만 보입니다.</p>
      </div>
      <p v-else-if="c.ended" class="flex items-center gap-2 border-l-2 border-ok pl-3.5 text-[0.95rem]"><CircleCheckBig :size="17" class="shrink-0 text-ok" />확인이 필요한 면접이 없습니다</p>
      <dl class="ml-auto flex flex-wrap gap-y-1">
        <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0 last:pr-0">
          <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums" :class="s.tone || ''">{{ s.value }}</dd>
        </div>
      </dl>
    </div>

    <div class="grid items-start gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_380px]">
      <section class="card min-w-0">
        <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
          <SearchBox v-model="q" placeholder="이름 또는 지원자ID" />
          <FilterTabs v-model="state" :options="STATE_TABS" label="상태" />
          <span v-if="!failed" class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ list?.total ?? 0 }}건</span>
        </div>

        <!-- 읽지 못했으면 빈 카드나 "없습니다"가 아니라 읽지 못했다고 적는다 -->
        <LoadFailed v-if="failed" title="AI 리포트 목록을 불러오지 못했습니다" @retry="read" />
        <template v-else-if="list?.items.length">
          <table class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[150px] whitespace-nowrap border-l-2 border-transparent">지원자</th>
                <th class="th w-[190px] whitespace-nowrap">면접</th>
                <th class="th w-[230px] whitespace-nowrap">AI 리포트</th>
                <th class="th whitespace-nowrap"><span class="flex items-center gap-2"><ArrowRight :size="14" aria-hidden="true" />메일 발송</span></th>
                <th class="th w-[110px] whitespace-nowrap">상태</th>
                <th class="th w-8" />
              </tr>
            </thead>
            <tbody>
              <tr v-for="x in list.items" :key="x.interviewId" class="row-line cursor-pointer" tabindex="0" title="눌러서 리포트와 메일 발송 보기" @click="opened = x.interviewId" @keydown.enter="opened = x.interviewId" @keydown.space.prevent="opened = x.interviewId">
                <td class="td border-l-2" :class="x.state === 'CHECK' ? 'border-bad' : 'border-transparent'">
                  <span class="block whitespace-nowrap font-semibold">{{ x.applicant.name }}</span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ x.applicant.applicantId }}</span>
                </td>
                <td class="td">
                  <span class="block whitespace-nowrap">{{ kindName(x.interviewType, x.interviewTypeName, 'EXPERIENCED') }} <span class="text-[0.84rem] text-faint">· {{ labelOf(APPLICANT_TYPE, x.applicant.applicantType, '유형 없음') }}</span></span>
                  <span class="block whitespace-nowrap text-[0.84rem] tabular-nums text-faint">{{ mdhm(x.scheduledAt) }}</span>
                </td>
                <td class="td whitespace-nowrap">
                  <StatusBadge :map="REPORT_JOB" :value="x.report.status" />
                  <span v-if="reportNote(x.report)" class="ml-1.5 text-[0.82rem] tabular-nums" :class="x.report.status === 'FAILED' ? 'text-bad' : 'text-faint'">{{ reportNote(x.report) }}</span>
                </td>
                <!-- 리포트 → 메일: 화살표는 리포트가 만들어져 메일 단계로 넘어갔을 때만 진하게 -->
                <td class="td whitespace-nowrap text-[0.9rem] tabular-nums">
                  <span class="flex items-center gap-2">
                    <ArrowRight :size="14" class="shrink-0" :class="x.report.status === 'SUCCEEDED' ? 'text-sub' : 'text-line'" aria-hidden="true" />
                    <span v-if="x.state === 'SKIPPED'" class="text-faint">{{ labelOf(MAIL_JOB, 'SKIPPED') }}</span>
                    <span v-else-if="x.report.status !== 'SUCCEEDED' && !x.mail.sent" class="text-faint">리포트를 기다리는 중</span>
                    <span v-else>
                      <span :class="x.mail.sent === x.mail.total ? '' : 'text-sub'">{{ x.mail.sent }} / {{ x.mail.total }}명 발송</span>
                      <span v-if="x.mail.failed" class="ml-1.5 font-semibold text-bad">실패 {{ x.mail.failed }}</span>
                      <span v-if="x.mail.retrying" class="ml-1.5 text-warn">다시 시도 {{ x.mail.retrying }}</span>
                    </span>
                  </span>
                </td>
                <td class="td whitespace-nowrap"><StatusBadge :map="REPORT_STATE" :value="x.state" /></td>
                <td class="td text-faint"><ChevronRight :size="17" /></td>
              </tr>
            </tbody>
          </table>
          <Pager v-model:page="page" :size="SIZE" :total="list.total" unit="건" />
          <p class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">끝난 면접이 한 줄씩 나옵니다(가장 최근에 끝난 면접이 위). 줄을 누르면 리포트 내용과 면접위원별 메일 발송을 볼 수 있습니다.</p>
        </template>
        <template v-else-if="list">
          <EmptyState v-if="filtered" title="찾는 면접이 없습니다" hint="이름이나 지원자ID, 상태를 다시 확인해 주세요.">
            <template #icon><FileText :size="22" /></template>
          </EmptyState>
          <EmptyState v-else-if="!list.applicantCount" title="가져온 지원자가 없습니다" hint="지원자 · 질문 탭에서 지원자 정보를 가져오면 면접 일정이 함께 들어오고, 면접이 끝나면 여기에 나옵니다.">
            <template #icon><FileText :size="22" /></template>
          </EmptyState>
          <EmptyState v-else title="끝난 면접이 없습니다" hint="면접이 끝나면 AI 리포트를 만들고 면접위원에게 메일로 보냅니다. 그 진행이 여기에 나옵니다.">
            <template #icon><FileText :size="22" /></template>
          </EmptyState>
        </template>
      </section>

      <section class="card">
        <CardHead :icon="Workflow" title="면접이 끝나면 자동으로 하는 일" />
        <div class="space-y-3 p-4">
          <p class="flex items-center gap-2 text-[0.95rem]">
            <template v-if="c.check"><TriangleAlert :size="17" class="text-bad" />확인이 필요한 면접이 있습니다</template>
            <template v-else-if="c.running"><RefreshCw :size="17" class="animate-spin text-brand" />{{ c.running }}건을 처리하고 있습니다</template>
            <template v-else-if="target && c.mailDone < target"><CircleCheckBig :size="17" class="text-ok" />끝난 면접 {{ target }}건의 리포트를 모두 만들었습니다. 메일까지 보낸 면접은 {{ c.mailDone }}건입니다</template>
            <template v-else-if="target"><CircleCheckBig :size="17" class="text-ok" />끝난 면접 {{ target }}건의 리포트와 메일이 모두 끝났습니다</template>
            <template v-else-if="c.ended"><CircleOff :size="17" class="text-faint" />끝난 면접 {{ c.ended }}건은 리포트를 만들지 않는 면접입니다</template>
            <template v-else><CircleOff :size="17" class="text-faint" />아직 끝난 면접이 없습니다</template>
          </p>
          <p class="help-note text-[0.86rem] leading-relaxed text-sub">면접이 끝나면 시스템이 AI 리포트를 만듭니다. 메일은 면접 전체 음성을 다시 받아 적은 뒤, 그 내용으로 정리한 리포트를 그 면접의 면접위원에게 보냅니다. 이 화면에서 따로 누를 것은 없습니다.</p>
          <ol class="divide-y divide-line rounded-md bg-sunken text-[0.88rem]">
            <li class="flex gap-2.5 px-3 py-2"><b class="tabular-nums text-faint">1</b><span><b class="font-semibold">면접 종료</b><span class="block text-sub">면접위원이 면접 방에서 면접을 종료하면 끝난 면접이 됩니다. 면접 시간이 지나도 종료하지 않으면 끝나지 않습니다.</span></span></li>
            <li class="flex gap-2.5 px-3 py-2"><b class="tabular-nums text-faint">2</b><span><b class="font-semibold">AI 리포트 만들기</b><span class="block text-sub">그 면접의 에이전트가 정한 리포트 항목으로 만듭니다.</span></span></li>
            <li class="flex gap-2.5 px-3 py-2"><b class="tabular-nums text-faint">3</b><span><b class="font-semibold">면접위원에게 메일 보내기</b><span class="block text-sub">음성을 다시 받아 적어 정리한 리포트를 면접위원마다 한 통씩 보냅니다.</span></span></li>
          </ol>
          <p class="help-note text-[0.78rem] leading-snug text-faint">만들기나 보내기에 실패하면 시스템이 자동으로 다시 시도합니다. 세 번 모두 실패하면 ‘확인 필요’로 남습니다. 점수나 합격 여부는 이 시스템에 입력하지 않습니다.</p>
        </div>
      </section>
    </div>

    <ReportDialog v-if="opened" :interview-id="opened" @close="opened = null" />
  </div>
</template>
