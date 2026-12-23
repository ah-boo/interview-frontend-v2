<script setup>
// 면접위원 > 신입: 내가 면접위원으로 들어가는 평가위원조와 그 조의 지원자를 본다. 면접위원 메뉴는 신입 · 경력 둘이다(2026-11-27 사용자 결정).
// 가져온 곳: 기존 목업(interview-mockup-2026-w53.html)의 면접관 "오늘" 화면의 구성(제목 줄의 숫자, 맨 위 "다음 면접" 카드, 왼쪽 일정 · 오른쪽 좁은 목록).
//            화면 파일은 개발팀 원본 TodayPage.vue 를 고친 것의 모양을 따라 새로 썼다(그 파일은 2026-11-27 지웠다).
// 바꾼 것(4차 미팅):
//   - 신입은 면접 한 건씩이 아니라 조 단위다. 그래서 "다음 면접" 대신 "다음 면접일"과 그날의 조, "오늘 일정" 대신 그날 조의 지원자(순번대로)를 보여 준다.
//   - 신입은 상태를 관리하지 않는다(질문 완료 · 면접 완료 없음). 평가도 없다. 지난 면접일은 흐리게만 보인다.
//   - 일정은 관리자가 올린 일정 파일(면접 종류마다 지원자 일정, 면접위원)에서 온다. 면접위원 파일의 사번이 로그인한 사람과 같은 조만 나온다.
// 2026-12-03 사용자 결정: 조는 면접 종류(인성 · 직무)마다 따로다. 같은 조 이름이라도 인성 A1과 직무 A1은 다른 조라서 조를 "면접 종류:조"로 가리고, 조 이름 앞에 면접 종류를 적는다.
// 2026-12-03 사용자 지시(한 면접위원이 같은 날 여러 조에 들 수 있어서): 오른쪽 "내 면접일"은 면접일마다 한 줄이고, 그날의 조를 모두 적는다("인성 B2 조", "직무 B8 조" …).
// 2026-12-03 사용자 지시("면접위원 신입화면이 불편하다는 말이 있어서 … 탭을 선택하면 선택한 조만 보이도록", "우리 양식에 맞춰 더 깔끔하게"):
//   - 위 박스의 조 고르기와 아래의 조별 펼치기 목록(같은 조를 두 곳에서 골랐다)을 없애고, 지원자 카드 도구 줄의 조 탭 하나로 고른다. 탭에서 고른 조의 지원자만 보인다.
//   - 관리자 목록 화면과 같은 모양으로 바꿨다: 왼쪽 카드(도구 줄: 조 탭 · 인원 → 고른 조의 면접위원 · 입장 단추 → 지원자 표, 줄 끝 화살표), 오른쪽 380px 카드 "내 면접일"(CardHead).
//   - 위 박스는 고른 면접일과 그날의 요약만 크게 보인다. "조 면접 입장"은 고른 조의 이름을 단추에 적어 카드 안으로 옮겼다.
//   - 지원자 찾기는 같은 날 사용자 지시("지원자 검색기능도빼")로 뺐다. 한 조가 다섯 명 안팎이라 탭으로 고르면 충분하다.
// 지원자 줄과 "조 준비"를 누르면 조 준비 화면(GroupPrepPage.vue)으로 간다. 조 면접(질문 창 띄우기)은 조 준비의 "조 면접 입장"으로 들어간다.
// 2026-12-03 사용자 지시("여기도 조 준비만 내버려두자"): 이 화면의 "조 면접 입장" 단추를 뺐다.
// API는 명세에 없는 제안이다(api/index.js 의 myApi.newGradGroups).
// 2026-11-29 사용자 지시: 목록을 읽지 못했으면 "맡은 신입 면접이 없습니다" 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarClock, CalendarDays, ChevronRight, DoorOpen, FileText, Users } from 'lucide-vue-next'
import CardHead from '@/components/CardHead.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import FilterTabs from '@/components/FilterTabs.vue'
import { myApi } from '@/api/index.js'
import { useAuth } from '@/stores/auth.js'
import { useUi } from '@/stores/ui.js'
import { md, todayYmd } from '@/lib/format.js'
import { dropHandedFloat } from '@/lib/floatWindow.js'
import { enterGroup, groupTo } from './useNewGradGroup.js'
import { kindRank } from '@/lib/labels.js'

const auth = useAuth()
const ui = useUi()
const router = useRouter()
const groups = ref([])
const loading = ref(true)
const failed = ref(false) // 목록을 읽지 못했다
const pickedDate = ref(null) // 보고 있는 면접일('' = 날짜 없음)
const picked = ref('') // 탭에서 고른 조(채용 시즌:면접 종류:조)

