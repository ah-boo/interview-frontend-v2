<script setup>
// 지원자 상세: 지원자 탭에서 지원자를 누르면 뜬다(질문 탭에서는 components/ApplicantQuestionDialog.vue).
// 2026-12-15 사용자 결정 "경력 채용 화면도 신입 채용 화면과 동일한 구성으로": 신입 폴더에서 여기로 옮겨 신입 · 경력이 같이 쓴다.
//   다른 것은 부모가 준다: 머리 한 줄(sub), 경력의 첨부파일 단추(#head-extra 칸. 이름과 유형 배지 옆. 2026-12-16 사용자 결정: 사전 리포트 칸에서 뺀다). 이력 줄은 학력 · 경력 · 근무경력 · 연구경력을 보인다.
// 근거: 목업 dfe806a · e73dbe8(2026-12-14 사용자 결정 → 시안 Ⓑ 두 칸 1240px + 짝 모양 ① 확인할 점이 위, 그 아래 질문). 개발은 "1번(팝업 틀)부터"(2026-12-14).
//   - 머리: 첫 글자 타일 + 이름 + 유형 배지 + 한 줄. 오른쪽에 면접 종류 버튼 묶음(SegmentedButtons) 하나가 두 칸을 함께 바꾼다
//     (2026-12-14 사용자 결정 "인성 면접/직무 면접 탭을 이름 옆쪽으로" → 버튼 묶음 모양. 두 칸이 한 줄만큼 길어진다).
//     목업의 "지원자 정보" 카드("지원자 정보는 삭제해줘")와 머리의 상태 세 배지("상태 값도 빼자")는 2026-12-14 사용자 지시로 뺐다.
//   - 왼쪽 "사전 리포트"(2026-12-14 사용자 결정 "사전 리포트 쪽에는 항목은 3개야", 12/14 DB 설계 6-1 · 6-2):
//       맨 위 최종학력 · 총경력(brief.finalEducation · totalCareer. 2026-12-15 사용자 손그림 "최종학력 | 총경력")
//       ① 학력 · 경력 요약: 면접 종류별 리포트의 kindSummary.career(2026-12-15). 없으면 공통(건수 한 줄 + AI 가 줄인 경력 · 활동 줄. 2026-12-28. PreReport 의 설명)
//       ② 면접 종류별 요약: 직무 "전문지식 · 실무역량 요약", 인성 "경험기반 행동 · 역량 요약"
//       ③ 면접 중 핵심 검증사항(면접 종류별): 그 면접 종류 질문의 확인할 점
//     ② · ③ 은 면접 종류 버튼을 따라 바뀐다. 둘 다 API 명세 10.2 의 interviews[].kindSummary(면접 종류별 리포트)에서 온다:
//     items 가 질문 유형마다 한 칸이고 ② 는 그 칸의 summary, ③ 은 그 칸의 checkPoint 제목이다(2026-12-14 사용자 결정: 요약과 핵심 검증사항을
//     면접 종류별 리포트 한 묶음에 둔다. 만드는 순서는 공통 부분 → 요약 + 확인할 점 → 질문).
//     2026-12-24 신입 · 경력: 새 Agent 가 만든 리포트는 ② 가 핵심 이력(kindSummary.keyCareers), ③ 이 검증해야 할 내용(verificationItems)이다. 화면 모양은 그대로다(PreReport.vue)
//     공통 줄의 핵심(points) · 확인할 점(checks)은 여기서는 보이지 않는다(질문 탭 지원자 팝업에는 그대로 있다).
//     다시 만들기 · 잠김은 질문 탭 팝업과 같은 규칙.
//   - 오른쪽 "질문": 주 질문과 예상 꼬리 질문만(2026-12-15 사용자 결정. 확인할 점은 왼쪽 ③ 에 있다). 읽기만 하고 "질문 탭에서 보기"로 질문 탭에 간다.
//   - 사전 리포트 안의 소제목에는 면접 종류 이름("임원면접" 등)을 붙이지 않는다(2026-12-15 사용자 결정. 위 버튼으로 구분한다).
//   - 경력 HR면접(2026-12-21. API 명세 11.3): 기술면접이 끝나기를 기다리는 동안(interviews[].waitingFor 'TECH')은 요약 · 검증사항 · 질문 자리에 "기술면접이 끝나면 만들어집니다"를 적고,
//     끝난 기술면접의 AI 리포트가 있으면(previousInterview) 사전 리포트에 "기술면접 결과 요약"을 보인다(PreReport 의 ④).
//   - 넓은 화면(lg 이상)에서는 두 칸의 높이를 팝업에 맞추고 칸마다 따로 내린다. 지원자를 넘기거나 탭을 바꾸면 맨 위로.
// 이 부품은 서버를 부르지 않는다. 읽기와 다시 만들기는 부모(지원자 탭)가 한다.
import { computed, nextTick, ref, watch } from 'vue'
import { ArrowLeft, ArrowRight, ChevronRight, CornerDownRight, FileText, ListChecks, Lock, RefreshCw } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import CardHead from '@/components/CardHead.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import PreReport from '@/components/PreReport.vue'
import { hm, initials, md } from '@/lib/format.js'
import { APPLICANT_TYPE, kindName, labelOf, sortKinds } from '@/lib/labels.js'

