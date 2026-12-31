<script setup>
// 지원자의 사전 리포트 카드: 머리(첫 글자 타일 + 이름 + 배지)와 사전 리포트 내용(PreReport).
// 면접위원의 신입 조 면접 화면 · 경력 사전 리포트 화면 · 경력 면접 방(왼쪽 칸과 질문 창의 탭)과 관리자의 지원자 팝업이 같이 쓴다(같은 내용을 같은 모양으로).
// flat: 면접 방의 왼쪽 칸처럼 칸 안에 바로 그릴 때(카드 테두리 없이)
// person: 카드 안의 지원자 줄. full(첫 글자 타일 + 이름 + 배지 + 한 줄. 관리자 팝업 · 신입 조 면접) / none(없음. 경력 면접 전 · 면접 방: 위쪽 머리에 이름 · 유형 · 부서 · ID가 모두 있다)
//         신입 조 면접은 full 이다(위쪽은 지원자를 고르는 탭이라 이름이 있어야 한다. 2026-11-27 사용자 결정)
//         2026-11-27 사용자 지적 "위에 이름이 있는데 리포트에 또 이름이 나온다"
// 가져온 곳: 기존 목업 사전 리포트의 "핵심" · "확인할 점" · "이력" · "요약과 질문에서 제외한 항목".
// (2026-12-09) 슬롯 둘: side(카드 머리 오른쪽. 없으면 side 글), notice(머리 바로 아래의 줄). 관리자의 지원자 팝업이 "사전 리포트 다시 만들기" 단추와 묻는 줄을 넣는다.
// brief: { headline, points[], checks[], history[{ label, text }], excluded[], finalEducation(신입은 applyEducation), totalCareer } | null(지원자 정보가 없어 만들지 못함)
// 2026-12-15 사용자 결정 "면접위원 화면도 맞추자"(초안대로): 내용은 관리자 지원자 상세와 같은 components/PreReport.vue 가 그린다
//   (최종학력 · 총경력, ① 학력 · 경력 요약, ② 면접 종류별 요약, ③ 면접 중 핵심 검증사항). 그전의 한 줄 요약 · 핵심 · 확인할 점 · 이력 모양은 없앴다.
//   kind: 그 면접의 면접 종류별 요약(API 명세 12.1 interviews[].kindSummary · 12.2 kindSummary), interviewType · kindLabel: ② 의 제목.
//   compact: 면접 중 화면(조 면접 · 면접 방). ① · ② 는 접어 한 줄로 두고 그 아래에 ③ 을 펼쳐 둔다.
//   previous · waitingFor(2026-12-21. 경력 HR면접. API 명세 11.3): 끝난 기술면접의 요약과 기다리는 면접 종류의 코드. PreReport 에 그대로 넘긴다.
import { FileText } from 'lucide-vue-next'
import CardHead from '@/components/CardHead.vue'
import PreReport from '@/components/PreReport.vue'
import { initials } from '@/lib/format.js'

defineProps({
  name: { type: String, required: true },
  badge: { type: String, default: '' }, // 이름 옆 배지(유형)
  sub: { type: String, default: '' }, // 이름 아래 한 줄
  side: { type: String, default: '' }, // 카드 머리 오른쪽 글
  brief: { type: Object, default: null },
  loading: Boolean,
  ready: Boolean, // 서버에서 읽어 왔는가(읽기 전에는 "만들지 못했습니다"를 보이지 않는다)
  flat: Boolean,
  person: { type: String, default: 'full' }, // full | none
  kind: { type: Object, default: null },
  interviewType: { type: String, default: '' },
  kindLabel: { type: String, default: '' },
  previous: { type: Object, default: null },
  waitingFor: { type: String, default: '' },
  compact: Boolean,
})
</script>

<template>
  <section :class="flat ? '' : 'card'">
    <CardHead :icon="FileText" title="사전 리포트"><slot name="side"><span v-if="side" class="text-[0.86rem] tabular-nums text-faint">{{ side }}</span></slot></CardHead>
    <div class="space-y-3 p-4">
      <div v-if="person === 'full'" class="flex items-center gap-3">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sunken text-[1rem] font-bold text-sub">{{ initials(name) }}</span>
        <div class="min-w-0">
          <p class="flex flex-wrap items-center gap-2 font-semibold">{{ name }}<span v-if="badge" class="badge tone-neutral">{{ badge }}</span></p>
          <p v-if="sub" class="truncate text-[0.84rem] tabular-nums text-sub" :title="sub">{{ sub }}</p>
        </div>
      </div>
      <div v-if="loading" class="space-y-2"><div v-for="n in 3" :key="n" class="h-10 animate-pulse rounded-md bg-sunken" /></div>
      <PreReport v-else-if="brief" :brief="brief" :kind="kind" :interview-type="interviewType" :kind-label="kindLabel" :previous="previous" :waiting-for="waitingFor" :compact="compact" />
      <p v-else-if="ready" class="rounded-md bg-sunken p-3 text-[0.88rem] leading-snug text-sub">이 지원자의 지원자 정보가 없어 사전 리포트를 만들지 못했습니다. 관리자가 지원자 정보를 올리거나 가져오면 여기에 보입니다.</p>
    </div>
  </section>
</template>
