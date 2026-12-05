<script setup>
// 질문 유형 추가: 새로 만들기 또는 다른 면접 종류에서 가져오기.
// 가져온 곳: 참고 목업(dsinterview_mockup.html 12/2판)의 "질문 유형 추가" 창(addModal · qtImportSel). 2026-12-02 사용자 결정으로 기능을 그대로 옮겼다.
//   - 같은 구분(신입 · 경력)의 다른 면접 종류(다른 유형 포함)에 있는 질문 유형을 여러 개 골라 맨 아래 순위에 복사한다.
//   - 같은 이름이 이미 있으면 이름 뒤에 " (가져옴)"을 붙인다. 가져온 것은 테스트 기록이 지워져 "테스트 안 함"으로 보인다.
// 2026-12-02 모양 점검: 테두리 상자(새로 만들기 줄, 가져오기 목록)를 선으로 나눈 구역으로 바꿨다.
// 바꾼 낱말: 면접 유형 → 면접 종류, "같은 테이블이 연결된" → 같은 구분(우리는 구분마다 지원자 정보가 같다), 기준 데이터 → 대상 조건(글을 풀어 쓴 것).
import { computed, onMounted, ref } from 'vue'
import { ChevronRight } from 'lucide-vue-next'
import Modal from '@/components/Modal.vue'
import LoadFailed from '@/components/LoadFailed.vue'
import { plainRule } from './rule-text.js'
import { agentApi } from '@/api/index.js'
import { useUi } from '@/stores/ui.js'
import { TRACK, agentLabel, labelOf } from '@/lib/labels.js'

const props = defineProps({
  agent: { type: Object, required: true },
  items: { type: Array, required: true }, // 지금 질문 유형(같은 이름 표시에 쓴다)
})
const emit = defineEmits(['close', 'create', 'imported'])

const ui = useUi()
const groups = ref(null)
const failed = ref(false)
const pick = ref([]) // 'agentId:id'
const busy = ref(false)
const mine = computed(() => new Set(props.items.map((x) => x.name)))

async function load() {
  failed.value = false
  try {
    groups.value = (await agentApi.importableQuestionTypes(props.agent.id)).groups
  } catch (e) {
    failed.value = true
    ui.fail(e)
  }
}
onMounted(load)

async function importPicked() {
  busy.value = true
  try {
    const items = pick.value.map((k) => {
      const [agentId, id] = k.split(':') // 글자 ID(AGT… · QTP…)
      return { agentId, id }
    })
    const res = await agentApi.importQuestionTypes(props.agent.id, items)
    ui.toast(`질문 유형 ${res.added}개를 가져왔습니다. 우선순위 맨 아래에 들어갔습니다.`, 'ok')
    emit('imported')
  } catch (e) {
    ui.fail(e)
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <Modal :title="`질문 유형 추가 · ${agentLabel(agent)}`" max-width="860px" @close="!busy && emit('close')">
    <!-- 창 안에 카드를 또 두지 않는다(2026-12-02 점검): 테두리 상자 대신 선으로 나눈 줄 -->
    <h3 class="h-sec border-b border-line pb-2.5">새로 만들기</h3>
    <button type="button" class="row-line flex w-full items-center gap-3 border-b border-line px-2 py-3 text-left" @click="emit('create')">
      <span class="min-w-0 flex-1">
        <span class="block font-semibold">새 질문 유형 만들기</span>
        <span class="block text-[0.84rem] text-sub">질문 유형 이름, 질문 생성 기준, 대상 조건을 직접 적습니다.</span>
      </span>
      <ChevronRight :size="17" class="text-faint" />
    </button>

    <div class="mt-6 flex flex-wrap items-baseline justify-between gap-2 border-b border-line pb-2.5">
      <h3 class="h-sec">다른 면접 종류에서 가져오기</h3>
      <span class="text-[0.8rem] text-faint">같은 구분({{ labelOf(TRACK, agent.track) }})의 다른 면접 종류에서 만든 질문 유형입니다</span>
    </div>
    <LoadFailed v-if="failed" title="가져올 질문 유형을 불러오지 못했습니다" @retry="load" />
    <div v-else-if="!groups" class="space-y-2 pt-3"><div v-for="n in 3" :key="n" class="h-12 animate-pulse rounded-md bg-sunken" /></div>
    <div v-else-if="groups.length" class="max-h-[420px] overflow-y-auto border-b border-line">
      <template v-for="g in groups" :key="g.agentId">
        <p class="sticky top-0 z-[1] border-b border-line bg-surface px-2 pb-1.5 pt-3 text-[0.8rem] font-semibold text-sub">{{ g.label }} <span class="font-normal text-faint">· {{ g.items.length }}개</span></p>
        <label v-for="it in g.items" :key="it.id" class="row-line flex cursor-pointer items-start gap-3 px-2 py-2.5">
          <input v-model="pick" type="checkbox" class="mt-1 h-4 w-4 shrink-0 accent-[rgb(var(--brand))]" :value="`${g.agentId}:${it.id}`" :aria-label="`${g.label}의 ${it.name} 고르기`" />
          <span class="min-w-0 flex-1">
            <span class="flex flex-wrap items-center gap-2">
              <span class="font-semibold">{{ it.name }}</span>
              <span v-if="mine.has(it.name)" class="badge tone-neutral">같은 이름이 있음</span>
            </span>
            <span class="block text-[0.86rem] text-sub">{{ it.description }}</span>
            <span class="block truncate text-[0.82rem] text-faint" :title="it.target === 'ALL' ? '' : plainRule(it.rule)">{{ it.target === 'ALL' ? '대상: 모든 지원자' : `대상 조건: ${plainRule(it.rule)}` }}</span>
          </span>
        </label>
      </template>
    </div>
    <p v-else class="py-6 text-center text-[0.86rem] text-faint">가져올 수 있는 질문 유형이 없습니다. 같은 구분의 다른 면접 종류에 질문 유형이 있으면 여기에 나옵니다.</p>
    <p class="mt-2 text-[0.78rem] leading-snug text-faint">가져오면 맨 아래 순위에 복사됩니다. 원래 질문 유형은 그대로 남고, 가져온 뒤에는 서로 따로 고칩니다. 같은 이름이 있으면 이름 뒤에 ‘(가져옴)’이 붙습니다.</p>

    <template #footer>
      <button type="button" class="btn" :disabled="busy" @click="emit('close')">취소</button>
      <button type="button" class="btn btn-primary" :disabled="!pick.length || busy" @click="importPicked">{{ busy ? '가져오는 중…' : pick.length ? `추가 ${pick.length}개` : '추가' }}</button>
    </template>
  </Modal>
</template>
