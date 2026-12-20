<script setup>
// "설정 가져오기" 카드: 다른 면접 종류의 설정을 복사하거나 기본값을 불러온다. 둘 다 화면의 값만 바꾸고, 저장은 그 탭의 "저장"이 한다.
// 꼬리 질문 추천 · 리포트 작성 탭이 쓴다. 고를 수 있는 것: 같은 구분이고 면접 AI 사용 여부가 Y인 면접 종류(자기 자신은 뺀다. 면접 AI가 N이면 이 두 탭이 숨겨진다. 2026-11-27)
// [디자인 시안 2026-11-29] 카드 테두리를 빼고 탭의 다른 구역처럼 제목 아래 가는 선으로 나눴다. 동작과 데이터는 그대로다.
import { onMounted, ref } from 'vue'
import { RefreshCw, RotateCcw } from 'lucide-vue-next'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { agentLabel, kindRank } from '@/lib/labels.js'

const props = defineProps({ agentId: { type: String, required: true }, track: { type: String, default: '' }, stamp: { type: String, default: '' } })
const emit = defineEmits(['copy', 'default'])

const ui = useUi()
const agents = ref([])
const from = ref('')
const loaded = ref(false)
const failed = ref(false) // 목록을 읽지 못했다(복사할 것이 없는 것과 나눈다)
async function load() {
  try {
    const items = (await agentApi.list()).items.filter((a) => a.id !== props.agentId && a.liveEnabled && (!props.track || a.track === props.track))
    // 유형은 받은 순서대로 묶고, 한 유형 안에서는 직무 → 인성 → 그 밖의 순서로 늘어놓는다(2026-12-18 사용자 지시)
    const groups = [...new Set(items.map((a) => `${a.track}:${a.applicantType}`))]
    const groupOf = (a) => groups.indexOf(`${a.track}:${a.applicantType}`)
    agents.value = [...items].sort((x, y) => groupOf(x) - groupOf(y) || kindRank(x.interviewType) - kindRank(y.interviewType))
    failed.value = false
  } catch (e) {
    failed.value = true
    ui.fail(e)
  } finally {
    loaded.value = true
  }
}
onMounted(load)
const run = () => {
  const a = agents.value.find((x) => String(x.id) === from.value)
  if (a) emit('copy', a)
}
</script>

<template>
  <section>
    <h2 class="h-sec border-b border-line pb-2.5">설정 가져오기</h2>
    <div class="space-y-3 pt-3">
      <div>
        <label class="label mb-1 block" for="copy-from">다른 면접 종류에서 복사</label>
        <p v-if="failed" class="flex items-center justify-between gap-2 text-[0.88rem] text-bad" role="alert">면접 종류를 불러오지 못했습니다<button type="button" class="btn btn-sm" @click="load"><RefreshCw :size="14" />다시 읽기</button></p>
        <p v-else-if="loaded && !agents.length" class="text-[0.88rem] text-sub">복사할 다른 면접 종류가 없습니다.</p>
        <div v-else class="flex gap-2">
          <select id="copy-from" v-model="from" class="input" aria-label="복사할 면접 종류">
            <option value="">면접 종류 고르기</option>
            <option v-for="a in agents" :key="a.id" :value="String(a.id)">{{ agentLabel(a) }}</option>
          </select>
          <button type="button" class="btn" :disabled="!from" @click="run">가져오기</button>
        </div>
      </div>
      <button type="button" class="btn btn-sm w-full" @click="emit('default')"><RotateCcw :size="15" />기본값 불러오기</button>
      <p class="text-[0.78rem] leading-snug text-faint">가져오거나 불러온 값은 저장을 눌러야 반영됩니다.{{ stamp ? ` 마지막 저장 ${stamp}` : '' }}</p>
    </div>
  </section>
</template>
