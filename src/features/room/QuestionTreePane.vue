<script setup>
// 면접 방 가운데: 준비된 질문과 꼬리 질문을 한 나무로 보여 준다. 꼬리 질문은 그것이 나온 질문 아래에 가지로 붙는다.
// 면접위원이 질문을 말하면 저절로 "물었음" 표시가 붙고, 손으로도 바꿀 수 있다. 추천된 꼬리 질문은 누르거나 숫자 키, 또는 말로 물으면 채택된다.
// 질문 목록과 물었음 · 채택은 **면접위원마다 따로**다(2026-11-27 사용자 결정). 말로 물어 저절로 붙는 것은 마이크를 맡은 면접위원(메인)의 목록뿐이다(audioOwner).
// [디자인 시안 2026-11-29] 질문마다 두른 카드를 가는 선으로 나눈 줄로 바꾸고, 지금 질문은 왼쪽 세로선 + 옅은 면 + 가장 큰 글자로 둔다. 방금 추천된 꼬리 질문(숫자 키가 붙은 묶음)만 굵게 하고 앞선 추천은 한 단계 낮췄다. 동작과 데이터는 그대로다.
// locked: 면접 AI를 쓰지 않는 면접(질문 화면). 추천은 오지 않고, 질문을 만들 때 미리 붙인 예상 꼬리 질문이 가지로 모두 보인다.
//
// 가져온 곳: 개발팀 interview-frontend 의 features/room/QuestionTreePane.vue 와 기존 목업(interview-mockup-2026-w53.html)의 면접 방.
// 바꾼 것:
//   - 추천 한 줄에 출처 배지를 붙인다: "미리 만든 질문"(회색) / "답변에서 만듦"(파랑). 아래 안내 글도 기존 목업의 글(한 번에 n개, 질문 하나에 m번)로 쓴다.
//   - "질문 직접 추가" 칸이 없다(기존 목업에서 숨겨 둔 기능).
//   - 질문 아래 한 줄을 "질문 유형 · 참고한 지원자 정보"로 쓴다. 대체 질문이면 주황 배지.
//   - float: 질문 창(항상 위 창) 안에 그릴 때. "남은 것만"을 두지 않는다(2026-11-27 사용자 지시: 팝업에는 남은 것만 단추를 두지 않는다).
//   - 2026-12-23(사용자 결정): 메인 질문에 마우스를 올리면 질문 상세 팝업이 뜬다(QuestionDetailPopup.vue). 상세 값은 면접 방 API 에 없어 사전 리포트의 질문(details)을 id 로 잇는다.
//     팝업의 예상 꼬리 질문은 실시간 기능을 쓰는 면접에서 목록에 숨겨 둔 것(hidden)도 보인다.
import { computed, nextTick, ref, watch } from 'vue'
import { Check, CornerDownRight, ListTree, Sparkles } from 'lucide-vue-next'
import { flattenBranches, questionTree } from './room-state.js'
import StatusBadge from '@/components/StatusBadge.vue'
import QuestionDetailPopup from '@/components/QuestionDetailPopup.vue'
import { FOLLOW_UP_ORIGIN } from '@/lib/labels.js'

const props = defineProps({
  questions: { type: Array, required: true },
  followUps: { type: Array, default: () => [] },
  details: { type: Array, default: () => [] }, // 사전 리포트의 질문(API 명세 12.2 questions[]). id 가 면접 방의 질문과 같다
  // 받아 적은 말: 언제 어느 질문을 물었는지 알아내는 데 쓴다(순서를 바꿔 묻거나 다시 물어도 가지의 자리가 맞게)
  utterances: { type: Array, default: () => [] },
  busy: Boolean,
  locked: Boolean,
  readonly: Boolean,
  float: Boolean,
  audioOwner: { type: Boolean, default: true }, // 이 단말이 마이크를 맡았는가(메인 면접위원). 아니면 말로 물어 저절로 표시되지 않는다
  pick: { type: Number, default: 0 }, // 한 번에 추천하는 꼬리 질문 수
  max: { type: Number, default: 0 }, // 질문 하나에 자동으로 추천하는 횟수
  // 질문이 없을 때의 안내. 면접 종류 코드와 맞는 면접 종류가 없으면 면접 방이 그 까닭을 넘긴다(면접 전 화면과 같은 글. 2026-11-27 정밀 검토)
  emptyTitle: { type: String, default: '준비된 질문이 없습니다.' },
  emptyHint: { type: String, default: '' },
})
const emit = defineEmits(['toggle', 'adopt', 'request'])

