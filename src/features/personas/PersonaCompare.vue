<script setup>
// 질문 스타일 테스트 팝업: 질문 유형 하나의 원래 질문을 사용 중인 질문 스타일마다 바꾼 결과를 나란히 보여 준다.
// 가져온 곳: 참고 목업(dsinterview_mockup.html 12/2판) 질문 스타일 화면 아래의 비교 카드(pscmp). 2026-12-02 사용자 지시로 기능을 그대로 옮겼다.
// 2026-12-02 사용자 지시("버튼을 누르면 팝업으로 테스트 화면이 나오는게 좋겠어"): 화면 아래 카드였던 것을 제목 줄의 "테스트" 단추로 여는 넓은 팝업으로 옮겼다.
// 모양은 우리 것: 회색 기록 상자, 질문 스타일 이름은 목록과 같은 색 배지, 꼬리 질문은 왼쪽 세로선.
// 2026-12-02 모양 점검: 질문 스타일마다 테두리 상자였던 것을 세로선으로 나눈 칸으로(창 안에 카드를 또 두지 않는다), 답변 종류 배지는 경고 색이 아닌 회색으로.
import { computed, ref } from 'vue'
import Modal from '@/components/Modal.vue'
import { badgeStyle } from '@/lib/badge-colors.js'
import { ANSWER_CASE, PERSONA_EXAMPLES, personaSample } from './persona-examples.js'

const props = defineProps({ personas: { type: Array, required: true } }) // 사용 중인 질문 스타일
const emit = defineEmits(['close'])
const keys = Object.keys(PERSONA_EXAMPLES)
const pv = ref(keys[0])
const ex = computed(() => PERSONA_EXAMPLES[pv.value])
const rows = computed(() => props.personas.map((p) => ({ p, s: personaSample(p, pv.value) })))
</script>

<template>
  <Modal title="질문 스타일 테스트 · 같은 질문을 질문 스타일별로 바꾸면" max-width="1280px" @close="emit('close')">
    <div class="space-y-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="text-[0.86rem] text-sub">원래 질문 하나를 사용 중인 질문 스타일로 바꿨을 때 묻는 방식과 꼬리 질문이 어떻게 달라지는지 나란히 보여 줍니다.</p>
        <label class="flex items-center gap-2 text-[0.86rem] font-semibold text-sub">
          질문 유형
          <select v-model="pv" class="input h-9 w-auto py-0 font-normal" aria-label="테스트할 질문 유형">
            <option v-for="k in keys" :key="k" :value="k">{{ k }}</option>
          </select>
        </label>
      </div>
      <div class="grid gap-4 rounded-md bg-sunken p-3 text-[0.88rem] md:grid-cols-2">
        <div>
          <p class="text-[0.78rem] font-semibold text-faint">질문 유형</p>
          <p class="mt-0.5 font-semibold">{{ pv }}</p>
          <p class="text-[0.84rem] text-sub">{{ ex.criteria }}</p>
          <p class="mt-2 text-[0.78rem] font-semibold text-faint">원래 질문 · 모든 질문 스타일이 이 질문에서 출발합니다</p>
          <p class="mt-0.5 leading-relaxed">{{ ex.original }}</p>
        </div>
        <div>
          <p class="text-[0.78rem] font-semibold text-faint">지원자 답변 (모든 질문 스타일에 같음)</p>
          <p class="mt-0.5 leading-relaxed">"{{ ex.answer }}"</p>
          <span class="badge tone-neutral mt-2">{{ ANSWER_CASE[ex.case] }}</span>
        </div>
      </div>
      <!-- 창 안에 카드를 또 두지 않는다(2026-12-02 점검): 질문 스타일마다 왼쪽 세로선으로 나눈 칸 -->
      <div v-if="rows.length" class="grid gap-x-5 gap-y-5 [grid-template-columns:repeat(auto-fill,minmax(220px,1fr))]">
        <article v-for="r in rows" :key="r.p.id" class="flex flex-col border-l border-line pl-4">
          <span class="badge tone-code self-start text-[0.9rem] font-semibold text-ink" :style="badgeStyle(r.p.tone)">{{ r.p.name }}</span>
          <p class="mt-1.5 text-[0.8rem] leading-snug text-faint">{{ r.p.description }}</p>
          <p class="mt-3 text-[0.78rem] font-semibold text-faint">바꾼 질문</p>
          <p class="mt-1 text-[0.88rem] leading-relaxed">{{ r.s.main }}</p>
          <p class="mt-3 text-[0.78rem] font-semibold text-faint">답변 뒤 꼬리 질문</p>
          <p class="mt-1 border-l-2 border-line pl-3 text-[0.86rem] leading-relaxed text-sub">{{ r.s.follow }}</p>
          <p v-if="!r.s.authored" class="mt-auto pt-3 text-[0.76rem] leading-snug text-faint">견본이 아니어서 질문 길이 규칙으로 흉내 낸 결과입니다.</p>
        </article>
      </div>
      <p v-else class="text-[0.86rem] text-faint">사용 중인 질문 스타일이 없어 테스트할 것이 없습니다.</p>
      <p class="help-note text-[0.78rem] leading-snug text-faint">질문은 질문 유형 기준으로 먼저 만들고, 사용 중인 질문 스타일마다 그 질문을 묻는 방식만 바꿔 둡니다(면접위원은 화면에서 질문 스타일을 골라 봅니다). 예시 질문은 직접 작성한 것이고, 실제 서비스에서는 AI가 바꾼 질문이 질문 유형의 의도와 맞는지 한 번 더 검사합니다.</p>
    </div>
    <template #footer>
      <button type="button" class="btn" @click="emit('close')">닫기</button>
    </template>
  </Modal>
</template>
