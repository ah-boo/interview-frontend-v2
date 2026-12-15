<script setup>
// 신입 지원자 상세: 지원자 탭에서 지원자를 누르면 뜬다(질문 탭에서는 지금처럼 components/ApplicantQuestionDialog.vue).
// 근거: 목업 dfe806a · e73dbe8(2026-12-14 사용자 결정 → 시안 Ⓑ 두 칸 1240px + 짝 모양 ① 확인할 점이 위, 그 아래 질문). 개발은 "1번(팝업 틀)부터"(2026-12-14).
//   - 머리: 첫 글자 타일 + 이름 + 유형 배지 + 한 줄. 오른쪽에 면접 종류 버튼 묶음(SegmentedButtons) 하나가 두 칸을 함께 바꾼다
//     (2026-12-14 사용자 결정 "인성 면접/직무 면접 탭을 이름 옆쪽으로" → 버튼 묶음 모양. 두 칸이 한 줄만큼 길어진다).
//     목업의 "지원자 정보" 카드("지원자 정보는 삭제해줘")와 머리의 상태 세 배지("상태 값도 빼자")는 2026-12-14 사용자 지시로 뺐다.
//   - 왼쪽 "사전 리포트"(2026-12-14 사용자 결정 "사전 리포트 쪽에는 항목은 3개야", 12/14 DB 설계 6-1 · 6-2):
//       맨 위 최종학력 · 총경력(brief.finalEducation · totalCareer. 2026-12-15 사용자 손그림 "최종학력 | 총경력")
//       ① 학력 · 경력 요약: 면접 종류별 리포트의 kindSummary.career(2026-12-15). 없으면 공통(한 줄 요약 + 이력 가운데 학력 · 경력)
//       ② 면접 종류별 요약: 직무 "전문지식 · 실무역량 요약", 인성 "경험기반 행동 · 역량 요약"
//       ③ 면접 중 핵심 검증사항(면접 종류별): 그 면접 종류 질문의 확인할 점
//     ② · ③ 은 면접 종류 버튼을 따라 바뀐다. 둘 다 API 명세 10.2 의 interviews[].kindSummary(면접 종류별 리포트)에서 온다:
//     items 가 질문 유형마다 한 칸이고 ② 는 그 칸의 summary, ③ 은 그 칸의 checkPoint 제목이다(2026-12-14 사용자 결정: 요약과 핵심 검증사항을
//     면접 종류별 리포트 한 묶음에 둔다. 만드는 순서는 공통 부분 → 요약 + 확인할 점 → 질문).
//     공통 줄의 핵심(points) · 확인할 점(checks)은 여기서는 보이지 않는다(질문 탭 지원자 팝업에는 그대로 있다).
//     다시 만들기 · 잠김은 질문 탭 팝업과 같은 규칙.
//   - 오른쪽 "질문": 주 질문과 예상 꼬리 질문만(2026-12-15 사용자 결정. 확인할 점은 왼쪽 ③ 에 있다). 읽기만 하고 "질문 탭에서 보기"로 질문 탭에 간다.
//   - 사전 리포트 안의 소제목에는 면접 종류 이름("인성 면접" 등)을 붙이지 않는다(2026-12-15 사용자 결정. 위 버튼으로 구분한다).
//   - 넓은 화면(lg 이상)에서는 두 칸의 높이를 팝업에 맞추고 칸마다 따로 내린다. 지원자를 넘기거나 탭을 바꾸면 맨 위로.
// 이 부품은 서버를 부르지 않는다. 읽기와 다시 만들기는 부모(지원자 탭)가 한다.
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, ChevronRight, CornerDownRight, FileText, ListChecks, Lock, RefreshCw } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import CardHead from '@/components/CardHead.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import SegmentedButtons from '@/components/SegmentedButtons.vue'
import { hm, initials, md } from '@/lib/format.js'
import { APPLICANT_TYPE, QUESTION_RESULT, kindName, labelOf } from '@/lib/labels.js'

const props = defineProps({
  detail: { type: Object, default: null }, // API 명세 10.2 지원자 한 명(질문 탭의 지원자 팝업과 같은 응답)
  index: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  canPrev: Boolean,
  canNext: Boolean,
  busy: Boolean,
})
const emit = defineEmits(['close', 'prev', 'next', 'regenerate-brief', 'to-questions'])

const a = computed(() => props.detail?.applicant || null)
const sub = computed(() => (a.value ? `${a.value.applicantNo} · ${a.value.jobCategory} · ${a.value.applyDivision}` : ''))

