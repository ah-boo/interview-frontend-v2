<script setup>
// 사전 리포트의 내용(카드 틀은 부르는 쪽이 그린다). 2026-12-15 사용자 결정 "면접위원 화면도 맞추자"(초안대로):
// 관리자의 지원자 상세(ApplicantDetailDialog.vue)의 왼쪽 칸을 떼어 내 면접위원 화면(BriefCard.vue 를 거쳐 신입 조 준비 · 조 면접, 경력 사전 리포트 · 면접 방)과 같이 쓴다.
//   맨 위 최종학력 · 총경력(brief.finalEducation · totalCareer)
//   ① 학력 · 경력 요약: 면접 종류별 리포트의 kind.career. 없으면 공통(한 줄 요약 + 이력 가운데 학력 · 경력 · 근무경력 · 연구경력)
//   ② 면접 종류별 요약: 직무 "전문지식 · 실무역량 요약", 인성 "경험기반 행동 · 역량 요약"(kind.items 의 summary)
//   ③ 면접 중 핵심 검증사항: 같은 칸의 확인할 점 제목(kind.items 의 checkPoint)
// compact(면접 중 화면. 칸이 좁다): ③ 을 맨 위에 펼쳐 두고, 최종학력 · 총경력 아래의 ① · ② 는 접어 둔다(누르면 펼친다).
// 기본 칸(slot)은 제외한 항목 위에 그린다(관리자 경력 지원자 상세의 첨부파일).
// props: brief(API 명세 10.2 · 11.2 의 brief. null 이면 만들지 못함), kind(interviews[].kindSummary · 12.2 의 kindSummary. 없으면 null), interviewType · kindLabel(② 의 제목)
import { computed } from 'vue'

const props = defineProps({
  brief: { type: Object, default: null },
  kind: { type: Object, default: null },
  interviewType: { type: String, default: '' },
  kindLabel: { type: String, default: '' },
  compact: Boolean,
})

const CAREER_LABELS = ['학력', '경력', '근무경력', '연구경력']
const careerLines = computed(() => (props.brief?.history || []).filter((h) => CAREER_LABELS.includes(h.label)))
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
const checkEmpty = computed(() => (summaryItems.value.length ? '확인할 점을 만들지 못했습니다.' : summaryEmpty.value))
</script>

<template>
  <div class="space-y-4">
    <!-- ③ 면접 중 핵심 검증사항(compact 면 맨 위) -->
    <div v-if="compact">
      <p class="label mb-1">면접 중 핵심 검증사항</p>
      <ul v-if="checkItems.length" class="space-y-1 rounded-md bg-warn-soft p-3 text-[0.88rem] leading-snug text-warn">
        <li v-for="(x, i) in checkItems" :key="i" :title="x.detail"><span class="font-semibold">{{ x.typeName }}</span> · {{ x.title }}</li>
      </ul>
      <p v-else class="rounded-md bg-sunken p-3 text-[0.86rem] text-faint">{{ checkEmpty }}</p>
    </div>
    <!-- 최종학력 · 총경력 -->
    <div v-if="brief.finalEducation || brief.totalCareer" class="grid grid-cols-2 gap-2">
      <div v-if="brief.finalEducation" class="rounded-md bg-sunken px-3 py-2"><p class="text-[0.78rem] text-faint">최종학력</p><p class="text-[0.95rem] font-semibold">{{ brief.finalEducation }}</p></div>
      <div v-if="brief.totalCareer" class="rounded-md bg-sunken px-3 py-2"><p class="text-[0.78rem] text-faint">총경력</p><p class="text-[0.95rem] font-semibold">{{ brief.totalCareer }}</p></div>
    </div>
    <!-- ① 학력 · 경력 요약 · ② 면접 종류별 요약: compact 면 접어 둔다 -->
    <component :is="compact ? 'details' : 'div'" :class="compact ? 'group rounded-md border border-line px-3 py-2' : 'space-y-4'">
      <summary v-if="compact" class="cursor-pointer text-[0.88rem] font-semibold text-sub">학력 · 경력 요약과 {{ summaryTitle }}</summary>
      <div :class="compact ? 'mt-3 space-y-4' : 'space-y-4'">
        <div v-if="kind?.career">
          <p class="label mb-1">학력 · 경력 요약</p>
          <p class="mb-2 text-[0.95rem] font-semibold leading-snug">{{ kind.career.headline }}</p>
          <p class="rounded-md bg-sunken px-3 py-2 text-[0.86rem] leading-snug">{{ kind.career.text }}</p>
        </div>
        <div v-else>
          <p class="label mb-1">학력 · 경력 요약</p>
          <p v-if="brief.headline" class="mb-2 text-[0.95rem] font-semibold leading-snug">{{ brief.headline }}</p>
          <ul v-if="careerLines.length" class="divide-y divide-line rounded-md bg-sunken text-[0.86rem]">
            <li v-for="(h, i) in careerLines" :key="i" class="flex gap-2.5 px-3 py-2 leading-snug">
              <span class="w-[56px] shrink-0 font-semibold text-sub">{{ h.label }}</span><span class="min-w-0">{{ h.text }}</span>
            </li>
          </ul>
          <p v-else class="rounded-md bg-sunken p-3 text-[0.86rem] text-faint">학력 · 경력이 없습니다.</p>
        </div>
        <div>
          <p class="label mb-1">{{ summaryTitle }}</p>
          <ul v-if="summaryItems.length" class="space-y-2 text-[0.9rem] leading-snug">
            <li v-for="(x, i) in summaryItems" :key="i" :title="x.sources?.length ? `근거: ${x.sources.join(', ')}` : ''"><span class="badge tone-neutral mr-1.5">{{ x.questionTypeName }}</span>{{ x.summary }}</li>
          </ul>
          <p v-else class="rounded-md bg-sunken p-3 text-[0.86rem] text-faint">{{ summaryEmpty }}</p>
        </div>
      </div>
    </component>
    <!-- ③ 면접 중 핵심 검증사항(기본 자리) -->
    <div v-if="!compact">
      <p class="label mb-1">면접 중 핵심 검증사항</p>
      <ul v-if="checkItems.length" class="space-y-1 rounded-md bg-warn-soft p-3 text-[0.88rem] leading-snug text-warn">
        <li v-for="(x, i) in checkItems" :key="i" :title="x.detail"><span class="font-semibold">{{ x.typeName }}</span> · {{ x.title }}</li>
      </ul>
      <p v-else class="rounded-md bg-sunken p-3 text-[0.86rem] text-faint">{{ checkEmpty }}</p>
    </div>
    <slot />
    <p v-if="brief.excluded?.length" class="text-[0.78rem] leading-snug text-faint">요약과 질문에서 제외한 항목: {{ brief.excluded.join(', ') }}</p>
  </div>
</template>