const today = todayYmd()
const dayLabel = (d) => (d ? md(`${d}T00:00:00`) : '날짜 없음')
const isPast = (d) => !!d && d < today
const isToday = (d) => d === today
// 조의 열쇠: 채용 시즌 + 면접 종류 + 조(마감하지 않은 시즌이 여럿이면 조 이름이 겹칠 수 있다)
const keyOf = (x) => `${x.seasonId}:${x.interviewType}:${x.groupCode}`
// 내 조가 둘 이상의 채용 시즌에 걸쳐 있으면 조 이름 앞에 시즌 이름을 붙인다
const manySeasons = computed(() => new Set(groups.value.map((x) => x.seasonId)).size > 1)
const short = (x) => x.interviewTypeName.replace(/\s*면접$/, '') // 기술 · 임원
const groupName = (x) => `${short(x)} ${x.groupCode} 조`
// 지원자 수는 접수번호로 한 번만 센다(한 지원자가 내 인성 조와 직무 조에 함께 들 수 있다)
const count = (list) => new Set(list.flatMap((x) => x.applicants.map((a) => a.applicantNo))).size

// 면접일마다 하나. 하루 안의 조는 채용 시즌(받은 순서)마다 직무 → 인성 순서로 늘어놓는다(2026-12-18 사용자 지시. 서버가 준 순서에 기대지 않는다)
const days = computed(() => {
  const map = new Map()
  groups.value.forEach((x) => {
    const k = x.date || ''
    if (!map.has(k)) map.set(k, [])
    map.get(k).push(x)
  })
  const seasons = [...new Set(groups.value.map((x) => x.seasonId))]
  const inOrder = (list) => [...list].sort((a, b) => seasons.indexOf(a.seasonId) - seasons.indexOf(b.seasonId) || kindRank(a.interviewType) - kindRank(b.interviewType))
  return [...map.entries()].map(([date, list]) => ({ date, groups: inOrder(list), applicants: count(list) }))
})
const day = computed(() => days.value.find((d) => d.date === pickedDate.value) || null)
const g = computed(() => day.value?.groups.find((x) => keyOf(x) === picked.value) || null)
// 조 탭: "인성 B2 조"(채용 시즌이 여럿이면 앞에 시즌 이름)
const tabs = computed(() => (day.value?.groups || []).map((x) => ({ value: keyOf(x), label: manySeasons.value ? `${x.seasonName} · ${groupName(x)}` : groupName(x) })))

/** 탭을 고른다 */
function pickTab(k) {
  picked.value = k
}
/** 날을 고른다: 그날의 첫 조를 고른다 */
function pickDay(date) {
  pickedDate.value = date
  const first = days.value.find((d) => d.date === date)?.groups[0]
  pickTab(first ? keyOf(first) : '')
}

const list = computed(() => g.value?.applicants || [])

