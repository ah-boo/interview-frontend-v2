<script setup>
// 사전 리포트의 내용(카드 틀은 부르는 쪽이 그린다). 2026-12-15 사용자 결정 "면접위원 화면도 맞추자"(초안대로):
// 관리자의 지원자 상세(ApplicantDetailDialog.vue)의 왼쪽 칸을 떼어 내 면접위원 화면(BriefCard.vue 를 거쳐 신입 조 준비 · 조 면접, 경력 사전 리포트 · 면접 방)과 같이 쓴다.
// 2026-12-18 사용자 지시 "사전보고서 템플릿도 다듬자": 모양을 바꿨다(값은 그대로). 리포트 한 장이고 구역은 크게 셋이다(학력 · 경력 / 요약 / 핵심 검증 사항. 구역마다 카드로 나눴다가 "하나로 묶어서, 하나의 형식으로"라는 지시로 한 장에 줄로 가른다).
//   머리줄  최종학력 | 총 경력(brief.finalEducation · totalCareer). 이름 · 지원 분야는 부르는 쪽(BriefCard · 화면 머리)이 그린다
//   ① 학력 · 경력 요약: "학력: … / 경력: …"처럼 이름표 + 글의 줄. 면접 종류별 리포트의 kind.career(글이 "이름표: 글" 줄이면 줄로 나눈다. 옛 모양). 없으면 아래 2026-12-28 의 모양(건수 한 줄 + 경력 · 활동 줄)
//   ② 면접 종류별 요약: 직무 "전문지식 · 실무역량 요약", 인성 "경험기반 행동 · 역량 요약". 이름표(kind.items 의 questionTypeName) + 글(summary)
//   ③ 면접 중 핵심 검증 사항: 번호 + 제목 + 설명(kind.items 의 checkPoint). 면접 중에 가장 많이 보는 칸이라 이것만 브랜드 색 세로선을 준다
//   ④ 기술면접 결과 요약: previous(API 명세 11.3 previousInterview. 2026-12-21)가 있을 때만. 경력 HR면접에서, 그 지원자의 끝난 기술면접 AI 리포트를 요약해 보여 준다:
//      한 줄 총평(headline) · 잘 드러난 점(strengths) · 더 확인할 점(concerns · nextRoundChecks). 면접위원 이름과 개인 평은 없다(이 서비스는 면접위원의 평가를 저장하지 않는다).
//      2026-12-18 의 "면접위원 평가 요약"(kind.evaluations. 가짜 서버만 주던 제안 값)을 이것으로 바꿨다
//   ② · ③ 의 이름표(공정 전문성, 성과 기여도 …)는 직무마다 다르다: 사내에서 JD 에 맞춰 만든다(2026-12-18 사용자 설명). 지금은 질문 유형 이름이 그 자리에 들어간다
// 2026-12-24 신입 · 경력을 새 Agent 로 옮기면서(사용자 결정 "기존 화면은 최대한 안 바뀌고 들어가는 내용만"): 구역 · 제목 · 모양은 그대로 두고, kind 에 새 모양(keyCareers · verificationItems. API 명세 10.2)이 있으면
//   ② 의 줄은 핵심 이력(제목: 설명), ③ 의 줄은 검증해야 할 내용(확인할 것: 까닭. 순위 순)으로 채운다. 근거(출처 · 따온 글)는 지금처럼 줄에 마우스를 올리면 뜨는 글에 넣는다. ① 은 kind.career 가 없으므로 공통 이력의 경력 · 활동 줄이 나온다(2026-12-27 부터는 brief.careerSummary 가 있으면 그 줄: AI 가 경력을 한 줄씩 줄여 쓴 것).
//   새 모양이 없는 리포트(다시 만들기 전의 것)는 전처럼 kind.items 로 그린다. 새 Agent 는 ③ 의 확인할 것을 문장으로 쓰므로, 마침표로 끝나면 쌍점 없이 까닭을 잇는다(새 모양에서만. 옛 모양은 늘 "제목: 설명"이다)
// 순서(2026-12-28 사용자 결정. 현업이 준 양식 · 2026-12-21 회의 D7): ① → ③ → ② → ④. 그 전(2026-12-18)에는 ① → ② → ④ → ③ 이었다.
// 2026-12-28 현업 양식에 맞춘 ① 의 모양: 맨 위에 건수 한 줄("활동 1건, 수상 1건". brief.history 의 이름표로 센다. 0건은 적지 않는다), 그 아래 "이름(기간) : 한 일" 줄.
//   학력 줄 · AI 한 줄 요약 · 줄 앞의 이름표는 보이지 않는다(최종학력은 머리줄에 있다). 기간은 2024.03~2025.12 꼴로 화면에서 바꾼다(이미 만든 리포트에도 바로 적용된다).
//   AI 가 기간을 못 적은 줄은 "이름 : 한 일"이다. AI 요약이 없어 가져온 줄을 보일 때는 가져온 꼴 그대로 두고 기간 표기만 바꾼다(맨 앞이 "이름(기간) · "인 줄만 " : "로 바꾼다).
//   옛 모양(kind.career)의 리포트는 전처럼 그린다.
// compact(면접 중 화면. 칸이 좁다): ① · ② · ④ 는 접어 한 줄로 두고(누르면 펼친다) 그 아래에 ③ 을 펼쳐 둔다(전과 같다). 글자는 한 단계 작다.
// props: brief(API 명세 10.2 · 11.2 의 brief. null 이면 만들지 못함), kind(interviews[].kindSummary · 12.2 의 kindSummary. 없으면 null), interviewType · kindLabel(② · ③ 의 제목),
//   previous(경력 인성 면접의 previousInterview. 없으면 null), waitingFor(경력: 기다리는 면접 종류의 코드. 'TECH' 이면 ② · ③ 의 빈 글이 "기술면접이 끝나면 만들어집니다")
import { computed } from 'vue'
import { md } from '@/lib/format.js'
import { GraduationCap, Layers, ListChecks, MessagesSquare } from 'lucide-vue-next'