// 면접 종류 탭(두 칸을 함께 바꾼다)
const type = ref('')
const leftEl = ref(null)
const listEl = ref(null)
const toTop = (...els) => nextTick(() => els.forEach((e) => e.value && (e.value.scrollTop = 0)))
watch(type, () => toTop(leftEl, listEl))
watch(() => props.detail?.applicant, (x, old) => {
  if (!x || (old && old.applicantNo === x.applicantNo)) return
  toTop(leftEl, listEl)
  type.value = props.detail.interviews[0]?.interviewType || ''
  confirmingBrief.value = false
}, { immediate: true })
const set = computed(() => props.detail?.interviews.find((x) => x.interviewType === type.value) || null)
const kindLabel = computed(() => (set.value ? kindName(set.value.interviewType, set.value.interviewTypeName) : ''))
// 면접 종류 버튼: "인성 면접 5"(질문 수). 확인이 필요하면 "인성 면접 · 확인 필요"
const kindOptions = computed(() => (props.detail?.interviews || []).map((x) => {
  const name = kindName(x.interviewType, x.interviewTypeName)
  return { value: x.interviewType, label: x.check ? `${name} · 확인 필요` : `${name} ${x.questions.length}`, title: x.check ? `${name}: 질문 확인이 필요합니다` : `${name}: 질문 ${x.questions.length}개` }
}))

// 사전 리포트 ① 학력 · 경력 요약(공통)
const brief = computed(() => props.detail?.brief || null)
const careerLines = computed(() => (brief.value?.history || []).filter((h) => h.label === '학력' || h.label === '경력'))
// ② 면접 종류별 요약의 제목(사용자 결정의 이름). 그 밖의 면접 종류는 "<면접 종류> 요약"
const SUMMARY_TITLE = { JOB: '전문지식 · 실무역량 요약', PERSONALITY: '경험기반 행동 · 역량 요약' }
const summaryTitle = computed(() => SUMMARY_TITLE[set.value?.interviewType] || `${kindLabel.value} 요약`)
// ② 의 내용: 면접 종류별 리포트의 칸(kindSummary.items[{ questionTypeName, summary, sources, checkPoint }])
const kind = computed(() => set.value?.kindSummary || null)
const summaryItems = computed(() => kind.value?.items || [])
const summaryEmpty = computed(() => {
  const k = kind.value
  if (!k || k.status === 'NONE') return '아직 만들지 않았습니다. 질문을 만들 때 함께 만들어집니다.'
  if (k.status === 'RUNNING' || k.status === 'RETRY') return '만드는 중입니다. 끝나면 저절로 바뀝니다.'
  if (k.status === 'FAILED') return `만들지 못했습니다.${k.reason ? ` (${k.reason})` : ''}`
  return '이 지원자에게 해당하는 질문 유형이 없습니다.'
})
// ③ 면접 중 핵심 검증사항: 같은 칸의 확인할 점(질문 유형마다 하나. 질문으로 쓰지 않은 것도 보인다)
const checkItems = computed(() => summaryItems.value.filter((x) => x.checkPoint).map((x) => ({ typeName: x.questionTypeName, title: x.checkPoint.title, detail: x.checkPoint.detail })))
const checkEmpty = computed(() => (summaryItems.value.length ? '확인할 점을 만들지 못했습니다.' : summaryEmpty.value))

// 사전 리포트 다시 만들기(질문 탭 팝업과 같은 규칙)
const briefRunning = computed(() => ['RUNNING', 'PENDING', 'RETRY'].includes(props.detail?.briefInfo?.status))
const briefLoading = computed(() => briefRunning.value && !props.detail?.briefInfo?.generatedAt)
const briefLocked = computed(() => !!a.value?.closed || !!props.detail?.briefInfo?.locked)
const briefLockTitle = computed(() => (props.detail?.briefInfo?.lockedDate ? `면접일(${md(`${props.detail.briefInfo.lockedDate}T00:00:00`)})부터는 사전 리포트를 다시 만들 수 없습니다` : '면접일부터는 사전 리포트를 다시 만들 수 없습니다'))
const briefSide = computed(() => {
  const b = props.detail?.briefInfo
  return b?.regeneratedAt ? `${md(b.regeneratedAt)} ${hm(b.regeneratedAt)} 다시 만듦` : ''
})
const confirmingBrief = ref(false)
function regenerateBrief() {
  if (!confirmingBrief.value) return (confirmingBrief.value = true)
  confirmingBrief.value = false
  emit('regenerate-brief')
}
// 질문이 없을 때의 글
const emptyText = computed(() => {
  const s = set.value
  if (!s) return ''
  if (s.status === 'RUNNING' || s.status === 'RETRY') return '질문을 만드는 중입니다. 끝나면 저절로 바뀝니다.'
  return s.reason || '아직 만든 질문이 없습니다.'
})
</script>