async function load() {
  loading.value = true
  failed.value = false
  try {
    groups.value = (await myApi.newGradGroups()).items
    // 처음에는 오늘이나 가장 가까운 앞날을 고른다. 모두 지났으면 마지막 면접일
    const next = days.value.find((d) => !isPast(d.date)) || days.value[days.value.length - 1]
    if (next) pickDay(next.date)
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

// 큰 날짜 아래의 작은 제목: 오늘 면접 / 다음 면접일 / 지난 면접일
const when = (d) => (isToday(d) ? '오늘 면접' : isPast(d) ? '지난 면접일' : '다음 면접일')
// 면접일까지 남은 날: '내일', '4일 뒤', '2일 전'. 오늘이거나 날짜가 없으면 빈 글
function away(d) {
  if (!d || isToday(d)) return ''
  const n = Math.round((new Date(`${d}T00:00:00`) - new Date(`${today}T00:00:00`)) / 86400000)
  return n === 1 ? '내일' : n > 0 ? `${n}일 뒤` : n === -1 ? '어제' : `${-n}일 전`
}
// 지원자 줄 → 조 준비(그 지원자를 고른 채), "(조) 면접 입장" → 조 면접(첫 번째 지원자부터). 2026-12-03 준비와 면접을 나눴다
// 조 준비(면접 전): 지원자를 주면 그 지원자부터, 안 주면 첫 번째 지원자부터. 조 면접(면접 중)은 첫 번째 지원자부터.
// 2026-12-03 디자인 점검으로 "조 준비" · "조 면접 입장" 두 단추를 두었다가, 같은 날 사용자 지시로 "조 준비"만 남겼다
// 2026-12-20 사용자 지시("당일에만 팝업 띄우고 화면은 하나로 합쳐줘"): 조 준비 · 조 면접을 한 화면(GroupRoomPage.vue)으로 합쳤다.
//   오늘 조는 단추가 "조 면접 입장"(파란 단추)이고 누른 자리에서 질문 창을 띄워 들어간다. 다른 날은 "조 준비"(지난 조는 "조 면접 보기")이고 팝업 없이 들어간다.
//   지원자 줄은 언제나 팝업 없이 그 지원자부터 본다(경력과 같은 규칙: 파란 입장 단추만 질문 창을 띄운다).
const openGroup = (x, applicantNo) => router.push(groupTo(x, applicantNo))
const enter = (x) => enterGroup(router, ui, x)
onBeforeUnmount(() => dropHandedFloat()) // 조 화면으로 가지 못했으면 맡겨 둔 빈 창을 닫는다
</script>

<template>
  <div class="space-y-5">
    <!-- 2026-12-03 디자인 점검: 같은 값을 여러 번 적지 않는다. 제목 위의 오늘 날짜(아래 큰 날짜와 겹침)와 제목 줄의 숫자(오른쪽 "내 면접일" 머리와 겹침)를 뺐다 -->
    <header>
      <h1 class="h-page">{{ auth.user?.name }}님의 신입 면접</h1>
    </header>

    <div v-if="loading" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
    <section v-else-if="failed" class="card">
      <LoadFailed title="맡은 신입 면접을 불러오지 못했습니다" @retry="load" />
    </section>
    <section v-else-if="!groups.length" class="card">
      <EmptyState title="맡은 신입 면접이 없습니다" hint="관리자가 신입 면접 일정 파일을 올리면, 내가 면접위원으로 들어 있는 조가 여기에 보입니다.">
        <template #icon><CalendarClock :size="22" /></template>
      </EmptyState>
    </section>

    <template v-else-if="day">
      <!-- 고른 면접일: 날짜를 가장 크게, 옆에 그날의 요약. 오늘이면 왼쪽 세로선이 파랗다 -->
      <section class="flex flex-wrap items-center gap-x-8 gap-y-2 border-l-2 py-1 pl-5" :class="isToday(day.date) ? 'border-brand' : 'border-line'">
        <p class="text-[2.4rem] font-bold leading-none tabular-nums tracking-[-0.04em]" :class="isPast(day.date) ? 'text-faint' : ''">{{ dayLabel(day.date) }}</p>
        <div>
          <p class="text-[0.95rem] font-semibold" :class="isPast(day.date) ? 'text-faint' : 'text-brand'">{{ when(day.date) }}<template v-if="away(day.date)"> · {{ away(day.date) }}</template></p>
          <p class="mt-0.5 text-[0.9rem] tabular-nums text-sub">조 {{ day.groups.length }}개 · 지원자 {{ day.applicants }}명</p>
        </div>
      </section>

      <div class="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_380px]">
        <!-- 고른 조의 지원자: 조 탭에서 고른 조만 보인다 -->
        <section class="card min-w-0">
          <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
            <FilterTabs :model-value="picked" :options="tabs" label="그날의 조" class="!ml-0 !border-l-0 !pl-0" @update:model-value="pickTab" />
            <span class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ list.length }}명</span>
          </div>

          <template v-if="g">
            <!-- 고른 조: 면접위원과 입장 단추 -->
            <div class="flex flex-wrap items-center gap-x-4 gap-y-2 border-b border-line bg-sunken/50 px-4 py-3">
              <div class="min-w-0 flex-1">
                <p class="text-[1.02rem] font-bold tabular-nums"><template v-if="manySeasons">{{ g.seasonName }} · </template>{{ g.interviewTypeName }} {{ g.groupCode }} 조</p>
                <p class="mt-0.5 flex min-w-0 items-center gap-1.5 text-[0.86rem] text-sub"><Users :size="15" class="shrink-0 text-faint" /><span class="truncate">면접위원 {{ g.interviewers.map((m) => m.name).join(', ') }}</span></p>
              </div>
              <div class="flex flex-wrap items-center gap-2">
                <button v-if="isToday(g.date)" class="btn btn-primary" :disabled="!g.applicants.length" :title="`질문 창을 띄우고 ${groupName(g)} 면접 화면으로 들어갑니다`" @click="enter(g)"><DoorOpen :size="16" />조 면접 입장</button>
                <button v-else class="btn" :disabled="!g.applicants.length" :title="isPast(g.date) ? '면접일이 지난 조의 사전 리포트와 질문을 봅니다' : `${groupName(g)}의 사전 리포트와 질문을 면접 전에 읽어 둡니다`" @click="openGroup(g)"><FileText :size="16" />{{ isPast(g.date) ? '조 면접 보기' : '조 준비' }}</button>
              </div>
            </div>

            <table v-if="list.length" class="w-full">
              <thead>
                <tr class="border-b border-line">
                  <th class="th w-[64px] whitespace-nowrap pl-4">순번</th>
                  <th class="th w-[200px] whitespace-nowrap">지원자</th>
                  <th class="th whitespace-nowrap">지원 직군 · 전공 · 지원부문</th>
                  <th class="th w-9" />
                </tr>
              </thead>
              <tbody>
                <tr v-for="a in list" :key="a.applicantNo" class="row-line cursor-pointer" tabindex="0" title="눌러서 이 지원자의 사전 리포트와 질문 보기" @click="openGroup(g, a.applicantNo)" @keydown.enter="openGroup(g, a.applicantNo)" @keydown.space.prevent="openGroup(g, a.applicantNo)">
                  <td class="td pl-4"><span class="flex h-7 w-7 items-center justify-center rounded-md bg-sunken text-[0.86rem] font-bold tabular-nums text-sub">{{ a.order }}</span></td>
                  <td class="td">
                    <span class="block truncate font-semibold">{{ a.name }}</span>
                    <span class="block text-[0.84rem] tabular-nums text-faint">{{ a.applicantNo }}</span>
                  </td>
                  <td class="td"><span class="block max-w-[420px] truncate text-[0.9rem] text-sub" :title="`${a.jobCategory} · ${a.majorField} · ${a.applyDivision}`">{{ a.jobCategory }} · {{ a.majorField }} · {{ a.applyDivision }}</span></td>
                  <td class="td text-faint"><ChevronRight :size="17" /></td>
                </tr>
              </tbody>
            </table>
            <EmptyState v-else title="이 조에 지원자가 없습니다" hint="관리자가 올린 지원자 일정 파일에 이 조의 지원자가 없습니다.">
              <template #icon><Users :size="22" /></template>
            </EmptyState>
          </template>
          <p class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">탭에서 조를 고르면 그 조의 지원자만 순번대로 보입니다. 면접 당일에는 ‘조 면접 입장’을 누르면 질문 창이 뜨고 조 면접 화면이 열립니다. ‘조 준비’나 지원자를 누르면 질문 창 없이 사전 리포트와 질문을 봅니다. 신입 면접은 조 단위로 진행하고, 평가는 이 시스템에 입력하지 않습니다.</p>
        </section>

        <!-- 내 면접일: 면접일마다 한 줄, 그날의 조를 모두 적는다. 고른 날은 왼쪽 세로선으로 표시한다 -->
        <section class="card">
          <CardHead :icon="CalendarDays" title="내 면접일"><span class="text-[0.86rem] tabular-nums text-faint">{{ days.length }}일 · 조 {{ groups.length }}개</span></CardHead>
          <ul>
            <li v-for="d in days" :key="d.date || 'none'" class="border-b border-line last:border-0">
              <button
                class="flex w-full items-start gap-3 border-l-2 py-2.5 pl-3.5 pr-4 text-left"
                :class="d.date === pickedDate ? 'border-l-brand bg-brand-soft/40' : 'border-l-transparent hover:bg-sunken/70'"
                :aria-current="d.date === pickedDate ? 'true' : undefined"
                @click="pickDay(d.date)"
              >
                <span class="min-w-0 flex-1" :class="isPast(d.date) ? 'opacity-60' : ''">
                  <span class="block truncate text-[1rem] font-bold tabular-nums tracking-tight">{{ dayLabel(d.date) }}</span>
                  <span class="block text-[0.82rem] tabular-nums" :class="isToday(d.date) ? 'font-semibold text-brand' : 'text-faint'">{{ isToday(d.date) ? '오늘' : away(d.date) || '날짜 없음' }} · 지원자 {{ d.applicants }}명</span>
                </span>
                <span class="shrink-0 text-right" :class="isPast(d.date) ? 'opacity-60' : ''">
                  <span v-for="x in d.groups" :key="keyOf(x)" class="block whitespace-nowrap leading-snug tabular-nums">
                    <span class="text-[0.78rem] text-faint">{{ short(x) }}</span>
                    <span class="ml-1 text-[0.9rem] font-bold" :class="d.date === pickedDate && keyOf(x) === picked ? 'text-brand-ink' : 'text-sub'">{{ x.groupCode }} 조</span>
                  </span>
                </span>
              </button>
            </li>
          </ul>
          <p class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">관리자가 올린 면접 일정 파일에서 내 Knox ID 가 들어 있는 조를 면접일마다 묶었습니다. 지난 면접일은 흐리게 보입니다.</p>
        </section>
      </div>
    </template>
  </div>
</template>
