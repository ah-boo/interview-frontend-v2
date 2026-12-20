<script setup>
// 사전 리포트의 내용(카드 틀은 부르는 쪽이 그린다). 2026-12-15 사용자 결정 "면접위원 화면도 맞추자"(초안대로):
// 관리자의 지원자 상세(ApplicantDetailDialog.vue)의 왼쪽 칸을 떼어 내 면접위원 화면(BriefCard.vue 를 거쳐 신입 조 준비 · 조 면접, 경력 사전 리포트 · 면접 방)과 같이 쓴다.
// 2026-12-18 사용자 지시 "사전보고서 템플릿도 다듬자": 모양을 바꿨다(값은 그대로). 리포트 한 장이고 구역은 크게 셋이다(학력 · 경력 / 요약 / 핵심 검증 사항. 구역마다 카드로 나눴다가 "하나로 묶어서, 하나의 형식으로"라는 지시로 한 장에 줄로 가른다).
//   머리줄  최종학력 | 총 경력(brief.finalEducation · totalCareer). 이름 · 지원 분야는 부르는 쪽(BriefCard · 화면 머리)이 그린다
//   ① 학력 · 경력 요약: "학력: … / 경력: …"처럼 이름표 + 글의 줄. 면접 종류별 리포트의 kind.career(글이 "이름표: 글" 줄이면 줄로 나눈다). 없으면 공통 이력의 학력 · 경력 줄
//   ② 면접 종류별 요약: 직무 "전문지식 · 실무역량 요약", 인성 "경험기반 행동 · 역량 요약". 이름표(kind.items 의 questionTypeName) + 글(summary)
//   ③ 면접 중 핵심 검증 사항: 번호 + 제목 + 설명(kind.items 의 checkPoint). 면접 중에 가장 많이 보는 칸이라 이것만 브랜드 색 세로선을 준다
//   ④ 면접위원 평가 요약: kind.evaluations[{ name, role, summary }] 가 있을 때만. 임원 · 인성 면접에서, 앞서 본 직무(기술) 면접의 면접위원이 한 평가를 요약해 보여 준다(2026-12-18 사용자 설명).
//      **제안 값이다**: API 명세와 백엔드에 아직 없다(평가를 어디서 받는지 미정. docs/open-questions.md). 지금은 가짜 서버만 준다
//   ② · ③ 의 이름표(공정 전문성, 성과 기여도 …)는 직무마다 다르다: 사내에서 JD 에 맞춰 만든다(2026-12-18 사용자 설명). 지금은 질문 유형 이름이 그 자리에 들어간다
// 순서(2026-12-18 사용자 지시 "학력 경력 요약이 먼저, 그다음 전문지식, 그다음이 면접"): ① → ② → ④ → ③. 검증 사항을 맨 위로 올렸던 것은 되돌렸다.
// compact(면접 중 화면. 칸이 좁다): ① · ② · ④ 는 접어 한 줄로 두고(누르면 펼친다) 그 아래에 ③ 을 펼쳐 둔다. 글자는 한 단계 작다.
// props: brief(API 명세 10.2 · 11.2 의 brief. null 이면 만들지 못함), kind(interviews[].kindSummary · 12.2 의 kindSummary. 없으면 null), interviewType · kindLabel(② · ③ 의 제목)
import { computed } from 'vue'
import { GraduationCap, Layers, ListChecks, MessagesSquare } from 'lucide-vue-next'

const props = defineProps({
  brief: { type: Object, default: null },
  kind: { type: Object, default: null },
  interviewType: { type: String, default: '' },
  kindLabel: { type: String, default: '' },
  compact: Boolean,
})

const CAREER_LABELS = ['학력', '경력', '근무경력', '연구경력']
// "학력: 석사 …" 같은 줄을 이름표와 글로 나눈다. 이름표가 없는 줄은 글만 둔다
const LABELED = /^[-•·]?\s*([^:：]{1,14})[:：]\s*(.+)$/
const careerRows = computed(() => {
  const c = props.kind?.career
  if (c?.text) {
    return String(c.text).split(/\n+/).map((line) => line.trim()).filter(Boolean).map((line) => {
      const m = line.match(LABELED)
      return m ? { label: m[1].trim(), text: m[2].trim() } : { label: '', text: line }
    })
  }
  return (props.brief?.history || []).filter((h) => CAREER_LABELS.includes(h.label)).map((h) => ({ label: h.label, text: h.text }))
})
const careerHeadline = computed(() => props.kind?.career?.headline || props.brief?.headline || '')

