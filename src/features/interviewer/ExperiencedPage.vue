<script setup>
// 면접위원 > 경력: 내가 면접위원인 경력 면접을 시각 순으로 본다. 면접위원 메뉴는 신입 · 경력 둘이다(2026-11-27 사용자 결정).
// [디자인 시안 2026-11-29] 일정표 모양으로 다시 그렸다: 위쪽 숫자를 한 줄로 낮추고 다음 면접의 시각을 가장 크게, 얼마나 남았는지를 적는다. 오늘 일정은 시각 줄에 점을 찍고 지금 시각을 줄로 표시한다. 다가오는 면접은 날짜별로 묶는다. 동작과 데이터는 그대로다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접관 "오늘" 화면. 화면 파일은 개발팀 원본 TodayPage.vue 를 고친 것을 가져와 고쳤다(그 파일 features/today/TodayPage.vue 는 2026-11-27 지웠다).
// 바꾼 것:
//   - 신입 · 경력을 합쳐 보여 주던 것을 경력만 보여 준다(신입은 옆 메뉴).
//   - 평가를 뺐다(4차 미팅): "평가 대기" · "평가를 기다리는 면접" · "평가 제출함"이 없다. 지난 면접에는 AI 리포트가 만들어졌는지를 보여 준다.
//   - 면접은 관리자가 채용 시스템에서 가져온 경력 면접 일정에서 온다(면접 종류, 장소, 면접위원). 대면 / 화상과 사전 리포트 상태는 그 값이 없어 뺐다.
// 줄을 누르면 그 면접의 사전 리포트(PrepPage.vue)나 면접 후(ReviewPage.vue)로 간다. 진행 중인 면접은 면접 방(features/room)으로 간다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.experiencedInterviews).
// 2026-11-29 사용자 지시: (1) 목록을 읽지 못했으면 "맡은 경력 면접이 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
//   (2) 다음 면접이 오늘이 아니면 큰 글자를 시각이 아니라 날짜로 적는다(시각만 크면 오늘 그 시각으로 읽힌다). 시각과 "n일 뒤"는 그 아래 줄에 적는다.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, CalendarClock, Clock, FileText, MapPin, Mic, Users } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { myApi } from '@/api/index.js'
import { expTo } from '@/lib/expRoute.js'
import { dropHandedFloat, openAndHandFloat } from '@/lib/floatWindow.js'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { hm, isToday, md, mdhm, todayYmd, ymd } from '@/lib/format.js'
import { APPLICANT_TYPE, INTERVIEW_STATUS, kindName, REPORT_JOB, labelOf } from '@/lib/labels.js'

const auth = useAuth()
const ui = useUi()
const router = useRouter()
const items = ref([])
const loading = ref(true)
const failed = ref(false) // 목록을 읽지 못했다
const upcomingOpen = ref(false)
const pastOpen = ref(false)

async function load() {
  items.value = (await myApi.experiencedInterviews()).items
  failed.value = false
}
// 처음 읽기와 "다시 읽기"
function first() {
  loading.value = true
  failed.value = false
  return load()
    .catch((e) => {
      failed.value = true
      ui.fail(e)
    })
    .finally(() => (loading.value = false))
}
onMounted(first)
// 면접의 상태(예정 → 진행 중 → 완료)는 시간으로 바뀐다. 1분마다 다시 읽는다
usePolling(load, { interval: 60000 })

