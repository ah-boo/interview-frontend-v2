<script setup>
// 면접위원 > 경력 면접 하나의 머리(사전 리포트 · 면접 방 · 면접 후 공통): 누구의 어느 면접인지와 단계 탭.
// 가져온 곳: 기존 목업의 세 화면 공통 머리(구분 · 면접 이름 · 상태 배지, "이름 · 지원 직무", 한 줄 "장소 · 일시 · 면접관 …", 단계 표시 1 · 2 · 3).
// 바꾼 것: "N차 · 면접 이름"과 대면 / 화상이 없다(가져온 일정에 그 값이 없다). 3단계의 이름에서 "평가"를 뺐다(AI 리포트만).
// [디자인 시안 2026-11-29] 이름만 크게 두고, 뒤로 가기 글과 겹치는 "경력" 배지를 뺐다. 면접 시각은 본문 색으로 올려 이름 다음으로 읽히게 하고, 단계 사이에 화살표를 넣어 순서가 보이게 했다. 동작과 데이터는 그대로다.
import { useRouter } from 'vue-router'
import { ArrowLeft, ChevronRight } from 'lucide-vue-next'
import StatusBadge from '@/components/StatusBadge.vue'
import { md } from '@/lib/format.js'
import { expTo } from '@/lib/expRoute.js'
import { APPLICANT_TYPE, INTERVIEW_STATUS, kindName, labelOf } from '@/lib/labels.js'

defineProps({ it: { type: Object, required: true }, step: { type: String, required: true } })
const router = useRouter()

// 단계: 라우트 이름 = 단계 키. 주소와 이름은 개발팀 원본과 같다(prep, room, review)
const STEPS = [
  { key: 'prep', no: 1, label: '면접 전', note: '사전 리포트 · 질문' },
  { key: 'room', no: 2, label: '면접 중', note: '면접 방' },
  { key: 'review', no: 3, label: '면접 후', note: 'AI 리포트 · 대화 기록' }, // 면접 후 화면의 평가 입력은 2026-12-16 에 없앴다
]
</script>

<template>
  <div class="space-y-3">
    <button type="button" class="flex items-center gap-1.5 text-[0.9rem] font-semibold text-sub hover:text-ink" @click="router.push({ name: 'iv-experienced' })"><ArrowLeft :size="16" />경력 면접</button>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div class="min-w-0">
        <h1 class="h-page flex flex-wrap items-center gap-2">
          {{ it.applicant.name }}
          <span class="badge tone-neutral">{{ kindName(it.interviewType, it.interviewTypeName, 'EXPERIENCED') }}</span>
          <StatusBadge :map="INTERVIEW_STATUS" :value="it.status" />
        </h1>
        <p class="mt-0.5 text-[0.93rem] text-sub">{{ labelOf(APPLICANT_TYPE, it.applicant.applicantType) }} · {{ it.applicant.applyDeptName }} · <span class="tabular-nums">{{ it.applicant.applicantId }}</span></p>
        <!-- 언제 · 어디서: 시각만 본문 색으로 올려 이름 다음으로 읽히게 한다 -->
        <p class="mt-1 text-[0.93rem] tabular-nums text-sub"><b class="font-semibold text-ink">{{ md(it.scheduledAt) }} {{ it.startTime }} ~ {{ it.endTime }}</b> · {{ it.room }} · 면접위원 {{ it.interviewers.map((x) => x.name).join(', ') }}</p>
      </div>
      <slot name="actions" />
    </div>
    <nav class="flex items-center border-b border-line" aria-label="면접 단계">
      <template v-for="(s, i) in STEPS" :key="s.key">
        <ChevronRight v-if="i" :size="15" class="shrink-0 text-faint" aria-hidden="true" />
        <RouterLink :to="expTo(s.key, it)" class="tab" :class="{ 'tab-on': step === s.key }" :aria-current="step === s.key ? 'page' : undefined">
          <span class="flex h-5 w-5 items-center justify-center rounded-md text-[0.76rem] font-bold tabular-nums" :class="step === s.key ? 'bg-ink text-surface' : 'bg-sunken text-sub'">{{ s.no }}</span>{{ s.label }}<span class="font-medium text-faint">· {{ s.note }}</span>
        </RouterLink>
      </template>
    </nav>
  </div>
</template>