const SUMMARY_TITLE = { JOB: '전문지식 · 실무역량 요약', PERSONALITY: '경험기반 행동 · 역량 요약' }
const summaryTitle = computed(() => SUMMARY_TITLE[props.interviewType] || (props.kindLabel ? `${props.kindLabel} 요약` : '면접 종류별 요약'))
const summaryItems = computed(() => props.kind?.items || [])
const summaryEmpty = computed(() => {
  const k = props.kind
  if (!k || k.status === 'NONE') return '아직 만들지 않았습니다. 질문을 만들 때 함께 만들어집니다.'
  if (k.status === 'RUNNING' || k.status === 'RETRY') return '만드는 중입니다. 끝나면 저절로 바뀝니다.'
  if (k.status === 'FAILED') return `만들지 못했습니다.${k.reason ? ` (${k.reason})` : ''}`
  return '이 지원자에게 해당하는 질문 유형이 없습니다.'
})
const checkItems = computed(() => summaryItems.value.filter((x) => x.checkPoint).map((x) => ({ typeName: x.questionTypeName, title: x.checkPoint.title, detail: x.checkPoint.detail })))
const checkEmpty = computed(() => (summaryItems.value.length ? '핵심 검증 사항을 만들지 못했습니다.' : summaryEmpty.value))
const evaluations = computed(() => (props.kind?.evaluations || []).filter((e) => e?.summary))
// 만들지 못한 것은 "없음"과 다르게 보인다(AGENTS.md 규칙 10)
const failed = computed(() => props.kind?.status === 'FAILED')
const EMPTY_CLASS = 'text-[0.86rem] text-sub'
const FAILED_CLASS = 'border-l-2 border-bad pl-3 text-[0.86rem] text-bad'
</script>

