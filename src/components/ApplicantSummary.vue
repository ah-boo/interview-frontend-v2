<script setup>
// 지원자 탭 맨 위의 요약 한 줄(2026-12-16 사용자 결정: 참고 목업 v9 의 요약 4칸을 옮기되 "전체 데이터 상태"는 "사전 리포트 생성 상태"로 바꾼다).
// 자리 · 내용(지원자 수 · 사전 리포트 생성 · 면접 종류마다 질문 생성 · 면접 종류마다 일정)만 옮겼다.
// 모양(2026-12-30 사용자 결정 "구성은 유지하고 디자인만 우리 양식에 맞게" 1안): 칸마다 구역 제목(h-sec)과 가는 밑줄. 테두리 단추는 "전체 다시 만들기"만, 면접별 단추는 파란 글자 단추다
// 값은 목록 응답의 것이다(API 명세 10.2 · 11.2): total(지원자 수), kinds = interviewKinds[{ name, total, ok, briefs, regenTargets, scheduled }]
// 2026-12-30 사용자 결정(지원자 · 질문 탭 합치기): 면접 종류마다 "n명 정상 · n명 다시 만들기" 한 줄이다. 단추는 그 면접 종류의 리포트를 먼저 만들고 그 리포트로 질문을 만든다
//   (수는 kinds[].regenTargets). 사전 리포트도 같은 모양이다(수는 kinds[].briefTargets = 리포트가 없거나 실패한 지원자). 상태마다의 수는 마우스를 올리면 보인다
import { computed } from 'vue'
import { QUESTION_RESULT, labelOf } from '@/lib/labels.js'
import { REGEN_COUNT, regenFresh } from '@/lib/question-check.js'

const props = defineProps({
  total: { type: Number, default: 0 },
  sub: { type: String, default: '' }, // 지원자 수 아래 한 줄(경력: 유형 없음 n명. 신입은 쓰지 않는다)
  kinds: { type: Array, default: () => [] },
  canRegen: { type: Boolean, default: false }, // 마감한 시즌이면 거짓(단추 대신 수만 보인다)
  regenBusy: { type: Boolean, default: false },
  // 첨부파일 추출 상태 칸(2026-12-16 사용자 결정 "안내 메시지 대신 상황판 식으로". 경력만): 목록 응답의 attachmentSummary(API 명세 11.2).
  // 주면 사전 리포트 칸 다음에 한 칸이 더 생겨 다섯 칸이 된다. 지원자 수로 센다: check(확인 필요) · running(추출 중) · noFile(첨부파일 없음)
  files: { type: Object, default: null },
  canReextract: { type: Boolean, default: false },
  reextractBusy: { type: Boolean, default: false },
})
// regen(what, types): what 은 'brief' | 'question', types 는 면접 종류 코드들. 줄의 단추는 그 면접 하나, 제목 옆 "전체 다시 만들기"는 이상이 있는 면접 모두(2026-12-30 사용자 지시)
const emit = defineEmits(['regen', 'reextract'])
const targetsOf = (what) => (props.canRegen ? props.kinds.filter((k) => k[REGEN_COUNT[what]]) : [])
const regenAll = (what) => emit('regen', what, targetsOf(what).map((k) => k.interviewType))
const fileOk = computed(() => Math.max(0, props.total - (props.files?.check || 0) - (props.files?.running || 0) - (props.files?.noFile || 0)))
const fileRest = computed(() => {
  const f = props.files
  if (!f) return ''
  return [f.check && !props.canReextract ? `확인 필요 ${f.check}명` : '', f.running ? `추출 중 ${f.running}명` : '', f.noFile ? `첨부파일 없음 ${f.noFile}명` : ''].filter(Boolean).join(' · ')
})
// 상태마다의 수: "정상 434명 · 개수 부족 12명 …"
const byStatus = (k) => Object.entries(k.byStatus || {}).filter(([, n]) => n).map(([s, n]) => `${labelOf(QUESTION_RESULT, s)} ${n}명`).join(' · ')
// 사전 리포트: 면접 종류마다의 줄(2026-12-30 사용자 지시 "사전 리포트도 면접별로 두 개로 나누자"). 미생성에는 실패도 넣는다(나눈 수는 마우스를 올리면 보인다)
const BRIEFS = [['ready', '생성'], ['running', '만드는 중'], ['failed', '실패'], ['none', '미생성'], ['waiting', '기술면접이 끝나면 만듦']]
const briefRows = computed(() => props.kinds.map((k) => {
  const b = k.briefs || {}
  const total = BRIEFS.reduce((n, [key]) => n + (b[key] || 0), 0)
  return { kind: k, targets: props.canRegen ? k.briefTargets || 0 : 0, type: k.interviewType, name: k.name, ready: b.ready || 0, all: total > 0 && b.ready === total, running: b.running || 0, missing: (b.none || 0) + (b.failed || 0), waiting: b.waiting || 0,
    title: BRIEFS.filter(([key]) => b[key]).map(([key, label]) => `${label} ${b[key]}명`).join(' · ') }
}))
// 네 칸이 같이 쓰는 모양
const HEAD = 'flex h-9 items-center gap-2 border-b border-line'
const ROW = 'flex min-h-[34px] items-center gap-2'
const NAME = 'w-[4.4rem] shrink-0 truncate text-sub'
const COUNT = 'whitespace-nowrap tabular-nums text-faint [&>b]:mr-0.5 [&>b]:inline-block [&>b]:min-w-[1.4em] [&>b]:text-right [&>b]:text-[1.07rem] [&>b]:text-ink'
const LINK = 'ml-auto shrink-0 whitespace-nowrap text-[0.87rem] font-semibold tabular-nums text-brand hover:underline disabled:pointer-events-none disabled:opacity-45'
const WARN = 'ml-auto shrink-0 whitespace-nowrap text-[0.87rem] font-semibold tabular-nums text-warn'
</script>

