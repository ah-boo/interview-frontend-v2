<script setup>
// 신입 > 채용 시즌 하나: 탭 셋(지원자, 질문, 면접 일정). 탭은 주소의 ?tab= 에 남긴다(없으면 지원자. 질문은 ?tab=questions, 면접 일정은 ?tab=schedule).
// 2026-12-14 사용자 결정(목업 877e77c "지원자, 질문, 면접 일정 3개의 탭으로 나누는게 사용자 입장에서는 깔끔할꺼 같아"):
//   그전의 "지원자 · 질문" 탭을 둘로 나눴다. 두 탭은 같은 파일(ApplicantsTab.vue)을 view 로 나눠 그린다(목록 읽기 · 지원자 팝업이 같다).
// 탭마다 머리 오른쪽의 주요 단추가 달라서, 머리(NewGradHead)는 각 탭 파일이 그린다.
// 2026-12-03 사용자 결정: 신입은 채용 시즌(DB 표 new_grad_recruitment = 채용 마스터) 아래에 지원자 · 면접 일정 · 면접위원 매칭을 둔다.
//   신입을 누르면 채용 시즌 목록(SeasonListPage.vue)이 먼저 나오고, 시즌을 누르면 이 화면(주소 /new-grad/seasons/{시즌 번호})이 그 시즌의 것으로 열린다.
//   - 주소의 시즌 번호를 api/index.js 의 setNewGradSeason 으로 알려 두어, 두 탭이 부르는 newGradApi 가 그 시즌의 주소로 간다.
//   - 시즌을 읽은 뒤에 탭을 그린다. 시즌 · 마감 · 지우기를 provide('ngSeason') 로 탭과 머리(NewGradHead)에 준다.
//   - 다시 열기는 없다(API 명세 10.4). 시즌 번호는 글자다(NGR…).
//   - 마감한 시즌은 보기만 한다(올리기 · 고치기 · 질문 다시 만들기 단추가 꺼진다. 서버도 409 SEASON_CLOSED 로 막는다).
import { computed, provide, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { CalendarRange } from 'lucide-vue-next'
import ApplicantsTab from './ApplicantsTab.vue'
import ScheduleTab from './ScheduleTab.vue'
import ConfirmDialog from '@/components/ConfirmDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import { seasonApi, setNewGradSeason } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md } from '@/lib/format.js'

const props = defineProps({ id: { type: String, required: true } })
const route = useRoute()
const router = useRouter()
const ui = useUi()
const TAB = { applicants: ApplicantsTab, questions: ApplicantsTab, schedule: ScheduleTab }
const tab = computed(() => (Object.hasOwn(TAB, route.query.tab) ? String(route.query.tab) : 'applicants'))

const season = ref(null)
const failed = ref(null) // 읽지 못한 까닭(ApiError). 지운 시즌이면 code 가 SEASON_NOT_FOUND
const closed = computed(() => season.value?.status === 'CLOSED')
const asking = ref(null) // 'close' | 'remove'
const busy = ref(false)

async function load() {
  setNewGradSeason(props.id) // 탭이 그려지기 전에 알려 둔다
  failed.value = null
  try {
    season.value = await seasonApi.get(props.id)
  } catch (e) {
    season.value = null
    failed.value = e
    if (e.code !== 'SEASON_NOT_FOUND') ui.fail(e)
  }
}
watch(() => props.id, load, { immediate: true })

async function run() {
  const what = asking.value
  busy.value = true
  try {
    if (what === 'remove') {
      await seasonApi.remove(season.value.id)
      ui.toast(`"${season.value.name}"을 지웠습니다. 그 아래 지원자 · 면접 일정 · 질문도 함께 지웠습니다.`, 'ok')
      router.push({ name: 'newgrad' })
      return
    }
    season.value = await seasonApi.close(season.value.id)
    ui.toast(`"${season.value.name}"을 마감했습니다. 이제 보기만 할 수 있습니다.`, 'ok')
  } catch (e) {
    ui.fail(e)
    if (e.code === 'SEASON_ALREADY_CLOSED') await load()
  } finally {
    busy.value = false
    asking.value = null
  }
}
provide('ngSeason', { season, closed, ask: (what) => (asking.value = what), reload: load })
</script>

<template>
  <div v-if="failed" class="space-y-4">
    <section class="card">
      <EmptyState v-if="failed.code === 'SEASON_NOT_FOUND'" title="채용 시즌을 찾을 수 없습니다" hint="지워졌거나 주소가 잘못되었습니다. 채용 시즌 목록에서 다시 골라 주세요.">
        <template #icon><CalendarRange :size="22" /></template>
        <button type="button" class="btn btn-primary" @click="router.push({ name: 'newgrad' })">채용 시즌 목록</button>
      </EmptyState>
      <LoadFailed v-else title="채용 시즌을 불러오지 못했습니다" @retry="load" />
    </section>
  </div>
  <div v-else-if="!season" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>
  <template v-else>
    <component :is="TAB[tab]" :key="`${season.id}:${tab}`" v-bind="tab === 'questions' ? { view: 'questions' } : {}" />

    <ConfirmDialog v-if="asking === 'close'" title="채용 시즌을 마감할까요?" confirm-label="마감" :busy="busy" @confirm="run" @cancel="asking = null">
      <p><b class="text-ink">{{ season.name }}</b>을 마감하면 보기만 할 수 있습니다. 지원자 파일 · 일정 파일 올리기, 조 고치기, 질문 다시 만들기가 막힙니다. 면접위원은 권한이 끝나는 날까지 자기 조를 볼 수 있습니다.</p>
      <p v-if="season.upcomingApplicants" class="border-l-2 border-warn pl-3 font-medium text-warn">아직 면접이 남은 지원자가 {{ season.upcomingApplicants }}명 있습니다(마지막 면접일 {{ md(`${season.lastDate}T00:00:00`) }}).</p>
      <p class="font-medium text-ink">마감한 시즌은 다시 열 수 없습니다.</p>
      <p><template v-if="season.interviewEndDate">마감하지 않아도 면접 종료일({{ md(`${season.interviewEndDate}T00:00:00`) }}) 다음 날 자동으로 마감됩니다. 면접 종료일 + 30일이 지나면 시즌이 저절로 지워집니다.</template><template v-else>면접 일정이 없어 마감한 날 + 30일이 지나면 시즌이 저절로 지워집니다.</template></p>
    </ConfirmDialog>
    <ConfirmDialog v-if="asking === 'remove'" title="채용 시즌을 지울까요?" confirm-label="지우기" danger :busy="busy" @confirm="run" @cancel="asking = null">
      <p><b class="text-ink">{{ season.name }}</b>과 그 아래의 지원자 {{ season.applicants }}명, 면접 일정(조 {{ season.groups }}개 · 면접위원 {{ season.interviewers }}명), 질문과 사전 리포트를 함께 지웁니다. 지운 시즌은 목록과 면접위원 화면 어디에도 나오지 않고, 이 화면에서 되돌릴 수 없습니다.</p>
      <p v-if="season.upcomingApplicants" class="border-l-2 border-bad pl-3 font-medium text-bad">아직 면접이 남은 지원자가 {{ season.upcomingApplicants }}명 있습니다(마지막 면접일 {{ md(`${season.lastDate}T00:00:00`) }}). 지우면 면접위원도 이 조를 볼 수 없습니다.</p>
      <p class="text-[0.86rem] text-faint">기록은 실제로 지우지 않고 삭제 표시로 남깁니다. 면접위원이 이미 받은 권한은 만료일까지 그대로입니다.</p>
    </ConfirmDialog>
  </template>
</template>