const ended = (it) => it.status === 'DONE'
const todays = computed(() => items.value.filter((it) => isToday(it.scheduledAt)))
// 날짜가 지났는데 시작하지 않은 면접(2026-11-28): "다음 면접"과 "다가오는 면접"에 넣지 않고 "지난 면접"에 "시작하지 않음"으로 보여 준다
const missed = (it) => it.status === 'SCHEDULED' && !isToday(it.scheduledAt) && new Date(it.scheduledAt) < new Date()
const upcoming = computed(() => items.value.filter((it) => !isToday(it.scheduledAt) && !ended(it) && !missed(it)))
// 지난 면접: 오늘이 아닌 날에 끝났거나, 날짜가 지나도록 시작하지 않은 면접. 최근 것이 위
const past = computed(() => items.value.filter((it) => !isToday(it.scheduledAt) && (ended(it) || missed(it))).reverse())
// 다음 면접: 진행 중인 면접, 없으면 오늘 가장 이른 예정 면접, 그것도 없으면 가장 가까운 앞날의 면접
const next = computed(() => items.value.find((it) => it.status === 'IN_PROGRESS') || items.value.find((it) => it.status === 'SCHEDULED' && !missed(it) && it.matchStatus !== 'DUPLICATE') || null)
const stats = computed(() => [
  { label: '오늘 면접', value: todays.value.length, tone: '' },
  { label: '남은 면접', value: items.value.filter((it) => !ended(it) && !missed(it)).length, tone: '' },
  { label: '끝난 면접', value: items.value.filter(ended).length, tone: 'text-ok' },
])
const minutes = (it) => Math.round((new Date(it.endedAt) - new Date(it.scheduledAt)) / 60000)
const others = (it) => it.interviewers.map((x) => x.name).join(', ')
// 리포트를 만들지 않는 면접(에이전트의 면접 AI 사용 여부 N 등)은 "리포트 보기"라고 하지 않는다
const action = (it) => (ended(it) ? (it.report?.status === 'SKIPPED' ? '면접 후' : '리포트 보기') : it.status === 'IN_PROGRESS' ? '면접 방' : '준비하기')
// ---- 일정표에 쓰는 값 ----
const live = (it) => it.status === 'IN_PROGRESS'
// 지금 시각. 1분마다 고쳐 "얼마 뒤"와 "지금" 줄이 따라 움직이게 한다
const now = ref(Date.now())
const clock = setInterval(() => (now.value = Date.now()), 30000)
onBeforeUnmount(() => clearInterval(clock))
// 면접 방 입장(2026-12-18 사용자 지시): 누른 이 자리에서 면접 준비 창을 먼저 띄워 면접 방에 넘긴다(lib/floatWindow.js 의 openAndHandFloat).
// 막혀서 띄우지 못해도 면접 방으로는 간다(거기서 ‘면접 준비 창 열기’를 누른다)
async function enterRoom(x) {
  await openAndHandFloat({ title: `${x.applicant.name} 면접 준비`, note: '면접 방을 여는 중입니다…' })
  router.push(expTo('room', x))
}
onBeforeUnmount(() => dropHandedFloat()) // 면접 방이 받아 가지 않은 빈 창은 닫는다
const nowIso = computed(() => new Date(now.value).toISOString())
// 오늘부터 며칠 뒤인가(날짜만 본다)
const daysAway = (it) => Math.round((new Date(`${ymd(it.scheduledAt)}T00:00:00`) - new Date(`${todayYmd()}T00:00:00`)) / 86400000)
// 큰 글자: 오늘(또는 진행 중)이면 시각, 다른 날이면 날짜
const bigDay = (it) => !isToday(it.scheduledAt) && !live(it)
// 다음 면접까지: '진행 중 · 12분째', '다음 면접 · 32분 뒤', '다음 면접 · 2시간 10분 뒤', '다음 면접 · 4일 뒤 · 14:00'
function until(it) {
  const diff = Math.round((new Date(it.scheduledAt) - now.value) / 60000)
  if (live(it)) return diff < 0 ? `진행 중 · ${-diff}분째` : '진행 중'
  if (!isToday(it.scheduledAt)) return `다음 면접 · ${daysAway(it) === 1 ? '내일' : `${daysAway(it)}일 뒤`} · ${hm(it.scheduledAt)}`
  if (diff <= 0) return '다음 면접 · 시작할 시각입니다'
  return `다음 면접 · ${diff < 60 ? `${diff}분` : `${Math.floor(diff / 60)}시간${diff % 60 ? ` ${diff % 60}분` : ''}`} 뒤`
}
// "지금" 줄을 그 앞에 그릴 면접: 오늘 면접 가운데 아직 시작 시각이 안 된 첫 면접. 첫 면접 전이거나 모두 지났으면 그리지 않는다
const nowBefore = computed(() => {
  const at = todays.value.findIndex((it) => new Date(it.scheduledAt) > now.value)
  return at > 0 ? todays.value[at].interviewId : null
})
// 다가오는 면접을 날짜별로 묶는다(처음에는 6건까지)
const upcomingDays = computed(() => {
  const days = []
  ;(upcomingOpen.value ? upcoming.value : upcoming.value.slice(0, 6)).forEach((it) => {
    const day = md(it.scheduledAt)
    if (days[days.length - 1]?.day !== day) days.push({ day, items: [] })
    days[days.length - 1].items.push(it)
  })
  return days
})
// 겹친 일정(2026-12-18): 같은 지원자 · 같은 면접 종류로 겹쳐 들어온 줄(matchStatus DUPLICATE. API 명세 11.3). 면접 화면의 주소는
// 면접 종류 코드 + 지원자 번호라 짝이 맞은 일정 하나만 가리킨다. 겹친 줄을 누르면 다른 면접이 열리므로 열지 않고 알린다
const dup = (it) => it.matchStatus === 'DUPLICATE'
const go = (it) => (dup(it)
  ? ui.toast('같은 지원자의 같은 면접 종류로 겹쳐 들어온 일정이라 열 수 없습니다. 채용 담당자에게 일정을 확인해 주세요.', 'bad')
  : !ended(it) && it.status === 'IN_PROGRESS' ? enterRoom(it) // 진행 중인 면접: 누른 자리에서 질문 창을 띄워 면접 방에 넘긴다(2026-12-18)
  : router.push(expTo(ended(it) ? 'review' : 'prep', it)))
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-[0.9rem] font-medium text-sub">{{ md(new Date().toISOString()) }}</p>
        <h1 class="h-page">{{ auth.user?.name }}님의 경력 면접</h1>
      </div>
      <!-- 숫자는 한 줄로 낮춘다. 이 화면에서 가장 큰 글자는 아래의 면접 시각이다 -->
      <dl v-if="items.length" class="flex">
        <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0 last:pr-0">
          <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums" :class="s.tone">{{ s.value }}건</dd>
        </div>
      </dl>
    </header>

    <div v-if="loading" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <section v-else-if="failed && !items.length" class="card">
      <LoadFailed title="맡은 경력 면접을 불러오지 못했습니다" @retry="first" />
    </section>
    <section v-else-if="!items.length" class="card">
      <EmptyState title="맡은 경력 면접이 없습니다" hint="관리자가 채용 시스템에서 지원자 정보와 면접 일정을 가져오면, 내가 면접위원인 면접이 여기에 보입니다.">
        <template #icon><CalendarClock :size="22" /></template>
      </EmptyState>
    </section>

    <template v-else>
      <!-- 다음 면접: 오늘이면 시각을, 다른 날이면 날짜를 가장 크게. 그 아래에 얼마나 남았는지 -->
      <section v-if="next" class="border-y border-line py-5">
        <div class="flex flex-wrap items-center gap-x-8 gap-y-4 border-l-2 pl-5" :class="live(next) ? 'border-live' : isToday(next.scheduledAt) ? 'border-brand' : 'border-line'">
          <div class="min-w-[170px]">
            <p class="font-bold leading-none tabular-nums tracking-[-0.04em]" :class="[live(next) ? 'text-live' : '', bigDay(next) ? 'text-[2.6rem]' : 'text-[3rem]']">{{ bigDay(next) ? md(next.scheduledAt) : hm(next.scheduledAt) }}</p>
            <p class="mt-2 text-[0.95rem] font-semibold" :class="live(next) ? 'text-live' : 'text-brand'">{{ until(next) }}</p>
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[1.45rem] font-bold leading-tight tracking-tight">{{ next.applicant.name }}</p>
            <p class="mt-0.5 truncate text-[0.95rem] text-sub">{{ labelOf(APPLICANT_TYPE, next.applicant.applicantType) }} · {{ next.applicant.applyDeptName }}</p>
            <p class="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.88rem] text-sub">
              <span class="badge tone-neutral">{{ kindName(next.interviewType, next.interviewTypeName, 'EXPERIENCED') }}</span>
              <span class="flex items-center gap-1"><MapPin :size="15" class="text-faint" />{{ next.room }}</span>
              <span class="flex items-center gap-1 tabular-nums"><Clock :size="15" class="text-faint" />{{ minutes(next) }}분</span>
              <span class="flex min-w-0 items-center gap-1"><Users :size="15" class="shrink-0 text-faint" /><span class="truncate">면접위원 {{ others(next) }}</span></span>
            </p>
          </div>
          <div class="flex gap-2">
            <button class="btn btn-lg" @click="router.push(expTo('prep', next))"><FileText :size="18" />사전 리포트 보기</button>
            <button class="btn btn-primary btn-lg" @click="enterRoom(next)"><Mic :size="18" />면접 방 입장</button>
          </div>
        </div>
      </section>

      <div class="grid gap-6 lg:grid-cols-[1fr_340px]">
        <!-- 오늘 일정: 시각 줄에 점을 찍어 하루의 흐름으로 보여 준다. 지금 시각이 어디쯤인지 줄로 표시한다 -->
        <section>
          <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">오늘 일정</h2>
            <span class="text-[0.86rem] tabular-nums text-faint">{{ todays.length }}건</span>
          </header>
          <EmptyState v-if="!todays.length" title="오늘 예정된 경력 면접이 없습니다" hint="다가오는 면접과 지난 면접은 오른쪽에서 볼 수 있습니다.">
            <template #icon><CalendarClock :size="22" /></template>
          </EmptyState>
          <ol v-else class="overflow-hidden">
            <template v-for="it in todays" :key="it.interviewId">
              <li v-if="it.interviewId === nowBefore" class="flex items-center gap-4 px-2 py-1" :aria-label="`지금 시각 ${hm(nowIso)}`">
                <span class="w-14 text-right text-[0.84rem] font-bold tabular-nums text-brand">{{ hm(nowIso) }}</span>
                <span class="flex w-3 justify-center"><span class="h-2 w-2 rounded-full bg-brand" /></span>
                <span class="h-px flex-1 bg-brand/50" />
                <span class="text-[0.8rem] font-semibold text-brand">지금</span>
              </li>
              <li>
                <button class="row-line flex w-full items-center gap-4 px-2 py-3 text-left" @click="go(it)">
                  <span class="w-14 text-right text-[1.05rem] font-bold tabular-nums" :class="ended(it) ? 'text-faint' : live(it) ? 'text-live' : ''">{{ hm(it.scheduledAt) }}</span>
                  <span class="relative flex w-3 justify-center self-stretch" aria-hidden="true">
                    <span class="absolute -inset-y-3 w-px bg-line" />
                    <span class="relative my-auto h-2.5 w-2.5 rounded-full border-2" :class="ended(it) ? 'border-line bg-line' : live(it) ? 'border-live bg-live' : it === next ? 'border-brand bg-brand' : 'border-faint bg-surface'" />
                  </span>
                  <span class="min-w-0 flex-1" :class="ended(it) ? 'opacity-70' : ''">
                    <span class="block truncate font-semibold">{{ it.applicant.name }} <span class="font-normal text-sub">· {{ labelOf(APPLICANT_TYPE, it.applicant.applicantType) }}</span></span>
                    <span class="block truncate text-[0.84rem] text-faint">{{ kindName(it.interviewType, it.interviewTypeName, 'EXPERIENCED') }} · {{ it.room }} · {{ it.applicant.applyDeptName }}</span>
                  </span>
                  <span v-if="dup(it)" class="badge tone-warn" title="같은 지원자의 같은 면접 종류로 겹쳐 들어온 일정입니다. 열 수 없습니다">겹친 일정</span>
                  <StatusBadge v-else :map="INTERVIEW_STATUS" :value="it.status" />
                  <span v-if="!dup(it)" class="flex w-[104px] items-center justify-end gap-1 text-[0.88rem] font-semibold text-brand">{{ action(it) }}<ArrowRight :size="15" /></span>
                </button>
              </li>
            </template>
          </ol>
        </section>

        <div class="space-y-6">
          <!-- 다가오는 면접: 날짜별로 묶어 날짜를 줄마다 되풀이하지 않는다 -->
          <section>
            <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
              <h2 class="h-sec">다가오는 면접</h2>
              <span class="text-[0.86rem] tabular-nums text-faint">{{ upcoming.length }}건</span>
            </header>
            <p v-if="!upcoming.length" class="px-2 py-5 text-[0.9rem] text-sub">예정된 면접이 없습니다.</p>
            <template v-else>
              <div v-for="d in upcomingDays" :key="d.day">
                <h3 class="px-2 pb-1 pt-3 text-[0.8rem] font-semibold tabular-nums text-faint">{{ d.day }}</h3>
                <ul>
                  <li v-for="it in d.items" :key="it.interviewId">
                    <button class="row-line flex w-full items-center gap-3 px-2 py-2 text-left" @click="go(it)">
                      <span class="w-11 shrink-0 text-[0.95rem] font-bold tabular-nums">{{ hm(it.scheduledAt) }}</span>
                      <span class="min-w-0 flex-1">
                        <span class="block truncate font-semibold">{{ it.applicant.name }}</span>
                        <span class="block truncate text-[0.82rem] text-faint">{{ kindName(it.interviewType, it.interviewTypeName, 'EXPERIENCED') }} · {{ it.room }}</span>
                      </span>
                      <span v-if="dup(it)" class="badge tone-warn" title="같은 지원자의 같은 면접 종류로 겹쳐 들어온 일정입니다. 열 수 없습니다">겹친 일정</span>
                    </button>
                  </li>
                </ul>
              </div>
            </template>
            <button v-if="upcoming.length > 6" type="button" class="btn btn-ghost btn-sm mt-1 w-full justify-center" @click="upcomingOpen = !upcomingOpen">
              {{ upcomingOpen ? '접기' : `${upcoming.length}건 모두 보기` }}
            </button>
          </section>

          <section>
            <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
              <h2 class="h-sec">지난 면접</h2>
              <span class="text-[0.86rem] tabular-nums text-faint">{{ past.length }}건</span>
            </header>
            <p v-if="!past.length" class="px-2 py-5 text-[0.9rem] text-sub">끝난 면접이 여기에 모입니다.</p>
            <ul v-else>
              <li v-for="it in pastOpen ? past : past.slice(0, 4)" :key="it.interviewId">
                <button class="row-line flex w-full items-center gap-3 px-2 py-2.5 text-left" @click="go(it)">
                  <span class="min-w-0 flex-1">
                    <span class="block truncate font-semibold">{{ it.applicant.name }}</span>
                    <span class="block truncate text-[0.82rem] tabular-nums text-faint">{{ kindName(it.interviewType, it.interviewTypeName, 'EXPERIENCED') }} · {{ mdhm(it.scheduledAt) }}</span>
                  </span>
                  <span v-if="dup(it)" class="badge tone-warn" title="같은 지원자의 같은 면접 종류로 겹쳐 들어온 일정입니다. 열 수 없습니다">겹친 일정</span>
                  <span v-else-if="missed(it)" class="badge tone-neutral" title="면접일이 지났지만 면접 방을 열지 않았습니다">시작하지 않음</span>
                  <StatusBadge v-else-if="it.report" :map="REPORT_JOB" :value="it.report.status" :title="`AI 리포트 ${labelOf(REPORT_JOB, it.report.status)}`" />
                </button>
              </li>
            </ul>
            <button v-if="past.length > 4" type="button" class="btn btn-ghost btn-sm mt-1 w-full justify-center" @click="pastOpen = !pastOpen">
              {{ pastOpen ? '접기' : `${past.length}건 모두 보기` }}
            </button>
            <p class="help-note px-2 pt-3 text-[0.8rem] leading-snug text-faint">배지는 그 면접의 AI 리포트가 만들어졌는지를 보여 줍니다. 만들어지면 메일로도 받습니다. ‘시작하지 않음’은 면접일이 지났지만 면접 방을 열지 않은 면접입니다.</p>
          </section>
        </div>
      </div>
    </template>
  </div>
</template>