<template>
  <div class="grid gap-x-[26px] gap-y-4 md:grid-cols-2" :class="files ? 'xl:grid-cols-[5.6rem_minmax(0,1.32fr)_150px_minmax(0,1.1fr)_minmax(0,0.98fr)]' : 'xl:grid-cols-[130px_repeat(3,minmax(0,1fr))] xl:gap-x-8'">
    <section>
      <div :class="HEAD"><h2 class="h-sec">지원자</h2></div>
      <p class="mt-2 text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]">{{ total }}<span class="ml-0.5 text-[0.95rem] font-semibold text-sub">명</span></p>
      <p v-if="sub" class="mt-1 text-[0.84rem] tabular-nums text-sub">{{ sub }}</p>
    </section>
    <section>
      <div :class="HEAD">
        <h2 class="h-sec whitespace-nowrap">사전 리포트 생성 상태</h2>
        <button v-if="targetsOf('brief').length" type="button" class="btn btn-sm ml-auto h-7" :disabled="regenBusy" title="면접 가운데 하나라도 사전 리포트가 없거나 실패한 지원자 모두: 그 면접의 리포트를 만들고 그 리포트로 질문을 만듭니다. 정상인 면접은 그대로 둡니다" @click="regenAll('brief')">전체 {{ regenFresh('brief', targetsOf('brief')) ? '만들기' : '다시 만들기' }}</button>
      </div>
      <ul v-if="kinds.length" class="mt-1 text-[0.9rem]">
        <li v-for="k in briefRows" :key="k.type" :class="ROW" :title="k.title">
          <span :class="NAME">{{ k.name }}</span>
          <span v-if="k.all" class="text-sub">모두 생성</span>
          <span v-else :class="COUNT"><b>{{ k.ready }}</b>명 생성</span>
          <span v-if="k.running || k.waiting" class="min-w-0 text-[0.84rem] leading-tight tabular-nums text-faint">{{ [k.running ? `만드는 중 ${k.running}` : '', k.waiting ? `기술면접 뒤 ${k.waiting}` : ''].filter(Boolean).join(' · ') }}</span>
          <button v-if="k.targets" type="button" :class="LINK" :disabled="regenBusy" :title="`${k.name} 사전 리포트가 없거나 실패한 지원자 ${k.targets}명: ${k.name} 리포트를 만들고 그 리포트로 질문을 만듭니다. 다른 면접 종류는 그대로 둡니다(${k.title})`" @click="$emit('regen', 'brief', [k.type])">{{ k.targets }}명 {{ regenFresh('brief', [k.kind]) ? '만들기' : '다시 만들기' }}</button>
          <span v-else-if="k.missing" :class="WARN">미생성 {{ k.missing }}</span>
        </li>
      </ul>
      <p v-else class="mt-2 text-[0.86rem] text-faint">면접 종류 없음</p>
    </section>
    <section v-if="files">
      <div :class="HEAD"><h2 class="h-sec whitespace-nowrap">첨부파일 추출 상태</h2></div>
      <div class="mt-1 text-[0.9rem]">
        <p :class="ROW">
          <span v-if="files.check || fileRest || !total" :class="COUNT"><b class="!min-w-0">{{ fileOk }}</b>명 정상</span>
          <span v-else class="text-sub">모두 정상</span>
        </p>
        <button v-if="canReextract && files.check" type="button" :class="[LINK, 'ml-0 flex min-h-[34px] items-center']" :disabled="reextractBusy" title="첨부파일의 글자가 제대로 추출되지 않은 지원자 모두의 첨부파일을 다시 추출합니다. 지원자를 누르면 파일마다 볼 수 있습니다" @click="$emit('reextract')">{{ files.check }}명 다시 추출</button>
        <p v-if="fileRest" class="flex min-h-[34px] items-center text-[0.84rem] tabular-nums" :class="files.check && !canReextract ? 'font-semibold text-warn' : 'text-faint'">{{ fileRest }}</p>
      </div>
    </section>
    <section>
      <div :class="HEAD">
        <h2 class="h-sec whitespace-nowrap">질문 상태</h2>
        <button v-if="targetsOf('question').length" type="button" class="btn btn-sm ml-auto h-7" :disabled="regenBusy" title="면접 가운데 하나라도 질문이 정상이 아닌 지원자 모두: 그 면접의 리포트를 만들고 그 리포트로 질문을 만듭니다. 정상인 면접은 그대로 둡니다" @click="regenAll('question')">전체 {{ regenFresh('question', targetsOf('question')) ? '만들기' : '다시 만들기' }}</button>
      </div>
      <ul v-if="kinds.length" class="mt-1 text-[0.9rem]">
        <li v-for="k in kinds" :key="k.interviewType" :class="ROW" :title="byStatus(k)">
          <span :class="NAME">{{ k.name }}</span>
          <span v-if="k.total && k.ok >= k.total" class="text-sub">모두 정상</span>
          <span v-else :class="COUNT"><b>{{ k.ok }}</b>명 정상</span>
          <span v-if="k.running" class="min-w-0 text-[0.84rem] leading-tight tabular-nums text-faint">만드는 중 {{ k.running }}</span>
          <button v-if="canRegen && k.regenTargets" type="button" :class="LINK" :disabled="regenBusy" :title="`${k.name} 질문이 정상이 아닌 지원자 ${k.regenTargets}명: ${k.name} 리포트를 먼저 만들고 그 리포트로 질문을 만듭니다. 다른 면접 종류는 그대로 둡니다(${byStatus(k)})`" @click="$emit('regen', 'question', [k.interviewType])">{{ k.regenTargets }}명 {{ regenFresh('question', [k]) ? '만들기' : '다시 만들기' }}</button>
          <span v-else-if="k.check" :class="WARN">확인 필요 {{ k.check }}</span>
        </li>
      </ul>
      <p v-else class="mt-2 text-[0.86rem] text-faint">면접 종류 없음</p>
    </section>
    <section>
      <div :class="HEAD"><h2 class="h-sec whitespace-nowrap">면접 일정 상태</h2></div>
      <ul v-if="kinds.length" class="mt-1 text-[0.9rem]">
        <li v-for="k in kinds" :key="k.interviewType" :class="ROW">
          <span :class="NAME" :title="k.name">{{ k.name }}</span>
          <span v-if="k.total && (k.scheduled ?? 0) >= k.total" class="text-sub">모두 있음</span>
          <span v-else :class="COUNT"><b>{{ k.scheduled ?? 0 }}</b>명 있음</span>
          <span v-if="k.total - (k.scheduled ?? 0) > 0" :class="WARN">없음 {{ k.total - (k.scheduled ?? 0) }}</span>
        </li>
      </ul>
      <p v-else class="mt-2 text-[0.86rem] text-faint">면접 종류 없음</p>
    </section>
  </div>
</template>