const props = defineProps({
  detail: { type: Object, default: null }, // API 명세 10.2 · 11.2 지원자 한 명(질문 탭의 지원자 팝업과 같은 응답)
  sub: { type: String, default: '' }, // 이름 아래 한 줄(신입: 접수번호 · 직무 · 지원부문, 경력: 지원자ID · 지원부서)
  track: { type: String, required: true }, // NEW_GRAD | EXPERIENCED. 서버가 이름을 주지 않은 면접 종류의 처음 이름을 정한다
  index: { type: Number, default: 0 },
  total: { type: Number, default: 0 },
  canPrev: Boolean,
  canNext: Boolean,
  busy: Boolean,
  known: { type: Boolean, default: true }, // 목록의 지금 쪽에 있는 지원자인가(바로가기 주소로 열면 아닐 수 있다. 그때는 순서를 보이지 않는다)
  initialType: { type: String, default: '' }, // 처음 보일 면접 종류 탭(바로가기 주소의 kind. 그 지원자에게 없는 종류면 첫 탭)
})
const emit = defineEmits(['close', 'prev', 'next', 'regenerate-brief', 'to-questions'])

const a = computed(() => props.detail?.applicant || null)
const idOf = (x) => x?.applicantNo || x?.applicantId || ''

// 면접 종류 탭(두 칸을 함께 바꾼다)
const type = ref('')
const confirmingBrief = ref(false) // 사전 리포트 다시 만들기를 한 번 더 묻는 중(지원자가 바뀌면 끈다. 아래 watch 가 처음부터 쓰므로 먼저 둔다)
const leftEl = ref(null)
const listEl = ref(null)
const toTop = (...els) => nextTick(() => els.forEach((e) => e.value && (e.value.scrollTop = 0)))
watch(type, () => toTop(leftEl, listEl))
watch(() => props.detail?.applicant, (x, old) => {
  if (!x || (old && idOf(old) === idOf(x))) return
  toTop(leftEl, listEl)
  type.value = (props.detail.interviews.find((i) => i.interviewType === props.initialType) || sortKinds(props.detail.interviews)[0])?.interviewType || '' // 처음에는 직무부터(2026-12-18)
  confirmingBrief.value = false
}, { immediate: true })
const set = computed(() => props.detail?.interviews.find((x) => x.interviewType === type.value) || null)
const kindLabel = computed(() => (set.value ? kindName(set.value.interviewType, set.value.interviewTypeName, props.track) : ''))
// 면접 종류 버튼: "임원면접 5"(질문 수). 확인이 필요하면 "임원면접 · 확인 필요"
const kindOptions = computed(() => sortKinds(props.detail?.interviews).map((x) => { // 직무 → 인성 순서(2026-12-18 사용자 지시)
  const name = kindName(x.interviewType, x.interviewTypeName, props.track)
  return { value: x.interviewType, label: x.check ? `${name} · 확인 필요` : `${name} ${x.questions.length}`, title: x.check ? `${name}: 질문 확인이 필요합니다` : `${name}: 질문 ${x.questions.length}개` }
}))

// 사전 리포트의 내용은 components/PreReport.vue 가 그린다(면접위원 화면과 같이 쓴다. 2026-12-15)
const brief = computed(() => props.detail?.brief || null)
// 사전 리포트 다시 만들기(질문 탭 팝업과 같은 규칙)
const briefRunning = computed(() => ['RUNNING', 'PENDING', 'RETRY'].includes(props.detail?.briefInfo?.status))
const briefLoading = computed(() => briefRunning.value && !props.detail?.briefInfo?.generatedAt)
const briefLocked = computed(() => !!a.value?.closed || !!props.detail?.briefInfo?.locked)
const briefLockTitle = computed(() => (props.detail?.briefInfo?.lockedDate ? `면접일(${md(`${props.detail.briefInfo.lockedDate}T00:00:00`)})이 지나 사전 리포트를 다시 만들 수 없습니다` : '면접일이 지나 사전 리포트를 다시 만들 수 없습니다'))
const briefSide = computed(() => {
  const b = props.detail?.briefInfo
  return b?.regeneratedAt ? `${md(b.regeneratedAt)} ${hm(b.regeneratedAt)} 다시 만듦` : ''
})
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
  if (s.waitingFor === 'TECH' && s.status === 'NONE') return `기술면접이 끝나면 그 결과를 반영해 만들어집니다.${s.locked ? '' : ' 기다리지 않고 지금 만들려면 질문 탭에서 ‘질문 만들기’를 눌러 주세요.'}`
  return s.reason || '아직 만든 질문이 없습니다.'
})
</script>

