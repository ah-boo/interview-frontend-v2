<script setup>
// 지원자 탭 맨 위의 요약 한 줄(2026-12-16 사용자 결정: 참고 목업 v9 의 요약 4칸을 옮기되 "전체 데이터 상태"는 "사전 리포트 생성 상태"로 바꾼다).
// 자리 · 내용(지원자 수 · 사전 리포트 생성 · 면접 종류마다 질문 생성 · 면접 종류마다 일정)만 옮겼다. 모양은 질문 탭의 요약(QuestionKindStats.vue)과 같다.
// 값은 목록 응답의 것이다(API 명세 10.2 · 11.2): total(지원자 수), brief = briefSummary{ total, ready, running, failed, none }, kinds = interviewKinds[{ name, total, generated, scheduled }]
// 2026-12-18 사용자 지시 "직무/인성 따로따로 … 사전리포트도 따로 만들고": 신입의 "사전 리포트 · 질문 n명 만들기" 단추 하나를 면접 종류마다 한 줄씩으로 바꿨다(직무 → 인성. kinds 의 차례).
//   수는 kinds[].briefTargets(그 면접 종류를 골라 누르면 잡힐 지원자 수), 도는 동안은 kinds[].briefFilling 이 참이라 그 줄이 "차례로 만드는 중"이 된다. 0 이면 그 줄이 없다. fill 은 면접 종류 코드를 싣는다.
import { computed } from 'vue'

const props = defineProps({
  total: { type: Number, default: 0 },
  sub: { type: String, default: '' }, // 지원자 수 아래 한 줄(경력: 유형 없음 n명. 신입은 쓰지 않는다)
  subWarn: { type: Boolean, default: false },
  brief: { type: Object, default: null },
  kinds: { type: Array, default: () => [] },
  // "사전 리포트가 없는 지원자 모두 만들기" 단추(2026-12-16 사용자 요청. 신입만. 2026-12-18 부터 면접 종류마다 하나): 그 면접 종류에 만들 지원자가 있을 때만 보인다
  canFill: { type: Boolean, default: false },
  fillBusy: { type: Boolean, default: false },
  // 첨부파일 추출 상태 칸(2026-12-16 사용자 결정 "안내 메시지 대신 상황판 식으로". 경력만): 목록 응답의 attachmentSummary(API 명세 11.2).
  // 주면 사전 리포트 칸 다음에 한 칸이 더 생겨 다섯 칸이 된다. 지원자 수로 센다: check(확인 필요) · running(추출 중) · noFile(첨부파일 없음)
  files: { type: Object, default: null },
  canReextract: { type: Boolean, default: false },
  reextractBusy: { type: Boolean, default: false },
})
defineEmits(['fill', 'reextract'])
const fileOk = computed(() => Math.max(0, props.total - (props.files?.check || 0) - (props.files?.running || 0) - (props.files?.noFile || 0)))
const filePct = computed(() => (props.total ? (fileOk.value / props.total) * 100 : 0))
const fileRest = computed(() => {
  const f = props.files
  if (!f) return ''
  return [f.check ? `확인 필요 ${f.check}명` : '', f.running ? `추출 중 ${f.running}명` : '', f.noFile ? `첨부파일 없음 ${f.noFile}명` : ''].filter(Boolean).join(' · ')
})
// 면접 종류마다의 만들기 줄: 만들 지원자가 있거나(briefTargets) 지금 차례로 만드는 중(briefFilling)인 면접 종류만
const fillKinds = computed(() => (props.canFill ? props.kinds.filter((k) => k.briefTargets > 0 || k.briefFilling) : []))
const kindShort = (name) => String(name || '').replace(/ ?면접$/, '') || name
const pct = computed(() => (props.brief?.total ? (props.brief.ready / props.brief.total) * 100 : 0))
// 다 만들어지지 않았을 때 아래 한 줄: 미생성 · 만드는 중 · 실패 가운데 있는 것만
const briefRest = computed(() => {
  const b = props.brief
  if (!b) return ''
  return [b.none ? `미생성 ${b.none}명` : '', b.running ? `만드는 중 ${b.running}명` : '', b.failed ? `실패 ${b.failed}명` : ''].filter(Boolean).join(' · ')
})
</script>