const props = defineProps({
  brief: { type: Object, default: null },
  kind: { type: Object, default: null },
  interviewType: { type: String, default: '' },
  kindLabel: { type: String, default: '' },
  previous: { type: Object, default: null },
  waitingFor: { type: String, default: '' },
  compact: Boolean,
})

// AI 요약이 없을 때 가져온 이력에서 보일 줄(AI 가 줄여 쓰는 이름표와 같다: 신입 경력 · 대내외활동, 경력 근무경력 · 연구경력)
const CAREER_LABELS = ['경력', '대내외활동', '근무경력', '연구경력']
// 건수 줄에 세는 이름표와 그 이름(신입: 경력 · 활동 · 수상, 경력: 근무경력 · 연구경력)
const COUNTED = [['경력', '경력'], ['근무경력', '근무경력'], ['연구경력', '연구경력'], ['대내외활동', '활동'], ['수상', '수상']]
// 기간은 2024.03~2025.12 꼴로 바꾼다. AI 가 쓴 줄(ai)은 "이름(기간): 한 일" · "이름: 한 일"로 오므로 첫 쌍점을 " : "로,
// 가져온 줄은 맨 앞이 "이름(기간) · "일 때만 그 가운뎃점을 " : "로 맞춘다(뒤쪽 글의 괄호 · 가운뎃점은 건드리지 않는다)
const careerText = (text, ai) => String(text || '')
  .replace(/\b((?:19|20)\d{2})-(0[1-9]|1[0-2])(?:-(\d{2}))?(?!\d)/g, (m, y, mo, d) => `${y}.${mo}${d ? `.${d}` : ''}`)
  .replace(/(\d{4}\.\d{2}(?:\.\d{2})?)\s*~\s*/g, '$1~')
  .replace(ai ? /\s*[:：]\s*/ : /^([^·:：]*?\([^()]*\d{4}\.\d{2}[^()]*\))\s*·\s*/, ai ? ' : ' : '$1 : ')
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
  // 2026-12-27(API 명세 18.7): AI 가 지원자마다 한 번 쓴 요약의 줄. 없으면 가져온 이력의 경력 · 활동 줄. 학력 줄은 어느 쪽이든 뺀다(2026-12-28)
  const ai = !!props.brief?.careerSummary?.length
  const rows = ai ? props.brief.careerSummary : (props.brief?.history || []).filter((h) => CAREER_LABELS.includes(h.label))
  return rows.filter((h) => h.label !== '학력').map((h) => ({ label: '', text: careerText(h.text, ai) }))
})
const careerCounts = computed(() => {
  if (props.kind?.career?.text) return ''
  const history = props.brief?.history || []
  return COUNTED.map(([label, name]) => [name, history.filter((h) => h.label === label).length]).filter(([, n]) => n).map(([name, n]) => `${name} ${n}건`).join(', ')
})
// 한 줄 요약은 옛 모양(kind.career 가 있는 리포트)에서만 전처럼 보인다
const careerHeadline = computed(() => (props.kind?.career ? props.kind.career.headline || props.brief?.headline || '' : ''))