<template>
  <!-- 리포트 한 장: 머리줄 + 구역들이 줄 하나로 나뉜다. 구역은 모두 같은 틀(제목 + "이름: 글" 줄)이다 -->
  <div class="pre-report break-keep leading-relaxed" :class="compact ? 'text-[0.9rem]' : 'text-[0.93rem]'">
    <!-- 머리줄: 최종학력 | 총 경력 -->
    <dl v-if="brief.finalEducation || brief.totalCareer" class="flex flex-wrap items-baseline gap-y-1 rounded-md bg-sunken px-3.5 py-2.5">
      <div v-if="brief.finalEducation" class="flex items-baseline gap-2 pr-4">
        <dt class="text-[0.82rem] text-sub">최종학력</dt><dd class="font-semibold text-ink">{{ brief.finalEducation }}</dd>
      </div>
      <div v-if="brief.totalCareer" class="flex items-baseline gap-2" :class="brief.finalEducation ? 'border-l border-line pl-4' : ''">
        <dt class="text-[0.82rem] text-sub">총 경력</dt><dd class="font-semibold tabular-nums text-ink">{{ brief.totalCareer }}</dd>
      </div>
    </dl>

    <div class="divide-y divide-line">
      <!-- ① · ② · ④: compact 면 접어 둔다 -->
      <component :is="compact ? 'details' : 'div'" :class="compact ? '' : 'divide-y divide-line'">
        <summary v-if="compact" class="cursor-pointer py-3 text-[0.88rem] font-semibold text-sub hover:text-ink">학력 · 경력과 요약 더 보기</summary>
        <div class="divide-y divide-line" :class="compact ? 'border-t border-line' : ''">
          <!-- ① 학력 · 경력 요약 -->
          <section class="pr-sec" aria-label="학력 · 경력 요약">
            <h3 class="pr-sec-head"><GraduationCap :size="17" class="shrink-0 text-sub" aria-hidden="true" />학력 · 경력 요약</h3>
            <p v-if="careerHeadline" class="mb-1.5 font-semibold leading-snug text-ink">{{ careerHeadline }}</p>
            <ul v-if="careerRows.length" class="pr-list">
              <li v-for="(r, i) in careerRows" :key="i"><template v-if="r.label"><span class="font-semibold">{{ r.label }}</span><span class="text-sub">: </span></template>{{ r.text }}</li>
            </ul>
            <p v-else-if="!careerHeadline" :class="EMPTY_CLASS">학력 · 경력이 없습니다.</p>
          </section>

          <!-- ② 면접 종류별 요약 -->
          <section class="pr-sec" :aria-label="summaryTitle">
            <h3 class="pr-sec-head"><Layers :size="17" class="shrink-0 text-sub" aria-hidden="true" />{{ summaryTitle }}<span v-if="kindLabel" class="text-[0.82rem] font-medium text-sub">({{ kindLabel }} 관점)</span></h3>
            <ul v-if="summaryItems.length" class="pr-list">
              <li v-for="(x, i) in summaryItems" :key="i" :title="x.sources?.length ? `근거: ${x.sources.join(', ')}` : ''"><span class="font-semibold">{{ x.questionTypeName }}</span><span class="text-sub">: </span>{{ x.summary }}</li>
            </ul>
            <p v-else :class="failed ? FAILED_CLASS : EMPTY_CLASS">{{ summaryEmpty }}</p>
          </section>

          <!-- ④ 면접위원 평가 요약(제안 값. 있을 때만. 임원 · 인성 면접) -->
          <section v-if="evaluations.length" class="pr-sec" aria-label="면접위원 평가 요약">
            <h3 class="pr-sec-head"><MessagesSquare :size="17" class="shrink-0 text-sub" aria-hidden="true" />면접위원 평가 요약<span class="text-[0.82rem] font-medium text-sub">(기술면접 평가를 요약)</span></h3>
            <ul class="pr-list">
              <li v-for="(e, i) in evaluations" :key="i"><span class="font-semibold">{{ e.name }}</span><span v-if="e.role" class="ml-1.5 text-[0.82rem] text-sub">{{ e.role }}</span><span class="text-sub">: </span>{{ e.summary }}</li>
            </ul>
          </section>
        </div>
      </component>

      <!-- ③ 면접 중 핵심 검증 사항: 맨 아래. 같은 틀이고 번호와 제목 색만 브랜드 색이다(면접 중에 가장 많이 본다) -->
      <section class="pr-sec" aria-label="면접 중 핵심 검증 사항">
        <h3 class="pr-sec-head pr-key"><ListChecks :size="17" class="shrink-0" aria-hidden="true" />면접 중 핵심 검증 사항<span v-if="kindLabel" class="text-[0.82rem] font-medium">({{ kindLabel }})</span></h3>
        <ol v-if="checkItems.length" class="pr-list">
          <li v-for="(x, i) in checkItems" :key="i" class="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2" :title="x.typeName ? `질문 유형: ${x.typeName}` : ''">
            <span class="mt-0.5 flex h-5 w-5 items-center justify-center rounded bg-brand-soft text-[0.78rem] font-bold tabular-nums text-brand-ink">{{ i + 1 }}</span>
            <p class="min-w-0"><span class="font-semibold">{{ x.title }}</span><template v-if="x.detail"><span class="text-sub">: {{ x.detail }}</span></template></p>
          </li>
        </ol>
        <p v-else :class="failed ? FAILED_CLASS : EMPTY_CLASS">{{ checkEmpty }}</p>
      </section>
    </div>

    <p v-if="brief.excluded?.length" class="border-t border-line pt-3 text-[0.8rem] leading-snug text-sub">요약과 질문에서 제외한 항목: {{ brief.excluded.join(', ') }}</p>
  </div>
</template>

<style scoped>
/* 리포트 한 장의 구역(2026-12-18 사용자 지시 "하나로 묶어서, 리포트니까 하나의 형식으로"): 카드로 나누지 않고 줄 하나로 가르며, 구역마다 제목 + "이름: 글" 줄의 같은 틀을 쓴다 */
.pr-sec { @apply py-4; }
.pr-sec-head { @apply mb-2 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.95rem] font-bold tracking-[-0.01em] text-ink; }
.pr-sec-head.pr-key { @apply text-brand-ink; }
.pr-list { @apply space-y-1.5 text-ink; }
</style>
