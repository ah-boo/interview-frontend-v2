<script setup>
// 면접위원 > 신입: 내가 평가위원으로 들어가는 평가위원조와 그 조의 지원자를 본다. 면접위원 메뉴는 신입 · 경력 둘이다(2026-11-27 사용자 결정).
// [디자인 시안 2026-11-29] 일정표 모양으로 다시 그렸다: 위쪽 숫자를 한 줄로 낮추고 면접일을 가장 크게, 면접일까지 남은 날을 적고, 고른 조는 왼쪽 세로선으로 표시한다. 동작과 데이터는 그대로다.
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접관 "오늘" 화면의 구성(제목 줄의 숫자, 맨 위 "다음 면접" 카드, 왼쪽 일정 · 오른쪽 좁은 목록).
//            화면 파일은 개발팀 원본 TodayPage.vue 를 고친 것의 모양을 따라 새로 썼다(그 파일은 2026-11-27 지웠다).
// 바꾼 것(4차 미팅):
//   - 신입은 면접 한 건씩이 아니라 조 단위다. 그래서 "다음 면접" 대신 "다음 조", "오늘 일정" 대신 그 조의 지원자(순번대로)를 보여 준다.
//   - 신입은 상태를 관리하지 않는다(질문 완료 · 면접 완료 없음). 평가도 없다. 지난 면접일의 조는 흐리게만 보인다.
//   - 일정은 관리자가 올린 두 파일(지원자 일정, 면접위원)에서 온다. 면접위원 파일의 사번이 로그인한 사람과 같은 조만 나온다.
// "조 면접 입장"과 지원자 줄을 누르면 조 면접 화면(GroupRoomPage.vue)으로 간다. 면접 진행(질문 창 띄우기)은 그 화면에서 한다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.newGradGroups).
// 2026-12-05: 진행 중인 채용 시즌 모두의 조가 온다. 조는 시즌 · 면접 종류 · 조 코드로 가린다(인성 A1 과 직무 A1 은 다른 조).
//   조 이름 앞에 면접 종류를 적고(인성 A1 조), 내 조가 둘 이상의 시즌에 걸쳐 있으면 시즌 이름도 적는다.
// 2026-11-29 사용자 지시: 목록을 읽지 못했으면 "맡은 신입 면접이 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowRight, CalendarClock, DoorOpen, Users } from 'lucide-vue-next'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import { myApi } from '@/api/index.js'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { md, todayYmd } from '@/lib/format.js'

const auth = useAuth()
const ui = useUi()
const router = useRouter()
const groups = ref([])
const loading = ref(true)
const failed = ref(false) // 목록을 읽지 못했다
const picked = ref(null) // 보고 있는 조의 열쇠(시즌:면접 종류:조 코드)
const keyOf = (x) => `${x.seasonId}:${x.interviewType}:${x.groupCode}`
const manySeasons = computed(() => new Set(groups.value.map((x) => x.seasonId)).size > 1)
// 조 이름: "인성 A1 조"
const groupName = (x) => `${String(x.interviewTypeName || '').replace(/ 면접$/, '')} ${x.groupCode} 조`.trim()

const today = todayYmd()
const dayLabel = (d) => (d ? md(`${d}T00:00:00`) : '날짜 없음')
const isPast = (g) => !!g.date && g.date < today
const isToday = (g) => g.date === today

