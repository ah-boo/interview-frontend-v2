<script setup>
// 시스템 관리 > 시스템 상태(합친 안): '시스템 상태' 탭과 'AI 모델' 탭을 한 화면에 합친 **제안**이다(2026-12-07 사용자 지시). 비교하려고 두 탭은 그대로 두고 이 탭을 옆에 더했다.
//   정해지면: 이 파일을 SystemStatusTab.vue 로 삼고 ModelsTab.vue 와 탭 줄의 'AI 모델' · '시스템 상태(합친 안)'을 정리한다.
//   SystemStatusTab.vue 와 다른 곳은 'AI 모델' 구역과 그 값을 읽는 부분뿐이다(나머지는 그대로 옮겼다).
// 아래는 SystemStatusTab.vue 의 머리말이다. 서비스 연결 상태, 지금 요청하면 기다리는 시간, 일별 면접 세션, 분석 작업 대기열.
// 위쪽 줄의 상태 단추(components/SystemStatusChip.vue)는 앞의 두 가지를 모든 사용자에게 보여 준다.
// 가져온 곳: 개발팀 interview-frontend 의 features/admin/SystemStatusPage.vue(기존 목업의 /admin/system 과 같은 화면).
// 바꾼 것: 머리를 AdminHead 로, 카드 머리를 CardHead 로 바꿈. "AI 참고 평가" 줄을 뺌(4차 미팅: 평가 기능 제외. 견본 데이터에서 뺐다).
//          "보고서" → "리포트", "면접관" → "면접위원".
// [디자인 시안 2026-11-29] 맨 위에 "지금 문제가 있는가"를 두었다: 멈춤 · 지연 · 평소보다 긴 기다림이 있으면 크게(왼쪽 세로선, 무엇이 왜인지 한 줄씩), 정상이면 조용한 한 줄. 카드는 선과 여백으로 나눈 구역으로 바꾸고 대기열을 1366px 에서도 옆에 두었다. 동작과 데이터는 그대로다.
// API 명세 2.13(api/index.js 의 systemApi).
// 2026-11-29 사용자 지시: (1) 상태를 읽지 못했으면 뼈대가 끝없이 도는 대신 읽지 못했다는 것과 "다시 읽기"를 보여 준다.
//   (2) 분석 작업 대기열의 대기 수는 0이 아니면 주황색이다(시안이 뺀 색을 되돌렸다. 2026-11-27 결정).
// [2026-11-29 사용자 지시] "저녁 자동 생성" 칸: 신입의 질문을 밤에 만드는 일이 켜져 있는지, 지난(또는 이번) 시간대에 몇 건을 만들었고 몇 건이 남았는지.
//   예약해 둔 "모두 다시 만들기"도 여기에 같이 보인다. 이 칸은 1분마다 다시 읽는다(남은 수를 세는 일이 가볍지 않다).
import { computed, onMounted, ref } from 'vue'
import { TriangleAlert } from 'lucide-vue-next'
import AdminHead from './AdminHead.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import SystemStatusPanel from '@/components/SystemStatusPanel.vue'
import { modelApi, newGradApi, seasonApi, systemApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'
import { MODEL_SLOT, SYSTEM_STATUS, labelOf } from '@/lib/labels.js'
import { hm, mdhm } from '@/lib/format.js'

const ui = useUi()
const status = ref(null)
// 연결은 "정상"이어도 붙어 있는 것이 가짜 모델일 수 있다(개발용). AI 모델 탭이 읽는 값(GET /admin/models)으로 알린다.
// 이 값을 읽지 못해도 상태 화면은 그대로 보여 준다
// 2026-12-07 사용자 지시: AI 모델 탭을 이 화면에 합친다(두 탭이 서로를 가리키고 있다). 모델마다 그 모델을 쓰는 일을 모두 적는다(lib/labels.js 의 MODEL_SLOT.uses)
const models = ref(null) // { checkedAt, agentStatus, items[{ role, kind, model, impl, fake, status }] } | null(읽지 못함)
const modelItems = computed(() => models.value?.items || [])
const fakeModels = computed(() => modelItems.value.some((x) => x.fake))
const failed = ref(false) // 상태를 읽지 못했다(10초마다 다시 읽다가 읽히면 풀린다)
async function load() {
  status.value = await systemApi.status()
  failed.value = false
  models.value = await modelApi.get().catch(() => null)
}
const read = () =>
  load().catch((e) => {
    failed.value = true
    ui.fail(e)
  })
onMounted(read)
usePolling(load, { interval: 10000 })

// ---- 저녁 자동 생성: 이 칸을 읽지 못해도 나머지 화면은 그대로 보여 준다 ----
const night = ref(null)
const plans = ref([]) // 예약해 둔 "모두 다시 만들기": 마감하지 않은 시즌마다 하나까지 [{ seasonId, seasonName, startAt, requestedBy }]
const plansFailed = ref(false) // 시즌 목록이나 어느 시즌의 예약을 읽지 못했다("예약 없음"과 가른다)
// 예약은 시즌마다 있다. 이 화면은 시즌 화면이 아니므로 시즌 목록에서 마감하지 않은 시즌을 읽어 시즌마다 묻는다.
// 읽지 못한 시즌은 빼고, 하나라도 읽지 못했으면 그렇다고 알린다
async function loadPlans() {
  let failed = false
  const seasons = await seasonApi.list().then((r) => (r.items || []).filter((s) => s.status !== 'CLOSED'), () => ((failed = true), []))
  const found = await Promise.all(seasons.map((s) => newGradApi.regeneratePlanOf(s.id).then((p) => (p?.startAt ? { seasonId: s.id, seasonName: s.name, ...p } : null), () => ((failed = true), null))))
  plansFailed.value = failed
  return found.filter(Boolean).sort((a, b) => String(a.startAt).localeCompare(String(b.startAt)))
}
const nightFailed = ref(false)
async function loadNight() {
  try {
    const [n, p] = await Promise.all([systemApi.nightBatch(), loadPlans()])
    night.value = n
    plans.value = p
    nightFailed.value = false
  } catch {
    nightFailed.value = true
  }
}
onMounted(loadNight)
usePolling(loadNight, { interval: 60000 })
// 지금 무엇을 하고 있는가를 한 낱말로
const nightState = computed(() => {
  const n = night.value
  if (!n) return null
  if (!n.enabled) return { label: '꺼짐', tone: 'neutral', note: '저녁 자동 생성이 꺼져 있습니다. 질문은 화면의 "다시 만들기"로만 만들어집니다.' }
  if (n.pausedAfterFailure) return { label: '잠시 멈춤', tone: 'warn', note: '방금 만든 것이 실패해 잠시 쉬고 있습니다. AI 모델의 상태를 확인해 주세요.' }
  if (n.inWindow) return n.pending || n.active ? { label: '만드는 중', tone: 'brand', note: '' } : { label: '다 만듦', tone: 'ok', note: '' }
  return { label: '기다리는 중', tone: 'neutral', note: '' }
})

// ---- 맨 위의 한 줄: 지금 문제가 있는가(이미 읽은 값으로 센다) ----
const services = computed(() => status.value?.services || [])
const down = computed(() => services.value.filter((s) => s.status === 'DOWN'))
const slow = computed(() => services.value.filter((s) => s.status === 'DEGRADED'))
// 멈춘 것이 위
const troubled = computed(() => [...down.value, ...slow.value])
// 평소의 1.5배를 넘게 기다리는 작업(SystemStatusPanel 이 색을 바꾸는 기준과 같다)
const slowWaits = computed(() => (status.value?.waits || []).filter((w) => w.seconds > w.usual * 1.5))
const headline = computed(() => {
  if (down.value.length) return `멈춘 서비스 ${down.value.length}개${slow.value.length ? ` · 지연 ${slow.value.length}개` : ''}`
  if (slow.value.length) return `지연되는 서비스 ${slow.value.length}개`
  return '기다리는 시간이 평소보다 깁니다'
})
const secs = (s) => (s >= 60 ? `${Math.floor(s / 60)}분${s % 60 ? ` ${s % 60}초` : ''}` : `${s}초`)

// 일별 면접 세션 막대: 가장 많은 날을 가득 찬 높이로 삼는다
const days = computed(() => status.value?.dailySessions || [])
const maxCount = computed(() => Math.max(1, ...days.value.map((d) => d.count)))
const total = computed(() => days.value.reduce((n, d) => n + d.count, 0))
const md = (iso) => {
  const [, m, d] = iso.split('-')
  return `${Number(m)}/${Number(d)}`
}
</script>

<template>
  <div class="space-y-5">
    <AdminHead tab="overview" />

    <section v-if="failed && !status" class="card"><LoadFailed title="시스템 상태를 불러오지 못했습니다" hint="10초마다 다시 읽습니다. 바로 읽으려면 다시 읽기를 눌러 주세요." @retry="read" /></section>
    <div v-else-if="!status" class="space-y-2"><div v-for="n in 4" :key="n" class="h-16 animate-pulse rounded-md bg-sunken" /></div>
    <template v-else>
      <!-- 지금 문제가 있는가: 문제가 있을 때만 크게, 정상이면 조용한 한 줄 -->
      <section v-if="troubled.length || slowWaits.length" class="border-y border-line py-4" role="status">
        <div class="border-l-2 pl-5" :class="down.length ? 'border-bad' : 'border-warn'">
          <p class="text-[1.45rem] font-bold leading-tight tracking-[-0.02em]" :class="down.length ? 'text-bad' : 'text-warn'">{{ headline }}</p>
          <ul class="mt-2 space-y-1.5">
            <li v-for="s in troubled" :key="s.key" class="flex flex-wrap items-baseline gap-x-2 text-[0.93rem]">
              <StatusBadge :map="SYSTEM_STATUS" :value="s.status" class="self-center" />
              <b class="font-semibold">{{ s.name }}</b>
              <span class="text-faint">{{ s.detail }}</span>
              <span v-if="s.note" class="text-sub">{{ s.note }}</span>
            </li>
            <li v-for="w in slowWaits" :key="w.key" class="flex flex-wrap items-baseline gap-x-2 text-[0.93rem]">
              <span class="badge tone-warn self-center">기다림</span>
              <b class="font-semibold">{{ w.label }}</b>
              <span class="tabular-nums text-warn">약 {{ secs(w.seconds) }}</span>
              <span class="tabular-nums text-faint">평소 {{ secs(w.usual) }}</span>
            </li>
          </ul>
          <p class="mt-2 text-[0.82rem] tabular-nums text-faint">{{ hm(status.checkedAt) }} 확인 · 10초마다 다시 읽습니다</p>
        </div>
      </section>
      <p v-else class="flex flex-wrap items-center gap-x-2 text-[0.93rem] text-sub" role="status">
        <span class="badge tone-ok">정상</span>
        <span>서비스 {{ services.length }}개가 모두 정상이고, 기다리는 시간도 평소와 같습니다.</span>
        <span class="text-[0.82rem] tabular-nums text-faint">{{ hm(status.checkedAt) }} 확인 · 10초마다 다시 읽습니다</span>
      </p>
      <p v-if="fakeModels" class="flex max-w-[90ch] gap-2 border-l-2 border-warn pl-3.5 text-[0.86rem] leading-snug text-warn" role="status">
        <TriangleAlert :size="15" class="mt-0.5 shrink-0" />
        <span>지금 붙어 있는 AI 모델은 가짜 모델입니다(개발용). 아래의 "정상"은 연결이 된다는 뜻이고, 질문 · 받아쓰기 · 리포트의 내용은 실제 모델의 결과가 아닙니다. 어떤 모델인지는 아래 ‘AI 모델’에 있습니다.</span>
      </p>

    <div class="grid items-start gap-x-8 gap-y-7 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div class="min-w-0 space-y-7">
        <section>
          <h2 class="h-sec border-b border-line pb-2.5">서비스별 상태</h2>
          <div class="pt-3"><SystemStatusPanel :status="status" :columns="3" /></div>
        </section>

        <!-- AI 모델(보기 전용): 모델 자리마다 지금 붙은 모델과 그 모델을 쓰는 일 모두 -->
        <section>
          <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
            <h2 class="h-sec">AI 모델</h2>
            <span class="text-[0.82rem] text-faint">보기 전용 · Agent 의 설정 파일에서 정하고, Agent 를 다시 띄워야 바뀝니다</span>
          </header>
          <p v-if="!models" class="pt-3 text-[0.9rem] text-sub" role="status">AI 모델 정보를 읽지 못했습니다. 10초 뒤에 다시 읽습니다.</p>
          <p v-else-if="models.agentStatus === 'DOWN'" class="pt-3 text-[0.9rem] text-sub">Agent 에 연결할 수 없어 모델 정보를 읽지 못했습니다. 위의 서비스별 상태에서 Agent 를 확인해 주세요.</p>
          <p v-else-if="!modelItems.length" class="pt-3 text-[0.9rem] text-sub">Agent 가 모델 정보를 주지 않았습니다. Agent 가 이 기능이 들어가기 전의 것이면 모델 정보가 오지 않습니다.</p>
          <table v-else class="w-full">
            <thead>
              <tr class="border-b border-line">
                <th class="th w-[168px] whitespace-nowrap pl-0">모델 자리</th>
                <th class="th w-[200px] whitespace-nowrap">지금 붙은 모델</th>
                <th class="th w-[80px] whitespace-nowrap">상태</th>
                <th class="th whitespace-nowrap pr-0">이 모델을 쓰는 일</th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="m in modelItems" :key="m.role" class="border-b border-line align-top">
                <td class="td pl-0">
                  <span class="block font-semibold">{{ labelOf(MODEL_SLOT, m.role) }}</span>
                  <span class="block text-[0.8rem] text-faint">{{ MODEL_SLOT[m.role]?.when }}</span>
                </td>
                <td class="td">
                  <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span class="break-all font-semibold">{{ m.model }}</span>
                    <span v-if="m.fake" class="badge tone-warn">가짜 모델</span>
                  </span>
                </td>
                <td class="td"><StatusBadge :map="SYSTEM_STATUS" :value="m.status" /></td>
                <td class="td pr-0">
                  <ul class="flex flex-wrap gap-1.5" :aria-label="`${labelOf(MODEL_SLOT, m.role)}을 쓰는 일`">
                    <li v-for="u in MODEL_SLOT[m.role]?.uses || []" :key="u" class="rounded bg-sunken px-2 py-0.5 text-[0.84rem] text-sub">{{ u }}</li>
                  </ul>
                </td>
              </tr>
            </tbody>
          </table>
          <p v-if="models && modelItems.length" class="pt-2.5 text-[0.8rem] leading-snug text-faint">모델이 지연되거나 멈추면 그 줄의 일이 함께 늦어지거나 멈춥니다. 면접위원의 말이 준비한 질문 가운데 어느 것인지 찾는 일은 지금 AI 모델 없이 글자 비교로 합니다.</p>
        </section>

        <section v-if="days.length">
          <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
            <h2 class="h-sec">일별 면접 세션</h2>
            <span class="text-[0.82rem] tabular-nums text-faint">최근 {{ days.length }}일 · 합계 {{ total }}건</span>
          </header>
          <ol class="flex h-[190px] items-end gap-3 px-2 pb-2 pt-4" aria-label="일별 면접 세션 수">
            <li v-for="(d, i) in days" :key="d.date" class="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" :title="`${md(d.date)} · ${d.count}건`">
              <span class="text-[0.84rem] font-semibold tabular-nums" :class="i === days.length - 1 ? 'text-brand' : 'text-sub'">{{ d.count }}</span>
              <span class="w-full max-w-[56px] rounded-t" :class="i === days.length - 1 ? 'bg-brand' : 'bg-line'" :style="{ height: `${Math.max(3, (d.count / maxCount) * 100)}px` }" />
              <span class="text-[0.78rem] tabular-nums" :class="i === days.length - 1 ? 'font-semibold text-ink' : 'text-faint'">{{ i === days.length - 1 ? '오늘' : md(d.date) }}</span>
            </li>
          </ol>
        </section>
      </div>

      <div class="space-y-7">
      <section>
        <h2 class="h-sec border-b border-line pb-2.5">분석 작업 대기열</h2>
        <table class="w-full">
          <thead>
            <tr class="border-b border-line"><th class="th pl-0">작업</th><th class="th w-[64px] text-right">대기</th><th class="th w-[72px] pr-0 text-right">실행 중</th></tr>
          </thead>
          <tbody>
            <tr v-for="q in status.queue" :key="q.key" class="border-b border-line">
              <td class="td pl-0">{{ q.label }}</td>
              <td class="td text-right font-semibold tabular-nums" :class="q.waiting ? 'text-warn' : 'text-faint'">{{ q.waiting }}</td>
              <td class="td pr-0 text-right tabular-nums" :class="q.running ? '' : 'text-faint'">{{ q.running }}</td>
            </tr>
          </tbody>
        </table>
        <p class="pt-2.5 text-[0.8rem] leading-snug text-faint">대기가 쌓이면 ‘지금 요청하면 기다리는 시간’이 늘어납니다. 면접위원에게는 위쪽 줄의 상태 단추로 연결 상태와 기다리는 시간이 보입니다.</p>
      </section>
      <!-- 저녁 자동 생성: 신입의 질문을 밤에 만드는 일의 상태 -->
      <section v-if="night || nightFailed">
        <header class="flex items-center justify-between gap-3 border-b border-line pb-2.5">
          <h2 class="h-sec">저녁 자동 생성</h2>
          <span v-if="nightState" class="badge" :class="`tone-${nightState.tone}`">{{ nightState.label }}</span>
        </header>
        <p v-if="nightFailed && !night" class="pt-3 text-[0.88rem] text-sub" role="alert">저녁 자동 생성의 상태를 읽지 못했습니다. 잠시 뒤에 다시 읽습니다.</p>
        <template v-else>
          <dl class="divide-y divide-line">
            <div class="flex items-baseline justify-between gap-3 py-2">
              <dt class="text-[0.9rem] text-sub">도는 시간</dt>
              <dd class="text-[0.93rem] font-semibold tabular-nums">{{ night.start }} ~ {{ night.end }}<span class="ml-1.5 font-normal text-faint">동시에 {{ night.parallel }}개</span></dd>
            </div>
            <div class="flex items-baseline justify-between gap-3 py-2">
              <dt class="text-[0.9rem] text-sub">아직 만들지 않은 질문</dt>
              <dd class="text-[0.93rem] font-semibold tabular-nums" :class="night.pending ? '' : 'text-faint'">{{ night.pending }}건</dd>
            </div>
            <div class="flex items-baseline justify-between gap-3 py-2">
              <dt class="text-[0.9rem] text-sub">{{ night.inWindow ? '오늘 밤' : '지난밤' }} 만든 것</dt>
              <dd class="text-[0.93rem] tabular-nums">
                <b class="font-semibold">{{ night.window.succeeded }}건</b>
                <span v-if="night.window.failed" class="ml-1.5 font-semibold text-bad">실패 {{ night.window.failed }}건</span>
                <span v-if="night.window.running" class="ml-1.5 text-sub">만드는 중 {{ night.window.running }}건</span>
              </dd>
            </div>
            <div v-if="plansFailed" class="flex items-baseline justify-between gap-3 py-2" role="status">
              <dt class="text-[0.9rem] text-sub">예약한 다시 만들기</dt>
              <dd class="text-[0.88rem] text-sub">일부를 읽지 못했습니다. 잠시 뒤에 다시 읽습니다.</dd>
            </div>
            <div v-for="p in plans" :key="p.seasonId" class="flex items-baseline justify-between gap-3 py-2">
              <dt class="min-w-0 truncate text-[0.9rem] text-sub" :title="p.seasonName">예약한 다시 만들기<span class="ml-1.5 text-faint">{{ p.seasonName }}</span></dt>
              <dd class="shrink-0 text-[0.93rem] font-semibold tabular-nums">{{ mdhm(p.startAt) }}부터<span v-if="p.requestedBy" class="ml-1.5 font-normal text-faint">{{ p.requestedBy }}</span></dd>
            </div>
          </dl>
          <p v-if="nightState?.note" class="mt-1 border-l-2 pl-3 text-[0.84rem] leading-snug" :class="nightState.tone === 'warn' ? 'border-warn text-warn' : 'border-line text-sub'">{{ nightState.note }}</p>
          <p class="pt-2.5 text-[0.8rem] leading-snug text-faint">{{ mdhm(night.window.from) }} ~ {{ mdhm(night.window.to) }}에 접수된 사전 리포트 작업을 센 것입니다(그 시간에 화면에서 누른 것과 경력의 것도 들어갑니다). 실패한 것은 밤에 다시 만들지 않으니 신입 > 채용 시즌 > 질문 탭에서 다시 만들어 주세요. 1분마다 다시 읽습니다.</p>
        </template>
      </section>
      </div>
    </div>
    </template>
  </div>
</template>