const hideAsked = ref(false)
const box = ref(null)
// 질문 창에는 "남은 것만"이 없다. 켜 둔 채로 창을 띄우면 풀 길이 없으므로 풀고 그린다
watch(() => props.float, (on) => on && (hideAsked.value = false))

const tree = computed(() => questionTree(props.questions, props.followUps, props.utterances))
// branches: 가지를 그릴 순서대로 편 것. 꼬리의 꼬리는 depth 만큼 들여 쓴다
const roots = computed(() => tree.value.nodes.map((n, i) => ({ ...n, no: i + 1, branches: flattenBranches(n.children) })))
const shown = computed(() => roots.value.filter((n) => !hideAsked.value || !n.q.asked || n.q.id === tree.value.currentId))
const askedCount = computed(() => roots.value.filter((n) => n.q.asked).length)
// 숫자 키 1~3 은 가장 최근 추천 묶음을 가리킨다(RoomPage 의 단축키와 같은 순서)
const hotkeyOf = (f) => {
  const i = props.followUps[0]?.items.findIndex((x) => x.id === f.id) ?? -1
  return i >= 0 && i < 3 ? i + 1 : null
}
const detailOf = (n) => ({ ...props.details.find((d) => d.id === n.q.id), order: n.no, text: n.q.text, typeName: n.q.category, followUps: props.questions.filter((x) => x.parentQuestionId === n.q.id).map((x) => x.text) })
const meta = (q) => [q.category, q.intent].filter(Boolean).join(' · ')

