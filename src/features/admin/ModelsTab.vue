<script setup>
// 시스템 관리 > AI 모델(보기 전용): AI 작업의 역할마다 지금 어떤 모델을 쓰는지 본다.
// 2026-11-28 사용자 결정: 화면에서 모델을 바꾸는 기능은 넣지 않고 보기만 한다.
//   앞의 시안(개발팀 ModelPage.vue 에서 가져온 "작업별 모델 바꾸기")은 서버에 그 기능이 없어 실제 서버에 붙이면 빈 화면이었다.
// 모델은 Agent 의 설정 파일(config/providers.yaml)로 정한다. 백엔드가 Agent 의 /health 가 주는 값을 옮겨 준다(GET /admin/models. API 명세 13장, 제안).
// 가짜 모델(개발용)이면 그렇다고 분명히 보여 준다: "시스템 상태"는 Agent 가 살아 있는지만 보므로 가짜 모델이어도 "정상"이다.
// [디자인 시안 2026-11-29] 가짜 모델 경고를 색 면 대신 왼쪽 세로선으로, 줄의 "가짜 모델" 표시를 다른 화면과 같은 배지로 바꾸고 모델 이름 칸을 넓혔다. 동작과 데이터는 그대로다.
import { computed, onMounted, ref } from 'vue'
import { Info, RefreshCw, TriangleAlert } from 'lucide-vue-next'
import AdminHead from './AdminHead.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { modelApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { MODEL_KIND, MODEL_ROLE, SYSTEM_STATUS, labelOf } from '@/lib/labels.js'
import { hm } from '@/lib/format.js'

const ui = useUi()
const data = ref(null) // { checkedAt, agentStatus, items[{ role, kind, model, impl, fake, status }] }
const failed = ref(false)
const loading = ref(false)

async function load() {
  if (loading.value) return
  loading.value = true
  try {
    data.value = await modelApi.get()
    failed.value = false
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loading.value = false
  }
}
onMounted(load)

const items = computed(() => data.value?.items || [])
const agentDown = computed(() => data.value?.agentStatus === 'DOWN')
const fakeCount = computed(() => items.value.filter((m) => m.fake).length)
</script>

<template>
  <div class="space-y-4">
    <AdminHead tab="models" />

    <section v-if="failed && !data" class="card flex items-center justify-between gap-3 px-5 py-5">
      <p class="font-semibold">AI 모델 정보를 불러오지 못했습니다.</p>
      <button class="btn btn-sm" :disabled="loading" @click="load">다시 불러오기</button>
    </section>
    <div v-else-if="!data" class="space-y-2"><div v-for="n in 4" :key="n" class="h-14 animate-pulse rounded-md bg-sunken" /></div>

    <template v-else>
      <p v-if="fakeCount" class="flex max-w-[80ch] gap-2 border-l-2 border-warn pl-3.5 text-[0.93rem] font-medium leading-snug text-warn" role="status">
        <TriangleAlert :size="16" class="mt-0.5 shrink-0" />
        <span>{{ fakeCount === items.length ? '지금은 모두 가짜 모델입니다.' : `${items.length}개 가운데 ${fakeCount}개가 가짜 모델입니다.` }} 가짜 모델은 정해진 글을 돌려주므로 질문과 리포트의 내용을 확인할 수 없습니다.</span>
      </p>

      <section class="card min-w-0">
        <header class="flex items-center justify-between gap-3 border-b border-line px-4 py-2.5">
          <h2 class="h-sec">지금 쓰는 모델</h2>
          <span class="flex items-center gap-2 text-[0.82rem] text-faint">
            <span v-if="data.checkedAt" class="tabular-nums">{{ hm(data.checkedAt) }} 확인</span>
            <button class="btn btn-sm" :disabled="loading" @click="load"><RefreshCw :size="14" />다시 불러오기</button>
          </span>
        </header>

        <p v-if="agentDown" class="px-4 py-6 text-[0.93rem] text-sub">Agent 에 연결할 수 없어 모델 정보를 읽지 못했습니다. "시스템 상태" 탭에서 Agent 의 상태를 확인해 주세요.</p>
        <p v-else-if="!items.length" class="px-4 py-6 text-[0.93rem] text-sub">Agent 가 모델 정보를 주지 않았습니다. Agent 가 이 기능이 들어가기 전의 것이면 모델 정보가 오지 않습니다.</p>
        <table v-else class="w-full">
          <thead>
            <tr class="border-b border-line">
              <th class="th whitespace-nowrap pl-4">쓰는 곳</th>
              <th class="th w-[110px] whitespace-nowrap">종류</th>
              <th class="th w-[320px] whitespace-nowrap">모델</th>
              <th class="th w-[90px] whitespace-nowrap">상태</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="m in items" :key="m.role" class="row-line">
              <td class="td pl-4">
                <span class="font-semibold">{{ labelOf(MODEL_ROLE, m.role) }}</span>
                <p class="text-[0.8rem] leading-snug text-faint">{{ MODEL_ROLE[m.role]?.desc }}</p>
              </td>
              <td class="td whitespace-nowrap text-sub">{{ labelOf(MODEL_KIND, m.kind) }}</td>
              <td class="td">
                <span class="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span class="font-semibold">{{ m.model }}</span>
                  <span v-if="m.fake" class="badge tone-warn">가짜 모델</span>
                </span>
              </td>
              <td class="td"><StatusBadge :map="SYSTEM_STATUS" :value="m.status" /></td>
            </tr>
          </tbody>
        </table>

        <p class="help-note flex gap-2 border-t border-line px-4 py-2.5 text-[0.8rem] leading-snug text-faint">
          <Info :size="14" class="mt-0.5 shrink-0" />
          <span>보기 전용입니다. 모델은 Agent 의 설정 파일에서 정하고, Agent 를 다시 띄워야 바뀝니다.</span>
        </p>
      </section>
    </template>
  </div>
</template>