<template>
  <div class="grid gap-y-4 py-1 md:grid-cols-2" :class="files ? 'xl:grid-cols-[minmax(0,0.6fr)_minmax(0,0.95fr)_minmax(0,0.95fr)_minmax(0,1.25fr)_minmax(0,1.25fr)]' : 'xl:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)_minmax(0,1.3fr)_minmax(0,1.3fr)]'">
    <section class="pr-6">
      <p class="text-[0.86rem] font-semibold text-sub">지원자</p>
      <p class="text-[1.6rem] font-bold leading-tight tabular-nums tracking-[-0.02em]">{{ total }}<span class="ml-0.5 text-[0.95rem] font-semibold text-sub">명</span></p>
      <p v-if="sub" class="mt-1 text-[0.84rem] tabular-nums" :class="subWarn ? 'text-warn' : 'text-sub'">{{ sub }}</p>
    </section>
    <section class="border-line md:border-l" :class="files ? 'md:px-5' : 'md:px-6'">
      <p class="text-[0.86rem] font-semibold text-sub">사전 리포트 생성 상태</p>
      <template v-if="brief">
        <!-- 가장 큰 숫자는 지원자 수 하나다. 다 만들어졌으면 숫자를 되풀이하지 않고 "모두 생성"만 적는다(2026-12-16 디자인 검토) -->
        <p v-if="briefRest || !brief.total" class="mt-1 leading-tight tabular-nums"><b class="text-[1.15rem]">{{ brief.ready }}</b><span class="ml-1 text-[0.9rem] text-faint">/ {{ brief.total }}명 생성</span></p>
        <p v-else class="mt-1 text-[1.05rem] font-semibold leading-tight text-ok">모두 생성</p>
        <div class="mt-2 h-2 overflow-hidden rounded bg-sunken" role="img" :aria-label="`사전 리포트 ${brief.ready}명 생성, 전체 ${brief.total}명`">
          <span class="block h-full bg-ok" :style="{ width: `${pct}%` }" />
        </div>
        <p v-if="briefRest" class="mt-1.5 text-[0.84rem] font-semibold tabular-nums text-warn">{{ briefRest }}</p>
        <!-- 면접 종류마다 한 줄(2026-12-18): 만들 지원자가 있으면 단추, 차례로 만드는 중이면 글 -->
        <ul v-if="fillKinds.length" class="mt-2 space-y-1" aria-label="면접 종류마다 리포트와 질문 만들기">
          <li v-for="k in fillKinds" :key="k.interviewType">
            <p v-if="k.briefFilling" class="text-[0.84rem] text-sub" role="status"><b class="font-semibold">{{ k.name }}</b> 한 명씩 차례로 만드는 중<template v-if="k.briefTargets"> · 남은 {{ k.briefTargets }}명</template></p>
            <button v-else type="button" class="btn btn-sm" :disabled="fillBusy" :title="`${k.name} 리포트가 미생성 · 실패인 지원자 ${k.briefTargets}명: ${k.name} 리포트를 만들고 이어서 ${k.name} 질문을 다시 만듭니다. 다른 면접 종류는 건드리지 않습니다`" @click="$emit('fill', k.interviewType)">{{ kindShort(k.name) }} 리포트 · 질문 {{ k.briefTargets }}명 만들기</button>
          </li>
        </ul>
        <p v-else-if="brief.filling" class="mt-1.5 text-[0.84rem] text-sub">한 명씩 차례로 만드는 중입니다.</p>
      </template>
    </section>
    <section v-if="files" class="border-line xl:border-l xl:px-5">
      <p class="text-[0.86rem] font-semibold text-sub">첨부파일 추출 상태</p>
      <p v-if="fileRest || !total" class="mt-1 leading-tight tabular-nums"><b class="text-[1.15rem]">{{ fileOk }}</b><span class="ml-1 text-[0.9rem] text-faint">/ {{ total }}명 정상</span></p>
      <p v-else class="mt-1 text-[1.05rem] font-semibold leading-tight text-ok">모두 정상</p>
      <div class="mt-2 h-2 overflow-hidden rounded bg-sunken" role="img" :aria-label="`첨부파일 ${fileOk}명 정상, 전체 ${total}명`">
        <span class="block h-full bg-ok" :style="{ width: `${filePct}%` }" />
      </div>
      <p v-if="fileRest" class="mt-1.5 text-[0.84rem] font-semibold tabular-nums" :class="files.check ? 'text-warn' : 'text-sub'">{{ fileRest }}</p>
      <button v-if="canReextract && files.check" type="button" class="btn btn-sm mt-2" :disabled="reextractBusy" title="첨부파일의 글자가 제대로 추출되지 않은 지원자 모두의 첨부파일을 다시 추출합니다. 지원자를 누르면 파일마다 볼 수 있습니다" @click="$emit('reextract')">{{ files.check }}명 다시 추출</button>
    </section>
    <section class="border-line" :class="files ? 'md:border-l md:px-5' : 'xl:border-l xl:px-6'">
      <p class="text-[0.86rem] font-semibold text-sub">질문 생성 상태</p>
      <ul v-if="kinds.length" class="mt-1.5 space-y-1 text-[0.9rem]">
        <li v-for="k in kinds" :key="k.interviewType" class="flex items-baseline gap-2">
          <span class="w-[5.2rem] shrink-0 truncate text-sub" :title="k.name">{{ k.name }}</span>
          <span v-if="k.total && k.generated >= k.total" class="text-sub">모두 생성</span>
          <template v-else><b class="text-[1.1rem] tabular-nums">{{ k.generated }}</b><span class="tabular-nums text-faint">/ {{ k.total }}명 생성</span></template>
          <span v-if="k.total - k.generated > 0" class="ml-auto whitespace-nowrap text-[0.84rem] font-semibold tabular-nums text-warn">미생성 {{ k.total - k.generated }}</span>
        </li>
      </ul>
      <p v-else class="mt-1.5 text-[0.86rem] text-faint">면접 종류 없음</p>
    </section>
    <section class="border-line" :class="files ? 'xl:border-l xl:pl-5' : 'md:border-l md:pl-6'">
      <p class="text-[0.86rem] font-semibold text-sub">면접 일정 상태</p>
      <ul v-if="kinds.length" class="mt-1.5 space-y-1 text-[0.9rem]">
        <li v-for="k in kinds" :key="k.interviewType" class="flex items-baseline gap-2">
          <span class="w-[5.2rem] shrink-0 truncate text-sub" :title="k.name">{{ k.name }}</span>
          <span v-if="k.total && (k.scheduled ?? 0) >= k.total" class="text-sub">모두 일정 있음</span>
          <template v-else><b class="text-[1.1rem] tabular-nums">{{ k.scheduled ?? 0 }}</b><span class="tabular-nums text-faint">/ {{ k.total }}명 일정 있음</span></template>
          <span v-if="k.total - (k.scheduled ?? 0) > 0" class="ml-auto whitespace-nowrap text-[0.84rem] font-semibold tabular-nums text-warn">없음 {{ k.total - (k.scheduled ?? 0) }}</span>
        </li>
      </ul>
      <p v-else class="mt-1.5 text-[0.86rem] text-faint">면접 종류 없음</p>
    </section>
  </div>
</template>
