<script setup>
// 시스템 관리 > 시스템 상태: 서비스 연결 상태, 지금 요청하면 기다리는 시간, 일별 면접 세션, 분석 작업 대기열.
// 위쪽 줄의 상태 단추(components/SystemStatusChip.vue)는 앞의 두 가지를 모든 사용자에게 보여 준다.
// 가져온 곳: 개발팀 interview-frontend 의 features/admin/SystemStatusPage.vue(기존 목업의 /admin/system 과 같은 화면).
// 바꾼 것: 머리를 AdminHead 로, 카드 머리를 CardHead 로 바꿈. "AI 참고 평가" 줄을 뺌(4차 미팅: 평가 기능 제외. 견본 데이터에서 뺐다).
//          "보고서" → "리포트", "면접관" → "면접위원".
// API 명세 2.13(api/index.js 의 systemApi).
import { computed, onMounted, ref } from 'vue'
import { BarChart3, HeartPulse, ListOrdered, TriangleAlert } from 'lucide-vue-next'
import AdminHead from './AdminHead.vue'
import CardHead from '@/components/CardHead.vue'
import SystemStatusPanel from '@/components/SystemStatusPanel.vue'
import { modelApi, systemApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { usePolling } from '@/lib/poll.js'

const ui = useUi()
const status = ref(null)
// 연결은 "정상"이어도 붙어 있는 것이 가짜 모델일 수 있다(개발용). AI 모델 탭이 읽는 값(GET /admin/models)으로 알린다.
// 이 값을 읽지 못해도 상태 화면은 그대로 보여 준다
const fakeModels = ref(false)
async function load() {
  status.value = await systemApi.status()
  fakeModels.value = await modelApi.get().then((m) => (m.items || []).some((x) => x.fake), () => false)
}
onMounted(() => load().catch((e) => ui.fail(e)))
usePolling(load, { interval: 10000 })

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
  <div class="space-y-4">
    <AdminHead tab="system" />

    <div v-if="!status" class="space-y-2"><div v-for="n in 4" :key="n" class="h-16 animate-pulse rounded-md bg-sunken" /></div>
    <div v-else class="grid items-start gap-4 min-[1400px]:grid-cols-[minmax(0,1fr)_380px]">
      <div class="min-w-0 space-y-4">
        <section class="card">
          <CardHead :icon="HeartPulse" title="지금 상태" />
          <p v-if="fakeModels" class="mx-4 mt-4 flex gap-2 rounded-md bg-warn-soft px-3 py-2 text-[0.86rem] leading-snug text-warn" role="status">
            <TriangleAlert :size="15" class="mt-0.5 shrink-0" />
            <span>지금 붙어 있는 AI 모델은 가짜 모델입니다(개발용). 아래의 "정상"은 연결이 된다는 뜻이고, 질문 · 받아쓰기 · 리포트의 내용은 실제 모델의 결과가 아닙니다. 어떤 모델인지는 AI 모델 탭에서 볼 수 있습니다.</span>
          </p>
          <div class="p-4"><SystemStatusPanel :status="status" :columns="3" /></div>
        </section>

        <section v-if="days.length" class="card">
          <CardHead :icon="BarChart3" title="일별 면접 세션"><span class="text-[0.82rem] tabular-nums text-faint">최근 {{ days.length }}일 · 합계 {{ total }}건</span></CardHead>
          <ol class="flex h-[190px] items-end gap-3 px-5 pb-3 pt-4" aria-label="일별 면접 세션 수">
            <li v-for="(d, i) in days" :key="d.date" class="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" :title="`${md(d.date)} · ${d.count}건`">
              <span class="text-[0.84rem] font-semibold tabular-nums" :class="i === days.length - 1 ? 'text-brand' : 'text-sub'">{{ d.count }}</span>
              <span class="w-full max-w-[56px] rounded-t" :class="i === days.length - 1 ? 'bg-brand' : 'bg-line'" :style="{ height: `${Math.max(3, (d.count / maxCount) * 100)}px` }" />
              <span class="text-[0.78rem] tabular-nums" :class="i === days.length - 1 ? 'font-semibold text-ink' : 'text-faint'">{{ i === days.length - 1 ? '오늘' : md(d.date) }}</span>
            </li>
          </ol>
        </section>
      </div>

      <section class="card">
        <CardHead :icon="ListOrdered" title="분석 작업 대기열" />
        <table class="w-full">
          <thead>
            <tr class="border-b border-line"><th class="th">작업</th><th class="th w-[70px] text-right">대기</th><th class="th w-[80px] text-right">실행 중</th></tr>
          </thead>
          <tbody>
            <tr v-for="q in status.queue" :key="q.key" class="row-line">
              <td class="td">{{ q.label }}</td>
              <td class="td text-right font-semibold tabular-nums" :class="q.waiting ? 'text-warn' : 'text-faint'">{{ q.waiting }}</td>
              <td class="td text-right tabular-nums" :class="q.running ? '' : 'text-faint'">{{ q.running }}</td>
            </tr>
          </tbody>
        </table>
        <p class="border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">대기가 쌓이면 ‘지금 요청하면 기다리는 시간’이 늘어납니다. 면접위원에게는 위쪽 줄의 상태 단추로 연결 상태와 기다리는 시간이 보입니다.</p>
      </section>
    </div>
  </div>
</template>