// 지금 묻고 있는 질문이 바뀌면 그 질문이 보이게 스크롤한다
const scrollTo = (id) => nextTick(() => box.value?.querySelector(`[data-qid="${id}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }))
watch(() => tree.value.currentId, (id) => id && scrollTo(id))
// 새 가지가 붙으면 그 가지가 보이게
watch(
  () => roots.value.find((n) => n.q.id === tree.value.currentId)?.branches.length,
  () => nextTick(() => box.value?.querySelector('[data-current] [data-last]')?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })),
)
</script>

<template>
  <section class="flex min-h-0 flex-col">
    <header class="flex min-h-11 shrink-0 flex-wrap items-center justify-between gap-x-3 gap-y-1 border-b border-line px-4 py-1.5">
      <h2 class="flex items-center gap-2 text-[0.93rem] font-bold"><ListTree :size="16" class="text-faint" />질문과 꼬리 질문 <span class="font-medium tabular-nums text-faint">물었음 {{ askedCount }} / {{ roots.length }}</span></h2>
      <div class="ml-auto flex items-center gap-3">
        <label v-if="!float" class="flex cursor-pointer items-center gap-1.5 text-[0.8rem] font-medium text-sub">
          <input v-model="hideAsked" type="checkbox" class="h-3.5 w-3.5 accent-[rgb(var(--brand))]" />남은 것만
        </label>
        <button v-if="!locked && !readonly" type="button" class="btn btn-sm" :disabled="busy" title="방금 답변으로 꼬리 질문을 바로 만듭니다(자동 추천 횟수와 상관없습니다)" @click="emit('request')"><Sparkles :size="14" />꼬리 질문 지금 만들기</button>
        <!-- 질문 스타일 선택 상자(RoomPage 가 넣는다. 2026-12-23) -->
        <slot name="persona" />
      </div>
    </header>

    <!-- 질문은 카드가 아니라 가는 선으로 나눈 줄이다. 지금 질문만 왼쪽 세로선과 옅은 면, 가장 큰 글자로 둔다 -->
    <div ref="box" class="min-h-0 flex-1 overflow-y-auto">
      <article
        v-for="n in shown"
        :key="n.q.id"
        :data-qid="n.q.id"
        :data-current="n.q.id === tree.currentId ? '' : null"
        class="border-b border-l-2 border-b-line transition-colors last:border-b-0"
        :class="n.q.id === tree.currentId ? 'border-l-brand bg-brand-soft/40' : 'border-l-transparent'"
      >
        <QuestionDetailPopup :q="detailOf(n)">
        <button type="button" class="flex w-full gap-3 py-3 pl-3.5 pr-4 text-left" :disabled="readonly" :aria-pressed="n.q.asked" aria-describedby="question-detail" @click="emit('toggle', n.q)">
          <span class="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border text-[0.8rem] font-bold tabular-nums" :class="n.q.asked ? 'border-ok bg-ok text-on-tone' : 'border-line text-faint'">
            <Check v-if="n.q.asked" :size="15" :stroke-width="3" /><template v-else>{{ n.no }}</template>
          </span>
          <span class="min-w-0 flex-1">
            <span class="block leading-snug" :class="n.q.id === tree.currentId ? 'text-[1.2rem] font-bold tracking-[-0.01em]' : n.q.asked ? 'text-[1.08rem] text-sub' : 'text-[1.08rem] font-semibold'">{{ n.q.text }}</span>
            <span class="mt-1 flex items-center gap-2 text-[0.78rem] text-faint">
              <span class="min-w-0 truncate" :title="meta(n.q)">{{ meta(n.q) }}</span>
              <span v-if="n.q.fallback" class="badge tone-warn shrink-0">대체 질문</span>
            </span>
          </span>
          <span v-if="n.q.id === tree.currentId" class="badge tone-brand shrink-0 self-start">지금 질문</span>
        </button>
        </QuestionDetailPopup>

        <!-- 가지: 예상 꼬리 질문, 추천된 꼬리 질문, 채택한 꼬리 질문 -->
        <ul v-if="n.branches.length" class="mb-3 ml-[26px] mr-4 space-y-1 border-l pl-3" :class="n.q.id === tree.currentId ? 'border-brand/50' : 'border-line'">
          <li
            v-for="(c, i) in n.branches"
            :key="c.key"
            :data-last="i === n.branches.length - 1 ? '' : null"
            :class="c.depth ? 'border-l border-line pl-2' : ''"
            :style="c.depth ? { marginLeft: `${c.depth * 20}px` } : null"
          >
            <!-- 질문 목록에 있는 가지(예상 꼬리 질문, 채택한 꼬리 질문): 누르면 물었음 -->
            <button v-if="c.kind === 'question'" type="button" class="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-sunken" :disabled="readonly" :aria-pressed="c.q.asked" @click="emit('toggle', c.q)">
              <span class="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border" :class="c.q.asked ? 'border-ok bg-ok text-on-tone' : 'border-line text-faint'">
                <Check v-if="c.q.asked" :size="12" :stroke-width="3" /><CornerDownRight v-else :size="11" />
              </span>
              <span class="min-w-0">
                <span class="block text-[0.97rem] leading-snug" :class="c.q.asked ? 'text-sub' : 'font-medium'">{{ c.q.text }}</span>
                <span v-if="c.spoken" class="mt-0.5 block text-[0.76rem] font-semibold text-ok">말로 물어 자동으로 채택됨</span>
              </span>
            </button>
            <!-- 아직 채택하지 않은 추천: 누르면 질문 목록에 올린다 -->
            <button v-else type="button" class="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left hover:bg-sunken" :disabled="readonly || c.f.used" title="누르면 질문 목록에 올립니다" @click="emit('adopt', c.f)">
              <span v-if="hotkeyOf(c.f)" class="kbd mt-0.5 shrink-0">{{ hotkeyOf(c.f) }}</span>
              <Sparkles v-else :size="15" class="mt-1 shrink-0 text-faint" />
              <span class="min-w-0">
                <!-- 방금 추천된 묶음(숫자 키가 붙은 것)만 굵게. 앞서 추천된 것은 한 단계 낮춘다 -->
                <span class="block leading-snug text-brand" :class="hotkeyOf(c.f) ? 'text-[1.02rem] font-bold' : 'text-[0.97rem] font-medium'">{{ c.f.text }}</span>
                <span class="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[0.78rem] leading-snug text-sub">
                  <StatusBadge v-if="c.f.origin" :map="FOLLOW_UP_ORIGIN" :value="c.f.origin" class="h-[20px] text-[0.76rem]" />
                  <span v-if="c.f.rationale" class="min-w-0">{{ c.f.rationale }}</span>
                </span>
              </span>
            </button>
          </li>
        </ul>
      </article>

      <!-- 어느 질문에도 붙지 못한 추천 -->
      <div v-if="tree.loose.length" class="px-4 py-3">
        <p class="label mb-1 px-2">질문과 이어지지 않은 꼬리 질문</p>
        <template v-for="c in flattenBranches(tree.loose)" :key="c.key">
          <button v-if="c.kind === 'question'" type="button" class="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[0.95rem] hover:bg-sunken" :disabled="readonly" @click="emit('toggle', c.q)">
            <span class="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded border" :class="c.q.asked ? 'border-ok bg-ok text-on-tone' : 'border-line text-faint'"><Check v-if="c.q.asked" :size="12" :stroke-width="3" /></span>{{ c.q.text }}
          </button>
          <button v-else type="button" class="flex w-full items-start gap-2 rounded-md px-2 py-1.5 text-left text-[0.95rem] font-semibold text-brand hover:bg-sunken" :disabled="readonly || c.f.used" @click="emit('adopt', c.f)">
            <Sparkles :size="15" class="mt-1 shrink-0 text-faint" />{{ c.f.text }}
          </button>
        </template>
      </div>

      <div v-if="!roots.length" class="px-4 py-8 text-center"><p class="text-[0.9rem] text-sub">{{ emptyTitle }}</p><p v-if="emptyHint" class="mx-auto mt-1 max-w-sm text-[0.84rem] leading-snug text-faint">{{ emptyHint }}</p></div>
      <p v-else-if="!shown.length" class="px-4 py-8 text-center text-[0.9rem] text-sub">준비한 질문을 모두 물었습니다.</p>
    </div>

    <p v-if="!readonly" class="help-note shrink-0 border-t border-line px-4 py-2 text-[0.78rem] leading-snug text-faint">
      <template v-if="locked">질문을 누르면 ‘물었음’으로 표시합니다.<template v-if="roots.some((n) => n.branches.length)"> 가지는 면접 전에 만든 예상 꼬리 질문입니다.</template></template>
      <template v-else>
        질문은 어느 순서로 물어도 됩니다. 답변이 끝나면 미리 만든 꼬리 질문과 답변에서 만든 꼬리 질문 가운데 맞는 것을 {{ pick }}개까지 그 질문 아래에 추천합니다.
        <template v-if="max">질문 하나에 최대 {{ max }}번까지 자동으로 추천합니다.</template><template v-else>이 면접은 자동 추천을 하지 않습니다. 필요하면 ‘꼬리 질문 지금 만들기’를 누릅니다.</template>
        {{ ' ' }}<template v-if="audioOwner">누르거나 숫자 키 <span class="kbd">1</span>~<span class="kbd">3</span>, 또는 말로 물으면 채택됩니다.</template>
        <template v-else>누르거나 숫자 키 <span class="kbd">1</span>~<span class="kbd">3</span>로 채택합니다. 이 단말은 마이크를 맡지 않아, 말로 물어 저절로 표시 · 채택되는 것은 마이크를 맡은 면접위원의 목록에만 붙습니다.</template>
      </template>
      <template v-if="!float"> 질문 목록과 물었음 표시는 나만 봅니다.</template>
    </p>
  </section>
</template>