async function load() {
  loading.value = true
  failed.value = false
  try {
    groups.value = (await myApi.newGradGroups()).items
    // 처음에는 오늘이나 가장 가까운 앞날의 조를 고른다. 모두 지났으면 마지막 조
    const next = groups.value.find((g) => !isPast(g)) || groups.value[groups.value.length - 1]
    picked.value = next ? keyOf(next) : null
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const g = computed(() => groups.value.find((x) => keyOf(x) === picked.value) || null)
const stats = computed(() => [
  { label: '면접일', value: `${new Set(groups.value.map((x) => x.date)).size}일` },
  { label: '맡은 조', value: `${groups.value.length}개` },
  { label: '지원자', value: `${groups.value.reduce((n, x) => n + x.applicants.length, 0)}명` },
])
// 맨 위 카드의 작은 제목: 오늘 / 다음 면접일 / 지난 면접일
const when = (x) => (isToday(x) ? '오늘 면접' : isPast(x) ? '지난 면접일' : '다음 면접일')
// 면접일까지 남은 날: '내일', '4일 뒤', '2일 전'. 오늘이거나 날짜가 없으면 빈 글
function away(x) {
  if (!x.date || isToday(x)) return ''
  const days = Math.round((new Date(`${x.date}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000)
  return days === 1 ? '내일' : days > 0 ? `${days}일 뒤` : days === -1 ? '어제' : `${-days}일 전`
}
const open = (applicantNo) => router.push({ name: 'group-room', params: { season: g.value.seasonId, kind: g.value.interviewType, code: g.value.groupCode }, query: applicantNo ? { applicant: applicantNo } : {} })
</script>

<template>
  <div class="space-y-6">
    <header class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p class="text-[0.9rem] font-medium text-sub">{{ md(new Date().toISOString()) }}</p>
        <h1 class="h-page">{{ auth.user?.name }}님의 신입 면접</h1>
      </div>
      <!-- 숫자는 한 줄로 낮춘다. 이 화면에서 가장 큰 글자는 아래의 면접일이다 -->
      <dl v-if="groups.length" class="flex">
        <div v-for="s in stats" :key="s.label" class="flex items-baseline gap-1.5 border-l border-line px-4 first:border-0 first:pl-0 last:pr-0">
          <dt class="text-[0.86rem] text-sub">{{ s.label }}</dt>
          <dd class="text-[1.05rem] font-bold tabular-nums">{{ s.value }}</dd>
        </div>
      </dl>
    </header>

    <div v-if="loading" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <section v-else-if="failed" class="card">
      <LoadFailed title="맡은 신입 면접을 불러오지 못했습니다" @retry="load" />
    </section>
    <section v-else-if="!groups.length" class="card">
      <EmptyState title="맡은 신입 면접이 없습니다" hint="관리자가 신입 면접 일정 파일을 올리면, 내가 평가위원으로 들어 있는 조가 여기에 보입니다.">
        <template #icon><CalendarClock :size="22" /></template>
      </EmptyState>
    </section>

    <template v-else-if="g">
      <!-- 고른 조: 면접일을 가장 크게. 오늘이면 왼쪽 세로선이 파랗다 -->
      <section class="border-y border-line py-5">
        <div class="flex flex-wrap items-center gap-x-8 gap-y-4 border-l-2 pl-5" :class="isToday(g) ? 'border-brand' : 'border-line'">
          <div class="min-w-[190px]">
            <p class="text-[2.6rem] font-bold leading-none tabular-nums tracking-[-0.04em]" :class="isPast(g) ? 'text-faint' : ''">{{ dayLabel(g.date) }}</p>
            <p class="mt-2 text-[0.95rem] font-semibold" :class="isPast(g) ? 'text-faint' : 'text-brand'">{{ when(g) }}<template v-if="away(g)"> · {{ away(g) }}</template></p>
          </div>
          <div class="min-w-0 flex-1">
            <p class="truncate text-[1.45rem] font-bold leading-tight tracking-tight">{{ groupName(g) }}</p>
            <p v-if="manySeasons" class="truncate text-[0.86rem] text-faint">{{ g.seasonName }}</p>
            <p class="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[0.9rem] text-sub">
              <span class="tabular-nums">지원자 {{ g.applicants.length }}명</span>
              <span class="flex min-w-0 items-center gap-1.5"><Users :size="15" class="shrink-0 text-faint" /><span class="truncate">면접위원 {{ g.interviewers.map((x) => x.name).join(', ') }}</span></span>
            </p>
          </div>
          <button class="btn btn-primary btn-lg" :disabled="!g.applicants.length" @click="open()"><DoorOpen :size="18" />조 면접 입장</button>
        </div>
      </section>

      <div class="grid gap-6 lg:grid-cols-[1fr_340px]">
        <!-- 그 조의 지원자(순번대로) -->
        <section>
          <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">{{ groupName(g) }} 지원자 <span class="ml-1 text-[0.84rem] font-medium text-faint">순번대로</span></h2>
            <span class="text-[0.86rem] tabular-nums text-faint">{{ g.applicants.length }}명</span>
          </header>
          <EmptyState v-if="!g.applicants.length" title="이 조에 지원자가 없습니다" hint="관리자가 올린 지원자 일정 파일에 이 조의 지원자가 없습니다.">
            <template #icon><Users :size="22" /></template>
          </EmptyState>
          <ol v-else>
            <li v-for="a in g.applicants" :key="a.applicantNo">
              <button class="row-line flex w-full items-center gap-4 px-2 py-3 text-left" @click="open(a.applicantNo)">
                <span class="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sunken text-[0.9rem] font-bold tabular-nums text-sub">{{ a.order }}</span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-semibold">{{ a.name }} <span class="text-[0.84rem] font-normal tabular-nums text-faint">{{ a.applicantNo }}</span></span>
                  <span class="block truncate text-[0.84rem] text-faint">{{ a.jobCategory }} · {{ a.majorField }} · {{ a.applyDivision }}</span>
                </span>
                <span class="flex w-[104px] items-center justify-end gap-1 text-[0.88rem] font-semibold text-brand">질문 보기<ArrowRight :size="15" /></span>
              </button>
            </li>
          </ol>
          <p class="px-2 pt-3 text-[0.8rem] leading-snug text-faint">신입 면접은 조 단위로 진행합니다. 순번대로 면접을 보고, 평가는 이 시스템에 입력하지 않습니다.</p>
        </section>

        <!-- 내 면접일: 조를 고른다. 고른 조는 왼쪽 세로선으로 표시한다 -->
        <section>
          <header class="flex items-center justify-between border-b border-line px-2 pb-2.5">
            <h2 class="h-sec">내 면접일</h2>
            <span class="text-[0.86rem] tabular-nums text-faint">{{ groups.length }}개 조</span>
          </header>
          <ul>
            <li v-for="x in groups" :key="keyOf(x)">
              <button
                class="flex w-full items-center gap-3 border-b border-l-2 border-b-line py-2.5 pl-3 pr-2 text-left"
                :class="keyOf(x) === picked ? 'border-l-brand bg-brand-soft/40' : 'border-l-transparent hover:bg-sunken/70'"
                :aria-current="keyOf(x) === picked ? 'true' : undefined"
                @click="picked = keyOf(x)"
              >
                <span class="min-w-0 flex-1" :class="isPast(x) ? 'opacity-60' : ''">
                  <span class="block truncate text-[1.02rem] font-bold tabular-nums tracking-tight">{{ dayLabel(x.date) }}</span>
                  <span class="block text-[0.82rem]" :class="isToday(x) ? 'font-semibold text-brand' : 'text-faint'">{{ isToday(x) ? '오늘' : away(x) || '날짜 없음' }} · 지원자 {{ x.applicants.length }}명</span>
                </span>
                <span class="text-[0.95rem] font-bold tabular-nums" :class="keyOf(x) === picked ? 'text-brand-ink' : isPast(x) ? 'text-faint' : 'text-sub'" :title="manySeasons ? x.seasonName : undefined">{{ groupName(x) }}</span>
              </button>
            </li>
          </ul>
          <p class="px-2 pt-3 text-[0.8rem] leading-snug text-faint">관리자가 올린 면접 일정 파일에서 내 사번이 들어 있는 조입니다. 지난 면접일은 흐리게 보입니다.</p>
        </section>
      </div>
    </template>
  </div>
</template>