const SUMMARY_TITLE = { JOB: '전문지식 · 실무역량 요약', TECH: '전문지식 · 실무역량 요약', PERSONALITY: '경험기반 행동 · 역량 요약', HR: '경험기반 행동 · 역량 요약' }
const summaryTitle = computed(() => SUMMARY_TITLE[props.interviewType] || (props.kindLabel ? `${props.kindLabel} 요약` : '면접 종류별 요약'))
// 새 Agent 가 만든 리포트인가(신입 · 경력. 2026-12-24)
const isNew = computed(() => !!(props.kind?.keyCareers?.length || props.kind?.verificationItems?.length))
// 근거를 마우스를 올리면 뜨는 글로: 출처 "따온 글"
const evidenceTip = (list) => (list || []).map((e) => [e.source, e.quote ? `"${e.quote}"` : ''].filter(Boolean).join(' ')).filter(Boolean)
const summaryItems = computed(() => (isNew.value
  ? (props.kind.keyCareers || []).map((c) => ({ questionTypeName: c.title, summary: c.summary, sources: evidenceTip(c.evidence) }))
  : props.kind?.items || []))
const summaryEmpty = computed(() => {
  const k = props.kind
  // 경력 HR면접: 기술면접이 끝나기를 기다리는 중이다("만들기 전"과 나눠 적는다. API 명세 11.3)
  if (props.waitingFor === 'TECH' && (!k || k.status === 'NONE')) return '기술면접이 끝나면 그 결과를 반영해 만들어집니다.'
  if (!k || k.status === 'NONE') return '아직 만들지 않았습니다. 질문을 만들 때 함께 만들어집니다.'
  if (k.status === 'RUNNING' || k.status === 'RETRY') return '만드는 중입니다. 끝나면 저절로 바뀝니다.'
  if (k.status === 'FAILED') return `만들지 못했습니다.${k.reason ? ` (${k.reason})` : ''}`
  return '이 지원자에게 해당하는 질문 유형이 없습니다.'
})
const checkItems = computed(() => (isNew.value
  ? (props.kind.verificationItems || []).map((v) => ({ typeName: v.questionTypeName, title: v.issue, detail: v.reason, sources: evidenceTip(v.evidence) }))
  : summaryItems.value.filter((x) => x.checkPoint).map((x) => ({ typeName: x.questionTypeName, title: x.checkPoint.title, detail: x.checkPoint.detail, sources: [] }))))