<template>
  <Modal title="지원자 상세" max-width="1240px" @close="emit('close')">
    <div class="mb-3 flex items-center gap-2">
      <button type="button" class="btn btn-sm" :disabled="!canPrev" @click="emit('prev')"><ArrowLeft :size="15" />이전 지원자</button>
      <span class="text-[0.86rem] tabular-nums text-faint">{{ index + 1 }} / {{ total }}</span>
      <button type="button" class="btn btn-sm" :disabled="!canNext" @click="emit('next')">다음 지원자<ArrowRight :size="15" /></button>
      <span v-if="a?.closed" class="ml-auto flex items-center gap-1.5 text-[0.86rem] font-semibold text-faint"><Lock :size="14" />면접일({{ md(`${a.lastInterviewDate}T00:00:00`) }})이 지나 고칠 수 없습니다</span>
    </div>

    <div v-if="!detail" class="space-y-2"><div v-for="n in 5" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <div v-else class="space-y-3">
      <!-- 머리: 첫 글자 타일 + 이름 + 유형 배지 + 한 줄 -->
      <div class="flex flex-wrap items-center gap-3">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sunken text-[1rem] font-bold text-sub">{{ initials(a.name) }}</span>
        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap items-center gap-2 font-semibold">{{ a.name }}<span class="badge tone-neutral">{{ labelOf(APPLICANT_TYPE, a.applicantType, '유형 없음') }}</span></p>
          <p class="truncate text-[0.84rem] tabular-nums text-faint" :title="sub">{{ sub }}</p>
        </div>
        <!-- 면접 종류: 왼쪽 사전 리포트의 ② · ③ 과 오른쪽 질문을 함께 바꾼다 -->
        <SegmentedButtons v-if="kindOptions.length" v-model="type" :options="kindOptions" label="면접 종류" size="lg" />
      </div>

      <!-- 넓은 화면에서는 두 칸의 높이를 팝업에 맞추고 칸마다 따로 내린다 -->
      <div class="grid items-start gap-4 lg:h-[calc(88vh-224px)] lg:grid-cols-2 lg:items-stretch">
        <!-- 왼쪽: 사전 리포트(① 공통 · ② ③ 면접 종류별) -->
        <section class="card flex min-w-0 flex-col lg:min-h-0">
          <CardHead :icon="FileText" title="사전 리포트">
            <span class="flex min-w-0 items-center gap-2">
              <span v-if="briefRunning" class="flex items-center gap-1.5 text-[0.86rem] text-sub"><RefreshCw :size="14" class="animate-spin text-brand" />다시 만드는 중입니다</span>
              <template v-else>
                <span v-if="briefSide" class="truncate text-[0.84rem] tabular-nums text-faint">{{ briefSide }}</span>
                <span v-if="briefLocked" class="flex shrink-0 items-center gap-1 text-[0.84rem] font-semibold text-faint" :title="briefLockTitle"><Lock :size="13" />잠김</span>
                <button v-else-if="!confirmingBrief" type="button" class="btn btn-sm shrink-0" :disabled="busy" title="사전 리포트만 새로 만듭니다. 질문은 그대로 둡니다" @click="regenerateBrief"><RefreshCw :size="14" />사전 리포트 다시 만들기</button>
              </template>
            </span>
          </CardHead>
          <div v-if="confirmingBrief && !briefRunning" class="flex flex-wrap items-center gap-2 border-b border-l-2 border-line border-l-warn px-4 py-2.5 text-[0.88rem] text-warn" role="alert">
            <span class="min-w-0 flex-1 font-medium">사전 리포트를 새로 만듭니다. 질문은 그대로 둡니다. 되돌릴 수 없습니다.</span>
            <button type="button" class="btn btn-sm" @click="confirmingBrief = false">취소</button>
            <button type="button" class="btn btn-primary btn-sm" :disabled="busy" @click="regenerateBrief">다시 만들기</button>
          </div>
          <div ref="leftEl" class="space-y-4 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            <div v-if="briefLoading" class="space-y-2"><div v-for="n in 3" :key="n" class="h-10 animate-pulse rounded-md bg-sunken" /></div>
            <p v-else-if="!brief" class="rounded-md bg-sunken p-3 text-[0.88rem] leading-snug text-sub">이 지원자의 지원자 정보가 없어 사전 리포트를 만들지 못했습니다. 관리자가 지원자 정보를 올리면 여기에 보입니다.</p>
            <template v-else>
              <!-- 최종학력 · 총경력(API 명세 10.2. 2026-12-15) -->
              <div v-if="brief.finalEducation || brief.totalCareer" class="grid grid-cols-2 gap-2">
                <div v-if="brief.finalEducation" class="rounded-md bg-sunken px-3 py-2"><p class="text-[0.78rem] text-faint">최종학력</p><p class="text-[0.95rem] font-semibold">{{ brief.finalEducation }}</p></div>
                <div v-if="brief.totalCareer" class="rounded-md bg-sunken px-3 py-2"><p class="text-[0.78rem] text-faint">총경력</p><p class="text-[0.95rem] font-semibold">{{ brief.totalCareer }}</p></div>
              </div>
              <!-- ① 학력 · 경력 요약: 면접 종류마다의 것(kindSummary.career)이 있으면 그것, 없으면 공통 -->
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
                    <span class="w-[40px] shrink-0 font-semibold text-sub">{{ h.label }}</span><span class="min-w-0">{{ h.text }}</span>
                  </li>
                </ul>
                <p v-else class="rounded-md bg-sunken p-3 text-[0.86rem] text-faint">올라온 학력 · 경력이 없습니다.</p>
              </div>
              <!-- ② 면접 종류별 요약(탭을 따라 바뀐다) -->
              <div>
                <p class="label mb-1">{{ summaryTitle }}</p>
                <ul v-if="summaryItems.length" class="space-y-2 text-[0.9rem] leading-snug">
                  <li v-for="(x, i) in summaryItems" :key="i" :title="x.sources?.length ? `근거: ${x.sources.join(', ')}` : ''"><span class="badge tone-neutral mr-1.5">{{ x.questionTypeName }}</span>{{ x.summary }}</li>
                </ul>
                <p v-else class="rounded-md bg-sunken p-3 text-[0.86rem] text-faint">{{ summaryEmpty }}</p>
              </div>
              <!-- ③ 면접 중 핵심 검증사항(탭을 따라 바뀐다) -->
              <div>
                <p class="label mb-1">면접 중 핵심 검증사항</p>
                <ul v-if="checkItems.length" class="space-y-1 rounded-md bg-warn-soft p-3 text-[0.88rem] leading-snug text-warn">
                  <li v-for="(x, i) in checkItems" :key="i" :title="x.detail"><span class="font-semibold">{{ x.typeName }}</span> · {{ x.title }}</li>
                </ul>
                <p v-else class="rounded-md bg-sunken p-3 text-[0.86rem] text-faint">{{ checkEmpty }}</p>
              </div>
              <p v-if="brief.excluded?.length" class="text-[0.78rem] leading-snug text-faint">요약과 질문에서 제외한 항목: {{ brief.excluded.join(', ') }}</p>
            </template>
          </div>
        </section>

        <!-- 오른쪽: 확인할 점과 질문(읽기만) -->
        <section class="card flex min-w-0 flex-col lg:min-h-0">
          <CardHead :icon="ListChecks" title="질문">
            <button v-if="set" type="button" class="btn btn-sm" title="질문 탭에서 질문을 보고 다시 만듭니다" @click="emit('to-questions', set.interviewType)">질문 탭에서 보기<ChevronRight :size="15" /></button>
          </CardHead>
          <div v-if="set" ref="listEl" class="space-y-3 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            <StatusBadge :map="QUESTION_RESULT" :value="set.status" />
            <ol v-if="set.questions.length" class="space-y-3">
              <li v-for="(q, i) in set.questions" :key="q.id" class="flex gap-3">
                <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.82rem] font-bold tabular-nums text-sub">{{ i + 1 }}</span>
                <!-- 주 질문과 예상 꼬리 질문만(2026-12-15) -->
                <div class="min-w-0 flex-1 space-y-1.5">
                  <p class="pt-0.5 text-[0.95rem] font-semibold leading-snug">{{ q.text }}</p>
                  <ul v-if="q.followUps?.length" class="space-y-1 border-l-2 border-line pl-3">
                    <li v-for="(f, j) in q.followUps" :key="j" class="flex gap-1.5 text-[0.88rem] leading-snug text-sub"><CornerDownRight :size="14" class="mt-0.5 shrink-0 text-faint" />{{ f }}</li>
                  </ul>
                </div>
              </li>
            </ol>
            <p v-else class="rounded-md bg-sunken p-3 text-[0.88rem] leading-snug text-sub">{{ emptyText }}</p>
            <p class="help-note text-[0.8rem] leading-snug text-faint">여기서는 읽기만 합니다. 다시 만드는 것은 질문 탭에서 합니다.</p>
          </div>
        </section>
      </div>
    </div>

    <template #footer>
      <button type="button" class="btn" @click="emit('close')">닫기</button>
    </template>
  </Modal>
</template>
