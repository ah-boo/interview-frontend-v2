<script setup>
// 신입 > 채용 시즌 목록(2026-12-03 사용자 결정: 채용 마스터를 만들고 그 아래에 지원자 · 면접위원을 매칭한다).
// 신입 메뉴를 누르면 이 화면이 먼저 나온다. 줄을 누르면 그 시즌의 지원자 · 질문 / 면접 일정 화면(NewGradPage.vue, /new-grad/seasons/{번호})으로 간다.
// 모양은 기존 목록 화면(지원자 목록)과 같다: 제목 줄 오른쪽에 주요 단추, 카드 맨 위 도구 줄(검색 · 탭 · 건수), 마지막 열은 화살표.
// 정한 것(권장안 그대로. 2026-12-03 사용자 "권장안으로 개발해줘"):
//   - 마감하지 않은 시즌을 여러 개 둘 수 있다. 마감한 시즌은 보기만 한다(다시 열기는 없다. API 명세 10.4). 지우기는 삭제 표시로 남긴다(그 아래 지원자 · 일정 · 질문도 함께).
//   - 경력은 이번에 바꾸지 않는다(채용 시스템에서 자동으로 넘어온다).
// 상태는 면접 날짜로 바뀐다(서버. 2026-12-15 사용자 결정): 면접 시작일 전 면접 준비, 시작일 ~ 종료일 면접 진행, 종료일 다음 날 마감.
//   직접 마감하면 상태만 바뀌고(날짜는 그대로), 종료일 + 30일이 지나면 서버가 지운다.
//   마감한 줄의 상태 아래에 목록에 보이는 마지막 날을, 자동 마감이면 "수정" 칸의 사람 자리에 "자동 마감"을 적는다.
// 면접 기간 칸은 시즌의 면접 시작일 ~ 종료일(interviewStartDate · interviewEndDate)이다.
// 수정 칸의 사람 자리: 자동 마감이면 "자동 마감", 서버가 바꿨으면(updatedBy 가 null. 자동으로 면접 진행이 된 때 등) "자동"(2026-12-15).
// 조 · 면접위원 칸은 2026-12-15 사용자 지시로 뺐다(수는 API 에 남아 시즌 지우기 확인 창에서 쓴다).
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { CalendarRange, ChevronRight, Plus } from 'lucide-vue-next'
import SeasonCreateDialog from './SeasonCreateDialog.vue'
import EmptyState from '@/components/EmptyState.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import SearchBox from '@/components/SearchBox.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { seasonApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { md, mdhm } from '@/lib/format.js'
import { SEASON_STATUS, codeOptions } from '@/lib/labels.js'
import { useNewGradTypes } from './useNewGradTypes.js'

const ui = useUi()
const router = useRouter()
const { typeName } = useNewGradTypes()
const items = ref([])
const loaded = ref(false)
const failed = ref(false)
const q = ref('')
const status = ref('')
const creating = ref(false)
// 상태 탭: lib/labels.js 의 이름 · 순서를 따른다
const TABS = computed(() => [{ value: '', label: '전체' }, ...codeOptions(SEASON_STATUS, { keys: ['READY', 'OPEN', 'CLOSED'], keep: status.value })])

async function load() {
  try {
    items.value = (await seasonApi.list()).items
    failed.value = false
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
onMounted(load)

const shown = computed(() => {
  const k = q.value.trim().toLowerCase()
  return items.value.filter((s) => (!status.value || s.status === status.value) && (!k || s.name.toLowerCase().includes(k)))
})
const day = (d) => md(`${d}T00:00:00`)
const open = (s) => router.push({ name: 'newgrad-season', params: { id: String(s.id) } })
function created(s) {
  creating.value = false
  ui.toast(`"${s.name}"을 등록했습니다. 지원자 파일을 올려 주세요.`, 'ok')
  open(s)
}
</script>

<template>
  <div class="space-y-4">
    <div class="flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 class="h-page">신입</h1>
        <p class="text-[0.9rem] text-sub">채용 시즌마다 지원자 정보와 면접 일정을 올립니다. 시즌을 누르면 그 시즌의 지원자와 면접 일정이 나옵니다</p>
      </div>
      <button type="button" class="btn btn-primary" @click="creating = true"><Plus :size="16" />채용 시즌 등록</button>
    </div>

    <section class="card min-w-0">
      <div class="flex flex-wrap items-center gap-2 border-b border-line px-3 py-2.5">
        <!-- 상태는 고르기로(2026-12-16 사용자 요청. 지원자 · 질문 탭의 검색 줄과 같은 모양: 고르기 → 검색) -->
        <select v-model="status" class="input h-9 w-[150px] shrink-0" aria-label="상태">
          <option v-for="t in TABS" :key="t.value || 'all'" :value="t.value">{{ t.value ? t.label : '상태 전체' }}</option>
        </select>
        <SearchBox v-model="q" placeholder="채용 시즌 이름" />
        <span v-if="!failed" class="ml-auto pr-1 text-[0.88rem] tabular-nums text-faint">{{ shown.length }}개</span>
      </div>

      <LoadFailed v-if="failed" title="채용 시즌을 불러오지 못했습니다" @retry="load" />
      <div v-else-if="!loaded" class="space-y-2 p-4"><div v-for="n in 3" :key="n" class="h-12 animate-pulse rounded-md bg-sunken" /></div>
      <table v-else-if="shown.length" class="w-full">
        <thead>
          <tr class="border-b border-line">
            <th class="th whitespace-nowrap">채용 시즌</th>
            <th class="th w-[210px] whitespace-nowrap">면접 기간</th>
            <th class="th w-[100px] whitespace-nowrap">지원자</th>
            <th class="th w-[96px] whitespace-nowrap">상태</th>
            <th class="th w-[150px] whitespace-nowrap">수정</th>
            <th class="th w-9" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in shown" :key="s.id" class="row-line cursor-pointer" tabindex="0" title="눌러서 이 채용 시즌의 지원자와 면접 일정 보기" @click="open(s)" @keydown.enter="open(s)" @keydown.space.prevent="open(s)">
            <td class="td">
              <span class="block max-w-[420px] truncate font-semibold" :title="s.name">{{ s.name }}</span>
              <!-- 지원자에 든 유형들(2026-12-21: 시즌의 유형을 없앴다. 유형은 지원자마다 채용차수로 정한다. 2026-12-14 ~ 12-20 에는 시즌에 등록한 유형 하나를 보였다).
                   지원자가 없으면 비운다. 연도 · 반기는 2026-12-15 에 없앴다 -->
              <span v-if="s.applicantTypes?.length" class="block text-[0.84rem] text-faint">{{ s.applicantTypes.map(typeName).join(' · ') }}</span>
            </td>
            <td class="td whitespace-nowrap tabular-nums">
              <template v-if="s.interviewEndDate">{{ s.interviewStartDate ? day(s.interviewStartDate) : '' }} ~ {{ day(s.interviewEndDate) }}</template>
              <span v-else class="text-[0.88rem] text-faint">면접 일정 없음</span>
            </td>
            <td class="td whitespace-nowrap tabular-nums">
              <template v-if="s.applicants">{{ s.applicants }}명</template>
              <span v-else class="text-[0.88rem] text-faint">지원자 없음</span>
            </td>
            <td class="td">
              <StatusBadge :map="SEASON_STATUS" :value="s.status" />
              <span v-if="s.listUntil" class="mt-0.5 block whitespace-nowrap text-[0.78rem] tabular-nums text-faint" title="면접 종료일 + 30일이 지나면 저절로 지워집니다">{{ md(`${s.listUntil}T00:00:00`).slice(0, 5) }}까지 보임</span>
            </td>
            <td class="td whitespace-nowrap">
              <span class="block text-[0.88rem] tabular-nums">{{ mdhm(s.updatedAt) }}</span>
              <span class="block text-[0.84rem] text-faint">{{ s.autoClosed ? '자동 마감' : s.updatedBy || '자동' }}</span>
            </td>
            <td class="td text-faint"><ChevronRight :size="17" /></td>
          </tr>
        </tbody>
      </table>
      <EmptyState v-else-if="items.length" title="찾는 채용 시즌이 없습니다" hint="검색어나 상태를 바꿔 보세요." />
      <EmptyState v-else title="등록된 채용 시즌이 없습니다" hint="채용 시즌을 등록한 뒤 그 시즌의 지원자 파일과 면접 일정 파일을 올립니다.">
        <template #icon><CalendarRange :size="22" /></template>
        <button type="button" class="btn" @click="creating = true"><Plus :size="16" />채용 시즌 등록</button>
      </EmptyState>
      <p v-if="items.length" class="help-note border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">상태는 면접 날짜로 바뀝니다: 면접 시작일 전에는 면접 준비, 면접 기간에는 면접 진행, 종료일 다음 날 자동으로 마감됩니다. 마감한 시즌은 보기만 할 수 있고, 종료일 + 30일이 지나면 저절로 지워져 이 목록에 나오지 않습니다.</p>
    </section>

    <SeasonCreateDialog v-if="creating" :names="items.map((s) => s.name)" @created="created" @close="creating = false" />
  </div>
</template>