const checkEmpty = computed(() => (summaryItems.value.length ? '핵심 검증 사항을 만들지 못했습니다.' : summaryEmpty.value))
const checkTip = (x) => [x.typeName ? `질문 유형: ${x.typeName}` : '', x.sources.length ? `근거: ${x.sources.join(', ')}` : ''].filter(Boolean).join('\n')
// ④ 의 줄: 잘 드러난 점(strengths) → 더 확인할 점(concerns · nextRoundChecks. 같은 글은 한 번만)
const previousRows = computed(() => {
  const p = props.previous
  if (!p) return []
  const texts = (list) => (list || []).map((t) => String(t || '').trim()).filter(Boolean)
  return [...texts(p.strengths).map((text) => ({ label: '잘 드러난 점', text })), ...[...new Set([...texts(p.concerns), ...texts(p.nextRoundChecks)])].map((text) => ({ label: '더 확인할 점', text }))]
})
const previousTitle = computed(() => `${props.previous?.interviewTypeName || '기술면접'} 결과 요약`)
// 제목 옆 괄호 글: "AI 리포트 요약 · 12.18 면접"(괄호 안이라 요일은 뺀다)
const previousNote = computed(() => `AI 리포트 요약${props.previous?.endedAt ? ` · ${md(props.previous.endedAt).replace(/ \(.\)$/, '')} 면접` : ''}`)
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
      <!-- ① · ② · ④: compact 면 접어 둔다. ③ 은 넓은 화면에서 ① 바로 아래, compact 에서는 접은 것 아래에 그린다 -->
      <component :is="compact ? 'details' : 'div'" :class="compact ? '' : 'divide-y divide-line'">
        <summary v-if="compact" class="cursor-pointer py-3 text-[0.88rem] font-semibold text-sub hover:text-ink">학력 · 경력과 요약 더 보기</summary>
        <div class="divide-y divide-line" :class="compact ? 'border-t border-line' : ''">
          <!-- ① 학력 · 경력 요약 -->
          <section class="pr-sec" aria-label="학력 · 경력 요약">
            <h3 class="pr-sec-head"><GraduationCap :size="17" class="shrink-0 text-sub" aria-hidden="true" />학력 · 경력 요약</h3>
            <p v-if="careerHeadline" class="mb-1.5 font-semibold leading-snug text-ink">{{ careerHeadline }}</p>
            <ul v-if="careerCounts || careerRows.length" class="pr-list">
              <li v-if="careerCounts">{{ careerCounts }}</li>
              <li v-for="(r, i) in careerRows" :key="i"><template v-if="r.label"><span class="font-semibold">{{ r.label }}</span><span class="text-sub">: </span></template>{{ r.text }}</li>
            </ul>
            <p v-else-if="!careerHeadline" :class="EMPTY_CLASS">경력 · 활동이 없습니다.</p>
          </section>

          <!-- ③ 면접 중 핵심 검증 사항(넓은 화면의 자리. 아래 compact 의 것과 같은 내용이다): 같은 틀이고 번호와 제목 색만 브랜드 색이다(면접 중에 가장 많이 본다) -->
          <section v-if="!compact" class="pr-sec" aria-label="면접 중 핵심 검증 사항">
            <h3 class="pr-sec-head pr-key"><ListChecks :size="17" class="shrink-0" aria-hidden="true" />면접 중 핵심 검증 사항<span v-if="kindLabel" class="text-[0.82rem] font-medium">({{ kindLabel }})</span></h3>
            <ol v-if="checkItems.length" class="pr-list">
              <li v-for="(x, i) in checkItems" :key="i" class="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2" :title="checkTip(x)">
                <span class="mt-0.5 flex h-5 w-5 items-center justify-center rounded bg-brand-soft text-[0.78rem] font-bold tabular-nums text-brand-ink">{{ i + 1 }}</span>
                <p class="min-w-0"><span class="font-semibold">{{ x.title }}</span><template v-if="x.detail"><span class="text-sub">{{ isNew && /[.?!]$/.test(x.title) ? ' ' : ': ' }}{{ x.detail }}</span></template></p>
              </li>
            </ol>
            <p v-else :class="failed ? FAILED_CLASS : EMPTY_CLASS">{{ checkEmpty }}</p>
          </section>

          <!-- ② 면접 종류별 요약 -->
          <section class="pr-sec" :aria-label="summaryTitle">
            <h3 class="pr-sec-head"><Layers :size="17" class="shrink-0 text-sub" aria-hidden="true" />{{ summaryTitle }}<span v-if="kindLabel" class="text-[0.82rem] font-medium text-sub">({{ kindLabel }} 관점)</span></h3>
            <ul v-if="summaryItems.length" class="pr-list">
              <li v-for="(x, i) in summaryItems" :key="i" :title="x.sources?.length ? `근거: ${x.sources.join(', ')}` : ''"><span class="font-semibold">{{ x.questionTypeName }}</span><span class="text-sub">: </span>{{ x.summary }}</li>
            </ul>
            <p v-else :class="failed ? FAILED_CLASS : EMPTY_CLASS">{{ summaryEmpty }}</p>
          </section>

          <!-- ④ 기술면접 결과 요약(경력 HR면접. 끝난 기술면접의 AI 리포트가 있을 때만) -->
          <section v-if="previous && (previous.headline || previousRows.length)" class="pr-sec" :aria-label="previousTitle">
            <h3 class="pr-sec-head"><MessagesSquare :size="17" class="shrink-0 text-sub" aria-hidden="true" />{{ previousTitle }}<span class="text-[0.82rem] font-medium text-sub">({{ previousNote }})</span></h3>
            <p v-if="previous.headline" class="mb-1.5 font-semibold leading-snug text-ink">{{ previous.headline }}</p>
            <ul v-if="previousRows.length" class="pr-list">
              <li v-for="(r, i) in previousRows" :key="i"><span class="font-semibold">{{ r.label }}</span><span class="text-sub">: </span>{{ r.text }}</li>
            </ul>
          </section>
        </div>
      </component>

      <!-- ③ 면접 중 핵심 검증 사항(compact 의 자리: 접은 것 아래. 위의 것과 같은 내용이다): 같은 틀이고 번호와 제목 색만 브랜드 색이다(면접 중에 가장 많이 본다) -->
      <section v-if="compact" class="pr-sec" aria-label="면접 중 핵심 검증 사항">
        <h3 class="pr-sec-head pr-key"><ListChecks :size="17" class="shrink-0" aria-hidden="true" />면접 중 핵심 검증 사항<span v-if="kindLabel" class="text-[0.82rem] font-medium">({{ kindLabel }})</span></h3>
        <ol v-if="checkItems.length" class="pr-list">
          <li v-for="(x, i) in checkItems" :key="i" class="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-x-2" :title="checkTip(x)">
            <span class="mt-0.5 flex h-5 w-5 items-center justify-center rounded bg-brand-soft text-[0.78rem] font-bold tabular-nums text-brand-ink">{{ i + 1 }}</span>
            <p class="min-w-0"><span class="font-semibold">{{ x.title }}</span><template v-if="x.detail"><span class="text-sub">{{ isNew && /[.?!]$/.test(x.title) ? ' ' : ': ' }}{{ x.detail }}</span></template></p>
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