<template>
  <Modal title="지원자 상세" max-width="1240px" @close="emit('close')">
    <div class="mb-3 flex items-center gap-2">
      <button type="button" class="btn btn-sm" :disabled="!canPrev" @click="emit('prev')"><ArrowLeft :size="15" />이전 지원자</button>
      <span v-if="known" class="text-[0.86rem] tabular-nums text-faint">{{ index + 1 }} / {{ total }}</span>
      <button type="button" class="btn btn-sm" :disabled="!canNext" @click="emit('next')">다음 지원자<ArrowRight :size="15" /></button>
      <span v-if="a?.closed" class="ml-auto flex items-center gap-1.5 text-[0.86rem] font-semibold text-faint"><Lock :size="14" />면접일({{ md(`${a.lastInterviewDate}T00:00:00`) }})이 지나 고칠 수 없습니다</span>
    </div>

    <div v-if="!detail" class="space-y-2"><div v-for="n in 5" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <div v-else class="space-y-3">
      <!-- 머리: 첫 글자 타일 + 이름 + 유형 배지 + 한 줄 -->
      <div class="flex flex-wrap items-center gap-3">
        <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-sunken text-[1rem] font-bold text-sub">{{ initials(a.name) }}</span>
        <div class="min-w-0 flex-1">
          <p class="flex flex-wrap items-center gap-2 font-semibold">{{ a.name }}<span class="badge tone-neutral">{{ labelOf(APPLICANT_TYPE, a.applicantType, '유형 없음') }}</span><slot name="head-extra" /></p>
          <p class="truncate text-[0.84rem] tabular-nums text-faint" :title="sub">{{ sub }}</p>
        </div>
        <!-- 면접 종류: 왼쪽 사전 리포트의 ② · ③ 과 오른쪽 질문을 함께 바꾼다 -->
        <nav v-if="kindOptions.length" class="flex border-b border-line" role="tablist" aria-label="면접 종류">
          <button v-for="o in kindOptions" :key="o.value" type="button" role="tab" class="tab" :class="{ 'tab-on': type === o.value }" :aria-selected="type === o.value" :title="o.title" @click="type = o.value">{{ o.label }}</button>
        </nav>
      </div>

      <!-- 넓은 화면에서는 두 칸의 높이를 팝업에 맞추고 칸마다 따로 내린다 -->
      <!-- 2026-12-19 검토: 창(상자) 안에 테두리 상자 둘이 또 있던 것을 없애고 가운데 세로선 하나로 나눈다 -->
      <div class="-mx-4 grid items-start gap-y-4 [&>section>header]:min-h-[54px] lg:h-[calc(88vh-224px)] lg:grid-cols-2 lg:items-stretch lg:divide-x lg:divide-line">
        <!-- 왼쪽: 사전 리포트(① 공통 · ② ③ 면접 종류별) -->
        <section class="flex min-w-0 flex-col lg:min-h-0">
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
          <div ref="leftEl" class="space-y-4 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            <div v-if="briefLoading" class="space-y-2"><div v-for="n in 3" :key="n" class="h-10 animate-pulse rounded-md bg-sunken" /></div>
            <p v-else-if="!brief" class="rounded-md bg-sunken p-3 text-[0.88rem] leading-snug text-sub">이 지원자의 지원자 정보가 없어 사전 리포트를 만들지 못했습니다. 지원자 정보가 들어오면 여기에 보입니다.</p>
            <PreReport v-else :brief="brief" :kind="set?.kindSummary || null" :interview-type="set?.interviewType || ''" :kind-label="kindLabel" :previous="set?.previousInterview || null" :waiting-for="set?.waitingFor || ''" />
          </div>
        </section>

        <!-- 오른쪽: 확인할 점과 질문(읽기만) -->
        <section class="flex min-w-0 flex-col lg:min-h-0">
          <CardHead :icon="ListChecks" title="질문">
            <button v-if="set" type="button" class="btn btn-sm" title="질문 탭에서 이 지원자의 질문을 보고 다시 만듭니다" @click="emit('to-questions', set.interviewType)">질문 탭에서 보기<ChevronRight :size="15" /></button>
          </CardHead>
          <div v-if="set" ref="listEl" class="space-y-3 p-4 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:overscroll-contain">
            <ol v-if="set.questions.length" class="space-y-3">
              <li v-for="(q, i) in set.questions" :key="q.id" class="flex gap-3">
                <span class="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-sunken text-[0.82rem] font-bold tabular-nums text-sub">{{ i + 1 }}</span>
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

  <ConfirmDialog v-if="confirmingBrief && !briefRunning" title="사전 리포트를 다시 만들까요?" confirm-label="다시 만들기" :busy="busy" @confirm="regenerateBrief" @cancel="confirmingBrief = false">
    <p>사전 리포트를 새로 만듭니다. 질문은 그대로 둡니다. <b class="text-ink">되돌릴 수 없습니다.</b></p>
  </ConfirmDialog>
</template>
